from typing import Optional

from fastapi import APIRouter, HTTPException, Query

from app.schemas.astronomy import LightCurveResponse
from app.services.exceptions import (
    ExternalArchiveError,
    ObservationUnavailableError,
)
from app.services.mast_lightcurve import mast_lightcurve_service

router = APIRouter(prefix="/light-curves", tags=["light-curves"])


@router.get(
    "/{target_id}",
    response_model=LightCurveResponse,
    summary="Download and process a real MAST FITS light curve",
)
def get_light_curve(
    target_id: str,
    mission: Optional[str] = Query(
        default=None,
        description="Optional mission filter (TESS, Kepler, K2)",
    ),
    author: Optional[str] = Query(
        default=None,
        description="Optional pipeline author (e.g., SPOC, Kepler, K2, QLP)",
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
        description="Specific MAST observation index from available_observations",
    ),
    flatten: bool = Query(
        default=True,
        description="Apply Savitzky-Golay detrending to isolate transit dips",
    ),
    window_length: int = Query(
        default=101,
        ge=5,
        le=1001,
        description="Savitzky-Golay odd window length in cadences",
    ),
    sigma: float = Query(
        default=5.0,
        ge=1.5,
        le=15.0,
        description="Upper sigma-clipping outlier threshold",
    ),
    max_points: int = Query(
        default=1000,
        ge=100,
        le=5000,
        description="Maximum points returned in JSON (downsampled cleanly if exceeded)",
    ),
) -> LightCurveResponse:
    """Download FITS light curve from NASA MAST, inspect via Astropy, and clean via Lightkurve."""
    try:
        return mast_lightcurve_service.fetch_and_process_light_curve(
            target_name=target_id,
            mission=mission,
            author=author,
            sector=sector,
            quarter=quarter,
            observation_index=observation_index,
            flatten=flatten,
            window_length=window_length,
            sigma=sigma,
            max_points=max_points,
        )
    except ObservationUnavailableError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except ExternalArchiveError as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from exc
