# Machine Learning Evaluation Report (Phase 6)

- **Generated (UTC)**: `2026-12-22T14:32:34.655454+00:00`
- **Dataset**: `NASA Exoplanet Archive — Kepler Objects of Interest (cumulative)` (`9,564` total KOIs)
- **Label Breakdown**: `CONFIRMED = 2,748`, `FALSE POSITIVE = 4,839`, `CANDIDATE (held out) = 1,977`
- **Split Strategy**: `StratifiedGroupKFold (80/20 grouped strictly by kepid host star)` (`train = 6,082`, `test = 1,505`)
- **Target-Level Leakage Check**: `0` overlapping `kepid` host stars between train and test (**Zero Leakage Verified**)
- **Class Imbalance Handling**: `class_weight='balanced' (LR/RF) and scale_pos_weight=1.743 (XGBoost); tuned on PR-AUC`

## Model Comparison (Held-Out Star-Grouped Test Set)

| Model | ROC-AUC | PR-AUC | Precision | Recall | F1-Score | Accuracy | CV PR-AUC |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| **XGBoost Classifier** | 0.9783 | 0.9537 | 0.8750 | 0.9360 | 0.9045 | 0.9302 | 0.9574 |
| **Random Forest Classifier** | 0.9737 | 0.9423 | 0.8850 | 0.9134 | 0.8990 | 0.9276 | 0.9502 |
| **Logistic Regression (Baseline)** | 0.9389 | 0.8701 | 0.7637 | 0.8945 | 0.8239 | 0.8651 | 0.8981 |

## Confusion Matrices (Test Set)

| Model | TP | FP | FN | TN |
| --- | ---: | ---: | ---: | ---: |
| XGBoost Classifier | 497 | 71 | 34 | 903 |
| Random Forest Classifier | 485 | 63 | 46 | 911 |
| Logistic Regression (Baseline) | 475 | 147 | 56 | 827 |

## Scientific Limitations & Usage Notice

- A machine learning probability score is a candidate prioritization aid and NEVER confirms a new exoplanet.
- True exoplanet confirmation requires independent follow-up (radial velocity mass constraints, high-resolution speckle/AO imaging, or transit timing variations) to rule out blended eclipsing binaries.
- Models are trained on NASA Kepler KOI cumulative dispositions (CONFIRMED vs. FALSE POSITIVE); TESS or K2 observations may experience domain shift due to different pixel scales and shorter baselines.
- NASA vetting flags (koi_score, koi_fpflag_*) were intentionally excluded to prevent label leakage, so predictions rely solely on physical transit & stellar observables.
- Class imbalance (~36% CONFIRMED vs. ~64% FALSE POSITIVE) makes Accuracy alone misleading; evaluate Precision, Recall, PR-AUC, and ROC-AUC together.
