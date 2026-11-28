from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import get_current_user
from app.models.user import User
from app.models.farmer import FarmerProfile
from app.models.voice import SpeechProfile
from app.schemas.voice import TTSRequest, TTSResponse, TTSPreferencesUpdate
from app.services.tts_service import TTSService

router = APIRouter(prefix="/tts", tags=["Personalized Indic TTS"])


@router.post("/synthesize", response_model=TTSResponse)
async def synthesize_speech(
    req: TTSRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    profile = db.query(FarmerProfile).filter(FarmerProfile.user_id == current_user.id).first()
    if not profile:
        profile = FarmerProfile(user_id=current_user.id)
        db.add(profile)
        db.commit()
        db.refresh(profile)

    result = await TTSService.synthesize_speech(
        db=db,
        farmer_profile=profile,
        text=req.text,
        language=req.language,
        speed_factor=req.speed_factor,
        pitch_factor=req.pitch_factor,
    )
    return result


@router.get("/preferences")
def get_tts_preferences(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    profile = db.query(FarmerProfile).filter(FarmerProfile.user_id == current_user.id).first()
    if not profile:
        raise HTTPException(status_code=404, detail="Farmer profile not found")

    sp = (
        db.query(SpeechProfile)
        .filter(SpeechProfile.farmer_profile_id == profile.id, SpeechProfile.status == "active")
        .first()
    )
    return {
        "preferred_language": sp.preferred_language if sp else profile.preferred_language,
        "tts_speed_factor": sp.tts_speed_factor if sp else 0.92,
        "tts_pitch_factor": sp.tts_pitch_factor if sp else 1.0,
        "explanation_complexity": sp.explanation_complexity if sp else "simple_practical",
        "conversational_style": sp.conversational_style if sp else "respectful_elder_farmer",
        "has_active_profile": sp is not None,
    }


@router.put("/preferences")
def update_tts_preferences(
    prefs: TTSPreferencesUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    profile = db.query(FarmerProfile).filter(FarmerProfile.user_id == current_user.id).first()
    if not profile:
        raise HTTPException(status_code=404, detail="Farmer profile not found")

    sp = db.query(SpeechProfile).filter(SpeechProfile.farmer_profile_id == profile.id).first()
    if not sp:
        sp = SpeechProfile(farmer_profile_id=profile.id, status="active")
        db.add(sp)

    update_data = prefs.model_dump(exclude_unset=True)
    for k, v in update_data.items():
        setattr(sp, k, v)
        if k == "preferred_language":
            profile.preferred_language = v

    sp.status = "active"
    db.commit()
    db.refresh(sp)
    return {
        "message": "Personalized TTS output preferences updated.",
        "preferred_language": sp.preferred_language,
        "tts_speed_factor": sp.tts_speed_factor,
        "tts_pitch_factor": sp.tts_pitch_factor,
        "explanation_complexity": sp.explanation_complexity,
        "conversational_style": sp.conversational_style,
    }
