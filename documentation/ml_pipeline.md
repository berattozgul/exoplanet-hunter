# Machine Learning Vetting Pipeline (Phase 6)

## 1. Labeled Dataset & Ground Truth Separation
- **Source**: Official **NASA Exoplanet Archive — Kepler Objects of Interest (`cumulative`)** catalog (~9,564 Threshold Crossing Events).
- **Label Separation**:
  - `CONFIRMED` → Positive class (`y = 1`)
  - `FALSE POSITIVE` → Negative class (`y = 0`)
  - `CANDIDATE` → **Excluded from supervised ground truth** (unconfirmed candidates are never mixed into training or test labels; they are scored separately as an exploratory triage cohort).

## 2. Leakage Prevention & Star-Grouped Splitting
1. **Feature Leakage Prevention**: NASA disposition/vetting flag columns (`koi_pdisposition`, `koi_score`, `koi_fpflag_nt`, `koi_fpflag_ss`, `koi_fpflag_co`, `koi_fpflag_ec`) are **strictly excluded**. Models rely exclusively on physical transit geometry, signal-to-noise, and host-star parameters measurable from photometry and stellar catalogs.
2. **Target-Level Leakage Prevention**: Multi-planet host stars share identical `kepid` and stellar observables. Splitting uses **`StratifiedGroupKFold` grouped strictly by `kepid`**, guaranteeing **0 overlapping host stars** between training (80%) and held-out test (20%) sets, as well as across inner cross-validation folds.

## 3. Feature Engineering (`app/ml/features.py`)
14 physical & derived features shared identically between training and inference:
- `log_period`, `koi_duration`, `log_depth`, `log_snr`, `duty_cycle = (duration/24)/period`, `approx_radius_ratio = sqrt(depth_ppm / 1e6)`, `depth_per_snr`, `koi_impact`, `log_prad`, `koi_teq`, `koi_steff`, `koi_srad`, `koi_slogg`, `koi_kepmag`.

## 4. Class Imbalance & Model Comparison
Because `FALSE POSITIVE` (~64%) outnumbers `CONFIRMED` (~36%), accuracy alone is insufficient:
- **Imbalance Handling**: `class_weight="balanced"` (Logistic Regression & Random Forest) and `scale_pos_weight = N_neg / N_pos` (XGBoost).
- **Hyperparameter Tuning**: 4-fold `StratifiedGroupKFold` GridSearchCV optimizing **`average_precision` (PR-AUC)**.
- **Evaluation Suite**: **ROC-AUC**, **PR-AUC**, **Precision**, **Recall**, **F1-Score**, **Accuracy**, and **Confusion Matrix**.
- **Saved Artifacts**: `backend/app/ml/artifacts/{logistic_regression,random_forest,xgboost}.joblib` + `metrics_report.json` + `reports/ml_evaluation_report.md`.

## 5. Scientific Limitations
- An ML prediction is a **triage / vetting probability** and **does not confirm a new exoplanet**.
- Physical confirmation requires independent astrophysical validation (radial velocity mass measurement, high-resolution imaging to exclude background blended binaries, or TTV analysis).
- Applying Kepler-trained models to TESS or K2 observations introduces mission domain shift (different pixel size, crowding, and baseline duration).
