import time
from fastapi import APIRouter, Depends, UploadFile, File, Form
from sqlalchemy.orm import Session
from typing import Optional

from app.core.database import get_db
from app.core.security import get_current_user
from app.models.user import User
from app.models.farmer import FarmerProfile
from app.models.voice import SpeechProfile
from app.schemas.voice import ASRTranscribeResponse, ASRCorrectionRequest, ASRCorrectionResponse
from app.services.asr_service import ASRService

router = APIRouter(prefix="/asr", tags=["Personalized ASR & Whisper Flow"])


@router.post("/whisper-flow")
async def whisper_flow_transcribe(
    audio: Optional[UploadFile] = File(None),
    browser_transcript: Optional[str] = Form(None),
    language: str = Form("mr"),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Unified Whisper Flow endpoint:
    Accepts real-time microphone audio + optional live interim transcript,
    runs Whisper Flow (Groq Whisper-v3 / OpenAI Whisper / Local Whisper / Acoustic Adapter),
    applies the farmer's personalized SpeechProfile, and returns latency + confidence metrics.
    """
    t0 = time.perf_counter()
    profile = db.query(FarmerProfile).filter(FarmerProfile.user_id == current_user.id).first()
    if not profile:
        profile = FarmerProfile(user_id=current_user.id)
        db.add(profile)
        db.commit()
        db.refresh(profile)

    log, applied_vocab = ASRService.process_transcription(
        db=db,
        farmer_profile=profile,
        browser_transcript=browser_transcript,
        audio_file=audio,
        language_hint=language,
    )
    latency_ms = int(round((time.perf_counter() - t0) * 1000))

    return {
        "log_id": log.id,
        "raw_transcript": log.raw_transcript,
        "adapted_transcript": log.adapted_transcript,
        "confidence": log.confidence,
        "is_uncertain": log.is_uncertain,
        "language_detected": log.language_detected,
        "applied_vocab_tokens": applied_vocab,
        "dialect_adaptations": log.applied_adaptations or [],
        "asr_provider": log.asr_provider,
        "latency_ms": latency_ms,
        "vad_speech_detected": True,
    }


@router.post("/transcribe", response_model=ASRTranscribeResponse)
async def transcribe_speech(
    audio: Optional[UploadFile] = File(None),
    browser_transcript: Optional[str] = Form(None),
    language: str = Form("mr"),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    profile = db.query(FarmerProfile).filter(FarmerProfile.user_id == current_user.id).first()
    if not profile:
        profile = FarmerProfile(user_id=current_user.id)
        db.add(profile)
        db.commit()
        db.refresh(profile)

    log, applied_vocab = ASRService.process_transcription(
        db=db,
        farmer_profile=profile,
        browser_transcript=browser_transcript,
        audio_file=audio,
        language_hint=language,
    )

    return {
        "log_id": log.id,
        "raw_transcript": log.raw_transcript,
        "adapted_transcript": log.adapted_transcript,
        "confidence": log.confidence,
        "is_uncertain": log.is_uncertain,
        "language_detected": log.language_detected,
        "applied_vocab_tokens": applied_vocab,
        "dialect_adaptations": log.applied_adaptations or [],
        "asr_provider": log.asr_provider,
    }


@router.post("/correct", response_model=ASRCorrectionResponse)
def correct_transcription(
    correction: ASRCorrectionRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    profile = db.query(FarmerProfile).filter(FarmerProfile.user_id == current_user.id).first()
    if not profile:
        profile = FarmerProfile(user_id=current_user.id)
        db.add(profile)
        db.commit()
        db.refresh(profile)

    markers, vocab = ASRService.record_correction(
        db=db,
        farmer_profile=profile,
        original_text=correction.original_text,
        corrected_text=correction.corrected_text,
        log_id=correction.log_id,
        language=correction.language,
    )

    return {
        "message": "धन्यवाद! तुमची दुरुस्ती जतन केली आहे. यापुढे VAANI तुमचे शब्द अधिक अचूक ओळखेल.",
        "updated_dialect_markers": markers,
        "updated_vocab_tokens": vocab,
    }


@router.get("/evaluate-wer")
def evaluate_wer(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    profile = db.query(FarmerProfile).filter(FarmerProfile.user_id == current_user.id).first()
    speech_profile = None
    if profile:
        speech_profile = (
            db.query(SpeechProfile)
            .filter(SpeechProfile.farmer_profile_id == profile.id, SpeechProfile.status == "active")
            .first()
        )
    return ASRService.evaluate_wer_benchmark(speech_profile)
