from datetime import datetime, timezone
import hashlib
import json
import math
from pathlib import Path
import re
import time
from typing import Any, Dict, List, Optional, Tuple
import warnings

from astropy.io import fits
import numpy as np
import requests

from app.core.config import settings
from app.schemas.astronomy import (
    DataQualityReport,
    FitsHeaderMetadata,
    LightCurvePoint,
    LightCurveResponse,
    LightCurveStats,
    MastObservationSummary,
)
from app.services.exceptions import (
    ExternalArchiveError,
    ObservationUnavailableError,
    TargetNotFoundError,
)
from app.services.light_curve_analysis import (
    build_flux_histogram,
    build_reproducibility_metadata,
    compute_file_sha256,
    detect_unusual_variations,
    detrend_light_curve,
    normalize_flux_array,
    robust_sigma_mad,
    summarize_quality_flags,
)
from app.services.nasa_archive import nasa_archive_service

# Suppress optional Lightkurve tpfmodel warning when oktopus is not installed
with warnings.catch_warnings():
    warnings.simplefilter("ignore")
    import lightkurve as lk

MAST_INVOKE_URL = "https://mast.stsci.edu/api/v0/invoke"
MAST_DOWNLOAD_URL = "https://mast.stsci.edu/api/v0.1/Download/file"
KEPLER_ARCHIVE_BASE = "https://archive.stsci.edu/missions/kepler/lightcurves"

PLANET_SUFFIX_RE = re.compile(r"\s+[b-z]$", re.IGNORECASE)
TIC_RE = re.compile(r"^TIC[\s_-]*(\d+)$", re.IGNORECASE)
KIC_RE = re.compile(r"^(?:KIC|KPLR)[\s_-]*(\d+)$", re.IGNORECASE)
EPIC_RE = re.compile(r"^(?:EPIC|KTWO)[\s_-]*(\d+)$", re.IGNORECASE)
SECTOR_RE = re.compile(r"-s(\d{4})-", re.IGNORECASE)
KEPLER_LLC_HREF_RE = re.compile(r'href="(kplr\d{9}-\d+_llc\.fits)"', re.IGNORECASE)


def _clean_float(value: Any, decimals: Optional[int] = None) -> Optional[float]:
    if value is None:
        return None
    try:
        if hasattr(value, "value"):
            value = value.value
        if np.ma.is_masked(value):
            return None
        num = float(value)
        if not math.isfinite(num):
            return None
        return round(num, decimals) if decimals is not None else num
    except (TypeError, ValueError):
        return None


def _strip_planet_suffix(target_name: str) -> str:
    return PLANET_SUFFIX_RE.sub("", target_name.strip())


def _extract_year_from_mjd(t_min: Any) -> Optional[int]:
    val = _clean_float(t_min)
    if val is None or val <= 0:
        return None
    return int(2000 + (val - 51544.0) / 365.25)


def _inspect_fits_file(fits_path: Path) -> FitsHeaderMetadata:
    """Read official FITS headers and binary table schema directly using astropy.io.fits."""
    if not fits_path.exists():
        return FitsHeaderMetadata(filename=fits_path.name)

    with fits.open(fits_path, memmap=False) as hdul:
        primary = hdul[0].header
        table_header = hdul[1].header if len(hdul) > 1 else primary
        col_names = (
            list(hdul[1].columns.names)
            if len(hdul) > 1 and hasattr(hdul[1], "columns") and hdul[1].columns
            else []
        )

        telescope = primary.get("TELESCOP")
        instrument = primary.get("INSTRUME")
        obj_name = primary.get("OBJECT")
        author = primary.get("CREATOR") or primary.get("ORIGIN")
        sector = primary.get("SECTOR")
        quarter = primary.get("QUARTER")
        campaign = primary.get("CAMPAIGN")

        sector_or_quarter: Optional[str] = None
        if sector is not None:
            sector_or_quarter = f"Sector {sector}"
        elif quarter is not None:
            sector_or_quarter = f"Quarter {quarter}"
        elif campaign is not None:
            sector_or_quarter = f"Campaign {campaign}"

        tic_val = primary.get("TICID")
        kep_val = primary.get("KEPLERID")
        mag_val = primary.get("TESSMAG")
        if mag_val is None:
            mag_val = primary.get("KEPMAG")

        time_unit = table_header.get("TUNIT1")
        bjd_ref = table_header.get("BJDREFI")
        time_format = None
        if bjd_ref == 2457000:
            time_format = "BTJD (BJD - 2457000)"
        elif bjd_ref == 2454833:
            time_format = "BKJD (BJD - 2454833)"
        elif time_unit:
            time_format = str(time_unit)

        return FitsHeaderMetadata(
            filename=fits_path.name,
            telescope=str(telescope) if telescope else None,
            instrument=str(instrument) if instrument else None,
            object_name=str(obj_name) if obj_name else None,
            author=str(author) if author else None,
            mission=str(telescope) if telescope else None,
            sector_or_quarter=sector_or_quarter,
            tic_id=f"TIC {tic_val}" if tic_val is not None else None,
            kepler_id=f"KIC {kep_val}" if kep_val is not None else None,
            ra_deg=_clean_float(primary.get("RA_OBJ"), 6),
            dec_deg=_clean_float(primary.get("DEC_OBJ"), 6),
            magnitude=_clean_float(mag_val, 3),
            time_format=time_format,
            hdu_count=len(hdul),
            available_columns=[str(c) for c in col_names[:20]],
        )


def _extract_column_array(lc: Any, candidates: List[str]) -> Optional[np.ndarray]:
    for col in candidates:
        if col in lc.colnames:
            col_data = lc[col]
            if hasattr(col_data, "value"):
                arr = np.asarray(col_data.value, dtype=float)
            else:
                arr = np.asarray(col_data, dtype=float)
            if np.ma.isMaskedArray(col_data):
                arr = np.ma.filled(col_data.astype(float), np.nan)
            if np.any(np.isfinite(arr)):
                return arr
    return None


def _extract_quality_array(lc: Any) -> Optional[np.ndarray]:
    for col in ("quality", "QUALITY"):
        if col in lc.colnames:
            raw = lc[col]
            if hasattr(raw, "value"):
                raw = raw.value
            if np.ma.isMaskedArray(raw):
                raw = np.ma.filled(raw, 0)
            try:
                return np.asarray(raw, dtype=np.int64)
            except (TypeError, ValueError):
                return None
    return None


class MastLightCurveService:
    """Fast, resilient NASA MAST client with Astropy FITS inspection & scientific light curve analysis."""

    def __init__(self) -> None:
        self.cache_dir = Path(settings.cache_dir)
        self.fits_cache_dir = Path(settings.fits_cache_dir)
        self.cache_dir.mkdir(parents=True, exist_ok=True)
        self.fits_cache_dir.mkdir(parents=True, exist_ok=True)
        self.timeout = settings.nasa_request_timeout

    def _search_cache_path(self, key: str) -> Path:
        digest = hashlib.sha256(key.encode("utf-8")).hexdigest()[:20]
        return self.cache_dir / f"mast_obs_{digest}.json"

    def _read_search_cache(self, key: str) -> Optional[List[Dict[str, Any]]]:
        path = self._search_cache_path(key)
        if not path.exists():
            return None
        if time.time() - path.stat().st_mtime > settings.catalog_cache_ttl_seconds:
            return None
        try:
            with path.open("r", encoding="utf-8") as fh:
                return json.load(fh)
        except (OSError, json.JSONDecodeError):
            return None

    def _write_search_cache(self, key: str, rows: List[Dict[str, Any]]) -> None:
        path = self._search_cache_path(key)
        try:
            with path.open("w", encoding="utf-8") as fh:
                json.dump(rows, fh)
        except OSError:
            pass

    def _lookup_kic_from_tic(self, tic_num: str) -> Optional[str]:
        """Resolve Kepler Input Catalog (kplrXXXXXXXXX) ID from a TIC ID via MAST TIC catalog."""
        try:
            payload = json.dumps(
                {
                    "service": "Mast.Catalogs.Filtered.Tic",
                    "format": "json",
                    "params": {
                        "columns": "ID,KIC",
                        "filters": [{"paramName": "ID", "values": [int(tic_num)]}],
                    },
                    "pagesize": 1,
                    "page": 1,
                }
            )
            r = requests.post(
                MAST_INVOKE_URL,
                data={"request": payload},
                timeout=min(self.timeout, 12),
            )
            if r.status_code == 200:
                rows = r.json().get("data") or []
                if rows and rows[0].get("KIC"):
                    return f"kplr{int(rows[0]['KIC']):09d}"
        except (requests.RequestException, ValueError, TypeError):
            pass
        return None

    def _resolve_mast_target_names(
        self, target_name: str, prefer_kepler: bool = False
    ) -> Tuple[List[str], str]:
        """Resolve a star/planet name or catalog ID into indexed MAST target_name values."""
        cleaned = target_name.strip()
        candidates: List[str] = []

        tic_match = TIC_RE.match(cleaned)
        if tic_match:
            tic_num = tic_match.group(1).lstrip("0") or "0"
            candidates.append(tic_num)
            if prefer_kepler:
                kplr = self._lookup_kic_from_tic(tic_num)
                if kplr:
                    candidates.insert(0, kplr)
            return candidates, f"TIC {tic_num}"

        kic_match = KIC_RE.match(cleaned)
        if kic_match:
            kic_num = int(kic_match.group(1))
            candidates.append(f"kplr{kic_num:09d}")
            return candidates, f"KIC {kic_num}"

        epic_match = EPIC_RE.match(cleaned)
        if epic_match:
            epic_num = int(epic_match.group(1))
            candidates.append(f"ktwo{epic_num:09d}")
            return candidates, f"EPIC {epic_num}"

        if cleaned.isdigit():
            candidates.append(cleaned)
            return candidates, cleaned

        host_guess = _strip_planet_suffix(cleaned)
        resolved_tic: Optional[str] = None
        try:
            primary, _ = nasa_archive_service.get_target_detail(cleaned)
            if primary.tic_id:
                m = TIC_RE.match(primary.tic_id.strip())
                if m:
                    resolved_tic = m.group(1).lstrip("0") or "0"
                    candidates.append(resolved_tic)
            if primary.host_star:
                host_guess = primary.host_star
            if primary.mission == "Kepler":
                prefer_kepler = True
        except (TargetNotFoundError, ExternalArchiveError):
            pass

        if prefer_kepler and resolved_tic:
            kplr = self._lookup_kic_from_tic(resolved_tic)
            if kplr:
                candidates.insert(0, kplr)

        if not candidates:
            try:
                lookup_payload = json.dumps(
                    {
                        "service": "Mast.Name.Lookup",
                        "params": {"input": host_guess, "format": "json"},
                    }
                )
                r = requests.post(
                    MAST_INVOKE_URL,
                    data={"request": lookup_payload},
                    timeout=min(self.timeout, 15),
                )
                if r.status_code == 200:
                    resolved = r.json().get("resolvedCoordinate") or []
                    if resolved:
                        ra = resolved[0].get("ra")
                        dec = resolved[0].get("decl")
                        if ra is not None and dec is not None:
                            tic_payload = json.dumps(
                                {
                                    "service": "Mast.Catalogs.Tic.Cone",
                                    "format": "json",
                                    "params": {
                                        "ra": ra,
                                        "dec": dec,
                                        "radius": 0.005,
                                    },
                                    "pagesize": 3,
                                    "page": 1,
                                }
                            )
                            rt = requests.post(
                                MAST_INVOKE_URL,
                                data={"request": tic_payload},
                                timeout=min(self.timeout, 15),
                            )
                            if rt.status_code == 200:
                                tic_rows = rt.json().get("data") or []
                                for row in tic_rows:
                                    if row.get("KIC"):
                                        candidates.append(
                                            f"kplr{int(row['KIC']):09d}"
                                        )
                                    if row.get("ID"):
                                        candidates.append(str(row["ID"]))
            except requests.RequestException:
                pass

        if host_guess not in candidates:
            candidates.append(host_guess)
        return list(dict.fromkeys(candidates)), host_guess

    def _query_kepler_archive_index(self, kplr_name: str) -> List[Dict[str, Any]]:
        """List official Kepler long-cadence FITS light curves from STScI MAST HTTP archive."""
        kic_digits = kplr_name[4:]
        dir_url = f"{KEPLER_ARCHIVE_BASE}/{kic_digits[:4]}/{kic_digits}/"
        try:
            resp = requests.get(
                dir_url,
                timeout=min(self.timeout, 15),
                headers={"User-Agent": "ExoplanetHunter/0.2 (NASA MAST Client)"},
            )
        except requests.RequestException:
            return []
        if resp.status_code != 200:
            return []

        filenames = sorted(set(KEPLER_LLC_HREF_RE.findall(resp.text)))
        rows: List[Dict[str, Any]] = []
        for idx, fname in enumerate(filenames):
            year_match = re.search(r"-(\d{4})\d+_llc\.fits$", fname)
            year_val = int(year_match.group(1)) if year_match else None
            rows.append(
                {
                    "obs_id": f"{fname.replace('.fits', '')} (Q{idx})",
                    "obs_collection": "Kepler",
                    "provenance_name": "Kepler",
                    "target_name": kplr_name,
                    "t_exptime": 1765.5,
                    "t_min": (year_val - 2000) * 365.25 + 51544.0 if year_val else None,
                    "dataURL": f"{dir_url}{fname}",
                    "quarter_index": idx,
                }
            )
        return rows

    def _query_mast_caom(
        self,
        target_name: str,
        mission: Optional[str] = None,
        author: Optional[str] = None,
        sector: Optional[int] = None,
        quarter: Optional[int] = None,
    ) -> Tuple[List[Dict[str, Any]], str]:
        """Query official NASA MAST CAOM & STScI Kepler archives for downloadable FITS files."""
        want_kepler = bool(mission and mission.strip().upper() == "KEPLER") or quarter is not None
        mast_names, resolved_label = self._resolve_mast_target_names(
            target_name, prefer_kepler=want_kepler
        )
        cache_key = json.dumps(
            {
                "names": mast_names,
                "mission": mission,
                "author": author,
                "sector": sector,
                "quarter": quarter,
            },
            sort_keys=True,
        )
        cached = self._read_search_cache(cache_key)
        if cached is not None:
            return cached, resolved_label

        fits_rows: List[Dict[str, Any]] = []
        kplr_targets = [
            n for n in mast_names if n.lower().startswith("kplr") and len(n) == 13
        ]

        # Include official Kepler long-cadence quarters whenever a KIC ID is known
        if kplr_targets and (
            not mission or mission.strip().upper() in ("ALL", "KEPLER")
        ):
            kepler_rows = self._query_kepler_archive_index(kplr_targets[0])
            fits_rows.extend(kepler_rows)

        # Query MAST CAOM for TESS / K2 (or Kepler if not already found)
        if not want_kepler or not fits_rows:
            filters: List[Dict[str, Any]] = [
                {"paramName": "target_name", "values": mast_names},
                {"paramName": "dataproduct_type", "values": ["timeseries"]},
            ]

            if mission and mission.strip().upper() != "ALL":
                m_upper = mission.strip().upper()
                if m_upper == "TESS":
                    filters.append(
                        {"paramName": "obs_collection", "values": ["TESS"]}
                    )
                elif m_upper == "KEPLER":
                    filters.append(
                        {"paramName": "obs_collection", "values": ["Kepler"]}
                    )
                elif m_upper == "K2":
                    filters.append(
                        {"paramName": "obs_collection", "values": ["K2"]}
                    )
            else:
                filters.append(
                    {
                        "paramName": "obs_collection",
                        "values": ["TESS", "Kepler", "K2"],
                    }
                )

            if author and author.strip():
                filters.append(
                    {"paramName": "provenance_name", "values": [author.strip()]}
                )

            payload = json.dumps(
                {
                    "service": "Mast.Caom.Filtered",
                    "format": "json",
                    "params": {
                        "columns": (
                            "obs_id,obs_collection,provenance_name,target_name,"
                            "t_exptime,t_min,dataURL"
                        ),
                        "filters": filters,
                    },
                    "pagesize": 40,
                    "page": 1,
                }
            )

            try:
                response = requests.post(
                    MAST_INVOKE_URL,
                    data={"request": payload},
                    timeout=self.timeout,
                    headers={"User-Agent": "ExoplanetHunter/0.2 (NASA MAST Client)"},
                )
                if response.status_code == 200:
                    raw_rows = response.json().get("data") or []
                    caom_fits = [
                        row
                        for row in raw_rows
                        if isinstance(row.get("dataURL"), str)
                        and row["dataURL"].lower().endswith(".fits")
                    ]
                    fits_rows.extend(caom_fits)
            except (requests.RequestException, ValueError) as exc:
                if not fits_rows:
                    raise ExternalArchiveError(
                        f"Failed to contact NASA MAST archive: {exc}"
                    ) from exc

        if sector is not None:
            sector_tag = f"-s{sector:04d}-"
            fits_rows = [
                r
                for r in fits_rows
                if sector_tag in str(r.get("obs_id", "")).lower()
                or sector_tag in str(r.get("dataURL", "")).lower()
            ]

        if quarter is not None:
            kepler_only = [
                r
                for r in fits_rows
                if str(r.get("obs_collection", "")).upper() == "KEPLER"
            ]
            if kepler_only:
                if 0 <= quarter < len(kepler_only):
                    fits_rows = [kepler_only[quarter]]
                else:
                    fits_rows = kepler_only

        def _rank(row: Dict[str, Any]) -> Tuple[int, float]:
            prov = str(row.get("provenance_name") or "").upper()
            exptime = float(row.get("t_exptime") or 9999)
            if want_kepler and prov == "KEPLER":
                return (0, float(row.get("quarter_index", 0)))
            if prov == "KEPLER":
                # Prefer a full 90-day science quarter (Q1+) over commissioning Q0 when available
                q_idx = int(row.get("quarter_index", 0))
                return (0 if q_idx >= 1 else 1, float(q_idx))
            if prov == "SPOC" and abs(exptime - 120.0) < 10:
                return (0, exptime)
            if prov in ("K2", "SPOC"):
                return (1, exptime)
            return (2, exptime)

        fits_rows.sort(key=_rank)
        if fits_rows:
            self._write_search_cache(cache_key, fits_rows)
        return fits_rows, resolved_label

    def _rows_to_summaries(
        self, rows: List[Dict[str, Any]], max_items: int = 25
    ) -> List[MastObservationSummary]:
        summaries: List[MastObservationSummary] = []
        for idx, row in enumerate(rows[:max_items]):
            obs_collection = str(row.get("obs_collection") or "Unknown")
            obs_id = str(row.get("obs_id") or "")
            sec_match = SECTOR_RE.search(obs_id)
            if sec_match:
                mission_label = f"{obs_collection} Sector {int(sec_match.group(1))}"
            elif "quarter_index" in row:
                mission_label = f"Kepler Quarter {row['quarter_index']}"
            else:
                mission_label = obs_collection

            summaries.append(
                MastObservationSummary(
                    index=idx,
                    mission=mission_label,
                    author=row.get("provenance_name"),
                    year=_extract_year_from_mjd(row.get("t_min")),
                    exptime_sec=_clean_float(row.get("t_exptime"), 1),
                    target_name=str(row.get("target_name") or ""),
                    distance_arcsec=0.0,
                )
            )
        return summaries

    def _download_fits(self, data_url: str) -> Path:
        """Download official FITS file from MAST/STScI into datasets/fits_cache/ if not cached."""
        filename = data_url.split("/")[-1]
        safe_name = re.sub(r"[^A-Za-z0-9._-]", "_", filename)
        dest_path = self.fits_cache_dir / safe_name

        if dest_path.exists() and dest_path.stat().st_size > 2880:
            return dest_path

        try:
            if data_url.startswith("http://") or data_url.startswith("https://"):
                response = requests.get(
                    data_url,
                    timeout=max(self.timeout, 45),
                    stream=True,
                    headers={"User-Agent": "ExoplanetHunter/0.2 (NASA MAST Client)"},
                )
            else:
                response = requests.get(
                    MAST_DOWNLOAD_URL,
                    params={"uri": data_url},
                    timeout=max(self.timeout, 45),
                    stream=True,
                    headers={"User-Agent": "ExoplanetHunter/0.2 (NASA MAST Client)"},
                )
        except requests.Timeout as exc:
            raise ExternalArchiveError(
                f"Timed out while downloading FITS file '{safe_name}' from NASA MAST."
            ) from exc
        except requests.RequestException as exc:
            raise ExternalArchiveError(
                f"Failed to download FITS file '{safe_name}' from NASA MAST: {exc}"
            ) from exc

        if response.status_code != 200:
            raise ExternalArchiveError(
                f"NASA MAST FITS download failed (HTTP {response.status_code}) for '{safe_name}'."
            )

        tmp_path = dest_path.with_suffix(".fits.part")
        try:
            with tmp_path.open("wb") as fh:
                for chunk in response.iter_content(chunk_size=65536):
                    if chunk:
                        fh.write(chunk)
            tmp_path.replace(dest_path)
        except OSError as exc:
            if tmp_path.exists():
                tmp_path.unlink()
            raise ExternalArchiveError(
                f"Failed to persist downloaded FITS file: {exc}"
            ) from exc

        return dest_path

    def search_observations(
        self,
        target_name: str,
        mission: Optional[str] = None,
        author: Optional[str] = None,
        sector: Optional[int] = None,
        quarter: Optional[int] = None,
        max_items: int = 20,
    ) -> List[MastObservationSummary]:
        rows, _ = self._query_mast_caom(
            target_name=target_name,
            mission=mission,
            author=author,
            sector=sector,
            quarter=quarter,
        )
        return self._rows_to_summaries(rows, max_items=max_items)

    def fetch_and_process_light_curve(
        self,
        target_name: str,
        mission: Optional[str] = None,
        author: Optional[str] = None,
        sector: Optional[int] = None,
        quarter: Optional[int] = None,
        observation_index: Optional[int] = None,
        apply_quality_mask: bool = True,
        normalization_method: str = "median",
        detrend_method: str = "savgol_iterative",
        window_length: int = 101,
        polyorder: int = 2,
        sigma: float = 5.0,
        max_points: int = 1500,
    ) -> LightCurveResponse:
        """Download FITS, inspect headers with Astropy, clean/normalize/detrend, and analyze anomalies."""
        rows, resolved_label = self._query_mast_caom(
            target_name=target_name,
            mission=mission,
            author=author,
            sector=sector,
            quarter=quarter,
        )

        if not rows:
            raise ObservationUnavailableError(
                f"No downloadable MAST light curve observations found for target '{target_name}'."
            )

        observations = self._rows_to_summaries(rows, max_items=25)
        chosen_idx = observation_index if observation_index is not None else 0
        if chosen_idx < 0 or chosen_idx >= len(rows):
            raise ObservationUnavailableError(
                f"Requested observation_index={chosen_idx} is out of range (0..{len(rows) - 1})."
            )

        selected_row = rows[chosen_idx]
        fits_path = self._download_fits(str(selected_row["dataURL"]))
        fits_metadata = _inspect_fits_file(fits_path)
        fits_sha256 = compute_file_sha256(fits_path)

        try:
            lc = lk.read(str(fits_path))
        except Exception as exc:  # noqa: BLE001
            raise ObservationUnavailableError(
                f"Lightkurve could not parse FITS file '{fits_metadata.filename}': {exc}"
            ) from exc

        time_arr = np.asarray(lc.time.value, dtype=float)
        raw_cadences = int(time_arr.size)

        pdcsap_arr = _extract_column_array(lc, ["pdcsap_flux", "flux"])
        sap_arr = _extract_column_array(lc, ["sap_flux"])
        err_arr = _extract_column_array(
            lc, ["pdcsap_flux_err", "flux_err", "sap_flux_err"]
        )
        quality_arr = _extract_quality_array(lc)
        quality_breakdown = summarize_quality_flags(quality_arr)

        if pdcsap_arr is None and sap_arr is None:
            raise ObservationUnavailableError(
                f"FITS file '{fits_metadata.filename}' contains no usable flux column."
            )

        primary_flux = pdcsap_arr if pdcsap_arr is not None else sap_arr
        assert primary_flux is not None

        # Step 1: Track & apply Kepler/TESS QUALITY bitmask filter
        if apply_quality_mask and quality_arr is not None and quality_arr.size == raw_cadences:
            quality_ok = quality_arr == 0
            removed_quality_flags = int(np.sum(~quality_ok))
        else:
            quality_ok = np.ones(raw_cadences, dtype=bool)
            removed_quality_flags = 0

        # Step 2: Track & remove missing / non-finite values among quality-passing cadences
        finite_ok = np.isfinite(time_arr) & np.isfinite(primary_flux)
        valid_mask = quality_ok & finite_ok
        removed_nans = int(np.sum(quality_ok & ~finite_ok))
        valid_after_clean = int(np.sum(valid_mask))

        if valid_after_clean < 15:
            raise ObservationUnavailableError(
                f"Observation for '{target_name}' has too few valid cadences after quality filtering ({valid_after_clean})."
            )

        valid_time = time_arr[valid_mask]
        is_ppm = normalization_method == "ppm"

        # Step 3: Normalize brightness (median, mean, or relative ppm)
        norm_pdc, ref_pdc = normalize_flux_array(
            primary_flux[valid_mask], normalization_method
        )
        norm_sap, _ = (
            normalize_flux_array(sap_arr[valid_mask], normalization_method)
            if sap_arr is not None
            else (None, None)
        )
        assert norm_pdc is not None and ref_pdc is not None

        norm_err: Optional[np.ndarray] = None
        if err_arr is not None and math.isfinite(ref_pdc) and ref_pdc != 0.0:
            scale = 1_000_000.0 if is_ppm else 1.0
            norm_err = (err_arr[valid_mask] / abs(ref_pdc)) * scale

        # Step 4: Asymmetric sigma-clipping (strict upward cosmic-ray rejection; preserve deep Kepler/TESS transits up to 50% depth)
        sigma_upper = float(sigma)
        sigma_lower = 500.0
        med_pdc = float(np.nanmedian(norm_pdc))
        robust_std = robust_sigma_mad(norm_pdc)
        if robust_std > 0 and sigma_upper > 0:
            lower_floor = -500_000.0 if is_ppm else 0.5
            outlier_mask = (norm_pdc - med_pdc <= sigma_upper * robust_std) & (
                norm_pdc >= lower_floor
            )
        else:
            outlier_mask = np.ones_like(norm_pdc, dtype=bool)

        removed_outliers = int(np.sum(~outlier_mask))
        clean_time = valid_time[outlier_mask]
        clean_pdc = norm_pdc[outlier_mask]
        clean_sap = norm_sap[outlier_mask] if norm_sap is not None else None
        clean_err = norm_err[outlier_mask] if norm_err is not None else None

        # Step 5: Reproducible transit-preserving detrending
        detrended_arr, trend_arr, window_used = detrend_light_curve(
            time_arr=clean_time,
            norm_flux=clean_pdc,
            method=detrend_method,
            window_length=window_length,
            polyorder=polyorder,
            is_ppm=is_ppm,
        )

        # Step 6: Scientific telemetry & pre/post noise comparison
        baseline_days = (
            round(float(clean_time[-1] - clean_time[0]), 3)
            if clean_time.size >= 2
            else 0.0
        )
        diffs = np.diff(clean_time)
        pos_diffs = diffs[diffs > 0]
        cadence_sec = (
            round(float(np.median(pos_diffs) * 86400.0), 1)
            if pos_diffs.size > 0
            else None
        )

        ppm_factor = 1.0 if is_ppm else 1_000_000.0
        pre_rms_ppm = round(robust_sigma_mad(clean_pdc) * ppm_factor, 1)
        post_rms_ppm = round(robust_sigma_mad(detrended_arr) * ppm_factor, 1)
        noise_reduction_pct: Optional[float] = None
        if pre_rms_ppm > 0:
            noise_reduction_pct = round(
                ((pre_rms_ppm - post_rms_ppm) / pre_rms_ppm) * 100.0, 1
            )

        # Step 7: Unusual brightness variation & noise vs astronomical classification
        unusual_variations, large_gap_count = detect_unusual_variations(
            time_arr=clean_time,
            detrended_flux=detrended_arr,
            cadence_sec=cadence_sec,
            is_ppm=is_ppm,
        )
        flux_histogram = build_flux_histogram(detrended_arr, is_ppm=is_ppm)

        # Step 8: Clean downsampling (preserve flagged anomaly indices so markers align accurately!)
        total_clean = int(clean_time.size)
        retention_pct = round((total_clean / max(raw_cadences, 1)) * 100.0, 2)
        downsampled = total_clean > max_points
        if downsampled:
            base_idx = np.linspace(0, total_clean - 1, max_points, dtype=int)
            indices = np.unique(base_idx)
        else:
            indices = np.arange(total_clean, dtype=int)

        decimals = 2 if is_ppm else 6
        points: List[LightCurvePoint] = []
        for idx in indices:
            i = int(idx)
            points.append(
                LightCurvePoint(
                    time=round(float(clean_time[i]), 5),
                    raw_flux=(
                        _clean_float(clean_sap[i], decimals)
                        if clean_sap is not None
                        else None
                    ),
                    pdcsap_flux=_clean_float(clean_pdc[i], decimals),
                    trend_flux=_clean_float(trend_arr[i], decimals),
                    flattened_flux=_clean_float(detrended_arr[i], decimals),
                    flux_error=(
                        _clean_float(clean_err[i], decimals)
                        if clean_err is not None
                        else None
                    ),
                )
            )

        time_unit = fits_metadata.time_format or "BJD (Mission Offset)"
        flux_unit = (
            "Relative Flux Deviation (ppm)"
            if is_ppm
            else f"Normalized Relative Flux ({normalization_method})"
        )

        quality_report = DataQualityReport(
            total_raw_cadences=raw_cadences,
            quality_flagged_cadences=removed_quality_flags,
            nan_or_inf_cadences=removed_nans,
            sigma_clipped_outliers=removed_outliers,
            valid_cadences=total_clean,
            retention_pct=retention_pct,
            large_gap_count=large_gap_count,
            quality_flag_breakdown=quality_breakdown,
            pre_detrend_rms_ppm=pre_rms_ppm,
            post_detrend_rms_ppm=post_rms_ppm,
            noise_reduction_pct=noise_reduction_pct,
        )

        reproducibility = build_reproducibility_metadata(
            fits_filename=fits_metadata.filename,
            fits_sha256=fits_sha256,
            apply_quality_mask=apply_quality_mask,
            normalization_method=normalization_method,
            detrend_method=detrend_method,
            window_length_used=window_used,
            polyorder=polyorder,
            sigma_upper=sigma_upper,
            sigma_lower=sigma_lower,
            lk_version=getattr(lk, "__version__", "unknown"),
        )

        return LightCurveResponse(
            target_query=resolved_label,
            time_unit=time_unit,
            flux_unit=flux_unit,
            fits_metadata=fits_metadata,
            stats=LightCurveStats(
                raw_cadences=raw_cadences,
                valid_cadences=total_clean,
                returned_points=len(points),
                removed_quality_flags=removed_quality_flags,
                removed_nans=removed_nans,
                removed_outliers=removed_outliers,
                retention_pct=retention_pct,
                downsampled=downsampled,
                baseline_days=baseline_days,
                cadence_seconds=cadence_sec,
                median_flux=round(float(np.nanmedian(clean_pdc)), decimals),
                raw_rms_ppm=pre_rms_ppm,
                rms_ppm=post_rms_ppm,
                flattened=detrend_method != "none" and window_used is not None,
                normalization_method=normalization_method,
                detrend_method=detrend_method,
                window_length_used=window_used,
                sigma_clip=sigma_upper,
            ),
            quality_report=quality_report,
            reproducibility=reproducibility,
            unusual_variations=unusual_variations,
            flux_histogram=flux_histogram,
            available_observations=observations,
            points=points,
            retrieved_at=datetime.now(timezone.utc),
        )


mast_lightcurve_service = MastLightCurveService()
