"""Reliable file-based storage utilities for FITS, Parquet, CSV, and JSON artifacts."""

import csv
import hashlib
import json
import os
from pathlib import Path
import re
from typing import Any, Dict, List, Optional, Tuple

import pandas as pd

from data.schemas.storage import FileReference

SAFE_SLUG_RE = re.compile(r"[^A-Za-z0-9._-]+")
SAFE_ID_RE = re.compile(r"^[A-Za-z0-9_-]{4,120}$")


class StorageError(Exception):
    """Base file-storage exception."""


class StorageNotFoundError(StorageError):
    """Raised when a requested analysis record or file does not exist."""


class CorruptedRecordError(StorageError):
    """Raised when a stored JSON or tabular artifact is unreadable or schema-invalid."""


class InvalidFormatError(StorageError):
    """Raised when an unsupported export format or invalid identifier is supplied."""


def parquet_is_available() -> bool:
    try:
        import pyarrow  # noqa: F401

        return True
    except ImportError:
        return False


def slugify(value: str, max_len: int = 48) -> str:
    cleaned = SAFE_SLUG_RE.sub("_", value.strip()).strip("._-")
    return (cleaned[:max_len] or "item").lower()


def validate_analysis_id(analysis_id: str) -> str:
    if not SAFE_ID_RE.match(analysis_id):
        raise InvalidFormatError(
            f"Invalid analysis_id '{analysis_id}'. Only alphanumeric, '-', and '_' characters are allowed."
        )
    return analysis_id


def compute_sha256(path: Path) -> Optional[str]:
    if not path.exists() or not path.is_file():
        return None
    digest = hashlib.sha256()
    try:
        with path.open("rb") as fh:
            for chunk in iter(lambda: fh.read(65536), b""):
                digest.update(chunk)
        return digest.hexdigest()
    except OSError:
        return None


def _flatten_dict(data: Dict[str, Any], prefix: str = "") -> Dict[str, Any]:
    """Flatten nested dicts for clean CSV tabular export."""
    out: Dict[str, Any] = {}
    for k, v in data.items():
        key = f"{prefix}.{k}" if prefix else str(k)
        if isinstance(v, dict):
            out.update(_flatten_dict(v, key))
        elif isinstance(v, list):
            out[key] = json.dumps(v, ensure_ascii=False)
        else:
            out[key] = v
    return out


class FileStorageManager:
    """Manages structured file-based storage across datasets/ and reports/ without a database."""

    def __init__(
        self,
        project_root: Path,
        raw_dir: Path,
        fits_dir: Path,
        processed_dir: Path,
        samples_dir: Path,
        analyses_dir: Path,
        exports_dir: Path,
    ) -> None:
        self.project_root = project_root.resolve()
        self.raw_dir = raw_dir.resolve()
        self.fits_dir = fits_dir.resolve()
        self.processed_dir = processed_dir.resolve()
        self.samples_dir = samples_dir.resolve()
        self.analyses_dir = analyses_dir.resolve()
        self.exports_dir = exports_dir.resolve()
        self.ensure_directories()

    def ensure_directories(self) -> None:
        for d in (
            self.raw_dir,
            self.fits_dir,
            self.processed_dir,
            self.samples_dir,
            self.analyses_dir,
            self.exports_dir,
        ):
            d.mkdir(parents=True, exist_ok=True)

    def to_relative_path(self, path: Path) -> str:
        resolved = path.resolve()
        try:
            return resolved.relative_to(self.project_root).as_posix()
        except ValueError:
            return resolved.as_posix()

    def resolve_stored_path(self, relative_path: str) -> Path:
        p = Path(relative_path)
        if p.is_absolute():
            return p
        return (self.project_root / p).resolve()

    def write_json_atomic(self, dest_path: Path, payload: Dict[str, Any]) -> None:
        """Atomically persist JSON using a temporary sibling file + os.replace."""
        dest_path.parent.mkdir(parents=True, exist_ok=True)
        tmp_path = dest_path.with_suffix(f"{dest_path.suffix}.tmp")
        try:
            serialized = json.dumps(payload, indent=2, default=str, ensure_ascii=False)
            tmp_path.write_text(serialized + "\n", encoding="utf-8")
            os.replace(tmp_path, dest_path)
        except OSError as exc:
            if tmp_path.exists():
                tmp_path.unlink(missing_ok=True)
            raise StorageError(f"Failed to write JSON file '{dest_path.name}': {exc}") from exc

    def read_json_safe(self, path: Path) -> Dict[str, Any]:
        if not path.exists():
            raise StorageNotFoundError(f"File not found: '{path.name}'.")
        try:
            raw = path.read_text(encoding="utf-8")
            data = json.loads(raw)
        except (OSError, UnicodeDecodeError, json.JSONDecodeError) as exc:
            raise CorruptedRecordError(
                f"Corrupted or unreadable JSON file '{path.name}': {exc}"
            ) from exc
        if not isinstance(data, dict):
            raise CorruptedRecordError(
                f"Invalid JSON object structure in '{path.name}'."
            )
        return data

    def resolve_raw_fits_reference(
        self, fits_filename: Optional[str]
    ) -> Optional[FileReference]:
        """Locate an unmodified NASA FITS file in datasets/raw/fits/ without copying it."""
        if not fits_filename or not fits_filename.strip():
            return None
        safe_name = Path(fits_filename.strip()).name
        candidate = self.fits_dir / safe_name
        exists = candidate.exists() and candidate.is_file()
        return FileReference(
            relative_path=self.to_relative_path(candidate),
            filename=safe_name,
            format="fits",
            sha256=compute_sha256(candidate) if exists else None,
            size_bytes=candidate.stat().st_size if exists else None,
            exists=exists,
        )

    def save_processed_table(
        self,
        target_id: str,
        analysis_type: str,
        rows: List[Dict[str, Any]],
        processing_parameters: Dict[str, Any],
        raw_fits_filename: Optional[str] = None,
    ) -> FileReference:
        """
        Save processed light curve / tabular arrays as Parquet (preferred) or CSV
        in datasets/processed/ using content-addressed deduplication.
        """
        if not rows:
            raise InvalidFormatError("Cannot store empty processed_points array.")

        df = pd.DataFrame(rows)
        sig_payload = json.dumps(
            {
                "target": target_id.upper(),
                "type": analysis_type,
                "fits": raw_fits_filename,
                "params": processing_parameters,
                "row_count": len(df),
                "cols": list(df.columns),
            },
            sort_keys=True,
            default=str,
        )
        content_hash = hashlib.sha256(sig_payload.encode("utf-8")).hexdigest()[:12]
        use_parquet = parquet_is_available()
        ext = "parquet" if use_parquet else "csv"
        fname = f"{slugify(target_id)}__{slugify(analysis_type)}__{content_hash}.{ext}"
        dest = self.processed_dir / fname

        # Deduplicate: reuse existing processed table if identical parameters & target already stored
        if not dest.exists():
            tmp = dest.with_suffix(f".{ext}.tmp")
            try:
                if use_parquet:
                    df.to_parquet(tmp, index=False, engine="pyarrow")
                else:
                    df.to_csv(tmp, index=False)
                os.replace(tmp, dest)
            except Exception as exc:  # noqa: BLE001
                if tmp.exists():
                    tmp.unlink(missing_ok=True)
                raise StorageError(
                    f"Failed to write processed {ext.upper()} dataset '{fname}': {exc}"
                ) from exc

        return FileReference(
            relative_path=self.to_relative_path(dest),
            filename=fname,
            format=ext,
            sha256=compute_sha256(dest),
            size_bytes=dest.stat().st_size,
            row_count=int(len(df)),
            exists=True,
        )

    def load_processed_table(self, ref: FileReference) -> pd.DataFrame:
        path = self.resolve_stored_path(ref.relative_path)
        if not path.exists():
            raise StorageNotFoundError(
                f"Referenced processed data file '{ref.filename}' is missing."
            )
        try:
            if path.suffix.lower() == ".parquet":
                return pd.read_parquet(path)
            if path.suffix.lower() == ".csv":
                return pd.read_csv(path)
        except Exception as exc:  # noqa: BLE001
            raise CorruptedRecordError(
                f"Could not read processed dataset '{ref.filename}': {exc}"
            ) from exc
        raise InvalidFormatError(f"Unsupported processed table format: '{path.suffix}'.")

    def export_json(self, filename: str, payload: Any) -> Path:
        dest = self.exports_dir / filename
        tmp = dest.with_suffix(".json.tmp")
        try:
            tmp.write_text(
                json.dumps(payload, indent=2, default=str, ensure_ascii=False) + "\n",
                encoding="utf-8",
            )
            os.replace(tmp, dest)
            return dest
        except OSError as exc:
            if tmp.exists():
                tmp.unlink(missing_ok=True)
            raise StorageError(f"Failed to export JSON '{filename}': {exc}") from exc

    def export_csv(self, filename: str, rows: List[Dict[str, Any]]) -> Path:
        dest = self.exports_dir / filename
        tmp = dest.with_suffix(".csv.tmp")
        flat_rows = [_flatten_dict(r) for r in rows] if rows else []
        fieldnames: List[str] = []
        for row in flat_rows:
            for key in row.keys():
                if key not in fieldnames:
                    fieldnames.append(key)

        try:
            with tmp.open("w", encoding="utf-8", newline="") as fh:
                writer = csv.DictWriter(fh, fieldnames=fieldnames or ["empty"])
                writer.writeheader()
                for row in flat_rows:
                    writer.writerow(row)
            os.replace(tmp, dest)
            return dest
        except OSError as exc:
            if tmp.exists():
                tmp.unlink(missing_ok=True)
            raise StorageError(f"Failed to export CSV '{filename}': {exc}") from exc

    def directory_size_mb(self, directory: Path, glob_pattern: str = "*") -> float:
        total = 0
        if directory.exists():
            for p in directory.glob(glob_pattern):
                if p.is_file():
                    total += p.stat().st_size
        return round(total / (1024 * 1024), 3)
