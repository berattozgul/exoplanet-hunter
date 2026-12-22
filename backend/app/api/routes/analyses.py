from typing import Optional

from fastapi import APIRouter, HTTPException, Query
from fastapi.responses import FileResponse

from data.repositories.analysis_repository import analysis_repository
from data.schemas.storage import (
    AnalysisHistoryResponse,
    AnalysisRecord,
    AnalysisRecordCreate,
    StorageStatusResponse,
)
from data.storage.file_store import (
    CorruptedRecordError,
    InvalidFormatError,
    StorageError,
    StorageNotFoundError,
)

router = APIRouter(prefix="/analyses", tags=["analyses-storage"])


@router.get(
    "/storage/status",
    response_model=StorageStatusResponse,
    summary="Inspect file-based storage directories, counts, and Parquet availability",
)
def get_storage_status() -> StorageStatusResponse:
    return analysis_repository.get_storage_status()


@router.get(
    "/export/history",
    summary="Export the full filtered analysis history as CSV or JSON",
)
def export_analysis_history(
    format: str = Query(
        default="csv",
        description="Export format: csv or json",
    ),
    analysis_type: Optional[str] = Query(default=None),
    target_id: Optional[str] = Query(default=None),
) -> FileResponse:
    try:
        path, media_type, filename = analysis_repository.export_history(
            export_format=format,
            analysis_type=analysis_type,
            target_id=target_id,
        )
    except InvalidFormatError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except StorageError as exc:
        raise HTTPException(status_code=500, detail=str(exc)) from exc

    return FileResponse(path=str(path), media_type=media_type, filename=filename)


@router.get(
    "",
    response_model=AnalysisHistoryResponse,
    summary="List historical saved analysis records from file storage",
)
def list_analyses(
    analysis_type: Optional[str] = Query(
        default=None,
        description="Filter by light_curve, transit_detection, ml_prediction, or target_metadata",
    ),
    target_id: Optional[str] = Query(default=None),
    limit: int = Query(default=50, ge=1, le=200),
) -> AnalysisHistoryResponse:
    return analysis_repository.list_analyses(
        analysis_type=analysis_type,
        target_id=target_id,
        limit=limit,
    )


@router.post(
    "",
    response_model=AnalysisRecord,
    status_code=201,
    summary="Save an analysis result (metadata JSON + optional Parquet processed table)",
)
def save_analysis(payload: AnalysisRecordCreate) -> AnalysisRecord:
    try:
        return analysis_repository.save_analysis(payload)
    except InvalidFormatError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except StorageError as exc:
        raise HTTPException(status_code=500, detail=str(exc)) from exc


@router.get(
    "/{analysis_id}",
    response_model=AnalysisRecord,
    summary="Retrieve a specific historical analysis record and verify its file references",
)
def get_analysis(analysis_id: str) -> AnalysisRecord:
    try:
        return analysis_repository.get_analysis(analysis_id)
    except InvalidFormatError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except StorageNotFoundError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except CorruptedRecordError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc


@router.get(
    "/{analysis_id}/export",
    summary="Export a single saved analysis record as JSON or CSV",
)
def export_single_analysis(
    analysis_id: str,
    format: str = Query(default="json", description="Export format: json or csv"),
) -> FileResponse:
    try:
        path, media_type, filename = analysis_repository.export_analysis(
            analysis_id=analysis_id,
            export_format=format,
        )
    except InvalidFormatError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except StorageNotFoundError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except CorruptedRecordError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    except StorageError as exc:
        raise HTTPException(status_code=500, detail=str(exc)) from exc

    return FileResponse(path=str(path), media_type=media_type, filename=filename)


@router.delete(
    "/{analysis_id}",
    summary="Delete a saved historical analysis JSON record",
)
def delete_analysis(analysis_id: str) -> dict:
    try:
        analysis_repository.delete_analysis(analysis_id)
        return {"deleted": True, "analysis_id": analysis_id}
    except InvalidFormatError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except StorageNotFoundError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
