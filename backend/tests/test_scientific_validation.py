"""Scientific validation & performance benchmarks against real NASA Kepler FITS and Exoplanet Archive."""

import time

import pytest

from app.services.mast_lightcurve import mast_lightcurve_service
from app.services.ml_inference import ml_inference_service
from app.schemas.ml import MlPredictRequest
from app.services.transit_detection import transit_detection_service

# Real confirmed NASA Kepler exoplanets with cached official Kepler Quarter 1 FITS files
KEPLER_BENCHMARKS = [
    ("HAT-P-7", "KIC 10666592", 2.204735, 6000.0),
    ("Kepler-6", "KIC 10874614", 3.234700, 10814.1),
    ("Kepler-8", "KIC 6922244", 3.522500, 9145.7),
]


@pytest.mark.parametrize(
    "catalog_name,kic_id,expected_period_d,expected_depth_ppm",
    KEPLER_BENCHMARKS,
)
def test_bls_matches_published_nasa_kepler_periods_and_depths(
    catalog_name: str,
    kic_id: str,
    expected_period_d: float,
    expected_depth_ppm: float,
) -> None:
    t0 = time.perf_counter()
    res = transit_detection_service.run_bls_detection(
        target_name=kic_id,
        mission="Kepler",
        catalog_name=catalog_name,
        min_period=1.0,
        max_period=10.0,
    )
    elapsed = time.perf_counter() - t0

    period_err_pct = abs(res.detected_period_days - expected_period_d) / expected_period_d * 100.0
    depth_err_pct = abs(res.transit_depth_ppm - expected_depth_ppm) / expected_depth_ppm * 100.0

    # Scientific accuracy bounds against NASA Exoplanet Archive pscomppars
    assert period_err_pct < 0.25, f"{catalog_name}: period err {period_err_pct:.3f}%"
    assert depth_err_pct < 25.0, f"{catalog_name}: depth err {depth_err_pct:.1f}%"
    assert res.vetting.sde >= 7.0
    assert res.catalog_comparison.matched is True
    assert res.catalog_comparison.assessment == "Strong Period Match"
    # Performance bound on cached FITS + 2,500-period BLS
    assert elapsed < 10.0


def test_reproducibility_of_light_curve_and_bls_pipeline() -> None:
    lc_a = mast_lightcurve_service.fetch_and_process_light_curve(
        target_name="KIC 10666592",
        mission="Kepler",
        observation_index=0,
        normalization_method="median",
        detrend_method="savgol_iterative",
        window_length=101,
    )
    lc_b = mast_lightcurve_service.fetch_and_process_light_curve(
        target_name="KIC 10666592",
        mission="Kepler",
        observation_index=0,
        normalization_method="median",
        detrend_method="savgol_iterative",
        window_length=101,
    )

    assert lc_a.reproducibility.fits_sha256 is not None
    assert lc_a.reproducibility.fits_sha256 == lc_b.reproducibility.fits_sha256
    assert lc_a.quality_report == lc_b.quality_report
    assert len(lc_a.points) == len(lc_b.points)
    assert lc_a.points[0] == lc_b.points[0]
    assert lc_a.points[-1] == lc_b.points[-1]

    bls_a = transit_detection_service.run_bls_detection(
        target_name="KIC 6922244",
        mission="Kepler",
        catalog_name="Kepler-8",
        min_period=1.0,
        max_period=10.0,
    )
    bls_b = transit_detection_service.run_bls_detection(
        target_name="KIC 6922244",
        mission="Kepler",
        catalog_name="Kepler-8",
        min_period=1.0,
        max_period=10.0,
    )
    assert bls_a.detected_period_days == bls_b.detected_period_days
    assert bls_a.transit_depth_ppm == bls_b.transit_depth_ppm
    assert bls_a.vetting.sde == bls_b.vetting.sde


def test_ml_inference_latency_performance() -> None:
    req = MlPredictRequest(
        model_id="xgboost",
        period_days=8.5,
        duration_hrs=2.9,
        depth_ppm=800.0,
        snr=25.0,
        impact=0.3,
        stellar_teff_k=5750.0,
        stellar_radius_rsun=1.0,
    )
    # Warm model load
    ml_inference_service.predict_from_features(req)

    t0 = time.perf_counter()
    for _ in range(10):
        ml_inference_service.predict_from_features(req)
    avg_ms = ((time.perf_counter() - t0) / 10.0) * 1000.0
    assert avg_ms < 150.0, f"ML inference too slow: {avg_ms:.1f} ms"
