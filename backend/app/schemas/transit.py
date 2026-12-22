from datetime import datetime
from typing import List, Optional

from pydantic import BaseModel, Field

from app.schemas.astronomy import FitsHeaderMetadata, MastObservationSummary


class BlsPeriodogramPoint(BaseModel):
    """Single point on the Box Least Squares periodogram."""

    period_days: float
    power: float
    sde: float


class BlsPeakCandidate(BaseModel):
    """Top distinct period peak from the BLS periodogram."""

    rank: int
    period_days: float
    sde: float
    power: float
    duration_hrs: float
    depth_ppm: float
    harmonic_relation: Optional[str] = None


class PhaseFoldedPoint(BaseModel):
    """Single unbinned phase-folded flux observation."""

    phase: float
    flux: float
    model_flux: float


class PhaseBinnedPoint(BaseModel):
    """Binned phase-folded flux average and uncertainty."""

    phase: float
    flux: float
    flux_err: Optional[float] = None
    count: int


class DetectedTransitEvent(BaseModel):
    """Individual periodic transit epoch within the observation window."""

    transit_number: int
    epoch_time: float
    in_transit_points: int
    observed_depth_ppm: Optional[float] = None
    parity: str  # "odd" or "even"


class TransitLightCurvePoint(BaseModel):
    """Detrended time-series point paired with BLS model for transit overlay visualization."""

    time: float
    flux: float
    model_flux: float
    in_transit: bool


class TransitVettingMetrics(BaseModel):
    """Astrophysical vetting metrics distinguishing planet candidates from false positives."""

    sde: float
    transit_snr: float
    transit_count: int
    in_transit_cadences: int
    odd_depth_ppm: Optional[float] = None
    even_depth_ppm: Optional[float] = None
    odd_even_sigma: Optional[float] = None
    secondary_depth_ppm: Optional[float] = None
    secondary_snr: Optional[float] = None
    vetting_status: str  # "Candidate Signal", "Needs Review", "Weak / Noise"
    flags: List[str] = Field(default_factory=list)


class CatalogComparison(BaseModel):
    """Comparison between BLS detection and published NASA Exoplanet Archive parameters."""

    matched: bool
    planet_name: Optional[str] = None
    host_star: Optional[str] = None
    catalog_period_days: Optional[float] = None
    detected_period_days: float
    period_diff_pct: Optional[float] = None
    harmonic_match: Optional[str] = None
    catalog_duration_hrs: Optional[float] = None
    detected_duration_hrs: float
    duration_diff_pct: Optional[float] = None
    catalog_depth_ppm: Optional[float] = None
    detected_depth_ppm: float
    depth_diff_pct: Optional[float] = None
    assessment: str
    notes: str


class TransitDetectionResponse(BaseModel):
    """Complete structured response for GET /api/transits/{target_id}."""

    source: str = "NASA MAST FITS + Astropy BoxLeastSquares"
    target_query: str
    time_unit: str
    fits_metadata: FitsHeaderMetadata
    available_observations: List[MastObservationSummary] = Field(default_factory=list)

    # Search parameters
    min_period_days: float
    max_period_days: float
    sde_threshold: float
    detrend_method: str
    baseline_days: float

    # Primary detection parameters
    detected_period_days: float
    transit_epoch: float
    transit_duration_hrs: float
    transit_depth_ppm: float
    depth_err_ppm: Optional[float] = None

    vetting: TransitVettingMetrics
    catalog_comparison: CatalogComparison
    top_peaks: List[BlsPeakCandidate] = Field(default_factory=list)
    transit_events: List[DetectedTransitEvent] = Field(default_factory=list)
    periodogram: List[BlsPeriodogramPoint] = Field(default_factory=list)
    phase_folded: List[PhaseFoldedPoint] = Field(default_factory=list)
    phase_binned: List[PhaseBinnedPoint] = Field(default_factory=list)
    light_curve_overlay: List[TransitLightCurvePoint] = Field(default_factory=list)
    limitations: List[str] = Field(default_factory=list)
    retrieved_at: datetime
