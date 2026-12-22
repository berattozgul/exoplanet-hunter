from datetime import datetime

from pydantic import BaseModel


class HealthResponse(BaseModel):
    """Schema for the /api/health endpoint response."""

    status: str
    service: str
    version: str
    environment: str
    timestamp: datetime
