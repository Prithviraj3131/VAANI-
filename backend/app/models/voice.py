from sqlalchemy import Column, Integer, String, Float, Boolean, ForeignKey, DateTime, Text, JSON
from sqlalchemy.orm import relationship
from datetime import datetime
from app.core.database import Base

class VoiceEnrollment(Base):
    __tablename__ = "voice_enrollments"

    id = Column(Integer, primary_key=True, index=True)
    farmer_profile_id = Column(Integer, ForeignKey("farmer_profiles.id", ondelete="CASCADE"), nullable=False)
    
    consent_given = Column(Boolean, default=True, nullable=False)
    consent_timestamp = Column(DateTime, default=datetime.utcnow)
    
    sample_type = Column(String(50), default="standard_paragraph") # standard_paragraph, keywords, spontaneous
    audio_filename = Column(String(255), nullable=False)
    file_path = Column(String(500), nullable=False)
    duration_seconds = Column(Float, default=0.0)
    expected_transcript = Column(Text, nullable=True)
    actual_transcript = Column(Text, nullable=True)
    
    created_at = Column(DateTime, default=datetime.utcnow)

    farmer_profile = relationship("FarmerProfile", back_populates="voice_enrollments")

class SpeechProfile(Base):
    __tablename__ = "speech_profiles"

    id = Column(Integer, primary_key=True, index=True)
    farmer_profile_id = Column(Integer, ForeignKey("farmer_profiles.id", ondelete="CASCADE"), unique=True, nullable=False)
    
    # Acoustic Features
    snr_db = Column(Float, default=24.5)  # Signal to Noise Ratio
    speech_rate_syllables_sec = Column(Float, default=3.8) # Normal speech: ~3-5
    speech_pace_wpm = Column(Float, default=115.0)
    pitch_f0_mean = Column(Float, default=145.0)
    pitch_f0_min = Column(Float, default=95.0)
    pitch_f0_max = Column(Float, default=220.0)
    pause_ratio = Column(Float, default=0.22)
    estimated_wer = Column(Float, default=0.08) # Word Error Rate vs standard Marathi paragraph
    audio_clarity = Column(String(50), default="High (Clear Audio)")
    
    # Personalization Adaptations
    preferred_language = Column(String(20), default="mr")
    tts_speed_factor = Column(Float, default=0.92) # Personalized TTS speaking rate (e.g. 0.85x to 1.1x)
    tts_pitch_factor = Column(Float, default=1.0)
    conversational_style = Column(String(50), default="respectful_elder_farmer") # conversational tone
    explanation_complexity = Column(String(50), default="simple_practical") # simple_practical, detailed, technical
    
    # Vocabulary & Lexicon Bias
    vocabulary_boost_tokens = Column(JSON, default=lambda: [
        "कांदा", "बाजारभाव", "लिलाव", "क्विंटल", "फवारणी", "ठिबक", 
        "खत", "युरिया", "डीएपी", "पाऊस", "हवामान", "लासलगाव", 
        "पिंपळगाव", "नाशिक", "करपा", "मावा", "तुडतुडे"
    ])
    dialect_markers = Column(JSON, default=lambda: {"bhaav": "बाजारभाव", "pani": "पाणी"})
    
    status = Column(String(30), default="active") # active, pending, deleted
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    farmer_profile = relationship("FarmerProfile", back_populates="speech_profile")


class TranscriptionLog(Base):
    __tablename__ = "transcription_logs"

    id = Column(Integer, primary_key=True, index=True)
    farmer_profile_id = Column(Integer, ForeignKey("farmer_profiles.id", ondelete="CASCADE"), nullable=False)
    
    raw_transcript = Column(Text, nullable=False)
    adapted_transcript = Column(Text, nullable=False)
    corrected_transcript = Column(Text, nullable=True)
    
    language_detected = Column(String(20), default="mr")
    confidence = Column(Float, default=0.85)
    is_uncertain = Column(Boolean, default=False)
    was_corrected = Column(Boolean, default=False)
    applied_adaptations = Column(JSON, default=list)
    asr_provider = Column(String(50), default="personalized_indic_adapter")
    
    created_at = Column(DateTime, default=datetime.utcnow)

