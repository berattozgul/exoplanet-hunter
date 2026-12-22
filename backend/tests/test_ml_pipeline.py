"""Unit & evaluation verification tests for Phase 6 ML feature engineering and saved classifiers."""

import numpy as np
import pandas as pd
import pytest

from app.ml.features import (
    MODEL_FEATURE_NAMES,
    build_single_observation_frame,
    engineer_features,
)
from app.schemas.ml import MlPredictRequest
from app.services.ml_inference import ml_inference_service


def test_feature_engineering_sanitizes_invalid_values_and_infers_radius() -> None:
    df = pd.DataFrame(
        [
            {
                "koi_period": 10.0,
                "koi_duration": 3.0,
                "koi_depth": 1000.0,
                "koi_model_snr": 25.0,
                "koi_impact": 0.2,
                "koi_prad": np.nan,  # should be inferred from depth + srad
                "koi_teq": 750.0,
                "koi_steff": 5700.0,
                "koi_srad": 1.0,
                "koi_slogg": 4.44,
                "koi_kepmag": 11.5,
            },
            {
                "koi_period": -2.0,  # invalid negative
                "koi_duration": 0.0,
                "koi_depth": -50.0,
                "koi_model_snr": np.inf,
                "koi_impact": 99.0,  # out of physical range
                "koi_prad": None,
                "koi_teq": -100.0,
                "koi_steff": None,
                "koi_srad": None,
                "koi_slogg": None,
                "koi_kepmag": None,
            },
        ]
    )

    feats = engineer_features(df)
    assert list(feats.columns) == MODEL_FEATURE_NAMES
    assert feats.loc[0, "log_period"] == pytest.approx(1.0)
    assert feats.loc[0, "duty_cycle"] == pytest.approx((3.0 / 24.0) / 10.0)
    # Inferred radius: sqrt(0.001) * 1.0 * 109.076 ≈ 3.449 R_earth -> log10 ≈ 0.5377
    assert np.isfinite(feats.loc[0, "log_prad"])
    assert feats.loc[0, "log_prad"] == pytest.approx(np.log10(np.sqrt(0.001) * 109.076), rel=1e-3)

    # Row 1 invalid values cleanly become NaN (no infinities)
    assert not np.any(np.isinf(feats.to_numpy(dtype=float)))
    assert pd.isna(feats.loc[1, "log_period"])
    assert pd.isna(feats.loc[1, "koi_impact"])


def test_saved_ml_metrics_verify_zero_leakage_and_all_required_metrics() -> None:
    metrics = ml_inference_service.get_metrics()
    assert metrics.dataset.total_rows > 9000
    assert metrics.dataset.overlapping_host_stars == 0
    assert metrics.dataset.candidate_count > 1000
    assert "koi_score" in metrics.dataset.excluded_leakage_columns
    assert "koi_fpflag_nt" in metrics.dataset.excluded_leakage_columns

    model_ids = {m.model_id for m in metrics.models}
    assert model_ids == {"xgboost", "random_forest", "logistic_regression"}

    for m in metrics.models:
        assert 0.85 <= m.roc_auc <= 1.0
        assert 0.80 <= m.pr_auc <= 1.0
        assert 0.0 <= m.precision <= 1.0
        assert 0.0 <= m.recall <= 1.0
        assert 0.0 <= m.f1_score <= 1.0
        assert 0.0 <= m.accuracy <= 1.0
        cm = m.confusion_matrix
        assert cm.tp + cm.fp + cm.fn + cm.tn == metrics.dataset.test_samples

    assert any("never confirms" in lim.lower() for lim in metrics.limitations)


@pytest.mark.parametrize("model_id", ["xgboost", "random_forest", "logistic_regression"])
def test_saved_models_separate_planet_like_vs_eclipsing_binary_profiles(
    model_id: str,
) -> None:
    planet_like = ml_inference_service.predict_from_features(
        MlPredictRequest(
            model_id=model_id,
            period_days=12.4,
            duration_hrs=3.4,
            depth_ppm=650.0,
            snr=32.0,
            impact=0.2,
            stellar_teff_k=5600.0,
            stellar_radius_rsun=0.98,
            stellar_slogg=4.45,
            magnitude=11.8,
        )
    )
    eb_like = ml_inference_service.predict_from_features(
        MlPredictRequest(
            model_id=model_id,
            period_days=0.42,
            duration_hrs=2.6,
            depth_ppm=95000.0,
            snr=180.0,
            impact=0.96,
            stellar_teff_k=6400.0,
            stellar_radius_rsun=1.4,
            stellar_slogg=4.1,
            magnitude=13.5,
        )
    )

    assert planet_like.planet_candidate_probability + planet_like.false_positive_probability == pytest.approx(1.0, abs=1e-3)
    assert eb_like.planet_candidate_probability + eb_like.false_positive_probability == pytest.approx(1.0, abs=1e-3)
    assert planet_like.planet_candidate_probability > eb_like.planet_candidate_probability
    assert planet_like.planet_candidate_probability > 0.6
    assert eb_like.planet_candidate_probability < 0.25
    assert "does not confirm" in planet_like.scientific_disclaimer.lower()


def test_single_observation_imputation_tracking() -> None:
    X_one, feat_dict = build_single_observation_frame(
        period_days=5.2, duration_hrs=2.4, depth_ppm=900.0, snr=18.0
    )
    assert X_one.shape == (1, len(MODEL_FEATURE_NAMES))
    assert feat_dict["koi_impact"] is None
    assert feat_dict["log_period"] is not None
