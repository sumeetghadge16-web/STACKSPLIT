"""Ward request and response schemas."""

from datetime import datetime
from typing import Optional
from pydantic import BaseModel, Field


class WardBase(BaseModel):
    code: str = Field(..., min_length=3, max_length=20, examples=["WARD-01"])
    name: str = Field(..., min_length=2, max_length=120, examples=["Ward 1 – Shivaji Nagar"])
    zone: str = Field(..., min_length=2, max_length=60, examples=["North Zone"])
    distance_km: float = Field(..., ge=0, le=100, examples=[4.5])
    latitude: float = Field(..., ge=-90, le=90, examples=[19.0760])
    longitude: float = Field(..., ge=-180, le=180, examples=[72.8777])
    is_active: bool = True


class WardCreate(WardBase):
    pass


class WardUpdate(BaseModel):
    name: Optional[str] = Field(default=None, min_length=2, max_length=120)
    zone: Optional[str] = Field(default=None, min_length=2, max_length=60)
    distance_km: Optional[float] = Field(default=None, ge=0, le=100)
    latitude: Optional[float] = Field(default=None, ge=-90, le=90)
    longitude: Optional[float] = Field(default=None, ge=-180, le=180)
    is_active: Optional[bool] = None


class WardResponse(WardBase):
    id: int
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}
