# File-Based Data Storage & Analysis History Architecture (Phase 7)

## 1. Design Philosophy: Zero-Database Scientific Storage
Exoplanet Hunter runs **completely without PostgreSQL or any external database server**. Astronomical datasets and analysis runs are stored transparently on disk using standard, inspectable scientific formats:

| Format | Role in Platform | Directory |
| --- | --- | --- |
| **FITS (`.fits`)** | Original unmodified NASA Kepler, K2, and TESS observations from MAST/STScI | `datasets/raw/fits/` |
| **Raw Catalog CSV (`.csv`)** | Original NASA Exoplanet Archive KOI training dataset | `datasets/raw/` |
| **Parquet (`.parquet`)** | Cleaned, normalized, detrended photometric time-series tables (content-addressed, deduplicated; automatic `.csv` fallback if PyArrow is absent) | `datasets/processed/` |
| **JSON (`.json`)** | Lightweight structured analysis history records containing timestamps, parameters, metrics, model metadata, and file references (**never** large flux arrays!) | `reports/analyses/` |
| **CSV / JSON Exports** | Downloadable measurement tables and analysis history summaries | `reports/exports/` |

> **Future Database Note**: PostgreSQL is intentionally omitted in Phase 7 to keep local scientific research frictionless and fully reproducible via plain files. A relational database may be added in a future multi-user deployment if authentication, concurrent writes, or complex cross-user querying justify the operational overhead.

---

## 2. Directory Layout

```text
exoplanet-hunter/
├── datasets/
│   ├── raw/
│   │   ├── fits/                    # Unmodified NASA MAST / STScI FITS files
│   │   └── nasa_koi_cumulative.csv  # NASA KOI labeled training snapshot
│   ├── processed/                   # Deduplicated Parquet/CSV cleaned light curves
│   └── samples/                     # Small reproducible target manifests
├── backend/
│   └── data/
│       ├── schemas/                 # Pydantic v2 models (AnalysisRecord, FileReference, StorageStatus)
│       ├── storage/                 # Atomic JSON store, Parquet/CSV store, SHA-256 & safety validation
│       └── repositories/            # AnalysisHistoryRepository (save, list, get, delete, export)
└── reports/
    ├── analyses/                    # Saved structured JSON analysis history records
    ├── exports/                     # Generated CSV and JSON exports
    └── ml_evaluation_report.md      # Reproducible ML evaluation summary
```

---

## 3. Data Integrity, Deduplication & Error Handling
- **Strict Separation**: Original NASA FITS files in `datasets/raw/fits/` are never modified in place. Processed outputs live in `datasets/processed/` and are linked via relative paths and **SHA-256 checksums**.
- **No Bloated JSON**: Light curve flux arrays are written to `datasets/processed/<target>__<type>__<hash>.parquet` and referenced inside JSON via `processed_data_ref`.
- **Content-Addressed Deduplication**: Re-saving an observation processed with identical parameters reuses the existing Parquet file instead of duplicating disk data.
- **Atomic Writes**: All JSON, CSV, and Parquet writes write to a sibling `.tmp` file first and atomically swap via `os.replace`.
- **Fault Tolerance**:
  - Corrupted or malformed JSON files in `reports/analyses/` are gracefully skipped during history listing (and reported in `corrupted_files_skipped`) so one bad file never breaks the dashboard.
  - Direct lookup of a missing ID returns HTTP `404`; invalid IDs or unsupported export formats return HTTP `400`; corrupted records return HTTP `422`.

---

## 4. Environment Configuration
All storage roots can be overridden via environment variables in `backend/.env`:
- `DATASETS_RAW_DIR`
- `FITS_CACHE_DIR`
- `DATASETS_PROCESSED_DIR`
- `DATASETS_SAMPLES_DIR`
- `REPORTS_ANALYSES_DIR`
- `REPORTS_EXPORTS_DIR`

---

## 5. Reproducing Any Historical Analysis
Every JSON record in `reports/analyses/` contains:
1. `created_at` (UTC timestamp) and `schema_version`
2. `raw_observation_ref` (exact NASA FITS filename + SHA-256 checksum)
3. `processing_parameters` (normalization method, detrending method, window length, sigma clip, BLS period grid, ML model ID)
4. `processed_data_ref` (exact Parquet/CSV table path + row count + SHA-256)
5. `metrics` & `results` (scientific outcomes)

To reproduce a run, reload the referenced FITS file with the stored `processing_parameters` via `GET /api/light-curves/{target_id}`, `GET /api/transits/{target_id}`, or `POST /api/ml/predict`.
