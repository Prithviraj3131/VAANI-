from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.core.security import get_current_user
from app.models.user import User
from app.models.farmer import FarmerProfile
from app.services.weather_service import WeatherService

router = APIRouter(prefix="/weather", tags=["Weather Intelligence (Phase 8)"])


@router.get("/current")
def get_current_weather(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    profile = db.query(FarmerProfile).filter(FarmerProfile.user_id == current_user.id).first()
    if not profile:
        profile = FarmerProfile(user_id=current_user.id)
        db.add(profile)
        db.commit()
        db.refresh(profile)

    return WeatherService.get_weather_intelligence(db, profile)
