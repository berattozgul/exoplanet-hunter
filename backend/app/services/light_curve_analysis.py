"""Scientific light curve cleaning, normalization, transit-preserving detrending, and anomaly analysis."""

import hashlib
import math
from pathlib import Path
from typing import Dict, List, Optional, Tuple

import astropy
import numpy as np
import scipy
from scipy.ndimage import median_filter
from scipy.signal import savgol_filter

from app.schemas.astronomy import (
    FluxHistogramBin,
    ReproducibilityMetadata,
    UnusualVariation,
)

# Common Kepler / TESS QUALITY bit descriptions (NASA Kepler Archive Manual / TESS SDPDD)
QUALITY_BIT_LABELS: Dict[int, str] = {
    1: "Attitude tweak",
    2: "Safe mode",
    4: "Coarse point",
    8: "Earth point",
    16: "Zero crossing",
    32: "Desaturation event",
    64: "Argabrightening",
    128: "Cosmic ray in aperture",
    256: "Manual exclude",
    512: "Discontinuity / Sudd. pixel drop",
    1024: "Impulsive outlier",
    2048: "Argabrightening on CCD",
    4096: "Cosmic ray in collateral",
    8192: "Detector anomaly",
    16384: "No fine point",
    32768: "No data",
    65536: "Rolling band in aperture",
    131072: "Rolling band in mask",
    262144: "Possible thruster firing",
    524288: "Thruster firing",
}

NORMALIZATION_EXPLANATIONS: Dict[str, str] = {
    "median": (
        "Divides flux by its out-of-transit median (f / median(f)) so baseline brightness equals 1.0. "
        "Median normalization is preferred for transit photometry because rare deep dips and flares do not bias the continuum."
    ),
    "mean": (
        "Divides flux by its arithmetic mean (f / mean(f)). Simple baseline centering, "
        "though deep transits or bright flares can slightly shift the baseline."
    ),
    "ppm": (
        "Expresses fractional deviation relative to median flux in parts-per-million: ((f / median(f)) - 1) * 1e6. "
        "Directly comparable to transit depth and photometric noise floor specifications."
    ),
}

DETREND_EXPLANATIONS: Dict[str, str] = {
    "savgol_iterative": (
        "Iterative transit-masked Savitzky-Golay detrending (3 passes): masks downward excursions below -3σ "
        "and linearly bridges them during polynomial trend estimation so genuine planetary transits are preserved."
    ),
    "savgol": (
        "Single-pass Savitzky-Golay polynomial smoothing filter removing low-frequency stellar variability and instrumental drift."
    ),
    "rolling_median": (
        "Robust sliding-median continuum filter resistant to cosmic rays and short-duration transits."
    ),
    "none": (
        "No additional detrending applied; retains pipeline-corrected normalized PDCSAP flux as delivered by NASA MAST."
    ),
}


def compute_file_sha256(path: Path) -> Optional[str]:
    if not path.exists():
        return None
    h = hashlib.sha256()
    try:
        with path.open("rb") as fh:
            for chunk in iter(lambda: fh.read(65536), b""):
                h.update(chunk)
        return h.hexdigest()
    except OSError:
        return None


def summarize_quality_flags(quality_arr: Optional[np.ndarray]) -> Dict[str, int]:
    if quality_arr is None or quality_arr.size == 0:
        return {}
    nonzero = quality_arr[quality_arr != 0].astype(np.int64)
    if nonzero.size == 0:
        return {}
    counts: Dict[str, int] = {}
    for bit, label in QUALITY_BIT_LABELS.items():
        n = int(np.sum((nonzero & bit) != 0))
        if n > 0:
            counts[label] = n
    # Keep top 6 most frequent flags
    sorted_items = sorted(counts.items(), key=lambda kv: kv[1], reverse=True)[:6]
    return dict(sorted_items)


def robust_sigma_mad(values: np.ndarray) -> float:
    finite = values[np.isfinite(values)]
    if finite.size == 0:
        return 0.0
    med = float(np.nanmedian(finite))
    mad = float(np.nanmedian(np.abs(finite - med)))
    if mad > 0:
        return 1.4826 * mad
    std = float(np.nanstd(finite))
    return std if math.isfinite(std) else 0.0


def normalize_flux_array(
    arr: Optional[np.ndarray], method: str
) -> Tuple[Optional[np.ndarray], Optional[float]]:
    """Normalize flux using median, mean, or relative ppm around median."""
    if arr is None:
        return None, None
    finite = arr[np.isfinite(arr)]
    if finite.size == 0:
        return None, None

    if method == "mean":
        ref = float(np.nanmean(finite))
    else:
        ref = float(np.nanmedian(finite))

    if not math.isfinite(ref) or ref == 0.0:
        return None, None

    norm = arr / ref
    if method == "ppm":
        return (norm - 1.0) * 1_000_000.0, ref
    return norm, ref


def _safe_odd_window(window_length: int, n_points: int, polyorder: int) -> int:
    min_win = max(5, polyorder + 2)
    if min_win % 2 == 0:
        min_win += 1
    max_win = n_points - 1 if (n_points - 1) % 2 == 1 else n_points - 2
    if max_win < min_win:
        return max(3, max_win if max_win % 2 == 1 else max_win - 1)
    win = max(min_win, min(int(window_length), max_win))
    if win % 2 == 0:
        win = win - 1 if win - 1 >= min_win else win + 1
    return win


def detrend_light_curve(
    time_arr: np.ndarray,
    norm_flux: np.ndarray,
    method: str,
    window_length: int,
    polyorder: int = 2,
    is_ppm: bool = False,
) -> Tuple[np.ndarray, np.ndarray, Optional[int]]:
    """
    Apply reproducible detrending while preserving transit dips.
    Returns (detrended_flux, continuum_trend, window_length_used).
    """
    n = norm_flux.size
    baseline_val = 0.0 if is_ppm else 1.0
    if method == "none" or n < 15:
        return norm_flux.copy(), np.full_like(norm_flux, baseline_val), None

    safe_win = _safe_odd_window(window_length, n, polyorder)
    safe_poly = min(polyorder, max(1, safe_win - 2))

    # Work in unit-centered flux space internally, convert back if ppm
    work = (norm_flux / 1_000_000.0 + 1.0) if is_ppm else norm_flux.copy()

    if method == "rolling_median":
        trend = median_filter(work, size=safe_win, mode="nearest")
        trend = np.where(trend == 0, 1.0, trend)
        detrended = work / trend
    elif method == "savgol":
        trend = savgol_filter(work, window_length=safe_win, polyorder=safe_poly)
        trend = np.where(trend == 0, 1.0, trend)
        detrended = work / trend
    else:
        # Default: iterative transit-masked Savitzky-Golay (preserves transit depth!)
        trend = savgol_filter(work, window_length=safe_win, polyorder=safe_poly)
        for _ in range(3):
            resid = work - trend
            sig = robust_sigma_mad(resid)
            if sig <= 0:
                break
            # Mask downward transit-like excursions (< -3σ) and upward flares (> +4σ)
            anomaly_mask = (resid < -3.0 * sig) | (resid > 4.0 * sig)
            if not np.any(anomaly_mask) or np.sum(~anomaly_mask) < safe_win:
                break
            # Expand mask by 1 cadence on each side to protect transit ingress/egress
            dilated = anomaly_mask.copy()
            dilated[1:] |= anomaly_mask[:-1]
            dilated[:-1] |= anomaly_mask[1:]
            good_idx = np.where(~dilated)[0]
            if good_idx.size < safe_win:
                break
            bridged = np.interp(time_arr, time_arr[good_idx], work[good_idx])
            trend = savgol_filter(
                bridged, window_length=safe_win, polyorder=safe_poly
            )
        trend = np.where(trend == 0, 1.0, trend)
        detrended = work / trend

    if is_ppm:
        return (detrended - 1.0) * 1_000_000.0, (trend - 1.0) * 1_000_000.0, safe_win
    return detrended, trend, safe_win


def detect_unusual_variations(
    time_arr: np.ndarray,
    detrended_flux: np.ndarray,
    cadence_sec: Optional[float],
    is_ppm: bool = False,
    max_events: int = 18,
) -> Tuple[List[UnusualVariation], int]:
    """
    Scan detrended light curve for unusual brightness variations and distinguish
    potential astronomical signals from instrumental/noise artifacts.
    Returns (list of UnusualVariation, number of large data gaps detected).
    """
    n = time_arr.size
    if n < 20:
        return [], 0

    # Convert to relative fractional deviation from baseline (0.0 = baseline)
    rel = (detrended_flux / 1_000_000.0) if is_ppm else (detrended_flux - 1.0)
    med = float(np.nanmedian(rel))
    resid = rel - med
    sigma = robust_sigma_mad(resid)
    if sigma <= 0:
        return [], 0

    # Identify significant time gaps (>= max(0.25 days, 12x cadence))
    diffs = np.diff(time_arr)
    cadence_days = (cadence_sec / 86400.0) if cadence_sec else 0.02
    gap_threshold_days = max(0.25, cadence_days * 12.0)
    gap_indices = np.where(diffs >= gap_threshold_days)[0]
    gap_times: List[float] = []
    for gi in gap_indices:
        gap_times.append(float(time_arr[gi]))
        gap_times.append(float(time_arr[gi + 1]))

    def _near_gap(t_val: float) -> bool:
        return any(abs(t_val - gt) <= 0.15 for gt in gap_times)

    z_scores = resid / sigma
    flagged = np.where((z_scores <= -3.5) | (z_scores >= 4.0))[0]
    if flagged.size == 0:
        return [], int(gap_indices.size)

    # Group contiguous / near-contiguous flagged indices into events (allow 1-cadence bridge)
    groups: List[List[int]] = []
    current = [int(flagged[0])]
    for idx in flagged[1:]:
        i = int(idx)
        same_sign = (z_scores[i] < 0) == (z_scores[current[-1]] < 0)
        if same_sign and (i - current[-1] <= 2) and (time_arr[i] - time_arr[current[-1]] <= max(0.12, cadence_days * 4.0)):
            current.append(i)
        else:
            groups.append(current)
            current = [i]
    groups.append(current)

    events: List[UnusualVariation] = []
    for grp in groups:
        grp_z = z_scores[grp]
        peak_local = int(np.argmax(np.abs(grp_z)))
        peak_idx = grp[peak_local]
        peak_z = float(z_scores[peak_idx])
        is_dip = peak_z < 0
        t_start = float(time_arr[grp[0]])
        t_end = float(time_arr[grp[-1]])
        t_peak = float(time_arr[peak_idx])
        num_cadences = len(grp)
        duration_hrs = round(
            max((t_end - t_start) * 24.0, (cadence_sec or 120.0) / 3600.0), 2
        )
        amp_ppm = round(float(abs(resid[peak_idx]) * 1_000_000.0), 1)
        near_gap = _near_gap(t_start) or _near_gap(t_end)

        if near_gap:
            classification = "Instrumental / Noise Artifact"
            subtype = "Gap-Edge Thermal Ramp"
            rationale = (
                "Occurs within 0.15 d of an observation downlink gap; likely spacecraft "
                "thermal settling or attitude recovery rather than an astrophysical transit."
            )
        elif num_cadences == 1:
            classification = "Instrumental / Noise Artifact"
            subtype = "Single-Cadence Spike" if not is_dip else "Single-Cadence Dropout"
            rationale = (
                "Isolated 1-cadence excursion with immediate return to continuum; characteristic "
                "of cosmic-ray hits or detector readout transients."
            )
        elif is_dip:
            classification = "Astronomical Signal Candidate"
            subtype = "Coherent Flux Dip"
            rationale = (
                f"Multi-cadence ({num_cadences} pts, {duration_hrs} hr) coherent flux decrease "
                f"reaching -{abs(peak_z):.1f}σ away from data gaps; candidate transit or eclipse signature."
            )
        else:
            classification = "Astronomical Signal Candidate"
            subtype = "Multi-Cadence Brightening"
            rationale = (
                f"Multi-cadence ({num_cadences} pts, {duration_hrs} hr) coherent flux brightening "
                f"reaching +{abs(peak_z):.1f}σ away from data gaps; possible stellar flare or pulsation."
            )

        events.append(
            UnusualVariation(
                id=f"var-{peak_idx}",
                time=round(t_peak, 5),
                start_time=round(t_start, 5),
                end_time=round(t_end, 5),
                duration_hrs=duration_hrs,
                cadence_count=num_cadences,
                amplitude_ppm=amp_ppm,
                direction="dip" if is_dip else "brightening",
                significance_sigma=round(abs(peak_z), 2),
                classification=classification,
                subtype=subtype,
                rationale=rationale,
            )
        )

    # Sort by highest astronomical relevance & significance, cap to max_events
    events.sort(
        key=lambda e: (
            0 if e.classification == "Astronomical Signal Candidate" else 1,
            -e.significance_sigma,
        )
    )
    return events[:max_events], int(gap_indices.size)


def build_flux_histogram(
    detrended_flux: np.ndarray, is_ppm: bool = False, bins: int = 28
) -> List[FluxHistogramBin]:
    """Compute binned residual flux distribution (in ppm) to inspect Gaussian noise vs transit tail."""
    finite = detrended_flux[np.isfinite(detrended_flux)]
    if finite.size < 10:
        return []
    ppm = finite if is_ppm else (finite - float(np.nanmedian(finite))) * 1_000_000.0
    low, high = np.percentile(ppm, [0.5, 99.5])
    if not math.isfinite(low) or not math.isfinite(high) or high <= low:
        return []
    counts, edges = np.histogram(ppm, bins=bins, range=(low, high))
    result: List[FluxHistogramBin] = []
    for i in range(len(counts)):
        center = (edges[i] + edges[i + 1]) / 2.0
        result.append(
            FluxHistogramBin(
                bin_center_ppm=round(float(center), 1),
                count=int(counts[i]),
            )
        )
    return result


def build_reproducibility_metadata(
    fits_filename: str,
    fits_sha256: Optional[str],
    apply_quality_mask: bool,
    normalization_method: str,
    detrend_method: str,
    window_length_used: Optional[int],
    polyorder: int,
    sigma_upper: float,
    sigma_lower: float,
    lk_version: str,
) -> ReproducibilityMetadata:
    return ReproducibilityMetadata(
        fits_filename=fits_filename,
        fits_sha256=fits_sha256,
        apply_quality_mask=apply_quality_mask,
        normalization_method=normalization_method,
        normalization_explanation=NORMALIZATION_EXPLANATIONS.get(
            normalization_method, NORMALIZATION_EXPLANATIONS["median"]
        ),
        detrend_method=detrend_method,
        detrend_explanation=DETREND_EXPLANATIONS.get(
            detrend_method, DETREND_EXPLANATIONS["savgol_iterative"]
        ),
        window_length=window_length_used,
        polyorder=polyorder,
        sigma_upper=sigma_upper,
        sigma_lower=sigma_lower,
        software_versions={
            "astropy": astropy.__version__,
            "lightkurve": lk_version,
            "scipy": scipy.__version__,
            "numpy": np.__version__,
        },
    )
