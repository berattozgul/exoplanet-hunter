# Testing & Validation Guide (Phase 9)

## 1. Running Automated Tests

### Backend (`pytest`)
From the `backend/` directory:
```powershell
.\.venv\Scripts\python.exe -m pytest tests/ -v
```

| Test Module | Coverage |
| --- | --- |
| `backend/tests/test_light_curve_analysis.py` | Median/mean/ppm normalization, empty/NaN edge cases, transit-preserving iterative Savitzky-Golay depth verification, `QUALITY` bitmask decoding, astronomical dip vs. cosmic-ray & gap-ramp classification, flux histogram edge cases |
| `backend/tests/test_ml_pipeline.py` | Physical feature engineering, negative/Inf/NaN sanitization, radius inference, zero host-star overlap verification (`overlapping_host_stars == 0`), metric bounds across all 3 saved classifiers, planet-like vs. eclipsing-binary separation, disclaimer enforcement |
| `backend/tests/test_api_integration.py` | FastAPI `TestClient` integration tests across `/api/health`, `/api/ml/*`, `/api/light-curves/*`, `/api/transits/*`, `/api/analyses/*` (CRUD, CSV/JSON exports, 400/404/422 error handling) |
| `backend/tests/test_scientific_validation.py` | Real NASA Kepler Quarter 1 FITS validation (`HAT-P-7 b`, `Kepler-6 b`, `Kepler-8 b`) against NASA Exoplanet Archive periods/depths, byte-level reproducibility checks, and latency benchmarks |
| `backend/tests/test_storage.py` | File-based FITS/Parquet/CSV/JSON storage, JSON array separation, content-addressed Parquet deduplication, CSV/JSON exports, corrupted JSON resilience, path-traversal protection, and zero-database verification |

### Frontend (`Vitest` + React Testing Library)
From the `frontend/` directory:
```powershell
npm test
npm run build
```

| Test Module | Coverage |
| --- | --- |
| `frontend/src/__tests__/components.test.tsx` | `SearchInput` typing/clearing, `DataTable` filtering/row selection/error retry, `LoadingState` & `ErrorState` accessible roles, `ToastProvider` display & dismissal |
| `frontend/src/__tests__/workflow.test.tsx` | `extractApiErrorMessage` (FastAPI `detail`, timeout, generic errors), `ResearchReportsPage` error-to-retry recovery, and verified FITS/Parquet provenance rendering |

## 2. Reproducing Scientific Validation
1. Ensure the cached Kepler FITS files exist in `datasets/raw/fits/` (automatically downloaded from NASA STScI archive on first run if absent).
2. Run `pytest tests/test_scientific_validation.py -v`.
3. Inspect the generated validation summary in [scientific_validation_report.md](../reports/scientific_validation_report.md) and ML evaluation metrics in [ml_evaluation_report.md](../reports/ml_evaluation_report.md).
