"""Domain exceptions for NASA Exoplanet Archive and MAST data retrieval."""


class AstronomyDataError(Exception):
    """Base exception for astronomical data pipeline errors."""


class TargetNotFoundError(AstronomyDataError):
    """Raised when a requested astronomical target cannot be found."""


class ObservationUnavailableError(AstronomyDataError):
    """Raised when no downloadable light curve observations exist for a target."""


class ExternalArchiveError(AstronomyDataError):
    """Raised when NASA Exoplanet Archive or MAST fails or times out."""
