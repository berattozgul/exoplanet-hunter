# Exoplanet Hunter (`v1.0.0`)

An end-to-end astronomical photometry, Box Least Squares (BLS) transit detection, and machine-learning candidate vetting platform powered by official **NASA Kepler**, **K2**, and **TESS** datasets.

Built with **FastAPI**, **Astropy**, **Lightkurve**, **Scikit-learn**, **XGBoost**, **React**, **TypeScript**, **Tailwind CSS**, and **Plotly.js** — running completely on reproducible, zero-database file-based storage (**FITS · Parquet · CSV · JSON**).

---

## Table of Contents
1. [Project Overview](#project-overview)
2. [Scientific Background](#scientific-background)
3. [Features](#features)
4. [Architecture](#architecture)
5. [Technology Stack](#technology-stack)
6. [Installation & Environment Setup](#installation--environment-setup)
7. [API Documentation](#api-documentation)
8. [Dataset Sources](#dataset-sources)
9. [Machine Learning Methodology](#machine-learning-methodology)
10. [Results & Scientific Limitations](#results--scientific-limitations)
11. [Data Storage Approach](#data-storage-approach)
12. [Screenshots](#screenshots)
13. [Testing & Deployment](#testing--deployment)
14. [Future Improvements](#future-improvements)

---

## Project Overview

**Exoplanet Hunter** bridges astrophysical time-series analysis and modern web engineering in a single reproducible monorepo:
- Queries real confirmed exoplanets and host-star parameters directly from the **NASA Exoplanet Archive TAP API**.
- Downloads official **Kepler** and **TESS** FITS light curves from **NASA MAST / STScI**, inspects FITS HDU headers via **Astropy**, cleans spacecraft `QUALITY` bitmasks, and applies transit-preserving detrending.
- Runs **`astropy.timeseries.BoxLeastSquares`** to recover orbital periods, durations, transit depths, phase-folded profiles, and odd–even vetting metrics, automatically cross-matched against published NASA catalogs.
- Evaluates transit signals with star-grouped, leakage-free **XGBoost**, **Random Forest**, and **Logistic Regression** classifiers trained on **9,564 NASA Kepler Objects of Interest (KOIs)**.
- Persists historical analyses transparently on disk (FITS + deduplicated Parquet + JSON metadata) with one-click **CSV / JSON exports** and zero external database requirements.

---

## Scientific Background

When an exoplanet crosses the disc of its host star along our line of sight, it blocks a small fraction of starlight proportional to the squared planet-to-star radius ratio:

$$\Delta F \approx \left(\frac{R_p}{R_*}\right)^2$$

Space telescopes such as NASA's **Kepler** (29.4-min long cadence, `BKJD = BJD - 2454833`) and **TESS** (2-min SPOC cadence, `BTJD = BJD - 2457000`) monitor stellar brightness continuously over weeks to years. Detecting planetary transits requires:
1. Removing spacecraft anomalies (`QUALITY != 0` bitmasks: attitude tweaks, cosmic rays, Argabrightening, detector anomalies).
2. Normalizing stellar flux and detrending slow rotational/thermal drift **without shallowing sharp transit dips**.
3. Searching for strictly periodic box-shaped dips via **Box Least Squares** (Kovács, Zucker & Mazeh 2002).
4. Separating genuine planetary candidates from astrophysical false positives (eclipsing binaries, background blends) using vetting diagnostics and supervised machine learning.

---

## Features

- **Observatory Dashboard**: Live FastAPI health telemetry, NASA KOI benchmark overview, file-storage telemetry, and recent analysis history.
- **Exoplanet Explorer**: Live search and mission filtering (`TESS`, `Kepler`, `K2`) against NASA Exoplanet Archive `pscomppars`, Period–Radius scatter plot, and one-click launch into Light Curve or BLS views.
- **Light Curve Analysis**: Real NASA FITS retrieval, `QUALITY` bitmask reporting, selectable normalization (`median`, `mean`, `ppm`), 3-pass iterative transit-masked Savitzky-Golay detrending, signal vs. instrumental artifact classification, residual flux histogram, SHA-256 reproducibility provenance, and interactive **Plotly** zoom/pan/range-slider charts.
- **Transit Detection Engine**: Live **Astropy `BoxLeastSquares`** periodograms, zoomed/full-orbit phase-folded transit fits, periodic transit overlays on time-series flux, odd–even & phase-0.5 secondary-eclipse checks, and automatic NASA Exoplanet Archive cross-matching.
- **Machine Learning Analysis**: Real evaluation metrics (`ROC-AUC`, `PR-AUC`, `Precision`, `Recall`, `F1-Score`, `Accuracy`, Confusion Matrices), multi-model Plotly ROC & Precision–Recall curves, physical feature importances, live BLS-to-ML target scoring, and manual feature simulation.
- **Research Reports & Analysis History**: File-based persistence (`POST/GET/DELETE /api/analyses`), verified FITS & Parquet file references, and single-record or full-history **CSV / JSON** exports.

---

## Architecture

```mermaid
flowchart LR
    subgraph NASA["Official NASA Archives"]
        TAP["NASA Exoplanet Archive\nTAP API (pscomppars & cumulative)"]
        MAST["NASA MAST CAOM &\nSTScI Kepler FITS Archive"]
    end

    subgraph Backend["FastAPI Backend (backend/)"]
        API["REST API (/api/*)"]
        LC["Photometry Engine\nAstropy FITS + Lightkurve + SciPy"]
        BLS["Transit Engine\nAstropy BoxLeastSquares"]
        ML["ML Inference\nXGBoost / RF / LR (.joblib)"]
        REPO["File Repository\nbackend/data/"]
    end

    subgraph Storage["Zero-Database Storage"]
        RAW["datasets/raw/\nOriginal FITS & KOI CSV"]
        PROC["datasets/processed/\nDeduplicated Parquet"]
        REP["reports/analyses/ & exports/\nJSON History & CSV/JSON"]
    end

    subgraph Frontend["React + TypeScript + Plotly UI"]
        UI["7 Observatory Pages + Toasts"]
        SVC["Modular Axios Services"]
    end

    TAP --> API
    MAST --> LC
    API --> LC --> BLS --> ML
    API --> REPO
    LC --> RAW
    REPO --> RAW & PROC & REP
    UI <--> SVC <--> API
```

### Repository Structure
```text
exoplanet-hunter/
├── backend/
│   ├── app/
│   │   ├── api/routes/      # health, targets, light_curves, transits, ml, analyses
│   │   ├── core/            # Pydantic Settings configuration (env-configurable)
│   │   ├── ml/              # Shared features.py, train.py, saved artifacts/
│   │   ├── schemas/         # Pydantic v2 request/response contracts
│   │   ├── services/        # NASA TAP, MAST FITS, analysis, BLS, ML inference
│   │   └── main.py          # FastAPI application factory & CORS
│   ├── data/
│   │   ├── repositories/    # AnalysisHistoryRepository
│   │   ├── schemas/         # Storage & export schemas
│   │   └── storage/         # Atomic JSON, Parquet/CSV, SHA-256 file store
│   ├── tests/               # 26 Pytest unit, API, storage & scientific tests
│   ├── .env.example
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── __tests__/       # 7 Vitest + React Testing Library tests
│   │   ├── components/      # Matte observatory layout, Plotly & Recharts, UI primitives
│   │   ├── hooks/           # Health check & toast hooks
│   │   ├── pages/           # 7 integrated application views
│   │   ├── services/        # Modular Axios clients (targets, lightCurve, transit, ml, analyses)
│   │   └── types/           # TypeScript API contracts
│   ├── .env.example
│   ├── package.json
│   └── vitest.config.ts
├── datasets/
│   ├── raw/                 # Original unmodified NASA FITS & KOI CSV
│   ├── processed/           # Content-addressed deduplicated Parquet tables
│   └── samples/             # Verified Kepler benchmark manifest
├── documentation/           # Technical docs, architecture, deployment & screenshots
├── reports/
│   ├── analyses/            # Persisted JSON analysis metadata records
│   ├── exports/             # Generated CSV & JSON exports
│   ├── ml_evaluation_report.md
│   └── scientific_validation_report.md
├── CHANGELOG.md
├── LICENSE
└── README.md
```

See [documentation/architecture.md](documentation/architecture.md) for full architectural notes.

---

## Technology Stack

- **Backend & Astrophysics**: Python 3.9+, FastAPI, Uvicorn, Pydantic v2, Astropy, Lightkurve, SciPy, NumPy, Pandas, PyArrow
- **Machine Learning**: Scikit-learn, XGBoost, Joblib
- **Frontend & Visualization**: React 19, TypeScript, Vite 6, Tailwind CSS v4, Plotly.js (`plotly.js-dist-min`), Recharts, React Router, Axios, Lucide Icons
- **Testing**: Pytest, HTTPX (`TestClient`), Vitest, React Testing Library, jsdom

---

## Installation & Environment Setup

### Prerequisites
- **Python 3.9+** (3.11+ recommended)
- **Node.js 20+** and **npm 10+**
- **No database server required** (runs completely on local file storage)

### 1. Clone & Configure Environment
```powershell
git clone <your-repo-url> exoplanet-hunter
cd exoplanet-hunter

# Optional: copy environment examples if customizing ports or storage paths
Copy-Item backend\.env.example backend\.env
Copy-Item frontend\.env.example frontend\.env
```

### 2. Backend Setup (FastAPI + ML Models)
```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
pip install -r requirements.txt

# Train & save Logistic Regression, Random Forest, and XGBoost on NASA KOI data
# (generates backend/app/ml/artifacts/*.joblib and reports/ml_evaluation_report.md)
python -m app.ml.train

# Start the FastAPI server
uvicorn app.main:app --reload --port 8000
```
- Interactive Swagger docs: `http://localhost:8000/api/docs`

### 3. Frontend Setup (React + Vite)
```powershell
cd frontend
npm install
npm run dev
```
- Open the observatory UI at `http://localhost:5173` (or the port printed by Vite).

---

## API Documentation

| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/api/health` | Service status, version (`1.0.0`), and UTC timestamp |
| `GET` | `/api/targets` | Query real transiting exoplanets from NASA Exoplanet Archive (`pscomppars`) with `mission`, `search`, `limit`, `offset` |
| `GET` | `/api/targets/{target_id}` | Retrieve host star, companion planets, and available NASA MAST observations |
| `GET` | `/api/light-curves/{target_id}` | Download FITS from MAST/STScI, inspect Astropy headers, clean `QUALITY` flags, normalize (`median`/`mean`/`ppm`), detrend (`savgol_iterative`/`savgol`/`rolling_median`/`none`), and detect brightness variations |
| `GET` | `/api/transits/{target_id}` | Run Astropy `BoxLeastSquares`, return periodogram, phase-folded curve, odd–even vetting metrics, and NASA catalog cross-match |
| `GET` | `/api/ml/metrics` | Retrieve held-out star-grouped evaluation metrics, ROC/PR curves, confusion matrices, and feature importances for all 3 trained models |
| `POST` | `/api/ml/predict` | Score physical transit & stellar observables using `xgboost`, `random_forest`, or `logistic_regression` |
| `GET` | `/api/ml/predict-target/{target_id}` | End-to-end pipeline: NASA FITS → detrending → Astropy BLS → ML triage probability |
| `POST` | `/api/analyses` | Save analysis metadata JSON (`reports/analyses/`) + deduplicated Parquet table (`datasets/processed/`) |
| `GET` | `/api/analyses` | List historical saved analyses with type/target filters and corrupted-file reporting |
| `GET` | `/api/analyses/{analysis_id}` | Retrieve full historical analysis record with verified on-disk FITS/Parquet references |
| `GET` | `/api/analyses/{analysis_id}/export` | Download a saved analysis as `csv` or `json` (`?format=csv\|json`) |
| `GET` | `/api/analyses/export/history` | Export filtered analysis history table as `csv` or `json` |
| `DELETE` | `/api/analyses/{analysis_id}` | Delete a saved historical JSON record |
| `GET` | `/api/analyses/storage/status` | Report file-based storage directory counts, disk usage, and Parquet status |

---

## Dataset Sources

1. **NASA Exoplanet Archive — Planetary Systems Composite Parameters (`pscomppars`)**: Official IVOA TAP endpoint (`https://exoplanetarchive.ipac.caltech.edu/TAP/sync`) used for target catalog browsing and BLS cross-matching.
2. **NASA Exoplanet Archive — Kepler Objects of Interest (`cumulative`)**: Official 9,564-row labeled dataset (`CONFIRMED = 2,748`, `FALSE POSITIVE = 4,839`, `CANDIDATE = 1,977`) used for supervised ML training and candidate cohort scoring.
3. **NASA MAST & STScI Kepler/TESS Archives**: Official FITS time-series photometry (`SAP_FLUX`, `PDCSAP_FLUX`, `QUALITY`, `TIME`) accessed via MAST CAOM (`https://mast.stsci.edu/`) and the STScI Kepler light-curve archive (`https://archive.stsci.edu/missions/kepler/lightcurves/`).

---

## Machine Learning Methodology

Detailed in [documentation/ml_pipeline.md](documentation/ml_pipeline.md) and [reports/ml_evaluation_report.md](reports/ml_evaluation_report.md):
- **Ground Truth Hygiene**: Supervised training uses strictly `CONFIRMED` (`y = 1`) vs. `FALSE POSITIVE` (`y = 0`); unconfirmed `CANDIDATE` targets (`1,977`) are completely excluded from training and test evaluation.
- **Zero Target-Level Leakage**: 80/20 split and inner 4-fold hyperparameter tuning use **`StratifiedGroupKFold` grouped strictly by `kepid` host star**, verified at **`0` overlapping host stars** between train (`6,082`) and test (`1,505`).
- **Zero Feature Leakage**: NASA vetting flags (`koi_pdisposition`, `koi_score`, `koi_fpflag_*`) are excluded. Models train solely on **14 physical and derived observables** (`log_period`, `koi_duration`, `log_depth`, `log_snr`, `duty_cycle`, `approx_radius_ratio`, `depth_per_snr`, `koi_impact`, `log_prad`, `koi_teq`, `koi_steff`, `koi_srad`, `koi_slogg`, `koi_kepmag`).
- **Class Imbalance**: Handled with `class_weight="balanced"` (Logistic Regression, Random Forest) and `scale_pos_weight = 1.743` (XGBoost), tuned on **PR-AUC** (`average_precision`).

---

## Results & Scientific Limitations

### 1. Real Kepler BLS Validation (`Quarter 1`, 33.47-day baseline)
| Target | BLS Period | NASA Catalog | Error | BLS Depth | NASA Depth | SDE | Runtime (Cached) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| **HAT-P-7 b** (`KIC 10666592`) | `2.20429 d` | `2.20474 d` | `-0.02%` | `6,089 ppm` | `6,000 ppm` | `7.43` | `390 ms` |
| **Kepler-6 b** (`KIC 10874614`) | `3.23370 d` | `3.23470 d` | `-0.03%` | `8,952 ppm` | `10,814 ppm` | `7.55` | `360 ms` |
| **Kepler-8 b** (`KIC 6922244`) | `3.52071 d` | `3.52250 d` | `-0.05%` | `7,826 ppm` | `9,146 ppm` | `8.54` | `350 ms` |

### 2. Held-Out Star-Grouped ML Evaluation (`1,505` unseen KOIs, `0` overlapping stars)
| Model | ROC-AUC | PR-AUC | Precision | Recall | F1-Score | Accuracy | TP / FP / FN / TN |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| **XGBoost Classifier** | **0.9783** | **0.9537** | 0.8750 | **0.9360** | **0.9045** | 0.9302 | `497 / 71 / 34 / 903` |
| **Random Forest Classifier** | 0.9737 | 0.9423 | **0.8850** | 0.9134 | 0.8990 | 0.9276 | `485 / 63 / 46 / 911` |
| **Logistic Regression (Baseline)** | 0.9389 | 0.8701 | 0.7637 | 0.8945 | 0.8239 | 0.8651 | `475 / 147 / 56 / 827` |

### Scientific Limitations
- **A machine-learning score never confirms a new exoplanet.** Predictions are statistical triage scores; genuine confirmation requires independent radial-velocity mass constraints, high-resolution imaging, or transit timing variations (TTVs).
- **Single-Quarter Horizon & Harmonics**: Short observation baselines limit sensitivity to long-period orbits ($P > \text{baseline}/2$) and can introduce integer harmonic aliases ($2P, P/2$).
- **BLS Box Approximation**: Ignoring limb darkening and ingress/egress curvature slightly underestimates transit depth for grazing geometries.
- **Cross-Mission Domain Shift**: Applying Kepler-trained classifiers to TESS/K2 targets introduces pixel-scale and crowding differences.

Full validation details: [reports/scientific_validation_report.md](reports/scientific_validation_report.md).

---

## Data Storage Approach

Exoplanet Hunter intentionally operates **without PostgreSQL** or any external database server ([documentation/data_storage.md](documentation/data_storage.md)):
- **Original NASA Observations (`datasets/raw/fits/`)**: Preserved untouched in native FITS format and referenced by relative path + SHA-256 checksum.
- **Processed Time-Series (`datasets/processed/`)**: Stored as content-addressed, deduplicated **Parquet** tables (automatic CSV fallback) — never embedded inside JSON.
- **Analysis History (`reports/analyses/`)**: Compact, atomically written JSON metadata files linking parameters, metrics, and file references; corrupted files are gracefully skipped during listing.
- **Exports (`reports/exports/`)**: Clean downloadable CSV and JSON artifacts.

---

## Screenshots

### Observatory Dashboard
![Observatory Dashboard](documentation/screenshots/dashboard.png)

### Light Curve Analysis (Real Kepler FITS — HAT-P-7)
![Light Curve Analysis](documentation/screenshots/light_curve.png)

### Astropy BLS Transit Detection & NASA Cross-Match
![Transit Detection](documentation/screenshots/transit_detection.png)

### Machine Learning Vetting Diagnostics (Real NASA KOI Classifiers)
![Machine Learning Analysis](documentation/screenshots/ml_analysis.png)

---

## Testing & Deployment

### Automated Test Suites (33 Passing Tests)
```powershell
# Backend unit, API integration, storage & scientific validation (26 tests)
cd backend
.\.venv\Scripts\python.exe -m pytest tests/ -v

# Frontend component & workflow tests (7 tests) + production build
cd frontend
npm test
npm run build
```
- Testing guide: [documentation/testing_and_validation.md](documentation/testing_and_validation.md)
- Production deployment & Nginx guide: [documentation/deployment.md](documentation/deployment.md)

---

## Future Improvements

- **Multi-Quarter / Multi-Sector Stitching**: Combine consecutive Kepler Quarters or TESS Sectors to unlock long-period habitable-zone transit searches.
- **Physical Limb-Darkened Transit Fitting**: Add Mandel–Agol (`batman` / `exoplanet`) MCMC fits to refine impact parameter $b$, $R_p/R_*$, and stellar density directly from light curves.
- **1D-CNN / Deep Waveform Vetting**: Complement tabular XGBoost classifiers with phase-folded global + local view convolutional neural networks (AstroNet-style) and SHAP explainability.
- **Optional PostgreSQL / Multi-User Mode**: Introduce relational storage and authentication only when multi-user collaboration or large-scale survey indexing requires it.

---

## License
Released under the [MIT License](LICENSE).
