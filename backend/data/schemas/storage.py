from datetime import datetime
from typing import Any, Dict, List, Literal, Optional

from pydantic import BaseModel, Field

AnalysisType = Literal[
    "light_curve",
    "transit_detection",
    "ml_prediction",
    "target_metadata",
]


class FileReference(BaseModel):
    """Reference to an external FITS, Parquet, or CSV file kept outside JSON metadata."""

    relative_path: str
    filename: str
    format: str  # fits | parquet | csv | json
    sha256: Optional[str] = None
    size_bytes: Optional[int] = None
    row_count: Optional[int] = None
    exists: bool = True


class AnalysisRecordCreate(BaseModel):
    """Payload for persisting an astronomical analysis result to file storage."""

    analysis_type: AnalysisType
    target_id: str = Field(..., min_length=1, max_length=120)
    mission: Optional[str] = Field(default=None, max_length=60)
    title: Optional[str] = Field(default=None, max_length=200)
    processing_parameters: Dict[str, Any] = Field(default_factory=dict)
    metrics: Dict[str, Any] = Field(default_factory=dict)
    results: Dict[str, Any] = Field(default_factory=dict)
    raw_fits_filename: Optional[str] = Field(
        default=None,
        description="Filename of original NASA FITS observation stored in datasets/raw/fits/",
    )
    processed_points: Optional[List[Dict[str, Any]]] = Field(
        default=None,
        description="Optional tabular rows written as Parquet/CSV in datasets/processed/ (not embedded in JSON)",
    )
    notes: Optional[str] = Field(default=None, max_length=1000)


class AnalysisRecord(BaseModel):
    """Persisted JSON analysis record stored in reports/analyses/."""

    analysis_id: str
    schema_version: str = "1.0"
    created_at: datetime
    analysis_type: AnalysisType
    target_id: str
    mission: Optional[str] = None
    title: str
    processing_parameters: Dict[str, Any] = Field(default_factory=dict)
    metrics: Dict[str, Any] = Field(default_factory=dict)
    results: Dict[str, Any] = Field(default_factory=dict)
    raw_observation_ref: Optional[FileReference] = None
    processed_data_ref: Optional[FileReference] = None
    notes: Optional[str] = None
    record_file: Optional[str] = None


class AnalysisSummary(BaseModel):
    """Lightweight summary row for historical analysis listings."""

    analysis_id: str
    created_at: datetime
    analysis_type: AnalysisType
    target_id: str
    mission: Optional[str] = None
    title: str
    key_metrics: Dict[str, Any] = Field(default_factory=dict)
    has_raw_fits: bool = False
    has_processed_data: bool = False
    processed_format: Optional[str] = None
    record_file: str


class AnalysisHistoryResponse(BaseModel):
    """Response for GET /api/analyses."""

    total: int
    corrupted_files_skipped: List[str] = Field(default_factory=list)
    analyses: List[AnalysisSummary] = Field(default_factory=list)


class StorageStatusResponse(BaseModel):
    """Overview of file-based storage health and directory contents."""

    storage_mode: str = "file-based (no database required)"
    parquet_enabled: bool
    directories: Dict[str, str]
    counts: Dict[str, int]
    total_raw_fits_mb: float
    total_processed_mb: float
