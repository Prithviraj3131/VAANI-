from pydantic import BaseModel, Field
from typing import Optional, List, Dict, Any
from datetime import datetime

class AcousticFeatures(BaseModel):
    duration_seconds: float
    snr_db: float
    speech_rate_syllables_sec: float
    speech_pace_wpm: float
    pitch_f0_mean: float
    pitch_f0_min: float
    pitch_f0_max: float
    pause_ratio: float
    estimated_wer: float
    audio_clarity: str
    tts_speed_factor: float

class SpeechProfileResponse(BaseModel):
    id: int
    farmer_profile_id: int
    snr_db: float
    speech_rate_syllables_sec: float
    speech_pace_wpm: float
    pitch_f0_mean: float
    pitch_f0_min: float
    pitch_f0_max: float
    pause_ratio: float
    estimated_wer: float
    audio_clarity: str
    preferred_language: str
    tts_speed_factor: float
    tts_pitch_factor: float
    conversational_style: str
    explanation_complexity: str
    vocabulary_boost_tokens: List[str]
    dialect_markers: Dict[str, Any]
    status: str
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True

class VoiceEnrollmentResponse(BaseModel):
    id: int
    sample_type: str
    duration_seconds: float
    audio_filename: str
    expected_transcript: Optional[str]
    actual_transcript: Optional[str] = None
    learned_pronunciations: Dict[str, str] = {}
    acoustic_features: AcousticFeatures
    speech_profile: SpeechProfileResponse
    message: str

class ASRTranscribeResponse(BaseModel):
    log_id: int
    raw_transcript: str
    adapted_transcript: str
    confidence: float
    is_uncertain: bool
    language_detected: str
    applied_vocab_tokens: List[str]
    dialect_adaptations: List[str]
    asr_provider: str

class ASRCorrectionRequest(BaseModel):
    log_id: Optional[int] = None
    original_text: str
    corrected_text: str
    language: str = "mr"

class ASRCorrectionResponse(BaseModel):
    message: str
    updated_dialect_markers: Dict[str, Any]
    updated_vocab_tokens: List[str]

class TTSRequest(BaseModel):
    text: str
    language: Optional[str] = None
    speed_factor: Optional[float] = None
    pitch_factor: Optional[float] = None

class TTSResponse(BaseModel):
    audio_url: Optional[str] = None
    text: str
    language: str
    speed_factor: float
    voice_name: str
    provider: str
    fallback_to_browser: bool = False

class TTSPreferencesUpdate(BaseModel):
    preferred_language: Optional[str] = None
    tts_speed_factor: Optional[float] = Field(default=None, ge=0.7, le=1.3)
    tts_pitch_factor: Optional[float] = Field(default=None, ge=0.8, le=1.2)
    explanation_complexity: Optional[str] = None
    conversational_style: Optional[str] = None

