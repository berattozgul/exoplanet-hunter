from typing import Optional

from fastapi import APIRouter, HTTPException, Query

from app.schemas.astronomy import TargetDetailResponse, TargetListResponse
from app.services.exceptions import ExternalArchiveError, TargetNotFoundError
from app.services.mast_lightcurve import mast_lightcurve_service
from app.services.nasa_archive import nasa_archive_service, utc_now

router = APIRouter(prefix="/targets", tags=["targets"])


@router.get(
    "",
    response_model=TargetListResponse,
    summary="List real exoplanet targets from NASA Exoplanet Archive",
)
def list_targets(
    search: Optional[str] = Query(
        default=None,
        description="Filter by planet name, host star, or TIC ID (e.g., Kepler-10, TOI-700)",
    ),
    mission: Optional[str] = Query(
        default=None,
        description="Filter by mission (TESS, Kepler, K2, or All)",
    ),
    limit: int = Query(default=25, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
) -> TargetListResponse:
    """Query NASA Exoplanet Archive (pscomppars) for real transiting exoplanet targets."""
    try:
        targets, cached = nasa_archive_service.list_targets(
            search=search,
            mission=mission,
            limit=limit,
            offset=offset,
        )
    except ExternalArchiveError as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from exc

    return TargetListResponse(
        total_returned=len(targets),
        limit=limit,
        offset=offset,
        mission_filter=mission,
        search_query=search,
        cached=cached,
        retrieved_at=utc_now(),
        targets=targets,
    )


@router.get(
    "/{target_id}",
    response_model=TargetDetailResponse,
    summary="Retrieve target metadata and MAST light curve availability",
)
def get_target_detail(
    target_id: str,
    include_mast: bool = Query(
        default=True,
        description="Also query NASA MAST for available light curve observations",
    ),
) -> TargetDetailResponse:
    """Return NASA Exoplanet Archive parameters and available MAST observations for a target."""
    try:
        primary, companions = nasa_archive_service.get_target_detail(target_id)
    except TargetNotFoundError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except ExternalArchiveError as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from exc

    observations = []
    mast_warning: Optional[str] = None
    if include_mast:
        mast_query = primary.tic_id or primary.host_star
        try:
            observations = mast_lightcurve_service.search_observations(
                target_name=mast_query,
                max_items=20,
            )
            if not observations and primary.tic_id and primary.host_star:
                observations = mast_lightcurve_service.search_observations(
                    target_name=primary.host_star,
                    max_items=20,
                )
        except ExternalArchiveError as exc:
            mast_warning = str(exc)

    return TargetDetailResponse(
        query=target_id,
        target=primary,
        companion_planets=companions,
        available_observations=observations,
        mast_lookup_warning=mast_warning,
        retrieved_at=utc_now(),
    )
