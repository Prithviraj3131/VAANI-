import requests
from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel
from sqlalchemy.orm import Session
from app.core.config import settings
from app.core.database import get_db
from app.core.security import get_current_user, get_current_user_optional
from app.models.user import User
from app.models.farmer import FarmerProfile
from app.models.voice import SpeechProfile
from app.schemas.farmer import FarmerProfileCreate, FarmerProfileUpdate, FarmerProfileResponse, FarmerContext

router = APIRouter(prefix="/farmer", tags=["Farmer Profile & Context"])


class LocationDetectRequest(BaseModel):
    latitude: float
    longitude: float


@router.post("/detect-location")
def detect_location(
    loc: LocationDetectRequest,
    current_user: User = Depends(get_current_user_optional),
    db: Session = Depends(get_db),
):
    """Reverse-geocodes GPS coordinates into Village/Taluka/District/State using OpenStreetMap Nominatim."""
    village, taluka, district, state = "Lasalgaon", "Niphad", "Nashik", "Maharashtra"
    try:
        resp = requests.get(
            "https://nominatim.openstreetmap.org/reverse",
            params={"lat": loc.latitude, "lon": loc.longitude, "format": "json"},
            headers={"User-Agent": "VAANI-Krishi-AI/1.0"},
            timeout=3,
        )
        if resp.status_code == 200:
            addr = resp.json().get("address", {})
            village = addr.get("village") or addr.get("town") or addr.get("suburb") or addr.get("city") or village
            taluka = addr.get("county") or addr.get("state_district") or taluka
            district = addr.get("state_district") or addr.get("city") or district
            state = addr.get("state") or state
    except Exception:
        pass

    if current_user:
        profile = db.query(FarmerProfile).filter(FarmerProfile.user_id == current_user.id).first()
        if profile:
            profile.village = village
            profile.taluka = taluka
            profile.district = district
            profile.state = state
            db.commit()

    return {
        "latitude": loc.latitude,
        "longitude": loc.longitude,
        "village": village,
        "taluka": taluka,
        "district": district,
        "state": state,
    }


@router.get("/integrations")
def get_integration_status():
    """Reports which external AI & data-extraction API keys are configured."""
    return {
        "gemini_llm": bool(settings.GEMINI_API_KEY),
        "groq_llm_and_whisper": bool(settings.GROQ_API_KEY),
        "openai_llm_and_whisper": bool(settings.OPENAI_API_KEY),
        "agmarknet_data_gov_in": bool(settings.DATA_GOV_IN_API_KEY),
        "openweather": bool(settings.OPENWEATHER_API_KEY),
        "google_search": bool((settings.GOOGLE_SEARCH_API_KEY and settings.GOOGLE_SEARCH_CX) or settings.SERPER_API_KEY),
        "open_meteo_weather": True,
        "keyless_web_search": True,
    }

@router.get("/profile", response_model=FarmerProfileResponse)
def get_farmer_profile(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    profile = db.query(FarmerProfile).filter(FarmerProfile.user_id == current_user.id).first()
    if not profile:
        profile = FarmerProfile(user_id=current_user.id)
        db.add(profile)
        db.commit()
        db.refresh(profile)
    return profile

@router.put("/profile", response_model=FarmerProfileResponse)
def update_farmer_profile(
    profile_update: FarmerProfileUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    profile = db.query(FarmerProfile).filter(FarmerProfile.user_id == current_user.id).first()
    if not profile:
        profile = FarmerProfile(user_id=current_user.id)
        db.add(profile)
        
    update_data = profile_update.model_dump(exclude_unset=True)
    for field, val in update_data.items():
        setattr(profile, field, val)
        
    db.commit()
    db.refresh(profile)
    return profile

@router.get("/context", response_model=FarmerContext)
def get_farmer_context(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    profile = db.query(FarmerProfile).filter(FarmerProfile.user_id == current_user.id).first()
    if not profile:
        profile = FarmerProfile(user_id=current_user.id)
        db.add(profile)
        db.commit()
        db.refresh(profile)

    speech_profile = db.query(SpeechProfile).filter(
        SpeechProfile.farmer_profile_id == profile.id,
        SpeechProfile.status == "active"
    ).first()

    speech_summary = None
    if speech_profile:
        speech_summary = {
            "snr_db": speech_profile.snr_db,
            "clarity": speech_profile.audio_clarity,
            "speech_pace_wpm": speech_profile.speech_pace_wpm,
            "tts_speed_factor": speech_profile.tts_speed_factor,
            "estimated_wer": speech_profile.estimated_wer,
            "vocabulary_tokens_count": len(speech_profile.vocabulary_boost_tokens) if speech_profile.vocabulary_boost_tokens else 0
        }

    return {
        "farmer_id": profile.id,
        "full_name": current_user.full_name,
        "phone": current_user.phone,
        "location": f"{profile.village}, {profile.taluka}, {profile.district}, {profile.state}",
        "district": profile.district,
        "state": profile.state,
        "land_size_acres": profile.land_size_acres,
        "soil_type": profile.soil_type,
        "irrigation_type": profile.irrigation_type,
        "crops": profile.primary_crops or [],
        "preferred_language": profile.preferred_language,
        "has_speech_profile": speech_profile is not None,
        "speech_summary": speech_summary
    }
