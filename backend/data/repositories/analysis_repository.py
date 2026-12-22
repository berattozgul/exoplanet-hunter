"""File-based repository for saving, retrieving, and exporting historical analyses."""

from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple
import uuid

from pydantic import ValidationError

from app.core.config import PROJECT_ROOT, settings
from data.schemas.storage import (
    AnalysisHistoryResponse,
    AnalysisRecord,
    AnalysisRecordCreate,
    AnalysisSummary,
    StorageStatusResponse,
)
from data.storage.file_store import (
    CorruptedRecordError,
    FileStorageManager,
    InvalidFormatError,
    StorageNotFoundError,
    parquet_is_available,
    slugify,
    validate_analysis_id,
)


def _build_default_title(payload: AnalysisRecordCreate) -> str:
    labels = {
        "light_curve": "Light Curve Analysis",
        "transit_detection": "BLS Transit Detection",
        "ml_prediction": "ML Vetting Prediction",
        "target_metadata": "NASA Target Snapshot",
    }
    prefix = labels.get(payload.analysis_type, "Analysis")
    mission_part = f" ({payload.mission})" if payload.mission else ""
    return f"{prefix} — {payload.target_id}{mission_part}"


def _extract_key_metrics(record: AnalysisRecord) -> Dict[str, Any]:
    """Select up to 5 compact scalar metrics for history table display."""
    out: Dict[str, Any] = {}
    for k, v in record.metrics.items():
        if isinstance(v, (int, float, str, bool)) or v is None:
            out[k] = v
        if len(out) >= 5:
            break
    return out


class AnalysisHistoryRepository:
    """Repository backed strictly by local JSON, Parquet/CSV, and FITS files (zero database)."""

    def __init__(self, storage: FileStorageManager) -> None:
        self.storage = storage

    def _find_record_file(self, analysis_id: str) -> Path:
        validate_analysis_id(analysis_id)
        matches = list(self.storage.analyses_dir.glob(f"*__{analysis_id}.json"))
        if not matches:
            direct = self.storage.analyses_dir / f"{analysis_id}.json"
            if direct.exists():
                return direct
            raise StorageNotFoundError(
                f"Analysis record '{analysis_id}' was not found."
            )
        return matches[0]

    def _refresh_file_refs(self, record: AnalysisRecord) -> AnalysisRecord:
        """Re-verify on-disk existence of referenced FITS and processed files."""
        if record.raw_observation_ref is not None:
            p = self.storage.resolve_stored_path(
                record.raw_observation_ref.relative_path
            )
            record.raw_observation_ref.exists = p.exists()
        if record.processed_data_ref is not None:
            p = self.storage.resolve_stored_path(
                record.processed_data_ref.relative_path
            )
            record.processed_data_ref.exists = p.exists()
        return record

    def save_analysis(self, payload: AnalysisRecordCreate) -> AnalysisRecord:
        now = datetime.now(timezone.utc)
        short_uid = uuid.uuid4().hex[:8]
        analysis_id = f"{payload.analysis_type[:2]}_{now.strftime('%Y%m%d_%H%M%S')}_{short_uid}"

        raw_ref = self.storage.resolve_raw_fits_reference(payload.raw_fits_filename)

        # Store large tabular arrays in datasets/processed/ (Parquet/CSV), NOT inside JSON!
        processed_ref = None
        if payload.processed_points:
            processed_ref = self.storage.save_processed_table(
                target_id=payload.target_id,
                analysis_type=payload.analysis_type,
                rows=payload.processed_points,
                processing_parameters=payload.processing_parameters,
                raw_fits_filename=payload.raw_fits_filename,
            )

        filename = (
            f"{now.strftime('%Y%m%d_%H%M%S')}__{payload.analysis_type}__"
            f"{slugify(payload.target_id)}__{analysis_id}.json"
        )
        dest_path = self.storage.analyses_dir / filename

        record = AnalysisRecord(
            analysis_id=analysis_id,
            created_at=now,
            analysis_type=payload.analysis_type,
            target_id=payload.target_id.strip(),
            mission=payload.mission,
            title=payload.title.strip() if payload.title else _build_default_title(payload),
            processing_parameters=payload.processing_parameters,
            metrics=payload.metrics,
            results=payload.results,
            raw_observation_ref=raw_ref,
            processed_data_ref=processed_ref,
            notes=payload.notes,
            record_file=self.storage.to_relative_path(dest_path),
        )

        self.storage.write_json_atomic(dest_path, record.model_dump(mode="json"))
        return record

    def get_analysis(self, analysis_id: str) -> AnalysisRecord:
        path = self._find_record_file(analysis_id)
        raw = self.storage.read_json_safe(path)
        try:
            record = AnalysisRecord(**raw)
        except ValidationError as exc:
            raise CorruptedRecordError(
                f"Analysis record '{path.name}' failed schema validation: {exc}"
            ) from exc
        record.record_file = self.storage.to_relative_path(path)
        return self._refresh_file_refs(record)

    def list_analyses(
        self,
        analysis_type: Optional[str] = None,
        target_id: Optional[str] = None,
        limit: int = 50,
    ) -> AnalysisHistoryResponse:
        summaries: List[AnalysisSummary] = []
        corrupted: List[str] = []

        files = sorted(
            self.storage.analyses_dir.glob("*.json"),
            key=lambda p: p.stat().st_mtime,
            reverse=True,
        )

        for path in files:
            try:
                raw = self.storage.read_json_safe(path)
                record = AnalysisRecord(**raw)
            except (CorruptedRecordError, ValidationError):
                corrupted.append(path.name)
                continue

            if analysis_type and analysis_type != "all" and record.analysis_type != analysis_type:
                continue
            if target_id and target_id.strip():
                q = target_id.strip().lower()
                if q not in record.target_id.lower() and q not in record.title.lower():
                    continue

            summaries.append(
                AnalysisSummary(
                    analysis_id=record.analysis_id,
                    created_at=record.created_at,
                    analysis_type=record.analysis_type,
                    target_id=record.target_id,
                    mission=record.mission,
                    title=record.title,
                    key_metrics=_extract_key_metrics(record),
                    has_raw_fits=record.raw_observation_ref is not None,
                    has_processed_data=record.processed_data_ref is not None,
                    processed_format=(
                        record.processed_data_ref.format
                        if record.processed_data_ref
                        else None
                    ),
                    record_file=self.storage.to_relative_path(path),
                )
            )
            if len(summaries) >= limit:
                break

        return AnalysisHistoryResponse(
            total=len(summaries),
            corrupted_files_skipped=corrupted,
            analyses=summaries,
        )

    def delete_analysis(self, analysis_id: str) -> bool:
        path = self._find_record_file(analysis_id)
        path.unlink()
        return True

    def export_analysis(
        self, analysis_id: str, export_format: str
    ) -> Tuple[Path, str, str]:
        """Export a single analysis record as JSON or CSV into reports/exports/."""
        fmt = export_format.strip().lower()
        if fmt not in ("json", "csv"):
            raise InvalidFormatError(
                f"Unsupported export format '{export_format}'. Allowed formats: json, csv."
            )

        record = self.get_analysis(analysis_id)
        stem = f"export__{slugify(record.target_id)}__{record.analysis_id}"

        if fmt == "json":
            export_path = self.storage.export_json(
                f"{stem}.json", record.model_dump(mode="json")
            )
            return export_path, "application/json", export_path.name

        # CSV export: if processed tabular measurements exist, export them with metadata columns;
        # otherwise export the flattened analysis metrics & parameters row.
        if (
            record.processed_data_ref is not None
            and record.processed_data_ref.exists
        ):
            df = self.storage.load_processed_table(record.processed_data_ref)
            df.insert(0, "analysis_id", record.analysis_id)
            df.insert(1, "target_id", record.target_id)
            export_path = self.storage.exports_dir / f"{stem}_measurements.csv"
            df.to_csv(export_path, index=False)
            return export_path, "text/csv", export_path.name

        row = {
            "analysis_id": record.analysis_id,
            "created_at": record.created_at.isoformat(),
            "analysis_type": record.analysis_type,
            "target_id": record.target_id,
            "mission": record.mission,
            "title": record.title,
            "raw_fits": (
                record.raw_observation_ref.relative_path
                if record.raw_observation_ref
                else None
            ),
            "processed_data": (
                record.processed_data_ref.relative_path
                if record.processed_data_ref
                else None
            ),
            "metrics": record.metrics,
            "processing_parameters": record.processing_parameters,
        }
        export_path = self.storage.export_csv(f"{stem}.csv", [row])
        return export_path, "text/csv", export_path.name

    def export_history(
        self,
        export_format: str,
        analysis_type: Optional[str] = None,
        target_id: Optional[str] = None,
    ) -> Tuple[Path, str, str]:
        """Export the full filtered analysis history table as CSV or JSON."""
        fmt = export_format.strip().lower()
        if fmt not in ("json", "csv"):
            raise InvalidFormatError(
                f"Unsupported export format '{export_format}'. Allowed formats: json, csv."
            )

        history = self.list_analyses(
            analysis_type=analysis_type, target_id=target_id, limit=500
        )
        ts = datetime.now(timezone.utc).strftime("%Y%m%d_%H%M%S")
        stem = f"analysis_history__{ts}"

        if fmt == "json":
            export_path = self.storage.export_json(
                f"{stem}.json", history.model_dump(mode="json")
            )
            return export_path, "application/json", export_path.name

        rows = [item.model_dump(mode="json") for item in history.analyses]
        export_path = self.storage.export_csv(f"{stem}.csv", rows)
        return export_path, "text/csv", export_path.name

    def get_storage_status(self) -> StorageStatusResponse:
        raw_fits_count = len(list(self.storage.fits_dir.glob("*.fits")))
        raw_csv_count = len(list(self.storage.raw_dir.glob("*.csv")))
        processed_count = len(list(self.storage.processed_dir.glob("*.parquet"))) + len(
            list(self.storage.processed_dir.glob("*.csv"))
        )
        analyses_count = len(list(self.storage.analyses_dir.glob("*.json")))
        exports_count = len(list(self.storage.exports_dir.glob("*.*")))

        return StorageStatusResponse(
            parquet_enabled=parquet_is_available(),
            directories={
                "datasets_raw": self.storage.to_relative_path(self.storage.raw_dir),
                "datasets_raw_fits": self.storage.to_relative_path(self.storage.fits_dir),
                "datasets_processed": self.storage.to_relative_path(self.storage.processed_dir),
                "datasets_samples": self.storage.to_relative_path(self.storage.samples_dir),
                "reports_analyses": self.storage.to_relative_path(self.storage.analyses_dir),
                "reports_exports": self.storage.to_relative_path(self.storage.exports_dir),
            },
            counts={
                "raw_fits_files": raw_fits_count,
                "raw_catalog_csvs": raw_csv_count,
                "processed_tables": processed_count,
                "saved_analyses": analyses_count,
                "exported_files": exports_count,
            },
            total_raw_fits_mb=self.storage.directory_size_mb(self.storage.fits_dir, "*.fits"),
            total_processed_mb=self.storage.directory_size_mb(self.storage.processed_dir),
        )


def build_default_repository() -> AnalysisHistoryRepository:
    storage = FileStorageManager(
        project_root=PROJECT_ROOT,
        raw_dir=Path(settings.datasets_raw_dir),
        fits_dir=Path(settings.fits_cache_dir),
        processed_dir=Path(settings.datasets_processed_dir),
        samples_dir=Path(settings.datasets_samples_dir),
        analyses_dir=Path(settings.reports_analyses_dir),
        exports_dir=Path(settings.reports_exports_dir),
    )
    return AnalysisHistoryRepository(storage)


analysis_repository = build_default_repository()
