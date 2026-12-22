from datetime import datetime, timezone
import hashlib
import json
import math
from pathlib import Path
import time
from typing import Any, Dict, List, Optional, Tuple

import requests

from app.core.config import settings
from app.schemas.astronomy import TargetSummary
from app.services.exceptions import ExternalArchiveError, TargetNotFoundError

PSCOMPPARS_COLUMNS = (
    "pl_name,hostname,tic_id,disc_facility,discoverymethod,disc_year,"
    "pl_orbper,pl_trandur,pl_trandep,pl_rade,pl_bmasse,pl_eqt,"
    "st_teff,st_rad,st_mass,sy_tmag,sy_vmag,sy_dist,ra,dec"
)

MISSION_FACILITY_SQL = {
    "TESS": "disc_facility = 'Transiting Exoplanet Survey Satellite (TESS)'",
    "KEPLER": "disc_facility = 'Kepler'",
    "K2": "disc_facility = 'K2'",
}


def _safe_float(value: Any, decimals: Optional[int] = None) -> Optional[float]:
    if value is None or value == "":
        return None
    try:
        num = float(value)
        if not math.isfinite(num):
            return None
        return round(num, decimals) if decimals is not None else num
    except (TypeError, ValueError):
        return None


def _safe_int(value: Any) -> Optional[int]:
    if value is None or value == "":
        return None
    try:
        num = int(float(value))
        return num
    except (TypeError, ValueError):
        return None


def _sanitize_adql_literal(value: str) -> str:
    """Escape single quotes and strip control characters for safe ADQL string literals."""
    cleaned = "".join(ch for ch in value.strip() if ch.isprintable())
    return cleaned.replace("'", "''")


def _normalize_mission(disc_facility: Optional[str]) -> str:
    if not disc_facility:
        return "Other"
    upper = disc_facility.upper()
    if "TESS" in upper:
        return "TESS"
    if upper == "KEPLER" or "KEPLER" in upper:
        return "Kepler"
    if upper == "K2":
        return "K2"
    return disc_facility


def _row_to_target(row: Dict[str, Any]) -> TargetSummary:
    pl_name = str(row.get("pl_name") or "").strip()
    hostname = str(row.get("hostname") or pl_name).strip()
    disc_facility = row.get("disc_facility")
    trandep_pct = _safe_float(row.get("pl_trandep"))
    trandep_ppm = round(trandep_pct * 10_000.0, 1) if trandep_pct is not None else None

    return TargetSummary(
        target_id=pl_name or hostname,
        planet_name=pl_name or hostname,
        host_star=hostname,
        tic_id=str(row["tic_id"]).strip() if row.get("tic_id") else None,
        mission=_normalize_mission(disc_facility),
        discovery_facility=disc_facility,
        discovery_method=row.get("discoverymethod"),
        discovery_year=_safe_int(row.get("disc_year")),
        orbital_period_days=_safe_float(row.get("pl_orbper"), 5),
        transit_duration_hrs=_safe_float(row.get("pl_trandur"), 3),
        transit_depth_ppm=trandep_ppm,
        planet_radius_re=_safe_float(row.get("pl_rade"), 3),
        planet_mass_me=_safe_float(row.get("pl_bmasse"), 3),
        equilibrium_temp_k=_safe_float(row.get("pl_eqt"), 1),
        stellar_teff_k=_safe_float(row.get("st_teff"), 1),
        stellar_radius_rsun=_safe_float(row.get("st_rad"), 3),
        stellar_mass_msun=_safe_float(row.get("st_mass"), 3),
        tess_mag=_safe_float(row.get("sy_tmag"), 3),
        v_mag=_safe_float(row.get("sy_vmag"), 3),
        distance_pc=_safe_float(row.get("sy_dist"), 2),
        ra_deg=_safe_float(row.get("ra"), 6),
        dec_deg=_safe_float(row.get("dec"), 6),
    )


class NasaExoplanetArchiveService:
    """Client for NASA Exoplanet Archive TAP API (pscomppars table)."""

    def __init__(self) -> None:
        self.tap_url = settings.nasa_tap_url
        self.timeout = settings.nasa_request_timeout
        self.cache_dir = Path(settings.cache_dir)
        self.cache_ttl = settings.catalog_cache_ttl_seconds
        self.cache_dir.mkdir(parents=True, exist_ok=True)

    def _cache_path(self, key: str) -> Path:
        digest = hashlib.sha256(key.encode("utf-8")).hexdigest()[:20]
        return self.cache_dir / f"tap_{digest}.json"

    def _read_cache(self, key: str) -> Optional[List[Dict[str, Any]]]:
        path = self._cache_path(key)
        if not path.exists():
            return None
        age = time.time() - path.stat().st_mtime
        if age > self.cache_ttl:
            return None
        try:
            with path.open("r", encoding="utf-8") as fh:
                return json.load(fh)
        except (OSError, json.JSONDecodeError):
            return None

    def _write_cache(self, key: str, rows: List[Dict[str, Any]]) -> None:
        path = self._cache_path(key)
        try:
            with path.open("w", encoding="utf-8") as fh:
                json.dump(rows, fh)
        except OSError:
            pass

    def _execute_tap_query(self, adql: str) -> Tuple[List[Dict[str, Any]], bool]:
        cached_rows = self._read_cache(adql)
        if cached_rows is not None:
            return cached_rows, True

        try:
            response = requests.post(
                self.tap_url,
                data={"query": adql, "format": "json"},
                timeout=self.timeout,
                headers={"User-Agent": "ExoplanetHunter/0.2 (NASA TAP Client)"},
            )
        except requests.Timeout as exc:
            raise ExternalArchiveError(
                "NASA Exoplanet Archive TAP request timed out."
            ) from exc
        except requests.RequestException as exc:
            raise ExternalArchiveError(
                f"Failed to connect to NASA Exoplanet Archive: {exc}"
            ) from exc

        if response.status_code != 200:
            snippet = response.text[:300].strip()
            raise ExternalArchiveError(
                f"NASA Exoplanet Archive returned HTTP {response.status_code}: {snippet}"
            )

        try:
            rows = response.json()
        except ValueError as exc:
            raise ExternalArchiveError(
                "NASA Exoplanet Archive returned invalid JSON payload."
            ) from exc

        if not isinstance(rows, list):
            raise ExternalArchiveError(
                "Unexpected response format from NASA Exoplanet Archive."
            )

        self._write_cache(adql, rows)
        return rows, False

    def list_targets(
        self,
        search: Optional[str] = None,
        mission: Optional[str] = None,
        limit: int = 25,
        offset: int = 0,
    ) -> Tuple[List[TargetSummary], bool]:
        """Query transiting exoplanet targets from pscomppars with optional filters."""
        where_clauses = ["discoverymethod = 'Transit'", "pl_orbper > 0"]

        if mission and mission.strip().upper() != "ALL":
            m_key = mission.strip().upper()
            if m_key in MISSION_FACILITY_SQL:
                where_clauses.append(MISSION_FACILITY_SQL[m_key])
            else:
                safe_m = _sanitize_adql_literal(m_key)
                where_clauses.append(f"UPPER(disc_facility) LIKE '%{safe_m}%'")
        elif not search:
            # Default curated view prioritizes Kepler, K2, and TESS missions
            where_clauses.append(
                "disc_facility IN ('Transiting Exoplanet Survey Satellite (TESS)', 'Kepler', 'K2')"
            )

        if search and search.strip():
            safe_q = _sanitize_adql_literal(search).upper()
            where_clauses.append(
                f"(UPPER(pl_name) LIKE '%{safe_q}%' OR UPPER(hostname) LIKE '%{safe_q}%' "
                f"OR UPPER(tic_id) LIKE '%{safe_q}%')"
            )
        else:
            where_clauses.append("sy_tmag > 0")
            where_clauses.append("pl_trandep > 0")

        where_sql = " AND ".join(where_clauses)
        # Fetch offset + limit rows (ADQL TOP syntax supported by NASA TAP)
        top_n = min(max(limit + offset, 1), 500)
        adql = (
            f"SELECT TOP {top_n} {PSCOMPPARS_COLUMNS} "
            f"FROM pscomppars "
            f"WHERE {where_sql} "
            f"ORDER BY sy_tmag ASC, disc_year DESC"
        )

        rows, cached = self._execute_tap_query(adql)
        sliced = rows[offset : offset + limit]
        return [_row_to_target(r) for r in sliced], cached

    def get_target_detail(
        self, target_id: str
    ) -> Tuple[TargetSummary, List[TargetSummary]]:
        """Retrieve a specific target and any companion planets in its host system."""
        raw_query = target_id.strip()
        if not raw_query:
            raise TargetNotFoundError("Target identifier cannot be empty.")

        safe_q = _sanitize_adql_literal(raw_query).upper()
        # Normalize bare numeric TIC queries (e.g., "377780790" -> also match "TIC 377780790")
        tic_alt = f"TIC {safe_q}" if safe_q.isdigit() else safe_q

        exact_adql = (
            f"SELECT TOP 25 {PSCOMPPARS_COLUMNS} "
            f"FROM pscomppars "
            f"WHERE UPPER(pl_name) = '{safe_q}' "
            f"OR UPPER(hostname) = '{safe_q}' "
            f"OR UPPER(tic_id) = '{safe_q}' "
            f"OR UPPER(tic_id) = '{tic_alt}' "
            f"ORDER BY pl_orbper ASC, pl_name ASC"
        )

        rows, _ = self._execute_tap_query(exact_adql)
        if not rows:
            fuzzy_adql = (
                f"SELECT TOP 25 {PSCOMPPARS_COLUMNS} "
                f"FROM pscomppars "
                f"WHERE UPPER(pl_name) LIKE '{safe_q} %' "
                f"OR UPPER(hostname) LIKE '{safe_q}%' "
                f"ORDER BY pl_name ASC"
            )
            rows, _ = self._execute_tap_query(fuzzy_adql)

        if not rows:
            raise TargetNotFoundError(
                f"Target '{raw_query}' was not found in NASA Exoplanet Archive (pscomppars)."
            )

        targets = [_row_to_target(r) for r in rows]

        # Prefer exact planet_name match, then exact host_star match
        primary = next(
            (t for t in targets if t.planet_name.upper() == raw_query.upper()),
            next(
                (t for t in targets if t.host_star.upper() == raw_query.upper()),
                targets[0],
            ),
        )

        # Fetch all planets orbiting the same host star if we matched a single planet
        if len(targets) == 1:
            safe_host = _sanitize_adql_literal(primary.host_star).upper()
            host_adql = (
                f"SELECT TOP 20 {PSCOMPPARS_COLUMNS} "
                f"FROM pscomppars "
                f"WHERE UPPER(hostname) = '{safe_host}' "
                f"ORDER BY pl_orbper ASC"
            )
            host_rows, _ = self._execute_tap_query(host_adql)
            all_system = [_row_to_target(r) for r in host_rows]
            companions = [
                t for t in all_system if t.planet_name != primary.planet_name
            ]
        else:
            companions = [
                t
                for t in targets
                if t.host_star == primary.host_star
                and t.planet_name != primary.planet_name
            ]

        return primary, companions


nasa_archive_service = NasaExoplanetArchiveService()


def utc_now() -> datetime:
    return datetime.now(timezone.utc)
