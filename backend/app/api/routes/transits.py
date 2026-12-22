from typing import Optional

from fastapi import APIRouter, HTTPException, Query

from app.schemas.transit import TransitDetectionResponse
from app.services.exceptions import (
    ExternalArchiveError,
    ObservationUnavailableError,
)
from app.services.transit_detection import transit_detection_service

router = APIRouter(prefix="/transits", tags=["transits"])


@router.get(
    "/{target_id}",
    response_model=TransitDetectionResponse,
    summary="Run Astropy Box Least Squares (BLS) transit detection on a real light curve",
)
def detect_transits(
    target_id: str,
    mission: Optional[str] = Query(
        default=None,
        description="Optional mission filter (Kepler, TESS, K2)",
    ),
    sector: Optional[int] = Query(
        default=None,
        ge=1,
        description="Optional TESS sector number",
    ),
    quarter: Optional[int] = Query(
        default=None,
        ge=0,
        description="Optional Kepler quarter number",
    ),
    observation_index: Optional[int] = Query(
        default=None,
        ge=0,
        description="Specific observation index from available_observations",
    ),
    min_period: float = Query(
        default=0.5,
        ge=0.3,
        le=50.0,
        description="Minimum trial orbital period in days",
    ),
    max_period: float = Query(
        default=15.0,
        ge=1.0,
        le=120.0,
        description="Maximum trial orbital period in days",
    ),
    n_periods: int = Query(
        default=1200,
        ge=300,
        le=4000,
        description="Number of frequency-uniform trial periods in the BLS grid",
    ),
    detrend_method: str = Query(
        default="savgol_iterative",
        pattern="^(savgol_iterative|savgol|rolling_median|none)$",
        description="Detrending method applied before BLS search",
    ),
    window_length: int = Query(
        default=101,
        ge=5,
        le=1001,
        description="Odd detrending window length in cadences",
    ),
    sigma: float = Query(
        default=5.0,
        ge=1.5,
        le=15.0,
        description="Upper sigma-clipping threshold before BLS",
    ),
    sde_threshold: float = Query(
        default=7.0,
        ge=3.0,
        le=20.0,
        description="SDE threshold for flagging candidate transit signals",
    ),
    catalog_name: Optional[str] = Query(
        default=None,
        description="Optional NASA Exoplanet Archive planet/host name for cross-matching (e.g., HAT-P-7, Kepler-6)",
    ),
) -> TransitDetectionResponse:
    """Download real MAST FITS photometry, detrend, run Astropy BLS, and cross-match NASA catalog."""
    try:
        return transit_detection_service.run_bls_detection(
            target_name=target_id,
            mission=mission,
            sector=sector,
            quarter=quarter,
            observation_index=observation_index,
            min_period=min_period,
            max_period=max_period,
            n_periods=n_periods,
            detrend_method=detrend_method,
            window_length=window_length,
            sigma=sigma,
            sde_threshold=sde_threshold,
            catalog_name=catalog_name,
        )
    except ObservationUnavailableError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except ExternalArchiveError as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from exc
