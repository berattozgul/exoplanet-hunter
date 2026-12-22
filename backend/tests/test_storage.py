"""Automated test suite for Phase 7 file-based storage, history, exports, and fault tolerance."""

import csv
import json
from pathlib import Path

import pandas as pd
import pytest

from data.repositories.analysis_repository import AnalysisHistoryRepository
from data.schemas.storage import AnalysisRecordCreate
from data.storage.file_store import (
    CorruptedRecordError,
    FileStorageManager,
    InvalidFormatError,
    StorageNotFoundError,
    parquet_is_available,
)


@pytest.fixture()
def repo(tmp_path: Path) -> AnalysisHistoryRepository:
    storage = FileStorageManager(
        project_root=tmp_path,
        raw_dir=tmp_path / "datasets" / "raw",
        fits_dir=tmp_path / "datasets" / "raw" / "fits",
        processed_dir=tmp_path / "datasets" / "processed",
        samples_dir=tmp_path / "datasets" / "samples",
        analyses_dir=tmp_path / "reports" / "analyses",
        exports_dir=tmp_path / "reports" / "exports",
    )
    # Create a realistic raw FITS placeholder file in datasets/raw/fits/
    fits_file = storage.fits_dir / "kplr010666592-2009166043257_llc.fits"
    fits_file.write_bytes(b"SIMPLE  =                    T" + b" " * 2850)
    return AnalysisHistoryRepository(storage)


def test_save_and_retrieve_light_curve_separates_processed_table_from_json(
    repo: AnalysisHistoryRepository,
) -> None:
    points = [
        {
            "time": 131.5 + i * 0.02,
            "raw_flux": 1.0001,
            "pdcsap_flux": 1.0,
            "flattened_flux": 0.9999 if i != 10 else 0.994,
        }
        for i in range(50)
    ]

    saved = repo.save_analysis(
        AnalysisRecordCreate(
            analysis_type="light_curve",
            target_id="KIC 10666592",
            mission="Kepler",
            processing_parameters={
                "normalization_method": "median",
                "detrend_method": "savgol_iterative",
                "window_length": 101,
            },
            metrics={"retention_pct": 94.5, "post_detrend_rms_ppm": 62.4},
            raw_fits_filename="kplr010666592-2009166043257_llc.fits",
            processed_points=points,
        )
    )

    assert saved.analysis_id.startswith("li_")
    assert saved.raw_observation_ref is not None
    assert saved.raw_observation_ref.exists is True
    assert saved.raw_observation_ref.format == "fits"
    assert saved.raw_observation_ref.sha256 is not None

    assert saved.processed_data_ref is not None
    assert saved.processed_data_ref.exists is True
    assert saved.processed_data_ref.row_count == 50
    expected_fmt = "parquet" if parquet_is_available() else "csv"
    assert saved.processed_data_ref.format == expected_fmt

    # Verify the persisted JSON file does NOT embed the large processed_points array
    record_path = repo.storage.resolve_stored_path(saved.record_file or "")
    raw_json = json.loads(record_path.read_text(encoding="utf-8"))
    assert "processed_points" not in raw_json
    assert raw_json["processed_data_ref"]["row_count"] == 50

    # Retrieve back and load the referenced processed table
    loaded = repo.get_analysis(saved.analysis_id)
    assert loaded.target_id == "KIC 10666592"
    assert loaded.metrics["post_detrend_rms_ppm"] == 62.4
    df = repo.storage.load_processed_table(loaded.processed_data_ref)
    assert len(df) == 50
    assert "flattened_flux" in df.columns


def test_processed_table_deduplication_avoids_redundant_files(
    repo: AnalysisHistoryRepository,
) -> None:
    points = [{"time": 1.0, "flattened_flux": 1.0}, {"time": 1.1, "flattened_flux": 0.995}]
    params = {"detrend_method": "savgol_iterative", "window_length": 101}

    rec1 = repo.save_analysis(
        AnalysisRecordCreate(
            analysis_type="transit_detection",
            target_id="HAT-P-7",
            processing_parameters=params,
            metrics={"detected_period_days": 2.2043},
            raw_fits_filename="kplr010666592-2009166043257_llc.fits",
            processed_points=points,
        )
    )
    rec2 = repo.save_analysis(
        AnalysisRecordCreate(
            analysis_type="transit_detection",
            target_id="HAT-P-7",
            processing_parameters=params,
            metrics={"detected_period_days": 2.2043},
            raw_fits_filename="kplr010666592-2009166043257_llc.fits",
            processed_points=points,
        )
    )

    assert rec1.analysis_id != rec2.analysis_id
    assert rec1.processed_data_ref is not None and rec2.processed_data_ref is not None
    # Both JSON records point to the exact same deduplicated Parquet/CSV file
    assert rec1.processed_data_ref.filename == rec2.processed_data_ref.filename
    processed_files = list(repo.storage.processed_dir.glob("*.*"))
    assert len(processed_files) == 1


def test_export_single_analysis_and_history_csv_and_json(
    repo: AnalysisHistoryRepository,
) -> None:
    rec = repo.save_analysis(
        AnalysisRecordCreate(
            analysis_type="ml_prediction",
            target_id="Kepler-8",
            mission="Kepler",
            processing_parameters={"model_id": "xgboost"},
            metrics={"planet_candidate_probability": 0.88, "roc_auc": 0.9783},
            results={"predicted_label": "Planet-Like Signal (Candidate)"},
        )
    )

    json_path, json_mime, _ = repo.export_analysis(rec.analysis_id, "json")
    assert json_path.exists()
    assert json_mime == "application/json"
    exported_obj = json.loads(json_path.read_text(encoding="utf-8"))
    assert exported_obj["analysis_id"] == rec.analysis_id

    csv_path, csv_mime, _ = repo.export_analysis(rec.analysis_id, "csv")
    assert csv_path.exists()
    assert csv_mime == "text/csv"
    with csv_path.open("r", encoding="utf-8") as fh:
        rows = list(csv.DictReader(fh))
    assert len(rows) == 1
    assert rows[0]["target_id"] == "Kepler-8"
    assert rows[0]["metrics.planet_candidate_probability"] == "0.88"

    hist_csv, _, _ = repo.export_history("csv")
    hist_df = pd.read_csv(hist_csv)
    assert len(hist_df) == 1
    assert hist_df.iloc[0]["analysis_id"] == rec.analysis_id

    hist_json, _, _ = repo.export_history("json")
    hist_payload = json.loads(hist_json.read_text(encoding="utf-8"))
    assert hist_payload["total"] == 1


def test_handles_corrupted_files_missing_ids_and_invalid_formats(
    repo: AnalysisHistoryRepository,
) -> None:
    # Save one valid record
    valid = repo.save_analysis(
        AnalysisRecordCreate(
            analysis_type="target_metadata",
            target_id="Kepler-10",
            metrics={"orbital_period_days": 0.8375},
        )
    )

    # Inject a corrupted JSON file and an invalid-schema JSON file
    (repo.storage.analyses_dir / "bad_json__corrupt1.json").write_text(
        "{not valid json!!!", encoding="utf-8"
    )
    (repo.storage.analyses_dir / "bad_schema__invalid1.json").write_text(
        json.dumps({"unexpected_field": 123}), encoding="utf-8"
    )

    # Listing should succeed, return the valid record, and report the 2 corrupted files
    history = repo.list_analyses()
    assert history.total == 1
    assert history.analyses[0].analysis_id == valid.analysis_id
    assert len(history.corrupted_files_skipped) == 2

    # Direct retrieval of corrupted file raises CorruptedRecordError
    with pytest.raises(CorruptedRecordError):
        repo.get_analysis("corrupt1")

    # Missing record raises StorageNotFoundError
    with pytest.raises(StorageNotFoundError):
        repo.get_analysis("nonexistent_id_123")

    # Path traversal or invalid characters raise InvalidFormatError
    with pytest.raises(InvalidFormatError):
        repo.get_analysis("../secret")

    # Unsupported export format raises InvalidFormatError
    with pytest.raises(InvalidFormatError):
        repo.export_analysis(valid.analysis_id, "xml")


def test_delete_and_storage_status_without_database(
    repo: AnalysisHistoryRepository,
) -> None:
    rec = repo.save_analysis(
        AnalysisRecordCreate(
            analysis_type="ml_prediction",
            target_id="TOI-201",
            metrics={"planet_candidate_probability": 0.72},
        )
    )
    status = repo.get_storage_status()
    assert status.counts["saved_analyses"] == 1
    assert status.counts["raw_fits_files"] == 1
    assert "no database" in status.storage_mode.lower()

    assert repo.delete_analysis(rec.analysis_id) is True
    assert repo.list_analyses().total == 0
