from pydantic import BaseModel, Field
from typing import Optional, List, Any
from datetime import datetime

class FarmerProfileBase(BaseModel):
    state: str = "Maharashtra"
    district: str = "Nashik"
    taluka: str = "Niphad"
    village: str = "Lasalgaon"
    pincode: Optional[str] = "422306"
    land_size_acres: float = Field(default=3.0, ge=0.1)
    soil_type: str = "काळी माती (Black Soil)"
    irrigation_type: str = "ठिबक सिंचन (Drip Irrigation)"
    primary_crops: List[str] = ["Onion (कांदा)", "Soybean (सोयाबीन)"]
    farming_type: str = "पारंपरिक + आधुनिक (Mixed)"
    preferred_language: str = "mr"
    preferred_dialect: str = "Deshi Marathi (Nashik)"

class FarmerProfileCreate(FarmerProfileBase):
    pass

class FarmerProfileUpdate(BaseModel):
    state: Optional[str] = None
    district: Optional[str] = None
    taluka: Optional[str] = None
    village: Optional[str] = None
    pincode: Optional[str] = None
    land_size_acres: Optional[float] = None
    soil_type: Optional[str] = None
    irrigation_type: Optional[str] = None
    primary_crops: Optional[List[str]] = None
    farming_type: Optional[str] = None
    preferred_language: Optional[str] = None
    preferred_dialect: Optional[str] = None

class FarmerProfileResponse(FarmerProfileBase):
    id: int
    user_id: int
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True

class FarmerContext(BaseModel):
    farmer_id: int
    full_name: str
    phone: str
    location: str
    land_size_acres: float
    soil_type: str
    irrigation_type: str
    crops: List[str]
    preferred_language: str
    has_speech_profile: bool
    speech_summary: Optional[dict] = None
