from datetime import datetime
from typing import Dict, List, Optional

from pydantic import BaseModel, Field


class TargetSummary(BaseModel):
    """Confirmed exoplanet / host-star summary record from NASA Exoplanet Archive."""

    target_id: str = Field(..., description="Primary identifier (planet name or host star)")
    planet_name: str
    host_star: str
    tic_id: Optional[str] = None
    mission: str
    discovery_facility: Optional[str] = None
    discovery_method: Optional[str] = None
    discovery_year: Optional[int] = None
    orbital_period_days: Optional[float] = None
    transit_duration_hrs: Optional[float] = None
    transit_depth_ppm: Optional[float] = None
    planet_radius_re: Optional[float] = None
    planet_mass_me: Optional[float] = None
    equilibrium_temp_k: Optional[float] = None
    stellar_teff_k: Optional[float] = None
    stellar_radius_rsun: Optional[float] = None
    stellar_mass_msun: Optional[float] = None
    tess_mag: Optional[float] = None
    v_mag: Optional[float] = None
    distance_pc: Optional[float] = None
    ra_deg: Optional[float] = None
    dec_deg: Optional[float] = None


class TargetListResponse(BaseModel):
    """Paginated response for GET /api/targets."""

    source: str = "NASA Exoplanet Archive (pscomppars)"
    total_returned: int
    limit: int
    offset: int
    mission_filter: Optional[str] = None
    search_query: Optional[str] = None
    cached: bool = False
    retrieved_at: datetime
    targets: List[TargetSummary]


class MastObservationSummary(BaseModel):
    """Metadata describing a single available MAST light curve observation."""

    index: int
    mission: str
    author: Optional[str] = None
    year: Optional[int] = None
    exptime_sec: Optional[float] = None
    target_name: Optional[str] = None
    distance_arcsec: Optional[float] = None


class TargetDetailResponse(BaseModel):
    """Detailed target view combining NASA Exoplanet Archive + MAST availability."""

    source: str = "NASA Exoplanet Archive + NASA MAST"
    query: str
    target: TargetSummary
    companion_planets: List[TargetSummary] = Field(default_factory=list)
    available_observations: List[MastObservationSummary] = Field(default_factory=list)
    mast_lookup_warning: Optional[str] = None
    retrieved_at: datetime


class FitsHeaderMetadata(BaseModel):
    """Key astronomical metadata extracted directly via astropy.io.fits."""

    filename: str
    telescope: Optional[str] = None
    instrument: Optional[str] = None
    object_name: Optional[str] = None
    author: Optional[str] = None
    mission: Optional[str] = None
    sector_or_quarter: Optional[str] = None
    tic_id: Optional[str] = None
    kepler_id: Optional[str] = None
    ra_deg: Optional[float] = None
    dec_deg: Optional[float] = None
    magnitude: Optional[float] = None
    time_format: Optional[str] = None
    hdu_count: int = 0
    available_columns: List[str] = Field(default_factory=list)


class LightCurveStats(BaseModel):
    """Photometric pipeline summary and data-quality metrics."""

    raw_cadences: int
    valid_cadences: int
    returned_points: int
    removed_quality_flags: int = 0
    removed_nans: int
    removed_outliers: int
    retention_pct: float = 100.0
    downsampled: bool
    baseline_days: Optional[float] = None
    cadence_seconds: Optional[float] = None
    median_flux: Optional[float] = None
    raw_rms_ppm: Optional[float] = None
    rms_ppm: Optional[float] = None
    flattened: bool
    normalization_method: str = "median"
    detrend_method: str = "savgol_iterative"
    window_length_used: Optional[int] = None
    sigma_clip: Optional[float] = None


class DataQualityReport(BaseModel):
    """Structured data quality accounting for Kepler/TESS FITS observations."""

    total_raw_cadences: int
    quality_flagged_cadences: int
    nan_or_inf_cadences: int
    sigma_clipped_outliers: int
    valid_cadences: int
    retention_pct: float
    large_gap_count: int
    quality_flag_breakdown: Dict[str, int] = Field(default_factory=dict)
    pre_detrend_rms_ppm: Optional[float] = None
    post_detrend_rms_ppm: Optional[float] = None
    noise_reduction_pct: Optional[float] = None


class UnusualVariation(BaseModel):
    """Detected brightness anomaly classified as potential astronomical signal or instrumental noise."""

    id: str
    time: float
    start_time: float
    end_time: float
    duration_hrs: float
    cadence_count: int
    amplitude_ppm: float
    direction: str
    significance_sigma: float
    classification: str
    subtype: str
    rationale: str


class FluxHistogramBin(BaseModel):
    """Single histogram bin of detrended residual flux in ppm."""

    bin_center_ppm: float
    count: int


class ReproducibilityMetadata(BaseModel):
    """Deterministic provenance and scientific transformation record."""

    fits_filename: str
    fits_sha256: Optional[str] = None
    apply_quality_mask: bool
    normalization_method: str
    normalization_explanation: str
    detrend_method: str
    detrend_explanation: str
    window_length: Optional[int] = None
    polyorder: int = 2
    sigma_upper: float
    sigma_lower: float
    software_versions: Dict[str, str] = Field(default_factory=dict)


class LightCurvePoint(BaseModel):
    """Single processed photometric observation point."""

    time: float
    raw_flux: Optional[float] = None
    pdcsap_flux: Optional[float] = None
    trend_flux: Optional[float] = None
    flattened_flux: Optional[float] = None
    flux_error: Optional[float] = None


class LightCurveResponse(BaseModel):
    """Structured light curve response for GET /api/light-curves/{target_id}."""

    source: str = "NASA MAST (Lightkurve + Astropy FITS)"
    target_query: str
    time_unit: str
    flux_unit: str = "Normalized Relative Flux"
    fits_metadata: FitsHeaderMetadata
    stats: LightCurveStats
    quality_report: DataQualityReport
    reproducibility: ReproducibilityMetadata
    unusual_variations: List[UnusualVariation] = Field(default_factory=list)
    flux_histogram: List[FluxHistogramBin] = Field(default_factory=list)
    available_observations: List[MastObservationSummary] = Field(default_factory=list)
    points: List[LightCurvePoint]
    retrieved_at: datetime
