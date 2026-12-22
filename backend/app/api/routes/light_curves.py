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
    summary="Download, clean, normalize, detrend, and analyze a real Kepler/TESS FITS light curve",
)
def get_light_curve(
    target_id: str,
    mission: Optional[str] = Query(
        default=None,
        description="Optional mission filter (Kepler, TESS, K2)",
    ),
    author: Optional[str] = Query(
        default=None,
        description="Optional pipeline author (e.g., Kepler, SPOC, K2, QLP)",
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
    apply_quality_mask: bool = Query(
        default=True,
        description="Exclude cadences with non-zero Kepler/TESS QUALITY flags",
    ),
    normalization_method: str = Query(
        default="median",
        pattern="^(median|mean|ppm)$",
        description="Flux normalization method: median, mean, or ppm",
    ),
    detrend_method: str = Query(
        default="savgol_iterative",
        pattern="^(savgol_iterative|savgol|rolling_median|none)$",
        description="Detrending method (savgol_iterative preserves planetary transit dips)",
    ),
    flatten: bool = Query(
        default=True,
        description="Backward-compatible toggle; setting false forces detrend_method=none",
    ),
    window_length: int = Query(
        default=101,
        ge=5,
        le=1001,
        description="Odd window length in cadences for detrending",
    ),
    polyorder: int = Query(
        default=2,
        ge=1,
        le=4,
        description="Polynomial order for Savitzky-Golay detrending",
    ),
    sigma: float = Query(
        default=5.0,
        ge=1.5,
        le=15.0,
        description="Upper sigma-clipping outlier threshold (downward transits are protected)",
    ),
    max_points: int = Query(
        default=1500,
        ge=100,
        le=5000,
        description="Maximum points returned in JSON (downsampled cleanly if exceeded)",
    ),
) -> LightCurveResponse:
    """Download FITS light curve from NASA MAST, inspect via Astropy, and run scientific analysis."""
    effective_detrend = detrend_method if flatten else "none"
    try:
        return mast_lightcurve_service.fetch_and_process_light_curve(
            target_name=target_id,
            mission=mission,
            author=author,
            sector=sector,
            quarter=quarter,
            observation_index=observation_index,
            apply_quality_mask=apply_quality_mask,
            normalization_method=normalization_method,
            detrend_method=effective_detrend,
            window_length=window_length,
            polyorder=polyorder,
            sigma=sigma,
            max_points=max_points,
        )
    except ObservationUnavailableError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except ExternalArchiveError as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from exc
