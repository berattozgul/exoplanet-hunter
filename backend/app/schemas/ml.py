from datetime import datetime
from typing import Any, Dict, List, Optional

from pydantic import BaseModel, Field


class ConfusionMatrixSchema(BaseModel):
    tp: int
    fp: int
    fn: int
    tn: int


class FeatureImportanceItem(BaseModel):
    feature_key: str
    feature: str
    category: str
    importance: float


class RocPoint(BaseModel):
    fpr: float
    tpr: float
    baseline: float


class PrPoint(BaseModel):
    recall: float
    precision: float


class TrainedModelMetrics(BaseModel):
    model_id: str
    model_name: str
    description: str
    best_params: Dict[str, Any] = Field(default_factory=dict)
    cv_pr_auc: float
    accuracy: float
    precision: float
    recall: float
    f1_score: float
    roc_auc: float
    pr_auc: float
    confusion_matrix: ConfusionMatrixSchema
    feature_importance: List[FeatureImportanceItem] = Field(default_factory=list)
    roc_curve: List[RocPoint] = Field(default_factory=list)
    pr_curve: List[PrPoint] = Field(default_factory=list)


class CandidateScoreSample(BaseModel):
    kepoi_name: str
    kepid: int
    period_days: float
    depth_ppm: float
    snr: Optional[float] = None
    planet_probability: float
    priority_band: str


class CandidateCohortScoring(BaseModel):
    total_candidates_scored: int
    high_priority_ge_0_7: int
    moderate_priority_0_4_to_0_7: int
    low_priority_lt_0_4: int
    sample_predictions: List[CandidateScoreSample] = Field(default_factory=list)


class DatasetSplitSummary(BaseModel):
    source: str
    total_rows: int
    confirmed_count: int
    false_positive_count: int
    candidate_count: int
    labeled_used_for_supervised: int
    train_samples: int
    test_samples: int
    train_unique_stars: int
    test_unique_stars: int
    overlapping_host_stars: int
    positive_class_rate_pct: float
    split_strategy: str
    imbalance_strategy: str
    feature_count: int
    feature_names: List[str] = Field(default_factory=list)
    excluded_leakage_columns: List[str] = Field(default_factory=list)


class MlMetricsResponse(BaseModel):
    trained_at: str
    best_model_id: str
    dataset: DatasetSplitSummary
    models: List[TrainedModelMetrics]
    candidate_cohort_scoring: CandidateCohortScoring
    limitations: List[str]


class MlPredictRequest(BaseModel):
    model_id: str = Field(
        default="xgboost",
        pattern="^(xgboost|random_forest|logistic_regression)$",
    )
    period_days: float = Field(..., gt=0, description="Orbital period in days")
    duration_hrs: float = Field(..., gt=0, description="Transit duration in hours")
    depth_ppm: float = Field(..., gt=0, description="Transit depth in parts-per-million")
    snr: float = Field(..., gt=0, description="Transit signal-to-noise ratio")
    impact: Optional[float] = Field(default=None, ge=0, le=5.0)
    planet_radius_re: Optional[float] = Field(default=None, gt=0)
    equilibrium_temp_k: Optional[float] = Field(default=None, gt=0)
    stellar_teff_k: Optional[float] = Field(default=None, gt=0)
    stellar_radius_rsun: Optional[float] = Field(default=None, gt=0)
    stellar_slogg: Optional[float] = Field(default=None)
    magnitude: Optional[float] = Field(default=None)


class MlPredictResponse(BaseModel):
    model_id: str
    model_name: str
    planet_candidate_probability: float
    false_positive_probability: float
    predicted_label: str
    priority_tier: str
    used_features: Dict[str, Optional[float]]
    imputed_features: List[str] = Field(default_factory=list)
    scientific_disclaimer: str
    predicted_at: datetime


class TargetMlPredictionResponse(BaseModel):
    target_query: str
    fits_filename: str
    sector_or_quarter: Optional[str] = None
    bls_period_days: float
    bls_duration_hrs: float
    bls_depth_ppm: float
    bls_sde: float
    bls_snr: float
    catalog_planet_name: Optional[str] = None
    catalog_assessment: str
    prediction: MlPredictResponse
