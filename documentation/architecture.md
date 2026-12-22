# System Architecture — Exoplanet Hunter v1.0.0

## High-Level Data Flow

```mermaid
flowchart LR
    subgraph NASA["Official NASA Data Archives"]
        TAP["NASA Exoplanet Archive\nTAP API (pscomppars & cumulative)"]
        MAST["NASA MAST CAOM &\nSTScI Kepler FITS Archive"]
    end

    subgraph Backend["FastAPI Scientific Backend (backend/)"]
        API["REST API Routes (/api/*)\nhealth, targets, light-curves, transits, ml, analyses"]
        LC["Photometry & Analysis Engine\nAstropy FITS + Lightkurve + SciPy"]
        BLS["Transit Detection Engine\nAstropy BoxLeastSquares"]
        ML["ML Vetting Pipeline\nXGBoost / Random Forest / Logistic Reg."]
        REPO["File Storage Repository\nbackend/data/{storage,repositories,schemas}"]
    end

    subgraph Disk["Zero-Database File Storage"]
        RAW["datasets/raw/\nUnmodified FITS & KOI CSV"]
        PROC["datasets/processed/\nDeduplicated Parquet Tables"]
        REP["reports/analyses/ & exports/\nJSON History & CSV/JSON Exports"]
    end

    subgraph Frontend["React + TypeScript + Plotly UI (frontend/)"]
        UI["Observatory Dashboard\n7 Interactive Pages + Toast Notifications"]
        SVC["Modular Axios Service Layer\nfrontend/src/services/*"]
    end

    TAP --> API
    MAST --> LC
    API --> LC
    LC --> BLS
    BLS --> ML
    API --> REPO
    LC --> RAW
    REPO --> RAW
    REPO --> PROC
    REPO --> REP
    UI <--> SVC
    SVC <--> API
```

## Core Architectural Principles

1. **Clear Separation of Concerns**:
   - `backend/app/api/routes/`: Thin FastAPI route handlers with explicit Pydantic v2 validation and HTTP error mapping (`400`, `404`, `422`, `502`, `503`).
   - `backend/app/services/`: Domain services for NASA TAP queries, MAST/STScI FITS downloads, scientific light curve transformations, Astropy BLS transit detection, and ML inference.
   - `backend/app/ml/`: Reproducible offline training pipeline (`python -m app.ml.train`) sharing the exact same feature engineering module (`features.py`) as online inference to eliminate train/serve skew.
   - `backend/data/`: File-based storage layer (`FileStorageManager`, `AnalysisHistoryRepository`) keeping raw FITS untouched, storing large processed arrays as content-addressed Parquet tables, and keeping JSON history records compact.
2. **Zero External Database Requirement**:
   - Runs cleanly on local disk using FITS, Parquet, CSV, and JSON with atomic writes (`.tmp` + `os.replace`), SHA-256 checksums, and corruption-tolerant history listing.
3. **Scientific Integrity & Reproducibility**:
   - Zero NASA vetting flags used as ML features (`koi_score`, `koi_fpflag_*` strictly excluded).
   - Star-grouped splitting by `kepid` guarantees `0` overlapping host stars between train and test sets.
   - Every light curve and saved analysis records exact parameters, software versions, and FITS SHA-256 checksums.
