# NASA Data Integration Architecture (Phase 3)

## 1. Official Data Sources

### NASA Exoplanet Archive (TAP API)
- **Endpoint**: `https://exoplanetarchive.ipac.caltech.edu/TAP/sync`
- **Protocol**: IVOA Table Access Protocol (TAP) using ADQL (Astronomical Data Query Language) with `format=json`.
- **Primary Table**: `pscomppars` (*Planetary Systems Composite Parameters*), which provides one consolidated row per confirmed exoplanet combining published stellar, planetary, and transit parameters.
- **Key Columns Retrieved**:
  - Identifiers & Provenance: `pl_name`, `hostname`, `tic_id`, `disc_facility`, `discoverymethod`, `disc_year`
  - Orbital & Transit Parameters: `pl_orbper` (days), `pl_trandur` (hours), `pl_trandep` (%, converted to ppm via $\times 10^4$), `pl_rade` ($R_\oplus$), `pl_bmasse` ($M_\oplus$), `pl_eqt` (K)
  - Host Star Properties: `st_teff` (K), `st_rad` ($R_\odot$), `st_mass` ($M_\odot$), `sy_tmag` (TESS mag), `sy_vmag` (V mag), `sy_dist` (pc), `ra`, `dec`

### NASA MAST (Mikulski Archive for Space Telescopes)
- **Access Layer**: Official STScI MAST archive queried via `lightkurve.search_lightcurve(...)`.
- **Supported Missions**:
  - **Kepler** (`BKJD = BJD - 2454833.0`, organized by *Quarters*, 29.4-min long cadence & 1-min short cadence, `KEPLERID`)
  - **K2** (`BKJD = BJD - 2454833.0`, organized by *Campaigns*, `EPIC` IDs)
  - **TESS** (`BTJD = BJD - 2457000.0`, organized by *Sectors*, 2-min SPOC & 20-sec / 10-min / 30-min FFI cadences, `TICID`)

## 2. FITS File Format & Processing Pipeline

Official mission pipelines (e.g., NASA Ames SPOC) deliver light curves as multi-extension FITS files (`*_lc.fits` / `*_llc.fits`):
- **Primary HDU (`HDU[0]`)**: Mission & target header keywords (`TELESCOP`, `INSTRUME`, `OBJECT`, `SECTOR` / `QUARTER`, `TICID` / `KEPLERID`, `RA_OBJ`, `DEC_OBJ`, `TESSMAG` / `KEPMAG`).
- **Lightcurve Binary Table HDU (`HDU[1]`)**:
  - `TIME`: Barycentric Julian Date offset (`BTJD` for TESS, `BKJD` for Kepler/K2)
  - `SAP_FLUX`: Simple Aperture Photometry raw pixel sum (includes instrumental systematics)
  - `PDCSAP_FLUX`: Pre-search Data Conditioning SAP flux (cotrending basis vector corrected; preferred for transit searches)
  - `PDCSAP_FLUX_ERR` / `SAP_FLUX_ERR`: 1-sigma photometric uncertainties
  - `QUALITY`: Bitmask identifying attitude tweaks, momentum dumps, cosmic rays, and scattered light

### Backend Processing Pipeline (`app/services/mast_lightcurve.py`)
1. **MAST Search**: Query available light curve observations by target name or TIC/KIC ID with optional mission, author, sector, or quarter filters.
2. **FITS Download & Caching**: Download FITS files into `datasets/fits_cache/` to avoid redundant MAST transfers.
3. **Astropy FITS Inspection**: Open the downloaded FITS file with `astropy.io.fits.open(...)` to extract official Primary/Table HDU header metadata and raw cadence counts.
4. **Lightkurve Photometric Cleaning**:
   - Extract `SAP_FLUX` and `PDCSAP_FLUX` (gracefully falling back to available flux columns if one is absent).
   - Remove `NaN` / non-finite values and track missing-data counts.
   - Normalize flux around median unity (`1.0`).
   - Apply sigma-clipping outlier removal (`sigma`, default `5.0`) and optional Savitzky-Golay detrending (`flatten(window_length=...)`) with safe odd-window clamping.
5. **Telemetry & Downsampling**: Compute baseline duration (days), median cadence (seconds), and out-of-transit RMS scatter (ppm), then stride-downsample if needed (`max_points`) so FastAPI returns responsive, structured JSON for frontend charting.

## 3. REST API Endpoints

| Endpoint | Purpose |
| --- | --- |
| `GET /api/health` | Service health and version metadata |
| `GET /api/targets` | Query real exoplanet targets from NASA Exoplanet Archive (`pscomppars`) with search, mission, and pagination |
| `GET /api/targets/{target_id}` | Retrieve host star & planet details from NASA Exoplanet Archive plus available MAST light curve observations |
| `GET /api/light-curves/{target_id}` | Download FITS from MAST, inspect via Astropy, process via Lightkurve, and return normalized/flattened flux JSON |
