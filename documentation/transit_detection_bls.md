# Box Least Squares (BLS) Transit Detection Engine (Phase 5)

## 1. Scientific Foundation: Box Least Squares (BLS)

The **Box Least Squares** algorithm (Kovács, Zucker & Mazeh 2002, *A&A*, 391, 369) searches a photometric time series for strictly periodic, box-shaped decreases in stellar brightness produced when an orbiting exoplanet transits in front of its host star.

### Mathematical Model
For each trial orbital period $P$, transit duration $d$, and mid-transit epoch $T_0$, the light curve is folded onto orbital phase $\phi \in [-0.5, 0.5]$ and modeled as a two-level step function:
- **Out-of-transit continuum**: $f_{\text{out}} \approx 1.0$
- **In-transit level**: $f_{\text{in}} = f_{\text{out}} - \delta$, where $\delta \approx (R_p / R_*)^2$ is the fractional transit depth.

Using `astropy.timeseries.BoxLeastSquares`, we maximize the likelihood (log-likelihood / SNR power objective) across a frequency-spaced trial period grid and physical duration grid ($d < 0.5\,P$).

---

## 2. Extracted Scientific Parameters & Metrics

| Metric | Definition / Formula | Purpose |
| --- | --- | --- |
| **Orbital Period ($P$)** | Peak period in BLS periodogram (days) | Fundamental repetition interval of candidate transits |
| **Mid-Transit Epoch ($T_0$)** | Center of first transit in BKJD/BTJD | Anchors phase-folding ($\phi = 0$) and ephemeris prediction $T_k = T_0 + kP$ |
| **Transit Duration ($d$)** | Best-fit box width (hours) | Constrains orbital impact parameter and stellar density |
| **Transit Depth ($\delta$)** | Fractional dip converted to `ppm` ($\delta \times 10^6$) | Scales with $(R_p / R_*)^2$ |
| **SDE (Signal Detection Efficiency)** | $\text{SDE} = \dfrac{P_{\max} - \text{median}(\mathbf{P})}{\sigma(\mathbf{P})}$ | Quantifies how strongly the primary periodogram peak stands above the periodogram noise floor (commonly $\text{SDE} \gtrsim 7.0$ for strong detections) |
| **Transit SNR** | $\text{SNR} = \delta / \sigma_\delta$ from `bls.compute_stats` | Combined statistical significance across all observed transits |
| **Odd–Even Depth Sigma** | $|\delta_{\text{odd}} - \delta_{\text{even}}| / \sqrt{\sigma_{\text{odd}}^2 + \sigma_{\text{even}}^2}$ | Flags eclipsing binaries with alternating primary/secondary eclipses ($> 3\sigma$ warning) |
| **Secondary Eclipse SNR** | Measured dip at orbital phase $\phi = 0.5$ | Flags self-luminous stellar companions (eclipsing binaries) |

---

## 3. Catalog Cross-Matching
Detected parameters are automatically cross-matched against the **NASA Exoplanet Archive (`pscomppars`)** composite table:
- Compares detected $P$, $d$, and $\delta$ against published values and reports relative percentage differences.
- Explicitly checks **period harmonics** ($2P$, $P/2$, $3P$, $P/3$), since BLS frequently produces strong alias peaks at integer multiples or sub-multiples of the true orbital period.

---

## 4. Known False Detections & Scientific Limitations

1. **Period Harmonics & Aliases**: A genuine planet with period $P$ also produces power at $2P$, $3P$, and $P/2$. Short single-quarter baselines (e.g., Kepler Q0 ~10 days) amplify sub-harmonic ambiguity.
2. **Eclipsing Binaries (EBs) & Blended EBs**: Grazing stellar binaries produce periodic V-shaped dips that mimic Hot Jupiters. Odd-even depth discrepancies and phase-0.5 secondary eclipses help flag them, but high-resolution imaging and radial velocity follow-up are required for true confirmation.
3. **Stellar Rotation & Starspots**: Quasi-periodic starspot modulation can generate broad sinusoidal dips that trigger false BLS peaks if detrending windows are too wide.
4. **Data Gaps & Spacecraft Systematics**: Downlink gaps, reaction wheel momentum dumps, and thermal ramps can align with trial periods and create spurious SDE peaks.
5. **Single-Quarter Period Horizon**: Reliable periodic detection requires at least 2–3 transits within the observation baseline ($P_{\max} \le \text{baseline} / 2$). Long-period planets ($P > 30$–$100$ d) require stitching multiple Kepler Quarters or TESS Sectors.
6. **Box-Model Approximation**: The BLS box model ignores limb darkening and gradual ingress/egress slopes, which can slightly underestimate transit depth for grazing or high-impact-parameter geometries.
