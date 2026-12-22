"""Reproducible training, tuning, and evaluation pipeline on NASA Kepler KOI (cumulative) data."""

from datetime import datetime, timezone
import json
from pathlib import Path
from typing import Any, Dict, List, Tuple

import joblib
import numpy as np
import pandas as pd
import requests
from sklearn.ensemble import RandomForestClassifier
from sklearn.impute import SimpleImputer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import (
    accuracy_score,
    average_precision_score,
    confusion_matrix,
    f1_score,
    precision_recall_curve,
    precision_score,
    recall_score,
    roc_auc_score,
    roc_curve,
)
from sklearn.model_selection import GridSearchCV, StratifiedGroupKFold
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler
from xgboost import XGBClassifier

from app.core.config import PROJECT_ROOT, settings
from app.ml.features import (
    FEATURE_METADATA,
    MODEL_FEATURE_NAMES,
    RAW_KOI_COLUMNS,
    engineer_features,
)

ARTIFACTS_DIR = Path(__file__).resolve().parent / "artifacts"
DATASET_PATH = Path(settings.datasets_raw_dir) / "nasa_koi_cumulative.csv"
REPORT_MD_PATH = PROJECT_ROOT / "reports" / "ml_evaluation_report.md"

KOI_SELECT_COLUMNS = ",".join(["kepid", "kepoi_name", "koi_disposition", *RAW_KOI_COLUMNS])

SCIENTIFIC_LIMITATIONS: List[str] = [
    "A machine learning probability score is a candidate prioritization aid and NEVER confirms a new exoplanet.",
    "True exoplanet confirmation requires independent follow-up (radial velocity mass constraints, high-resolution speckle/AO imaging, or transit timing variations) to rule out blended eclipsing binaries.",
    "Models are trained on NASA Kepler KOI cumulative dispositions (CONFIRMED vs. FALSE POSITIVE); TESS or K2 observations may experience domain shift due to different pixel scales and shorter baselines.",
    "NASA vetting flags (koi_score, koi_fpflag_*) were intentionally excluded to prevent label leakage, so predictions rely solely on physical transit & stellar observables.",
    "Class imbalance (~36% CONFIRMED vs. ~64% FALSE POSITIVE) makes Accuracy alone misleading; evaluate Precision, Recall, PR-AUC, and ROC-AUC together.",
]


def fetch_or_load_koi_dataset(force_refresh: bool = False) -> pd.DataFrame:
    """Download the official NASA Kepler Objects of Interest (cumulative) table via TAP."""
    DATASET_PATH.parent.mkdir(parents=True, exist_ok=True)
    if DATASET_PATH.exists() and not force_refresh:
        return pd.read_csv(DATASET_PATH)

    adql = f"SELECT {KOI_SELECT_COLUMNS} FROM cumulative"
    response = requests.post(
        settings.nasa_tap_url,
        data={"query": adql, "format": "csv"},
        timeout=60,
        headers={"User-Agent": "ExoplanetHunter/0.3 (NASA KOI ML Trainer)"},
    )
    response.raise_for_status()
    DATASET_PATH.write_text(response.text, encoding="utf-8")
    return pd.read_csv(DATASET_PATH)


def _downsample_curve(
    x_arr: np.ndarray, y_arr: np.ndarray, max_points: int = 45
) -> List[Tuple[float, float]]:
    if x_arr.size <= max_points:
        indices = np.arange(x_arr.size)
    else:
        indices = np.unique(np.linspace(0, x_arr.size - 1, max_points, dtype=int))
    return [(round(float(x_arr[i]), 4), round(float(y_arr[i]), 4)) for i in indices]


def _extract_feature_importance(model_id: str, fitted_pipeline: Pipeline) -> List[Dict[str, Any]]:
    clf = fitted_pipeline.named_steps["classifier"]
    if model_id == "logistic_regression":
        raw_imp = np.abs(clf.coef_[0])
    else:
        raw_imp = np.asarray(clf.feature_importances_, dtype=float)

    total = float(np.sum(raw_imp))
    norm_imp = raw_imp / total if total > 0 else np.zeros_like(raw_imp)

    items: List[Dict[str, Any]] = []
    for fname, imp in zip(MODEL_FEATURE_NAMES, norm_imp):
        label, category = FEATURE_METADATA[fname]
        items.append(
            {
                "feature_key": fname,
                "feature": label,
                "category": category,
                "importance": round(float(imp), 4),
            }
        )
    items.sort(key=lambda x: x["importance"], reverse=True)
    return items


def _evaluate_model(
    model_id: str,
    model_name: str,
    description: str,
    pipeline: Pipeline,
    best_params: Dict[str, Any],
    cv_pr_auc: float,
    X_test: pd.DataFrame,
    y_test: np.ndarray,
) -> Dict[str, Any]:
    y_prob = pipeline.predict_proba(X_test)[:, 1]
    y_pred = (y_prob >= 0.5).astype(int)

    tn, fp, fn, tp = confusion_matrix(y_test, y_pred).ravel()
    fpr, tpr, _ = roc_curve(y_test, y_prob)
    prec_curve, rec_curve, _ = precision_recall_curve(y_test, y_prob)

    roc_pts = [
        {"fpr": x, "tpr": y, "baseline": x} for x, y in _downsample_curve(fpr, tpr, 45)
    ]
    pr_pts = [
        {"recall": r, "precision": p}
        for r, p in _downsample_curve(rec_curve[::-1], prec_curve[::-1], 45)
    ]

    return {
        "model_id": model_id,
        "model_name": model_name,
        "description": description,
        "best_params": best_params,
        "cv_pr_auc": round(float(cv_pr_auc), 4),
        "accuracy": round(float(accuracy_score(y_test, y_pred)), 4),
        "precision": round(float(precision_score(y_test, y_pred, zero_division=0)), 4),
        "recall": round(float(recall_score(y_test, y_pred, zero_division=0)), 4),
        "f1_score": round(float(f1_score(y_test, y_pred, zero_division=0)), 4),
        "roc_auc": round(float(roc_auc_score(y_test, y_prob)), 4),
        "pr_auc": round(float(average_precision_score(y_test, y_prob)), 4),
        "confusion_matrix": {
            "tp": int(tp),
            "fp": int(fp),
            "fn": int(fn),
            "tn": int(tn),
        },
        "feature_importance": _extract_feature_importance(model_id, pipeline),
        "roc_curve": roc_pts,
        "pr_curve": pr_pts,
    }


def _write_markdown_report(report: Dict[str, Any]) -> None:
    REPORT_MD_PATH.parent.mkdir(parents=True, exist_ok=True)
    ds = report["dataset"]
    lines = [
        "# Machine Learning Evaluation Report (Phase 6)",
        "",
        f"- **Generated (UTC)**: `{report['trained_at']}`",
        f"- **Dataset**: `{ds['source']}` (`{ds['total_rows']:,}` total KOIs)",
        f"- **Label Breakdown**: `CONFIRMED = {ds['confirmed_count']:,}`, `FALSE POSITIVE = {ds['false_positive_count']:,}`, `CANDIDATE (held out) = {ds['candidate_count']:,}`",
        f"- **Split Strategy**: `{ds['split_strategy']}` (`train = {ds['train_samples']:,}`, `test = {ds['test_samples']:,}`)",
        f"- **Target-Level Leakage Check**: `{ds['overlapping_host_stars']}` overlapping `kepid` host stars between train and test (**Zero Leakage Verified**)",
        f"- **Class Imbalance Handling**: `{ds['imbalance_strategy']}`",
        "",
        "## Model Comparison (Held-Out Star-Grouped Test Set)",
        "",
        "| Model | ROC-AUC | PR-AUC | Precision | Recall | F1-Score | Accuracy | CV PR-AUC |",
        "| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |",
    ]
    for m in report["models"]:
        lines.append(
            f"| **{m['model_name']}** | {m['roc_auc']:.4f} | {m['pr_auc']:.4f} | "
            f"{m['precision']:.4f} | {m['recall']:.4f} | {m['f1_score']:.4f} | "
            f"{m['accuracy']:.4f} | {m['cv_pr_auc']:.4f} |"
        )

    lines.extend(
        [
            "",
            "## Confusion Matrices (Test Set)",
            "",
            "| Model | TP | FP | FN | TN |",
            "| --- | ---: | ---: | ---: | ---: |",
        ]
    )
    for m in report["models"]:
        cm = m["confusion_matrix"]
        lines.append(
            f"| {m['model_name']} | {cm['tp']} | {cm['fp']} | {cm['fn']} | {cm['tn']} |"
        )

    lines.extend(
        [
            "",
            "## Scientific Limitations & Usage Notice",
            "",
        ]
    )
    for lim in report["limitations"]:
        lines.append(f"- {lim}")

    REPORT_MD_PATH.write_text("\n".join(lines) + "\n", encoding="utf-8")


def train_and_save_all_models(force_refresh_data: bool = False) -> Dict[str, Any]:
    """Execute full star-grouped ML training, tuning, evaluation, and artifact export."""
    ARTIFACTS_DIR.mkdir(parents=True, exist_ok=True)
    raw_df = fetch_or_load_koi_dataset(force_refresh=force_refresh_data)

    # Separate official NASA dispositions cleanly
    dispositions = raw_df["koi_disposition"].astype(str).str.upper().str.strip()
    confirmed_df = raw_df[dispositions == "CONFIRMED"].copy()
    fp_df = raw_df[dispositions == "FALSE POSITIVE"].copy()
    candidate_df = raw_df[dispositions == "CANDIDATE"].copy()

    labeled_df = pd.concat([confirmed_df, fp_df], ignore_index=True)
    labeled_df = labeled_df.dropna(subset=["kepid", "koi_period"]).reset_index(drop=True)

    X_all = engineer_features(labeled_df)
    y_all = (labeled_df["koi_disposition"].astype(str).str.upper().str.strip() == "CONFIRMED").astype(int).to_numpy()
    groups_all = labeled_df["kepid"].astype(int).to_numpy()

    # 80/20 Star-Grouped Stratified split (ZERO host-star leakage between train & test!)
    outer_splitter = StratifiedGroupKFold(n_splits=5, shuffle=True, random_state=42)
    train_idx, test_idx = next(outer_splitter.split(X_all, y_all, groups_all))

    X_train, X_test = X_all.iloc[train_idx].copy(), X_all.iloc[test_idx].copy()
    y_train, y_test = y_all[train_idx], y_all[test_idx]
    groups_train, groups_test = groups_all[train_idx], groups_all[test_idx]

    overlap_stars = len(set(groups_train.tolist()) & set(groups_test.tolist()))
    assert overlap_stars == 0, f"Host-star leakage detected: {overlap_stars} overlapping kepids!"

    pos_count = int(np.sum(y_train == 1))
    neg_count = int(np.sum(y_train == 0))
    scale_pos_weight = round(neg_count / max(pos_count, 1), 3)

    inner_cv = StratifiedGroupKFold(n_splits=4, shuffle=True, random_state=42)

    # 1. Baseline Logistic Regression
    lr_pipe = Pipeline(
        [
            ("imputer", SimpleImputer(strategy="median")),
            ("scaler", StandardScaler()),
            (
                "classifier",
                LogisticRegression(
                    class_weight="balanced",
                    max_iter=1000,
                    random_state=42,
                ),
            ),
        ]
    )
    lr_grid = GridSearchCV(
        lr_pipe,
        param_grid={"classifier__C": [0.05, 0.25, 1.0, 5.0]},
        scoring="average_precision",
        cv=inner_cv,
        n_jobs=-1,
    )
    lr_grid.fit(X_train, y_train, groups=groups_train)
    lr_best: Pipeline = lr_grid.best_estimator_
    joblib.dump(lr_best, ARTIFACTS_DIR / "logistic_regression.joblib")

    # 2. Random Forest Classifier
    rf_pipe = Pipeline(
        [
            ("imputer", SimpleImputer(strategy="median")),
            (
                "classifier",
                RandomForestClassifier(
                    class_weight="balanced",
                    random_state=42,
                    n_jobs=-1,
                ),
            ),
        ]
    )
    rf_grid = GridSearchCV(
        rf_pipe,
        param_grid={
            "classifier__n_estimators": [200, 350],
            "classifier__max_depth": [12, 20, None],
            "classifier__min_samples_leaf": [1, 3],
        },
        scoring="average_precision",
        cv=inner_cv,
        n_jobs=-1,
    )
    rf_grid.fit(X_train, y_train, groups=groups_train)
    rf_best: Pipeline = rf_grid.best_estimator_
    joblib.dump(rf_best, ARTIFACTS_DIR / "random_forest.joblib")

    # 3. XGBoost Classifier
    xgb_pipe = Pipeline(
        [
            ("imputer", SimpleImputer(strategy="median")),
            (
                "classifier",
                XGBClassifier(
                    scale_pos_weight=scale_pos_weight,
                    objective="binary:logistic",
                    eval_metric="logloss",
                    tree_method="hist",
                    random_state=42,
                    n_jobs=-1,
                ),
            ),
        ]
    )
    xgb_grid = GridSearchCV(
        xgb_pipe,
        param_grid={
            "classifier__n_estimators": [200, 350],
            "classifier__max_depth": [4, 6],
            "classifier__learning_rate": [0.04, 0.08],
            "classifier__subsample": [0.85],
            "classifier__colsample_bytree": [0.85],
        },
        scoring="average_precision",
        cv=inner_cv,
        n_jobs=-1,
    )
    xgb_grid.fit(X_train, y_train, groups=groups_train)
    xgb_best: Pipeline = xgb_grid.best_estimator_
    joblib.dump(xgb_best, ARTIFACTS_DIR / "xgboost.joblib")

    # Evaluate all 3 tuned models on the held-out star-grouped test set
    models_eval = [
        _evaluate_model(
            model_id="xgboost",
            model_name="XGBoost Classifier",
            description=(
                "Tuned gradient-boosted decision trees with scale_pos_weight imbalance compensation "
                "on physical KOI transit & stellar features."
            ),
            pipeline=xgb_best,
            best_params={k.replace("classifier__", ""): v for k, v in xgb_grid.best_params_.items()},
            cv_pr_auc=xgb_grid.best_score_,
            X_test=X_test,
            y_test=y_test,
        ),
        _evaluate_model(
            model_id="random_forest",
            model_name="Random Forest Classifier",
            description=(
                "Class-balanced ensemble of decision trees tuned via star-grouped cross-validation."
            ),
            pipeline=rf_best,
            best_params={k.replace("classifier__", ""): v for k, v in rf_grid.best_params_.items()},
            cv_pr_auc=rf_grid.best_score_,
            X_test=X_test,
            y_test=y_test,
        ),
        _evaluate_model(
            model_id="logistic_regression",
            model_name="Logistic Regression (Baseline)",
            description=(
                "Standardized linear baseline with balanced class weights establishing a transparent performance floor."
            ),
            pipeline=lr_best,
            best_params={k.replace("classifier__", ""): v for k, v in lr_grid.best_params_.items()},
            cv_pr_auc=lr_grid.best_score_,
            X_test=X_test,
            y_test=y_test,
        ),
    ]

    # Pick best model by held-out PR-AUC (best metric for imbalanced exoplanet vetting)
    best_model_entry = max(models_eval, key=lambda m: m["pr_auc"])
    best_pipeline = {
        "xgboost": xgb_best,
        "random_forest": rf_best,
        "logistic_regression": lr_best,
    }[best_model_entry["model_id"]]

    # Exploratory scoring of held-out unconfirmed NASA CANDIDATE cohort (never used in training!)
    candidate_summary: Dict[str, Any] = {
        "total_candidates_scored": 0,
        "high_priority_ge_0_7": 0,
        "moderate_priority_0_4_to_0_7": 0,
        "low_priority_lt_0_4": 0,
        "sample_predictions": [],
    }
    if len(candidate_df) > 0:
        cand_clean = candidate_df.dropna(subset=["koi_period", "koi_depth"]).copy()
        if len(cand_clean) > 0:
            X_cand = engineer_features(cand_clean)
            cand_probs = best_pipeline.predict_proba(X_cand)[:, 1]
            cand_clean["pred_prob"] = cand_probs
            candidate_summary["total_candidates_scored"] = int(len(cand_clean))
            candidate_summary["high_priority_ge_0_7"] = int(np.sum(cand_probs >= 0.7))
            candidate_summary["moderate_priority_0_4_to_0_7"] = int(
                np.sum((cand_probs >= 0.4) & (cand_probs < 0.7))
            )
            candidate_summary["low_priority_lt_0_4"] = int(np.sum(cand_probs < 0.4))

            sample_rows = cand_clean.sort_values("pred_prob", ascending=False).head(8)
            candidate_summary["sample_predictions"] = [
                {
                    "kepoi_name": str(row["kepoi_name"]),
                    "kepid": int(row["kepid"]),
                    "period_days": round(float(row["koi_period"]), 4),
                    "depth_ppm": round(float(row["koi_depth"]), 1),
                    "snr": round(float(row["koi_model_snr"]), 1)
                    if pd.notna(row["koi_model_snr"])
                    else None,
                    "planet_probability": round(float(row["pred_prob"]), 4),
                    "priority_band": (
                        "High Priority Candidate"
                        if row["pred_prob"] >= 0.7
                        else "Moderate Review"
                        if row["pred_prob"] >= 0.4
                        else "Likely False Positive"
                    ),
                }
                for _, row in sample_rows.iterrows()
            ]

    report: Dict[str, Any] = {
        "trained_at": datetime.now(timezone.utc).isoformat(),
        "best_model_id": best_model_entry["model_id"],
        "dataset": {
            "source": "NASA Exoplanet Archive — Kepler Objects of Interest (cumulative)",
            "total_rows": int(len(raw_df)),
            "confirmed_count": int(len(confirmed_df)),
            "false_positive_count": int(len(fp_df)),
            "candidate_count": int(len(candidate_df)),
            "labeled_used_for_supervised": int(len(labeled_df)),
            "train_samples": int(len(X_train)),
            "test_samples": int(len(X_test)),
            "train_unique_stars": int(len(set(groups_train.tolist()))),
            "test_unique_stars": int(len(set(groups_test.tolist()))),
            "overlapping_host_stars": int(overlap_stars),
            "positive_class_rate_pct": round(float(np.mean(y_all) * 100.0), 2),
            "split_strategy": "StratifiedGroupKFold (80/20 grouped strictly by kepid host star)",
            "imbalance_strategy": f"class_weight='balanced' (LR/RF) and scale_pos_weight={scale_pos_weight} (XGBoost); tuned on PR-AUC",
            "feature_count": len(MODEL_FEATURE_NAMES),
            "feature_names": MODEL_FEATURE_NAMES,
            "excluded_leakage_columns": [
                "koi_pdisposition",
                "koi_score",
                "koi_fpflag_nt",
                "koi_fpflag_ss",
                "koi_fpflag_co",
                "koi_fpflag_ec",
            ],
        },
        "models": models_eval,
        "candidate_cohort_scoring": candidate_summary,
        "limitations": SCIENTIFIC_LIMITATIONS,
    }

    (ARTIFACTS_DIR / "metrics_report.json").write_text(
        json.dumps(report, indent=2), encoding="utf-8"
    )
    _write_markdown_report(report)
    return report


if __name__ == "__main__":
    summary = train_and_save_all_models()
    print(f"Trained & saved 3 models. Best model: {summary['best_model_id']}")
    for m in summary["models"]:
        print(
            f"  {m['model_id']:20s} | ROC-AUC={m['roc_auc']:.4f} | PR-AUC={m['pr_auc']:.4f} "
            f"| P={m['precision']:.4f} | R={m['recall']:.4f} | F1={m['f1_score']:.4f} | Acc={m['accuracy']:.4f}"
        )
