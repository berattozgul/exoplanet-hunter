"""Shared physical feature engineering pipeline for training and inference (zero train/serve skew)."""

import math
from typing import Dict, List, Optional, Tuple

import numpy as np
import pandas as pd

# Strictly physical transit & host-star observables (NO NASA vetting flag leakage!)
RAW_KOI_COLUMNS: List[str] = [
    "koi_period",
    "koi_duration",
    "koi_depth",
    "koi_model_snr",
    "koi_impact",
    "koi_prad",
    "koi_teq",
    "koi_steff",
    "koi_srad",
    "koi_slogg",
    "koi_kepmag",
]

MODEL_FEATURE_NAMES: List[str] = [
    "log_period",
    "koi_duration",
    "log_depth",
    "log_snr",
    "duty_cycle",
    "approx_radius_ratio",
    "depth_per_snr",
    "koi_impact",
    "log_prad",
    "koi_teq",
    "koi_steff",
    "koi_srad",
    "koi_slogg",
    "koi_kepmag",
]

FEATURE_METADATA: Dict[str, Tuple[str, str]] = {
    "log_period": ("Log10 Orbital Period (d)", "Transit Geometry"),
    "koi_duration": ("Transit Duration (hr)", "Transit Geometry"),
    "log_depth": ("Log10 Transit Depth (ppm)", "Signal Strength"),
    "log_snr": ("Log10 Transit SNR", "Signal Strength"),
    "duty_cycle": ("Transit Duty Cycle (d/P)", "Transit Geometry"),
    "approx_radius_ratio": ("Approx. Radius Ratio (Rp/R*)", "Planetary Estimate"),
    "depth_per_snr": ("Depth / SNR Noise Proxy", "Signal Strength"),
    "koi_impact": ("Impact Parameter (b)", "Transit Geometry"),
    "log_prad": ("Log10 Planet Radius (R⊕)", "Planetary Estimate"),
    "koi_teq": ("Equilibrium Temp (K)", "Planetary Estimate"),
    "koi_steff": ("Stellar Teff (K)", "Host Star"),
    "koi_srad": ("Stellar Radius (R☉)", "Host Star"),
    "koi_slogg": ("Stellar log(g)", "Host Star"),
    "koi_kepmag": ("Kepler / Optical Mag", "Host Star"),
}


def engineer_features(df: pd.DataFrame) -> pd.DataFrame:
    """Transform raw transit and stellar columns into the model's exact feature matrix."""
    work = pd.DataFrame(index=df.index)

    period = pd.to_numeric(df.get("koi_period"), errors="coerce")
    duration = pd.to_numeric(df.get("koi_duration"), errors="coerce")
    depth = pd.to_numeric(df.get("koi_depth"), errors="coerce")
    snr = pd.to_numeric(df.get("koi_model_snr"), errors="coerce")
    impact = pd.to_numeric(df.get("koi_impact"), errors="coerce")
    prad = pd.to_numeric(df.get("koi_prad"), errors="coerce")
    teq = pd.to_numeric(df.get("koi_teq"), errors="coerce")
    steff = pd.to_numeric(df.get("koi_steff"), errors="coerce")
    srad = pd.to_numeric(df.get("koi_srad"), errors="coerce")
    slogg = pd.to_numeric(df.get("koi_slogg"), errors="coerce")
    kepmag = pd.to_numeric(df.get("koi_kepmag"), errors="coerce")

    work["log_period"] = np.where(period > 0, np.log10(np.clip(period, 1e-4, None)), np.nan)
    work["koi_duration"] = np.where(duration > 0, duration, np.nan)
    work["log_depth"] = np.where(depth > 0, np.log10(np.clip(depth, 1.0, None)), np.nan)
    work["log_snr"] = np.where(snr > 0, np.log10(np.clip(snr, 0.1, None)), np.nan)
    work["duty_cycle"] = np.where(
        (period > 0) & (duration > 0), (duration / 24.0) / period, np.nan
    )
    work["approx_radius_ratio"] = np.where(
        depth > 0, np.sqrt(np.clip(depth, 0.0, None) / 1_000_000.0), np.nan
    )
    work["depth_per_snr"] = np.where(
        (depth > 0) & (snr > 0), depth / np.clip(snr, 0.1, None), np.nan
    )
    work["koi_impact"] = np.where((impact >= 0) & (impact <= 5.0), impact, np.nan)

    # Estimate planet radius from depth & stellar radius if koi_prad not provided directly
    inferred_prad = np.where(
        prad > 0,
        prad,
        np.where(
            (depth > 0) & (srad > 0),
            np.sqrt(np.clip(depth, 0.0, None) / 1_000_000.0) * srad * 109.076,
            np.nan,
        ),
    )
    work["log_prad"] = np.where(
        inferred_prad > 0, np.log10(np.clip(inferred_prad, 0.05, None)), np.nan
    )
    work["koi_teq"] = np.where(teq > 0, teq, np.nan)
    work["koi_steff"] = np.where(steff > 0, steff, np.nan)
    work["koi_srad"] = np.where(srad > 0, srad, np.nan)
    work["koi_slogg"] = slogg
    work["koi_kepmag"] = kepmag

    # Replace infinities cleanly with NaN for pipeline median imputation
    work = work.replace([np.inf, -np.inf], np.nan)
    return work[MODEL_FEATURE_NAMES]


def build_single_observation_frame(
    period_days: float,
    duration_hrs: float,
    depth_ppm: float,
    snr: float,
    impact: Optional[float] = None,
    planet_radius_re: Optional[float] = None,
    equilibrium_temp_k: Optional[float] = None,
    stellar_teff_k: Optional[float] = None,
    stellar_radius_rsun: Optional[float] = None,
    stellar_slogg: Optional[float] = None,
    magnitude: Optional[float] = None,
) -> Tuple[pd.DataFrame, Dict[str, Optional[float]]]:
    """Build a 1-row engineered feature DataFrame from a processed observation."""
    raw = pd.DataFrame(
        [
            {
                "koi_period": period_days,
                "koi_duration": duration_hrs,
                "koi_depth": depth_ppm,
                "koi_model_snr": snr,
                "koi_impact": impact,
                "koi_prad": planet_radius_re,
                "koi_teq": equilibrium_temp_k,
                "koi_steff": stellar_teff_k,
                "koi_srad": stellar_radius_rsun,
                "koi_slogg": stellar_slogg,
                "koi_kepmag": magnitude,
            }
        ]
    )
    engineered = engineer_features(raw)
    feature_dict: Dict[str, Optional[float]] = {}
    for col in MODEL_FEATURE_NAMES:
        val = engineered.iloc[0][col]
        feature_dict[col] = (
            round(float(val), 5)
            if pd.notna(val) and math.isfinite(float(val))
            else None
        )
    return engineered, feature_dict
