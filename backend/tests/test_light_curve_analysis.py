"""Unit tests for light curve normalization, transit-preserving detrending, quality flags, and anomaly detection."""

import numpy as np
import pytest

from app.services.light_curve_analysis import (
    build_flux_histogram,
    detect_unusual_variations,
    detrend_light_curve,
    normalize_flux_array,
    robust_sigma_mad,
    summarize_quality_flags,
)


def _synthetic_stellar_curve_with_transits():
    """Create a deterministic 30-day Kepler-like light curve with drift + 6,000 ppm box transits."""
    time = np.linspace(100.0, 130.0, 1440)  # ~30 min cadence
    period = 3.0
    true_depth = 0.006  # 6,000 ppm
    half_dur = 0.07  # ~3.36 hr full duration

    # Slow stellar rotational drift (~0.4% peak-to-peak)
    drift = 1.0 + 0.002 * np.sin(2 * np.pi * (time - 100.0) / 11.5)
    phase = ((time - 101.2 + 0.5 * period) % period) - 0.5 * period
    in_transit = np.abs(phase) <= half_dur

    rng = np.random.default_rng(42)
    noise = rng.normal(0.0, 0.00012, size=time.size)
    flux = drift - np.where(in_transit, true_depth, 0.0) + noise
    return time, flux, in_transit, true_depth


def test_normalization_methods_and_edge_cases() -> None:
    arr = np.array([1000.0, 1000.0, 1000.0, 994.0, 1000.0])

    norm_med, ref_med = normalize_flux_array(arr, "median")
    assert ref_med == pytest.approx(1000.0)
    assert norm_med is not None
    assert norm_med[0] == pytest.approx(1.0)
    assert norm_med[3] == pytest.approx(0.994)

    norm_mean, ref_mean = normalize_flux_array(arr, "mean")
    assert ref_mean is not None and ref_mean < 1000.0
    assert norm_mean is not None

    norm_ppm, _ = normalize_flux_array(arr, "ppm")
    assert norm_ppm is not None
    assert norm_ppm[0] == pytest.approx(0.0)
    assert norm_ppm[3] == pytest.approx(-6000.0)

    # Edge cases: empty, all-NaN, zero-median
    assert normalize_flux_array(None, "median") == (None, None)
    assert normalize_flux_array(np.array([np.nan, np.nan]), "median") == (None, None)
    assert normalize_flux_array(np.array([0.0, 0.0, 0.0]), "median") == (None, None)


def test_iterative_savgol_preserves_transit_depth_while_removing_drift() -> None:
    time, flux, in_transit, true_depth = _synthetic_stellar_curve_with_transits()
    norm_flux, _ = normalize_flux_array(flux, "median")
    assert norm_flux is not None

    pre_oot_rms = robust_sigma_mad(norm_flux[~in_transit])
    detrended, trend, win_used = detrend_light_curve(
        time, norm_flux, method="savgol_iterative", window_length=101, polyorder=2
    )
    post_oot_rms = robust_sigma_mad(detrended[~in_transit])
    measured_depth = 1.0 - float(np.median(detrended[in_transit]))

    assert win_used == 101
    assert trend.shape == norm_flux.shape
    # Out-of-transit stellar drift must be reduced dramatically (>80% reduction)
    assert post_oot_rms < pre_oot_rms * 0.2
    # Transit depth must be preserved within 8% of true injected 6,000 ppm depth!
    assert measured_depth == pytest.approx(true_depth, rel=0.08)


def test_detrending_modes_and_short_series_edge_case() -> None:
    time = np.linspace(0.0, 5.0, 60)
    flux = 1.0 + 0.002 * np.sin(time)

    det_roll, _, win_roll = detrend_light_curve(time, flux, "rolling_median", 21)
    assert win_roll == 21
    assert robust_sigma_mad(det_roll) < robust_sigma_mad(flux)

    det_none, trend_none, win_none = detrend_light_curve(time, flux, "none", 21)
    assert win_none is None
    assert np.allclose(det_none, flux)
    assert np.allclose(trend_none, 1.0)

    # Short series (<15 points) returns gracefully without crashing
    short_t = np.linspace(0.0, 1.0, 8)
    short_f = np.ones(8)
    d_short, _, w_short = detrend_light_curve(short_t, short_f, "savgol_iterative", 101)
    assert w_short is None
    assert d_short.size == 8


def test_quality_bitmask_summary() -> None:
    # Bit 128 = Cosmic ray in aperture, Bit 8192 = Detector anomaly
    q = np.array([0, 0, 128, 128, 8192, 128 | 8192, 0], dtype=np.int64)
    summary = summarize_quality_flags(q)
    assert summary["Cosmic ray in aperture"] == 3
    assert summary["Detector anomaly"] == 2
    assert summarize_quality_flags(np.zeros(10, dtype=np.int64)) == {}
    assert summarize_quality_flags(None) == {}


def test_distinguishes_astronomical_dip_from_cosmic_ray_and_gap_ramp() -> None:
    time = np.linspace(100.0, 115.0, 750)
    # Introduce a 1.0-day downlink gap at index 500
    time[500:] += 1.0
    rng = np.random.default_rng(7)
    flux = 1.0 + rng.normal(0.0, 0.0001, size=time.size)

    # 1. Coherent multi-cadence astronomical dip (6 cadences deep, far from gap)
    flux[180:186] -= 0.0045
    # 2. Isolated single-cadence cosmic-ray spike
    flux[320] += 0.0030
    # 3. Gap-edge thermal ramp immediately after downlink gap
    flux[500:503] -= 0.0025

    events, gap_count = detect_unusual_variations(
        time, flux, cadence_sec=1765.0, is_ppm=False
    )
    assert gap_count == 1
    assert len(events) >= 3

    by_subtype = {e.subtype: e for e in events}
    assert "Coherent Flux Dip" in by_subtype
    assert by_subtype["Coherent Flux Dip"].classification == "Astronomical Signal Candidate"

    assert "Single-Cadence Spike" in by_subtype
    assert by_subtype["Single-Cadence Spike"].classification == "Instrumental / Noise Artifact"

    assert "Gap-Edge Thermal Ramp" in by_subtype
    assert by_subtype["Gap-Edge Thermal Ramp"].classification == "Instrumental / Noise Artifact"


def test_flux_histogram_edge_cases() -> None:
    rng = np.random.default_rng(0)
    bins = build_flux_histogram(1.0 + rng.normal(0, 0.0002, 400), is_ppm=False, bins=20)
    assert len(bins) == 20
    assert sum(b.count for b in bins) > 350
    assert build_flux_histogram(np.ones(5)) == []
