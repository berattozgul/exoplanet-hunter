from typing import Optional

from fastapi import APIRouter, HTTPException, Query

from app.schemas.ml import (
    MlMetricsResponse,
    MlPredictRequest,
    MlPredictResponse,
    TargetMlPredictionResponse,
)
from app.services.exceptions import (
    ExternalArchiveError,
    ObservationUnavailableError,
)
from app.services.ml_inference import MlNotTrainedError, ml_inference_service

router = APIRouter(prefix="/ml", tags=["machine-learning"])


@router.get(
    "/metrics",
    response_model=MlMetricsResponse,
    summary="Retrieve real evaluation metrics for trained exoplanet vetting classifiers",
)
def get_ml_metrics() -> MlMetricsResponse:
    """Return held-out star-grouped test metrics, ROC/PR curves, confusion matrices, and feature importances."""
    try:
        return ml_inference_service.get_metrics()
    except MlNotTrainedError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc


@router.post(
    "/predict",
    response_model=MlPredictResponse,
    summary="Generate an exoplanet vetting score from transit and stellar features",
)
def predict_from_features(payload: MlPredictRequest) -> MlPredictResponse:
    """Run saved Logistic Regression, Random Forest, or XGBoost classifier on supplied observables."""
    try:
        return ml_inference_service.predict_from_features(payload)
    except MlNotTrainedError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc


@router.get(
    "/predict-target/{target_id}",
    response_model=TargetMlPredictionResponse,
    summary="Run BLS transit detection on a real MAST light curve and score it with a trained ML model",
)
def predict_from_target(
    target_id: str,
    model_id: str = Query(
        default="xgboost",
        pattern="^(xgboost|random_forest|logistic_regression)$",
    ),
    mission: Optional[str] = Query(default=None),
    catalog_name: Optional[str] = Query(default=None),
    min_period: float = Query(default=0.5, ge=0.3, le=50.0),
    max_period: float = Query(default=12.0, ge=1.0, le=120.0),
) -> TargetMlPredictionResponse:
    """End-to-end live pipeline: NASA FITS -> detrending -> Astropy BLS -> trained ML vetting score."""
    try:
        return ml_inference_service.predict_from_target_observation(
            target_id=target_id,
            model_id=model_id,
            mission=mission,
            catalog_name=catalog_name,
            min_period=min_period,
            max_period=max_period,
        )
    except MlNotTrainedError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    except ObservationUnavailableError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except ExternalArchiveError as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from exc
