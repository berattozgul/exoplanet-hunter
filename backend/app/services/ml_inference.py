"""Inference service loading saved ML pipelines and scoring custom or live BLS observations."""

from datetime import datetime, timezone
import json
from pathlib import Path
from typing import Dict, List, Optional

import joblib

from app.ml.features import build_single_observation_frame
from app.ml.train import ARTIFACTS_DIR
from app.schemas.ml import (
    MlMetricsResponse,
    MlPredictRequest,
    MlPredictResponse,
    TargetMlPredictionResponse,
)
from app.services.exceptions import ExternalArchiveError, TargetNotFoundError
from app.services.nasa_archive import nasa_archive_service
from app.services.transit_detection import transit_detection_service

DISCLAIMER_TEXT = (
    "Scientific Notice: This probability is a machine-learning triage score trained on NASA Kepler KOI "
    "physical observables. It prioritizes candidates for follow-up vetting and does NOT confirm a new exoplanet."
)

MODEL_DISPLAY_NAMES: Dict[str, str] = {
    "xgboost": "XGBoost Classifier",
    "random_forest": "Random Forest Classifier",
    "logistic_regression": "Logistic Regression (Baseline)",
}


class MlNotTrainedError(RuntimeError):
    """Raised when saved model artifacts are not yet available on disk."""


class MlInferenceService:
    """Loads persisted scikit-learn / XGBoost pipelines and produces vetted predictions."""

    def __init__(self, artifacts_dir: Path = ARTIFACTS_DIR) -> None:
        self.artifacts_dir = artifacts_dir
        self._models: Dict[str, object] = {}
        self._metrics_cache: Optional[MlMetricsResponse] = None

    def _metrics_path(self) -> Path:
        return self.artifacts_dir / "metrics_report.json"

    def get_metrics(self) -> MlMetricsResponse:
        if self._metrics_cache is not None:
            return self._metrics_cache
        path = self._metrics_path()
        if not path.exists():
            raise MlNotTrainedError(
                "Trained ML artifacts not found. Run `python -m app.ml.train` from backend/."
            )
        raw = json.loads(path.read_text(encoding="utf-8"))
        self._metrics_cache = MlMetricsResponse(**raw)
        return self._metrics_cache

    def _load_model(self, model_id: str):
        if model_id in self._models:
            return self._models[model_id]
        model_path = self.artifacts_dir / f"{model_id}.joblib"
        if not model_path.exists():
            raise MlNotTrainedError(
                f"Model artifact '{model_path.name}' not found. Run `python -m app.ml.train`."
            )
        model = joblib.load(model_path)
        self._models[model_id] = model
        return model

    def predict_from_features(self, req: MlPredictRequest) -> MlPredictResponse:
        pipeline = self._load_model(req.model_id)
        X_one, feature_dict = build_single_observation_frame(
            period_days=req.period_days,
            duration_hrs=req.duration_hrs,
            depth_ppm=req.depth_ppm,
            snr=req.snr,
            impact=req.impact,
            planet_radius_re=req.planet_radius_re,
            equilibrium_temp_k=req.equilibrium_temp_k,
            stellar_teff_k=req.stellar_teff_k,
            stellar_radius_rsun=req.stellar_radius_rsun,
            stellar_slogg=req.stellar_slogg,
            magnitude=req.magnitude,
        )

        imputed_features = [k for k, v in feature_dict.items() if v is None]
        probs = pipeline.predict_proba(X_one)[0]
        p_planet = round(float(probs[1]), 4)
        p_fp = round(float(probs[0]), 4)

        predicted_label = (
            "Planet-Like Signal (Candidate)" if p_planet >= 0.5 else "Likely False Positive"
        )
        if p_planet >= 0.75:
            priority_tier = "High Vetting Priority"
        elif p_planet >= 0.5:
            priority_tier = "Moderate Vetting Priority"
        elif p_planet >= 0.3:
            priority_tier = "Uncertain / Borderline"
        else:
            priority_tier = "Low Priority (False-Positive Profile)"

        return MlPredictResponse(
            model_id=req.model_id,
            model_name=MODEL_DISPLAY_NAMES.get(req.model_id, req.model_id),
            planet_candidate_probability=p_planet,
            false_positive_probability=p_fp,
            predicted_label=predicted_label,
            priority_tier=priority_tier,
            used_features=feature_dict,
            imputed_features=imputed_features,
            scientific_disclaimer=DISCLAIMER_TEXT,
            predicted_at=datetime.now(timezone.utc),
        )

    def predict_from_target_observation(
        self,
        target_id: str,
        model_id: str = "xgboost",
        mission: Optional[str] = None,
        catalog_name: Optional[str] = None,
        min_period: float = 0.5,
        max_period: float = 12.0,
    ) -> TargetMlPredictionResponse:
        """Run real Astropy BLS on a NASA light curve, extract features, and score with saved ML model."""
        bls_res = transit_detection_service.run_bls_detection(
            target_name=target_id,
            mission=mission,
            min_period=min_period,
            max_period=max_period,
            catalog_name=catalog_name,
        )

        # Enrich with host-star properties from NASA archive if available (never using disposition labels!)
        stellar_teff: Optional[float] = None
        stellar_rad: Optional[float] = None
        teq_k: Optional[float] = None
        mag: Optional[float] = bls_res.fits_metadata.magnitude

        lookup_name = catalog_name or bls_res.catalog_comparison.host_star or target_id
        try:
            primary, _ = nasa_archive_service.get_target_detail(lookup_name)
            stellar_teff = primary.stellar_teff_k
            stellar_rad = primary.stellar_radius_rsun
            teq_k = primary.equilibrium_temp_k
            if mag is None:
                mag = primary.tess_mag or primary.v_mag
        except (TargetNotFoundError, ExternalArchiveError):
            pass

        pred_req = MlPredictRequest(
            model_id=model_id,
            period_days=bls_res.detected_period_days,
            duration_hrs=bls_res.transit_duration_hrs,
            depth_ppm=max(bls_res.transit_depth_ppm, 1.0),
            snr=max(bls_res.vetting.transit_snr, 0.5),
            equilibrium_temp_k=teq_k,
            stellar_teff_k=stellar_teff,
            stellar_radius_rsun=stellar_rad,
            magnitude=mag,
        )
        prediction = self.predict_from_features(pred_req)

        return TargetMlPredictionResponse(
            target_query=bls_res.target_query,
            fits_filename=bls_res.fits_metadata.filename,
            sector_or_quarter=bls_res.fits_metadata.sector_or_quarter,
            bls_period_days=bls_res.detected_period_days,
            bls_duration_hrs=bls_res.transit_duration_hrs,
            bls_depth_ppm=bls_res.transit_depth_ppm,
            bls_sde=bls_res.vetting.sde,
            bls_snr=bls_res.vetting.transit_snr,
            catalog_planet_name=bls_res.catalog_comparison.planet_name,
            catalog_assessment=bls_res.catalog_comparison.assessment,
            prediction=prediction,
        )


ml_inference_service = MlInferenceService()
