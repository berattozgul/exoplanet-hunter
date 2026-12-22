"""API integration tests using FastAPI TestClient across health, targets, light curves, BLS, ML, and storage."""

from pathlib import Path

from fastapi.testclient import TestClient
import pytest

from app.api.routes import analyses as analyses_route
from app.main import app
from data.repositories.analysis_repository import AnalysisHistoryRepository
from data.storage.file_store import FileStorageManager

client = TestClient(app)


@pytest.fixture()
def isolated_storage(tmp_path: Path, monkeypatch: pytest.MonkeyPatch):
    storage = FileStorageManager(
        project_root=tmp_path,
        raw_dir=tmp_path / "datasets" / "raw",
        fits_dir=tmp_path / "datasets" / "raw" / "fits",
        processed_dir=tmp_path / "datasets" / "processed",
        samples_dir=tmp_path / "datasets" / "samples",
        analyses_dir=tmp_path / "reports" / "analyses",
        exports_dir=tmp_path / "reports" / "exports",
    )
    (storage.fits_dir / "sample_test.fits").write_bytes(b"SIMPLE  =                    T" + b" " * 2850)
    test_repo = AnalysisHistoryRepository(storage)
    monkeypatch.setattr(analyses_route, "analysis_repository", test_repo)
    return test_repo


def test_health_endpoint() -> None:
    res = client.get("/api/health")
    assert res.status_code == 200
    body = res.json()
    assert body["status"] == "ok"
    assert "version" in body


def test_ml_metrics_and_predict_endpoints() -> None:
    res = client.get("/api/ml/metrics")
    assert res.status_code == 200
    body = res.json()
    assert body["dataset"]["overlapping_host_stars"] == 0
    assert len(body["models"]) == 3

    pred = client.post(
        "/api/ml/predict",
        json={
            "model_id": "xgboost",
            "period_days": 11.2,
            "duration_hrs": 3.1,
            "depth_ppm": 700.0,
            "snr": 28.0,
            "impact": 0.25,
            "stellar_teff_k": 5700.0,
            "stellar_radius_rsun": 1.0,
        },
    )
    assert pred.status_code == 200
    p_body = pred.json()
    assert 0.0 <= p_body["planet_candidate_probability"] <= 1.0
    assert "does not confirm" in p_body["scientific_disclaimer"].lower()

    # Invalid negative period -> FastAPI 422 validation error
    bad = client.post(
        "/api/ml/predict",
        json={
            "model_id": "xgboost",
            "period_days": -5.0,
            "duration_hrs": 3.0,
            "depth_ppm": 700.0,
            "snr": 20.0,
        },
    )
    assert bad.status_code == 422


def test_light_curve_and_bls_validation_and_404_handling() -> None:
    # Invalid normalization_method -> 422
    bad_norm = client.get(
        "/api/light-curves/KIC%2010666592",
        params={"normalization_method": "invalid_mode"},
    )
    assert bad_norm.status_code == 422

    # Invalid detrend_method -> 422
    bad_det = client.get(
        "/api/transits/KIC%2010666592",
        params={"detrend_method": "nonexistent_algo"},
    )
    assert bad_det.status_code == 422

    # Non-existent target -> 404
    missing_lc = client.get("/api/light-curves/NON_EXISTENT_STAR_XYZ_99999")
    assert missing_lc.status_code == 404


def test_analyses_crud_and_export_endpoints(
    isolated_storage: AnalysisHistoryRepository,
) -> None:
    status_res = client.get("/api/analyses/storage/status")
    assert status_res.status_code == 200
    assert "no database" in status_res.json()["storage_mode"].lower()

    create_res = client.post(
        "/api/analyses",
        json={
            "analysis_type": "light_curve",
            "target_id": "KIC 10666592",
            "mission": "Kepler",
            "processing_parameters": {"normalization_method": "median"},
            "metrics": {"post_detrend_rms_ppm": 65.2},
            "raw_fits_filename": "sample_test.fits",
            "processed_points": [
                {"time": 131.5, "flattened_flux": 1.0001},
                {"time": 131.52, "flattened_flux": 0.994},
            ],
        },
    )
    assert create_res.status_code == 201
    created = create_res.json()
    aid = created["analysis_id"]
    assert created["raw_observation_ref"]["exists"] is True
    assert created["processed_data_ref"]["row_count"] == 2

    list_res = client.get("/api/analyses")
    assert list_res.status_code == 200
    assert list_res.json()["total"] == 1

    get_res = client.get(f"/api/analyses/{aid}")
    assert get_res.status_code == 200
    assert get_res.json()["target_id"] == "KIC 10666592"

    csv_res = client.get(f"/api/analyses/{aid}/export", params={"format": "csv"})
    assert csv_res.status_code == 200
    assert "flattened_flux" in csv_res.text

    json_res = client.get(f"/api/analyses/{aid}/export", params={"format": "json"})
    assert json_res.status_code == 200
    assert json_res.json()["analysis_id"] == aid

    bad_fmt = client.get(f"/api/analyses/{aid}/export", params={"format": "xml"})
    assert bad_fmt.status_code == 400

    bad_id = client.get("/api/analyses/bad$id")
    assert bad_id.status_code == 400

    del_res = client.delete(f"/api/analyses/{aid}")
    assert del_res.status_code == 200
    assert client.get(f"/api/analyses/{aid}").status_code == 404
