# Changelog

## v1.0.0 — Initial Scientific Release (2026-12-22)

### Highlights
- **NASA Data Integration**: Live connection to NASA Exoplanet Archive TAP (`pscomppars` & `cumulative`) and NASA MAST / STScI Kepler & TESS FITS archives.
- **Light Curve Analysis Engine**: `QUALITY` bitmask cleaning, selectable normalization (`median`, `mean`, `ppm`), 3-pass transit-preserving iterative Savitzky-Golay detrending, signal vs. instrumental noise diagnostics, SHA-256 FITS provenance, and interactive Plotly charts.
- **Astropy BLS Transit Detection**: Frequency-uniform Box Least Squares periodograms, phase-folded light curves, odd-even and secondary-eclipse vetting checks, and automated NASA catalog cross-matching (validated to `< 0.05%` period error on `HAT-P-7 b`, `Kepler-6 b`, and `Kepler-8 b`).
- **Zero-Leakage Machine Learning Pipeline**: Star-grouped (`kepid`, `0` overlapping stars) Logistic Regression, Random Forest, and XGBoost classifiers trained on 9,564 NASA Kepler KOIs (`XGBoost ROC-AUC 0.9783`, `PR-AUC 0.9537`) with live BLS-to-ML prediction and explicit scientific disclaimers.
- **Zero-Database File Storage & Exports**: Organized FITS, deduplicated Parquet, JSON history, and CSV/JSON export system (`backend/data/`) with atomic writes and corruption tolerance.
- **Observatory Web Interface**: Matte dark scientific UI (`IBM Plex Sans` + `IBM Plex Mono`), 7 navigable pages, modular Axios services, toast notifications, and 33 automated tests (`26` Pytest + `7` Vitest).
