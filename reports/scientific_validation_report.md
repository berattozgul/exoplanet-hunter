# Scientific Validation & Quality Assurance Report (Phase 9)

## 1. Executive Summary
This report documents automated software testing, empirical astrophysical validation against official NASA catalogs, pipeline reproducibility verification, and measured execution performance across the **Exoplanet Hunter** platform.

- **Backend Automated Test Suite (`pytest`)**: **26 / 26 passed** (unit, API integration, ML pipeline, file storage, and real NASA Kepler scientific validation)
- **Frontend Automated Test Suite (`Vitest` + React Testing Library)**: **7 / 7 passed** (component interaction, search/sort/filter, toast notifications, API error parsing, and error-recovery workflow tests)
- **Database Dependency**: **None** (verified end-to-end on file-based FITS / Parquet / CSV / JSON storage)

---

## 2. Scientific Validation Against NASA Exoplanet Archive (`pscomppars`)

Real official **NASA Kepler Quarter 1 Long-Cadence FITS** files (`datasets/raw/fits/`) were processed through our full pipeline (`QUALITY == 0` bitmask cleaning → median normalization → 3-pass iterative transit-masked Savitzky-Golay detrending → 2,500-point frequency-uniform `astropy.timeseries.BoxLeastSquares`) and compared directly against published NASA Exoplanet Archive composite parameters:

| Confirmed Planet | KIC ID | FITS Quarter (Baseline) | BLS Period (d) | NASA Period (d) | Period Error | BLS Depth (ppm) | NASA Depth (ppm) | SDE | Assessment | Runtime (Cached FITS) |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | --- | ---: |
| **HAT-P-7 b** | `KIC 10666592` | Q1 (`33.47 d`) | `2.20429` | `2.20474` | `-0.02%` | `6,088.7` | `6,000.0` | `7.43` | **Strong Period Match** | `390 ms` |
| **Kepler-6 b** | `KIC 10874614` | Q1 (`33.47 d`) | `3.23370` | `3.23470` | `-0.03%` | `8,952.2` | `10,814.1` | `7.55` | **Strong Period Match** | `360 ms` |
| **Kepler-8 b** | `KIC 6922244` | Q1 (`33.47 d`) | `3.52071` | `3.52250` | `-0.05%` | `7,826.0` | `9,145.7` | `8.54` | **Strong Period Match** | `350 ms` |

### Key Scientific Findings
1. **Transit Preservation Validated**: Unit tests on synthetic drift + 6,000 ppm transits prove `savgol_iterative` reduces out-of-transit stellar drift by **>80%** while preserving **>92%** of the true transit depth. On real `HAT-P-7` Q0 Kepler data, RMS dropped from `324 ppm` to `68 ppm` (`79%` noise reduction) while preserving `~6,600 ppm` transits at `96σ–100σ`.
2. **Noise vs. Signal Discrimination Validated**: Synthetic injection tests confirm that multi-cadence coherent dips are classified as `Astronomical Signal Candidate`, while isolated single-cadence cosmic-ray spikes and gap-edge thermal ramps are classified as `Instrumental / Noise Artifact`.
3. **Depth Underestimation Caveat**: For `Kepler-6 b` and `Kepler-8 b`, BLS box-model depth is slightly lower (`~14–17%`) than limb-darkened Mandel-Agol literature fits because a flat box averages over ingress/egress slopes — a documented and expected property of the BLS box approximation.

---

## 3. Machine Learning Validation (Zero-Leakage Star-Grouped Split)

Trained on **9,564 official NASA Kepler Objects of Interest (`cumulative`)** with `CONFIRMED` (`2,748`) vs. `FALSE POSITIVE` (`4,839`) separated cleanly from unconfirmed `CANDIDATE` (`1,977`), grouped strictly by `kepid` host star (**0 overlapping stars** between train `6,082` and test `1,505`), and excluding all NASA vetting flag columns:

| Classifier | ROC-AUC | PR-AUC | Precision | Recall | F1-Score | Accuracy | Avg. Inference Latency |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| **XGBoost (Tuned)** | `0.9783` | `0.9537` | `0.8750` | `0.9360` | `0.9045` | `0.9302` | `~16 ms` |
| **Random Forest (Tuned)** | `0.9737` | `0.9423` | `0.8850` | `0.9134` | `0.8990` | `0.9276` | `~19 ms` |
| **Logistic Regression (Baseline)** | `0.9389` | `0.8701` | `0.7637` | `0.8945` | `0.8239` | `0.8651` | `<5 ms` |

- All three saved models reliably rank Earth/Super-Earth-like physical profiles above grazing eclipsing-binary profiles and attach explicit scientific disclaimers stating predictions **do not confirm** new exoplanets.

---

## 4. Reproducibility & Performance Benchmarks
- **Deterministic Reproducibility**: Repeated runs on identical FITS files (`test_reproducibility_of_light_curve_and_bls_pipeline`) verify identical **SHA-256 FITS checksums**, identical `DataQualityReport` counts, identical processed flux arrays, and identical BLS period/depth/SDE outputs.
- **Measured Performance**:
  - Cached FITS + Light Curve + 2,500-period Astropy BLS: **`350–390 ms`**
  - XGBoost single-target inference: **`~16 ms`**
  - File storage save (Parquet + JSON) + CSV/JSON export: **`~60 ms`**

---

## 5. Issues Discovered & Resolved During Validation
1. **Deep Kepler Hot-Jupiter Transit Clipping (Fixed in Phase 5)**: Ultra-low Kepler noise (`~60 ppm`) initially caused downward sigma-clipping (`18σ`) to clip the bottom of 6,000+ ppm Hot-Jupiter transits. Replaced with a physical downward floor (`flux >= 0.5`), recovering `HAT-P-7 b`'s true `6,089 ppm` depth (`+1.5%` of NASA `6,000 ppm`).
2. **BLS Harmonic Locking on Coarse Grids (Fixed in Phase 5)**: A 1,200-point period grid initially locked `Kepler-6 b` onto its `3x` harmonic (`9.71 d`). Upgrading to dense frequency-uniform sampling (`2,500+` periods) resolved all 3 benchmark planets to `< 0.05%` of NASA fundamental periods.
3. **NASA TAP WAF Filtering & Exact Host Match (Fixed in Phase 3)**: Replaced `IS NOT NULL` with numeric range guards (`> 0`) and separated exact vs. prefix matching so `Kepler-10` resolves directly to `Kepler-10 b` rather than `Kepler-100`.
4. **MAST CAOM Position Cone Latency (Fixed in Phase 3 & 4)**: Replaced slow spatial cone lookups with indexed `Mast.Caom.Filtered` by `target_name` + STScI Kepler HTTP archive indexing, reducing FITS discovery from `>60s` timeouts to `<1s`.
