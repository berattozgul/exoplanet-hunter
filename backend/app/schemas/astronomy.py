from datetime import datetime
from typing import List, Optional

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
    removed_nans: int
    removed_outliers: int
    downsampled: bool
    baseline_days: Optional[float] = None
    cadence_seconds: Optional[float] = None
    median_flux: Optional[float] = None
    rms_ppm: Optional[float] = None
    flattened: bool
    window_length_used: Optional[int] = None
    sigma_clip: Optional[float] = None


class LightCurvePoint(BaseModel):
    """Single processed photometric observation point."""

    time: float
    raw_flux: Optional[float] = None
    pdcsap_flux: Optional[float] = None
    flattened_flux: Optional[float] = None
    flux_error: Optional[float] = None


class LightCurveResponse(BaseModel):
    """Structured light curve response for GET /api/light-curves/{target_id}."""

    source: str = "NASA MAST (Lightkurve + Astropy FITS)"
    target_query: str
    time_unit: str
    fits_metadata: FitsHeaderMetadata
    stats: LightCurveStats
    available_observations: List[MastObservationSummary] = Field(default_factory=list)
    points: List[LightCurvePoint]
    retrieved_at: datetime
