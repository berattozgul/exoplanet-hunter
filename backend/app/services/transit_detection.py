"""Box Least Squares (BLS) transit detection engine powered by Astropy."""

from datetime import datetime, timezone
import math
from typing import List, Optional, Tuple
import warnings

from astropy.timeseries import BoxLeastSquares
import numpy as np

from app.schemas.astronomy import TargetSummary
from app.schemas.transit import (
    BlsPeakCandidate,
    BlsPeriodogramPoint,
    CatalogComparison,
    DetectedTransitEvent,
    PhaseBinnedPoint,
    PhaseFoldedPoint,
    TransitDetectionResponse,
    TransitLightCurvePoint,
    TransitVettingMetrics,
)
from app.services.exceptions import (
    ExternalArchiveError,
    ObservationUnavailableError,
    TargetNotFoundError,
)
from app.services.light_curve_analysis import (
    detrend_light_curve,
    normalize_flux_array,
    robust_sigma_mad,
)
from app.services.mast_lightcurve import (
    _extract_column_array,
    _extract_quality_array,
    _inspect_fits_file,
    mast_lightcurve_service,
)
from app.services.nasa_archive import nasa_archive_service

with warnings.catch_warnings():
    warnings.simplefilter("ignore")
    import lightkurve as lk

STANDARD_LIMITATIONS: List[str] = [
    "Period harmonics (2x, 0.5x) can compete with the true orbital period on short baselines.",
    "Eclipsing binaries and background blended binaries can mimic planetary transit depths.",
    "Single-quarter/sector observations cannot reliably confirm periods exceeding half the baseline.",
    "BLS uses a simplified box model without limb darkening; grazing transits may have underestimated depths.",
]


def _safe_float(value: object, decimals: int = 5) -> Optional[float]:
    if value is None:
        return None
    try:
        if hasattr(value, "value"):
            value = getattr(value, "value")
        num = float(value)
        if not math.isfinite(num):
            return None
        return round(num, decimals)
    except (TypeError, ValueError):
        return None


def _check_harmonic(detected_p: float, ref_p: float, tol: float = 0.035) -> Optional[str]:
    if ref_p <= 0 or detected_p <= 0:
        return None
    ratio = detected_p / ref_p
    for mult, label in (
        (1.0, "1x (Fundamental)"),
        (2.0, "2x Harmonic"),
        (0.5, "0.5x Sub-harmonic"),
        (3.0, "3x Harmonic"),
        (1.0 / 3.0, "1/3x Sub-harmonic"),
    ):
        if abs(ratio - mult) / mult <= tol:
            return label
    return None


def _compare_with_nasa_catalog(
    target_query: str,
    catalog_override: Optional[str],
    fits_tic: Optional[str],
    fits_object: Optional[str],
    detected_period: float,
    detected_duration_hrs: float,
    detected_depth_ppm: float,
) -> CatalogComparison:
    """Cross-match detected BLS signal against NASA Exoplanet Archive (pscomppars)."""
    lookup_candidates: List[str] = []
    for cand in (catalog_override, target_query, fits_tic, fits_object):
        if cand and cand.strip() and cand.strip() not in lookup_candidates:
            lookup_candidates.append(cand.strip())

    # Also attempt KIC -> TIC lookup via MAST if target is a KIC number
    primary: Optional[TargetSummary] = None
    all_planets: List[TargetSummary] = []

    for cand in lookup_candidates:
        try:
            p, comps = nasa_archive_service.get_target_detail(cand)
            primary = p
            all_planets = [p, *comps]
            break
        except (TargetNotFoundError, ExternalArchiveError):
            continue

    if primary is None:
        return CatalogComparison(
            matched=False,
            detected_period_days=round(detected_period, 5),
            detected_duration_hrs=round(detected_duration_hrs, 3),
            detected_depth_ppm=round(detected_depth_ppm, 1),
            assessment="No Catalog Entry Found",
            notes=(
                "No confirmed exoplanet match was found in NASA Exoplanet Archive (pscomppars) "
                "for the queried identifier. Pass a planet/host star name (e.g. HAT-P-7, Kepler-6, Kepler-10) "
                "or catalog_name parameter for direct catalog cross-matching."
            ),
        )

    # Pick the planet in the system whose catalog period is closest (fundamental or harmonic) to detected_period
    best_planet = primary
    best_score = float("inf")
    for pl in all_planets:
        if pl.orbital_period_days and pl.orbital_period_days > 0:
            diff_fund = abs(detected_period - pl.orbital_period_days) / pl.orbital_period_days
            diff_half = abs(detected_period - pl.orbital_period_days * 0.5) / (pl.orbital_period_days * 0.5)
            diff_dbl = abs(detected_period - pl.orbital_period_days * 2.0) / (pl.orbital_period_days * 2.0)
            score = min(diff_fund, diff_half + 0.02, diff_dbl + 0.02)
            if score < best_score:
                best_score = score
                best_planet = pl

    cat_p = best_planet.orbital_period_days
    cat_d = best_planet.transit_duration_hrs
    cat_dep = best_planet.transit_depth_ppm

    p_diff_pct = (
        round(((detected_period - cat_p) / cat_p) * 100.0, 2)
        if cat_p and cat_p > 0
        else None
    )
    d_diff_pct = (
        round(((detected_duration_hrs - cat_d) / cat_d) * 100.0, 2)
        if cat_d and cat_d > 0
        else None
    )
    dep_diff_pct = (
        round(((detected_depth_ppm - cat_dep) / cat_dep) * 100.0, 2)
        if cat_dep and cat_dep > 0
        else None
    )

    harmonic = _check_harmonic(detected_period, cat_p) if cat_p else None

    if harmonic == "1x (Fundamental)":
        assessment = "Strong Period Match"
        notes = (
            f"BLS fundamental period ({detected_period:.4f} d) matches published NASA Exoplanet Archive "
            f"value for {best_planet.planet_name} ({cat_p:.4f} d, Δ = {p_diff_pct:+.2f}%)."
        )
    elif harmonic is not None:
        assessment = f"Harmonic Match ({harmonic})"
        notes = (
            f"BLS locked onto the {harmonic} of {best_planet.planet_name} "
            f"(detected {detected_period:.4f} d vs. catalog {cat_p:.4f} d). "
            "Adjusting the min/max period bounds or analyzing a longer quarter resolves harmonic aliases."
        )
    else:
        assessment = "Unmatched / Possible False Peak"
        notes = (
            f"Detected peak ({detected_period:.4f} d) does not match {best_planet.planet_name} "
            f"(catalog P = {cat_p:.4f} d). For shallow transits or short quarters, stellar noise or "
            "data gaps can dominate the BLS periodogram."
            if cat_p
            else f"Catalog period unavailable for {best_planet.planet_name}."
        )

    return CatalogComparison(
        matched=True,
        planet_name=best_planet.planet_name,
        host_star=best_planet.host_star,
        catalog_period_days=_safe_float(cat_p, 5),
        detected_period_days=round(detected_period, 5),
        period_diff_pct=p_diff_pct,
        harmonic_match=harmonic,
        catalog_duration_hrs=_safe_float(cat_d, 3),
        detected_duration_hrs=round(detected_duration_hrs, 3),
        duration_diff_pct=d_diff_pct,
        catalog_depth_ppm=_safe_float(cat_dep, 1),
        detected_depth_ppm=round(detected_depth_ppm, 1),
        depth_diff_pct=dep_diff_pct,
        assessment=assessment,
        notes=notes,
    )


class TransitDetectionService:
    """Runs Astropy BoxLeastSquares on cleaned real Kepler/TESS light curves."""

    def run_bls_detection(
        self,
        target_name: str,
        mission: Optional[str] = None,
        sector: Optional[int] = None,
        quarter: Optional[int] = None,
        observation_index: Optional[int] = None,
        min_period: float = 0.5,
        max_period: float = 15.0,
        n_periods: int = 1200,
        detrend_method: str = "savgol_iterative",
        window_length: int = 101,
        sigma: float = 5.0,
        sde_threshold: float = 7.0,
        catalog_name: Optional[str] = None,
    ) -> TransitDetectionResponse:
        # Step 1: Retrieve real FITS observation from NASA MAST / STScI Kepler archive
        rows, resolved_label = mast_lightcurve_service._query_mast_caom(
            target_name=target_name,
            mission=mission,
            sector=sector,
            quarter=quarter,
        )
        if not rows:
            raise ObservationUnavailableError(
                f"No downloadable MAST light curve observations found for target '{target_name}'."
            )

        observations = mast_lightcurve_service._rows_to_summaries(rows, max_items=25)

        # For BLS periodicity, prefer a full science quarter (Q1+ >= 30 days) when observation_index isn't pinned
        if observation_index is None:
            chosen_idx = 0
            for idx, row in enumerate(rows):
                if str(row.get("obs_collection", "")).upper() == "KEPLER":
                    if int(row.get("quarter_index", 0)) >= 1:
                        chosen_idx = idx
                        break
        else:
            chosen_idx = observation_index
            if chosen_idx < 0 or chosen_idx >= len(rows):
                raise ObservationUnavailableError(
                    f"Requested observation_index={chosen_idx} is out of range (0..{len(rows) - 1})."
                )

        fits_path = mast_lightcurve_service._download_fits(str(rows[chosen_idx]["dataURL"]))
        fits_metadata = _inspect_fits_file(fits_path)

        try:
            lc = lk.read(str(fits_path))
        except Exception as exc:  # noqa: BLE001
            raise ObservationUnavailableError(
                f"Lightkurve could not parse FITS file '{fits_metadata.filename}': {exc}"
            ) from exc

        # Step 2: Clean QUALITY flags, NaNs, normalize, and apply transit-preserving detrending
        time_arr = np.asarray(lc.time.value, dtype=float)
        pdcsap_arr = _extract_column_array(lc, ["pdcsap_flux", "flux"])
        sap_arr = _extract_column_array(lc, ["sap_flux"])
        err_arr = _extract_column_array(lc, ["pdcsap_flux_err", "flux_err", "sap_flux_err"])
        quality_arr = _extract_quality_array(lc)

        primary_flux = pdcsap_arr if pdcsap_arr is not None else sap_arr
        if primary_flux is None:
            raise ObservationUnavailableError(
                f"FITS file '{fits_metadata.filename}' contains no usable flux column."
            )

        quality_ok = (
            (quality_arr == 0)
            if (quality_arr is not None and quality_arr.size == time_arr.size)
            else np.ones(time_arr.size, dtype=bool)
        )
        valid_mask = quality_ok & np.isfinite(time_arr) & np.isfinite(primary_flux)
        if int(np.sum(valid_mask)) < 30:
            raise ObservationUnavailableError(
                f"Insufficient valid cadences ({int(np.sum(valid_mask))}) to run BLS transit detection."
            )

        valid_time = time_arr[valid_mask]
        norm_flux, ref_flux = normalize_flux_array(primary_flux[valid_mask], "median")
        assert norm_flux is not None and ref_flux is not None

        norm_err: Optional[np.ndarray] = None
        if err_arr is not None and math.isfinite(ref_flux) and ref_flux != 0.0:
            raw_e = err_arr[valid_mask] / abs(ref_flux)
            med_e = float(np.nanmedian(raw_e[np.isfinite(raw_e)])) if np.any(np.isfinite(raw_e)) else 0.001
            norm_err = np.where(np.isfinite(raw_e) & (raw_e > 0), raw_e, med_e)

        # Asymmetric clipping: clip upward cosmic rays (> +sigma), preserve deep transits (> 0.5 flux)
        med_f = float(np.nanmedian(norm_flux))
        sig_f = robust_sigma_mad(norm_flux)
        if sig_f > 0 and sigma > 0:
            keep = (norm_flux - med_f <= sigma * sig_f) & (norm_flux >= 0.5)
        else:
            keep = np.ones_like(norm_flux, dtype=bool)

        clean_time = valid_time[keep]
        clean_flux = norm_flux[keep]
        clean_err = norm_err[keep] if norm_err is not None else None

        # Sort chronologically (required by Astropy BLS)
        order = np.argsort(clean_time)
        clean_time = clean_time[order]
        clean_flux = clean_flux[order]
        if clean_err is not None:
            clean_err = clean_err[order]

        detrended_flux, _, _ = detrend_light_curve(
            time_arr=clean_time,
            norm_flux=clean_flux,
            method=detrend_method,
            window_length=window_length,
            polyorder=2,
            is_ppm=False,
        )

        baseline_days = float(clean_time[-1] - clean_time[0])
        if baseline_days < 1.0:
            raise ObservationUnavailableError(
                f"Observation baseline ({baseline_days:.2f} d) is too short for periodic BLS search."
            )

        # Step 3: Build frequency-uniform period grid and physical duration grid
        effective_min_p = max(0.3, float(min_period))
        effective_max_p = min(float(max_period), max(baseline_days * 0.65, effective_min_p + 0.5))
        if effective_max_p <= effective_min_p:
            effective_max_p = effective_min_p + 1.0

        # Frequency-uniform sampling dense enough to resolve narrow Kepler transit peaks
        freq_min = 1.0 / effective_max_p
        freq_max = 1.0 / effective_min_p
        n_grid = max(2500, min(int(n_periods) * 2, 6000))
        periods = np.sort(1.0 / np.linspace(freq_min, freq_max, n_grid))

        # Duration grid strictly below 0.35 * min_period (0.7 hr to ~6.5 hr typical planetary transits)
        max_dur = min(0.28, effective_min_p * 0.32)
        min_dur = min(0.025, max_dur * 0.35)
        durations = np.linspace(min_dur, max_dur, 12)

        # Step 4: Execute Astropy BoxLeastSquares
        bls = BoxLeastSquares(clean_time, detrended_flux, dy=clean_err)
        result = bls.power(periods, durations, objective="snr")

        raw_power = np.asarray(result.power, dtype=float)
        raw_power = np.where(np.isfinite(raw_power), raw_power, 0.0)
        med_p = float(np.median(raw_power))
        std_p = float(np.std(raw_power))
        sde_arr = (raw_power - med_p) / std_p if std_p > 0 else np.zeros_like(raw_power)

        best_idx = int(np.argmax(raw_power))
        best_period = float(result.period[best_idx])
        best_duration_days = float(result.duration[best_idx])
        best_duration_hrs = best_duration_days * 24.0
        best_t0 = float(result.transit_time[best_idx])
        best_depth = max(0.0, float(result.depth[best_idx]))
        best_depth_ppm = best_depth * 1_000_000.0
        best_sde = float(sde_arr[best_idx])

        # Step 5: Compute official Astropy BLS statistics & vetting diagnostics
        stats = bls.compute_stats(best_period, best_duration_days, best_t0)
        depth_val, depth_err_val = stats["depth"]
        if math.isfinite(float(depth_val)) and float(depth_val) > 0:
            best_depth = float(depth_val)
            best_depth_ppm = best_depth * 1_000_000.0
        depth_err_ppm = (
            round(float(depth_err_val) * 1_000_000.0, 2)
            if math.isfinite(float(depth_err_val)) and float(depth_err_val) > 0
            else None
        )

        # Empirical + Astropy SNR
        depth_odd_val, depth_odd_err = stats["depth_odd"]
        depth_even_val, depth_even_err = stats["depth_even"]
        odd_depth_ppm = _safe_float(float(depth_odd_val) * 1_000_000.0, 1)
        even_depth_ppm = _safe_float(float(depth_even_val) * 1_000_000.0, 1)

        odd_even_sigma: Optional[float] = None
        if (
            math.isfinite(float(depth_odd_val))
            and math.isfinite(float(depth_even_val))
            and math.isfinite(float(depth_odd_err))
            and math.isfinite(float(depth_even_err))
        ):
            comb_err = math.hypot(float(depth_odd_err), float(depth_even_err))
            if comb_err > 0:
                odd_even_sigma = round(
                    abs(float(depth_odd_val) - float(depth_even_val)) / comb_err, 2
                )

        # Secondary eclipse check at phase 0.5
        sec_val, sec_err = stats["depth_phased"]
        secondary_depth_ppm = _safe_float(float(sec_val) * 1_000_000.0, 1)
        secondary_snr = (
            round(abs(float(sec_val)) / float(sec_err), 2)
            if math.isfinite(float(sec_val)) and math.isfinite(float(sec_err)) and float(sec_err) > 0
            else None
        )

        in_transit_mask = bls.transit_mask(clean_time, best_period, best_duration_days, best_t0)
        in_transit_cadences = int(np.sum(in_transit_mask))
        oot_flux = detrended_flux[~in_transit_mask]
        oot_sigma = robust_sigma_mad(oot_flux)

        if depth_err_ppm and depth_err_ppm > 0:
            transit_snr = round(best_depth_ppm / depth_err_ppm, 2)
        elif oot_sigma > 0 and in_transit_cadences > 0:
            transit_snr = round((best_depth * math.sqrt(in_transit_cadences)) / oot_sigma, 2)
        else:
            transit_snr = round(float(raw_power[best_idx]), 2)

        # Individual transit events across observation baseline
        transit_times = np.asarray(stats["transit_times"], dtype=float)
        per_transit_counts = np.asarray(stats["per_transit_count"], dtype=int)
        transit_events: List[DetectedTransitEvent] = []
        valid_transit_count = 0
        for idx_t, (t_mid, cnt) in enumerate(zip(transit_times, per_transit_counts)):
            if int(cnt) <= 0:
                continue
            valid_transit_count += 1
            local_mask = np.abs(clean_time - t_mid) <= (best_duration_days * 0.5)
            obs_dep = None
            if np.any(local_mask):
                obs_dep = round(float((1.0 - np.nanmedian(detrended_flux[local_mask])) * 1_000_000.0), 1)
            transit_events.append(
                DetectedTransitEvent(
                    transit_number=valid_transit_count,
                    epoch_time=round(float(t_mid), 5),
                    in_transit_points=int(cnt),
                    observed_depth_ppm=obs_dep,
                    parity="odd" if (idx_t % 2 == 0) else "even",
                )
            )

        # Vetting status & astrophysical warning flags
        vetting_flags: List[str] = []
        if best_sde < sde_threshold:
            vetting_flags.append(f"SDE ({best_sde:.1f}) below threshold ({sde_threshold:.1f})")
        if valid_transit_count < 2:
            vetting_flags.append("Fewer than 2 transits observed in this baseline")
        if odd_even_sigma is not None and odd_even_sigma > 3.5:
            vetting_flags.append(
                f"Odd-even depth discrepancy ({odd_even_sigma:.1f}σ) — check for eclipsing binary"
            )
        if secondary_snr is not None and secondary_snr > 5.0 and secondary_depth_ppm and secondary_depth_ppm > 300:
            vetting_flags.append(
                f"Noticeable phase-0.5 dip ({secondary_depth_ppm:.0f} ppm) — possible secondary eclipse"
            )
        if best_depth_ppm > 35_000:
            vetting_flags.append(
                f"Very deep transit ({best_depth_ppm:.0f} ppm > 3.5%) — likely stellar companion"
            )

        if best_sde >= sde_threshold and valid_transit_count >= 2 and not any(
            "eclipsing" in f.lower() or "companion" in f.lower() for f in vetting_flags
        ):
            vetting_status = "Candidate Signal"
        elif best_sde >= max(5.0, sde_threshold * 0.7):
            vetting_status = "Needs Review"
        else:
            vetting_status = "Weak / Noise"

        vetting = TransitVettingMetrics(
            sde=round(best_sde, 2),
            transit_snr=transit_snr,
            transit_count=valid_transit_count,
            in_transit_cadences=in_transit_cadences,
            odd_depth_ppm=odd_depth_ppm,
            even_depth_ppm=even_depth_ppm,
            odd_even_sigma=odd_even_sigma,
            secondary_depth_ppm=secondary_depth_ppm,
            secondary_snr=secondary_snr,
            vetting_status=vetting_status,
            flags=vetting_flags,
        )

        # Step 6: Extract top 5 distinct periodogram peaks
        top_peaks: List[BlsPeakCandidate] = []
        sorted_indices = np.argsort(raw_power)[::-1]
        for idx_p in sorted_indices:
            p_val = float(result.period[idx_p])
            if any(abs(p_val - pk.period_days) / pk.period_days < 0.03 for pk in top_peaks):
                continue
            rank = len(top_peaks) + 1
            harm = None if rank == 1 else _check_harmonic(p_val, best_period)
            top_peaks.append(
                BlsPeakCandidate(
                    rank=rank,
                    period_days=round(p_val, 5),
                    sde=round(float(sde_arr[idx_p]), 2),
                    power=round(float(raw_power[idx_p]), 3),
                    duration_hrs=round(float(result.duration[idx_p]) * 24.0, 2),
                    depth_ppm=round(max(0.0, float(result.depth[idx_p])) * 1_000_000.0, 1),
                    harmonic_relation=harm,
                )
            )
            if len(top_peaks) >= 5:
                break

        # Step 7: Build downsampled periodogram for Plotly (always preserving top peak indices!)
        max_pgram_pts = 450
        if periods.size > max_pgram_pts:
            base_idx = np.linspace(0, periods.size - 1, max_pgram_pts, dtype=int)
            peak_indices = [
                int(np.argmin(np.abs(periods - pk.period_days))) for pk in top_peaks
            ]
            pgram_idx = np.unique(np.concatenate([base_idx, np.array(peak_indices, dtype=int)]))
        else:
            pgram_idx = np.arange(periods.size, dtype=int)

        periodogram_pts = [
            BlsPeriodogramPoint(
                period_days=round(float(periods[i]), 5),
                power=round(float(raw_power[i]), 3),
                sde=round(float(sde_arr[i]), 2),
            )
            for i in pgram_idx
        ]

        # Step 8: Generate Phase-Folded Light Curve + Binned Curve + Astropy BLS Box Model
        model_flux = np.asarray(
            bls.model(clean_time, best_period, best_duration_days, best_t0), dtype=float
        )
        phase = ((clean_time - best_t0 + 0.5 * best_period) % best_period) / best_period - 0.5
        phase_order = np.argsort(phase)
        p_sorted = phase[phase_order]
        f_sorted = detrended_flux[phase_order]
        m_sorted = model_flux[phase_order]

        # Focus phase window around transit if duration is narrow, while showing context
        max_fold_pts = 750
        if p_sorted.size > max_fold_pts:
            in_tr = np.abs(p_sorted) <= max(0.08, (best_duration_days / best_period) * 2.5)
            in_idx = np.where(in_tr)[0]
            out_idx = np.where(~in_tr)[0]
            keep_in = (
                in_idx[np.linspace(0, in_idx.size - 1, min(in_idx.size, 420), dtype=int)]
                if in_idx.size > 0
                else np.array([], dtype=int)
            )
            keep_out = (
                out_idx[np.linspace(0, out_idx.size - 1, min(out_idx.size, 330), dtype=int)]
                if out_idx.size > 0
                else np.array([], dtype=int)
            )
            fold_idx = np.sort(np.unique(np.concatenate([keep_in, keep_out])))
        else:
            fold_idx = np.arange(p_sorted.size, dtype=int)

        phase_folded = [
            PhaseFoldedPoint(
                phase=round(float(p_sorted[i]), 5),
                flux=round(float(f_sorted[i]), 6),
                model_flux=round(float(m_sorted[i]), 6),
            )
            for i in fold_idx
        ]

        # Phase-binned average curve (60 bins across [-0.5, 0.5])
        bin_edges = np.linspace(-0.5, 0.5, 61)
        phase_binned: List[PhaseBinnedPoint] = []
        for b_i in range(len(bin_edges) - 1):
            in_bin = (p_sorted >= bin_edges[b_i]) & (p_sorted < bin_edges[b_i + 1])
            cnt = int(np.sum(in_bin))
            if cnt == 0:
                continue
            vals = f_sorted[in_bin]
            mean_v = float(np.nanmedian(vals))
            err_v = (
                float(np.nanstd(vals) / math.sqrt(cnt))
                if cnt > 1
                else None
            )
            phase_binned.append(
                PhaseBinnedPoint(
                    phase=round(float((bin_edges[b_i] + bin_edges[b_i + 1]) * 0.5), 4),
                    flux=round(mean_v, 6),
                    flux_err=round(err_v, 6) if err_v is not None and math.isfinite(err_v) else None,
                    count=cnt,
                )
            )

        # Step 9: Time-series overlay (preserve in-transit points!)
        max_lc_pts = 1100
        if clean_time.size > max_lc_pts:
            tr_idx = np.where(in_transit_mask)[0]
            bg_idx = np.where(~in_transit_mask)[0]
            keep_tr = (
                tr_idx[np.linspace(0, tr_idx.size - 1, min(tr_idx.size, 400), dtype=int)]
                if tr_idx.size > 0
                else np.array([], dtype=int)
            )
            keep_bg = (
                bg_idx[np.linspace(0, bg_idx.size - 1, min(bg_idx.size, 700), dtype=int)]
                if bg_idx.size > 0
                else np.array([], dtype=int)
            )
            lc_idx = np.sort(np.unique(np.concatenate([keep_tr, keep_bg])))
        else:
            lc_idx = np.arange(clean_time.size, dtype=int)

        light_curve_overlay = [
            TransitLightCurvePoint(
                time=round(float(clean_time[i]), 5),
                flux=round(float(detrended_flux[i]), 6),
                model_flux=round(float(model_flux[i]), 6),
                in_transit=bool(in_transit_mask[i]),
            )
            for i in lc_idx
        ]

        # Step 10: Cross-match with NASA Exoplanet Archive
        catalog_comparison = _compare_with_nasa_catalog(
            target_query=resolved_label,
            catalog_override=catalog_name,
            fits_tic=fits_metadata.tic_id,
            fits_object=fits_metadata.object_name,
            detected_period=best_period,
            detected_duration_hrs=best_duration_hrs,
            detected_depth_ppm=best_depth_ppm,
        )

        return TransitDetectionResponse(
            target_query=resolved_label,
            time_unit=fits_metadata.time_format or "BKJD / BTJD",
            fits_metadata=fits_metadata,
            available_observations=observations,
            min_period_days=round(effective_min_p, 3),
            max_period_days=round(effective_max_p, 3),
            sde_threshold=round(sde_threshold, 2),
            detrend_method=detrend_method,
            baseline_days=round(baseline_days, 3),
            detected_period_days=round(best_period, 5),
            transit_epoch=round(best_t0, 5),
            transit_duration_hrs=round(best_duration_hrs, 3),
            transit_depth_ppm=round(best_depth_ppm, 1),
            depth_err_ppm=depth_err_ppm,
            vetting=vetting,
            catalog_comparison=catalog_comparison,
            top_peaks=top_peaks,
            transit_events=transit_events[:30],
            periodogram=periodogram_pts,
            phase_folded=phase_folded,
            phase_binned=phase_binned,
            light_curve_overlay=light_curve_overlay,
            limitations=STANDARD_LIMITATIONS,
            retrieved_at=datetime.now(timezone.utc),
        )


transit_detection_service = TransitDetectionService()
