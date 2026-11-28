from sqlalchemy import Column, Integer, String, Float, ForeignKey, DateTime, Text, JSON
from sqlalchemy.orm import relationship
from datetime import datetime
from app.core.database import Base

class FarmerProfile(Base):
    __tablename__ = "farmer_profiles"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), unique=True, nullable=False)
    
    # Location
    state = Column(String(50), default="Maharashtra")
    district = Column(String(50), default="Nashik")
    taluka = Column(String(50), default="Niphad")
    village = Column(String(100), default="Lasalgaon")
    pincode = Column(String(10), nullable=True)
    
    # Farm Parameters
    land_size_acres = Column(Float, default=3.0)
    soil_type = Column(String(50), default="काळी माती (Black Soil)")
    irrigation_type = Column(String(50), default="ठिबक सिंचन (Drip Irrigation)")
    primary_crops = Column(JSON, default=lambda: ["Onion (कांदा)", "Soybean (सोयाबीन)"])
    farming_type = Column(String(50), default="पारंपरिक + आधुनिक (Mixed)")
    
    # Language & Interaction preferences
    preferred_language = Column(String(20), default="mr")  # mr, hi, en
    preferred_dialect = Column(String(50), default="Deshi Marathi (Nashik/Marathwada)")
    
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    user = relationship("User", back_populates="farmer_profile")
    speech_profile = relationship("SpeechProfile", back_populates="farmer_profile", uselist=False, cascade="all, delete-orphan")
    voice_enrollments = relationship("VoiceEnrollment", back_populates="farmer_profile", cascade="all, delete-orphan")
