# Light Curve Analysis & Scientific Transformations (Phase 4)

## 1. Objective
Analyze real photometric time-series observations from NASA's **Kepler** (and **K2 / TESS**) missions to clean instrumental artifacts, normalize stellar brightness, remove long-term stellar/spacecraft trends without distorting transit dips, and distinguish instrumental noise from potential astronomical signals.

---

## 2. Data Extraction & Quality Filtering

Kepler Long-Cadence (`*_llc.fits`, ~29.4 min) and TESS SPOC (`*_lc.fits`, 2-min) FITS files provide:
- `TIME` (`BKJD = BJD - 2454833.0` for Kepler; `BTJD = BJD - 2457000.0` for TESS)
- `SAP_FLUX` (Simple Aperture Photometry)
- `PDCSAP_FLUX` (Pre-search Data Conditioning SAP Flux)
- `PDCSAP_FLUX_ERR` (1-sigma flux uncertainty)
- `QUALITY` (integer bitmask encoding spacecraft & detector anomalies)

### Cleaning Sequence
1. **Quality Bitmask Filtering (`apply_quality_mask=True`)**: Cadences with `QUALITY != 0` (e.g., attitude tweaks, safe mode, coarse pointing, Earth point, Argabrightening, reaction-wheel desaturation, cosmic rays in optimal aperture) are counted and removed before flux analysis.
2. **Missing / Non-Finite Filtering**: Cadences where `TIME` or primary `FLUX` is `NaN` or `±Inf` are counted (`removed_nans`) and excluded.
3. **Asymmetric Sigma-Clipping (`sigma_upper`, `sigma_lower`)**:
   - Uses robust Median Absolute Deviation ($\sigma_{\text{MAD}} = 1.4826 \times \text{median}(|f - \tilde{f}|)$).
   - **Asymmetric clipping** rejects upward cosmic-ray/thruster spikes strictly (`> +sigma_upper * sigma_MAD`, default `5σ`) while keeping a wide downward tolerance (`< -sigma_lower * sigma_MAD`, default `15σ`) so genuine deep exoplanet transits are **never** clipped as outliers.

---

## 3. Flux Normalization Methods

Raw photometric flux is measured in electrons per second ($e^-/\text{s}$) and varies across targets, quarters, and apertures. Three reproducible normalization modes are supported:

| Method | Formula | Scientific Rationale |
| --- | --- | --- |
| **Median Normalization (`median`)** *(Recommended)* | $f_{\text{norm}} = \dfrac{f}{\text{median}(f)}$ | Insensitive to rare deep transit dips and flare outliers; keeps out-of-transit baseline locked at `1.0000`. |
| **Mean Normalization (`mean`)** | $f_{\text{norm}} = \dfrac{f}{\bar{f}}$ | Standard baseline centering; slightly biased downward when deep transits occupy a significant fraction of the window. |
| **Relative PPM (`ppm`)** | $\Delta f_{\text{ppm}} = \left(\dfrac{f}{\text{median}(f)} - 1\right) \times 10^6$ | Expresses variations directly in parts-per-million (`ppm`), matching transit-depth reporting conventions. |

---

## 4. Transit-Preserving Detrending

Stellar rotation (starspots) and spacecraft thermal drift introduce slow baseline variations. Naive smoothing filters can absorb part of a transit dip and reduce its measured depth.

### Supported Reproducible Methods
1. **Iterative Transit-Masked Savitzky-Golay (`savgol_iterative`)** *(Default)*:
   - Computes an initial Savitzky-Golay continuum trend (polynomial order `polyorder`, odd `window_length`).
   - Identifies candidate downward dips below `-3.0 * sigma_MAD` in the residuals and masks them (plus 1-cadence ingress/egress buffer).
   - Linearly interpolates across masked dips only during continuum estimation and re-fits the Savitzky-Golay polynomial (3 iterations), then divides the original unmasked normalized flux by this clean trend:
     $$f_{\text{detrended}} = \frac{f_{\text{norm}}}{T_{\text{masked}}(t)}$$
   - **Result**: Low-frequency stellar/thermal drift is removed while sharp transit depth and U-shaped morphology are preserved.
2. **Standard Savitzky-Golay (`savgol`)**: Single-pass Lightkurve `flatten(window_length, polyorder)` baseline removal.
3. **Robust Rolling Median / Biweight-Style (`rolling_median`)**: Non-parametric sliding median continuum filter resistant to isolated spikes and short transits.
4. **None (`none`)**: Preserves normalized `PDCSAP_FLUX` without additional detrending.

---

## 5. Distinguishing Instrumental Noise from Potential Astronomical Signals

Unusual brightness variations are scanned on the cleaned, detrended flux using $\sigma_{\text{MAD}}$:

| Signal Class | Heuristic Criteria | Physical Interpretation |
| --- | --- | --- |
| **Astronomical Signal Candidate — Coherent Flux Dip** | `>= 2` consecutive cadences below `-3.5σ`, away from downlink gaps | Consistent with a planetary transit or eclipsing binary ingress/egress rather than single-frame detector glitches. |
| **Astronomical Signal Candidate — Multi-Cadence Brightening** | `>= 2` consecutive cadences above `+4.0σ`, away from gaps | Potential stellar flare or astrophysical brightening event. |
| **Instrumental / Noise Artifact — Single-Cadence Spike** | Isolated 1-cadence excursion (`|z| >= 4.5σ`) returning immediately to baseline | Typical of cosmic ray hits or readout transients. |
| **Instrumental / Noise Artifact — Gap-Edge Thermal Ramp** | Excursion occurring within `0.15 days` of a `>= 0.25 day` observation gap | Spacecraft thermal settling or pointing recovery after data downlink / safe mode. |

---

## 6. Reproducibility Guarantee
Every `GET /api/light-curves/{target_id}` response records:
- Exact FITS filename and **SHA-256 checksum** of the downloaded NASA MAST FITS file
- Exact processing parameters (`apply_quality_mask`, `normalization_method`, `detrend_method`, `window_length`, `polyorder`, `sigma_upper`, `sigma_lower`)
- Runtime software versions (`astropy`, `lightkurve`, `scipy`, `numpy`)
- Complete data quality accounting (raw cadences, quality-flagged, NaNs, clipped outliers, valid retention %, time gaps, and pre/post-detrending RMS in ppm)
