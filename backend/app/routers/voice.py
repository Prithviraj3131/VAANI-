from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form, status, WebSocket, WebSocketDisconnect
from sqlalchemy.orm import Session
from typing import Optional
from app.core.database import get_db
from app.core.security import get_current_user, get_current_user_optional
from app.models.user import User
from app.models.farmer import FarmerProfile
from app.models.voice import SpeechProfile, VoiceEnrollment
from app.schemas.voice import VoiceEnrollmentResponse, SpeechProfileResponse
from app.services.speech_profile_service import SpeechProfileService
from app.services.audio_processor import STANDARD_MARATHI_PARAGRAPH, STANDARD_MARATHI_KEYWORDS

router = APIRouter(prefix="/voice", tags=["Voice Enrollment & Personalization"])

@router.get("/standard-text")
def get_standard_text():
    """Returns the standardized enrollment paragraph broken into 6 parts for the stepped reader UI, plus keywords."""
    parts = [
        "माझे नाव __________ आहे. मी __________ गावात राहतो आणि शेती हा माझा मुख्य व्यवसाय आहे. माझ्याकडे दोन एकर जमीन आहे, ज्यामध्ये मी गहू, तांदूळ, ज्वारी, बाजरी, मका, ऊस आणि भाजीपाला पिकवतो. माझ्या शेतातील माती काळी, लाल किंवा मध्यम प्रकारची आहे. मी पिकांना योग्य वेळी पाणी देतो आणि हवामानाचा अंदाज घेऊन शेतीची कामे करतो.",
        "मला पाऊस, तापमान, वाऱ्याचा वेग, जमिनीतील ओलावा आणि पाण्याची पातळी यांची माहिती हवी असते. माझ्या पिकांवर कीड किंवा रोग पडल्यास त्यावर योग्य उपाय काय करावा? कोणते खत वापरावे, किती प्रमाणात वापरावे आणि औषध फवारणी कधी करावी, हे मला समजावून सांगा.",
        "आज सकाळी मी शेतात गेलो होतो. तिथे पिकांची पाने पिवळी पडलेली दिसली. काही झाडांची वाढ कमी झाली आहे. मला याचे कारण समजून घ्यायचे आहे. उद्या पाऊस पडणार आहे का? बाजारात कांदा, टोमॅटो, सोयाबीन आणि कापसाचे आजचे भाव किती आहेत?",
        "माझ्या गावापासून कृषी केंद्र किती दूर आहे? मला जवळच्या बाजारपेठेची माहिती द्या. जर माझ्या शेतात पाण्याची कमतरता असेल, तर मी कोणती पिके घ्यावीत? कमी खर्चात जास्त उत्पादन कसे मिळवता येईल?",
        "एक, दोन, तीन, चार, पाच, दहा, वीस, पन्नास आणि शंभर. सकाळी सहा वाजता, दुपारी बारा वाजता आणि संध्याकाळी सात वाजता मी शेतातील कामे करतो.",
        "मला शेतीविषयी योग्य, सोपी आणि विश्वासार्ह माहिती हवी आहे. कृपया माझ्याशी माझ्या भाषेत बोला. मला एखादी गोष्ट समजली नाही, तर ती पुन्हा सोप्या शब्दांत समजावून सांगा. धन्यवाद!"
    ]
    return {
        "title": "शेतकरी संवाद",
        "language": "mr",
        "full_text": STANDARD_MARATHI_PARAGRAPH,
        "parts": parts,
        "total_parts": len(parts),
        "keywords": STANDARD_MARATHI_KEYWORDS
    }

@router.post("/enroll", response_model=VoiceEnrollmentResponse)
async def enroll_voice(
    audio: UploadFile = File(...),
    sample_type: str = Form("standard_paragraph"),
    expected_text: Optional[str] = Form(None),
    consent_given: bool = Form(True),
    current_user: Optional[User] = Depends(get_current_user_optional),
    db: Session = Depends(get_db)
):
    if not current_user:
        current_user = db.query(User).first()
    if not current_user:
        raise HTTPException(status_code=404, detail="No farmer user registered")

    profile = db.query(FarmerProfile).filter(FarmerProfile.user_id == current_user.id).first()
    if not profile:
        profile = FarmerProfile(user_id=current_user.id)
        db.add(profile)
        db.commit()
        db.refresh(profile)

    if not consent_given:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Explicit farmer consent is required prior to recording and analyzing voice data."
        )

    enrollment, speech_profile, acoustic_features = SpeechProfileService.process_and_save_enrollment(
        db=db,
        farmer_profile=profile,
        audio_file=audio,
        sample_type=sample_type,
        expected_text=expected_text,
        consent_given=consent_given
    )

    return {
        "id": enrollment.id,
        "sample_type": enrollment.sample_type,
        "duration_seconds": enrollment.duration_seconds,
        "audio_filename": enrollment.audio_filename,
        "expected_transcript": enrollment.expected_transcript,
        "actual_transcript": enrollment.actual_transcript,
        "learned_pronunciations": acoustic_features.get("learned_pronunciations", {}),
        "acoustic_features": acoustic_features,
        "speech_profile": speech_profile,
        "message": "Voice profile successfully enrolled and personalized acoustic parameters calibrated."
    }

@router.get("/profile", response_model=Optional[SpeechProfileResponse])
def get_speech_profile(
    current_user: Optional[User] = Depends(get_current_user_optional),
    db: Session = Depends(get_db)
):
    if not current_user:
        current_user = db.query(User).first()
    if not current_user:
        return None
    profile = db.query(FarmerProfile).filter(FarmerProfile.user_id == current_user.id).first()
    if not profile:
        return None
    speech_profile = db.query(SpeechProfile).filter(
        SpeechProfile.farmer_profile_id == profile.id,
        SpeechProfile.status == "active"
    ).first()
    return speech_profile

@router.delete("/profile")
def delete_speech_profile(
    current_user: Optional[User] = Depends(get_current_user_optional),
    db: Session = Depends(get_db)
):
    if not current_user:
        current_user = db.query(User).first()
    if not current_user:
        raise HTTPException(status_code=404, detail="User not found")
    profile = db.query(FarmerProfile).filter(FarmerProfile.user_id == current_user.id).first()
    if not profile:
        raise HTTPException(status_code=404, detail="Profile not found")
        
    SpeechProfileService.delete_voice_data(db, profile)
    return {"message": "All voice recordings and personalized speech profile data have been securely deleted."}


@router.delete("/pronunciations")
def remove_pronunciation_marker(
    key: str,
    current_user: Optional[User] = Depends(get_current_user_optional),
    db: Session = Depends(get_db),
):
    if not current_user:
        current_user = db.query(User).first()
    if not current_user:
        raise HTTPException(status_code=404, detail="User not found")
    profile = db.query(FarmerProfile).filter(FarmerProfile.user_id == current_user.id).first()
    if not profile:
        raise HTTPException(status_code=404, detail="Profile not found")

    speech_profile = db.query(SpeechProfile).filter(SpeechProfile.farmer_profile_id == profile.id).first()
    if speech_profile and speech_profile.dialect_markers and key in speech_profile.dialect_markers:
        markers = dict(speech_profile.dialect_markers)
        del markers[key]
        speech_profile.dialect_markers = markers
        db.commit()
        db.refresh(speech_profile)
    return {"dialect_markers": speech_profile.dialect_markers if speech_profile else {}}


@router.post("/assistant-turn")
async def personalized_voice_assistant_turn(
    audio: Optional[UploadFile] = File(None),
    browser_transcript: Optional[str] = Form(None),
    session_id: Optional[int] = Form(None),
    language: Optional[str] = Form(None),
    current_user: Optional[User] = Depends(get_current_user_optional),
    db: Session = Depends(get_db),
):
    """
    Unified End-to-End Bidirectional Personalized Voice Assistance Pipeline:
    1. Whisper Flow ASR + SpeechProfile Vocabulary/Dialect Adaptation
    2. Intent Recognition + Farmer Profile Context + RAG/Mandi/Weather Grounding
    3. Personalized Indic Speech Generation (TTS) at farmer's calibrated pace
    """
    import time
    from app.services.asr_service import ASRService
    from app.services.conversational_service import ConversationalService
    from app.services.tts_service import TTSService

    t0 = time.perf_counter()
    if not current_user:
        current_user = db.query(User).first()
    if not current_user:
        raise HTTPException(status_code=404, detail="No farmer user registered")

    profile = db.query(FarmerProfile).filter(FarmerProfile.user_id == current_user.id).first()
    if not profile:
        profile = FarmerProfile(user_id=current_user.id)
        db.add(profile)
        db.commit()
        db.refresh(profile)

    lang_hint = language or profile.preferred_language or "mr"

    # Stage 1: Personalized ASR
    log, applied_vocab = ASRService.process_transcription(
        db=db,
        farmer_profile=profile,
        browser_transcript=browser_transcript,
        audio_file=audio,
        language_hint=lang_hint,
    )

    # Stage 2: Conversational AI & Grounding
    chat_res = ConversationalService.generate_response(
        db=db,
        farmer_profile=profile,
        farmer_name=current_user.full_name,
        query=log.adapted_transcript,
        session_id=session_id,
        language=lang_hint,
    )

    # Stage 3: Personalized Speech Generation (TTS)
    tts_res = await TTSService.synthesize_speech(
        db=db,
        farmer_profile=profile,
        text=chat_res["reply"],
        language=chat_res["language"],
    )

    latency_ms = int(round((time.perf_counter() - t0) * 1000))
    return {
        "session_id": chat_res["session_id"],
        "asr": {
            "log_id": log.id,
            "raw_transcript": log.raw_transcript,
            "adapted_transcript": log.adapted_transcript,
            "confidence": log.confidence,
            "is_uncertain": log.is_uncertain,
            "applied_vocab_tokens": applied_vocab,
            "dialect_adaptations": log.applied_adaptations or [],
            "provider": log.asr_provider,
        },
        "assistant": {
            "reply": chat_res["reply"],
            "intent": chat_res["intent"],
            "confidence": chat_res["confidence"],
            "ui_action": chat_res["ui_action"],
            "sources": chat_res["sources"],
            "location_recommendation": chat_res.get("location_recommendation"),
        },
        "tts": tts_res,
        "total_latency_ms": latency_ms,
    }


@router.websocket("/ws/live")
async def live_voice_websocket(websocket: WebSocket, db: Session = Depends(get_db)):
    """
    Persistent low-latency WebSocket for Live Hands-Free Voice Assistant.
    Receives JSON turns {token, transcript, session_id, language} or audio,
    runs Personalized ASR + Conversational AI + Personalized TTS, and streams back the response.
    """
    import time
    import jwt
    from app.core.config import settings
    from app.services.asr_service import ASRService
    from app.services.conversational_service import ConversationalService
    from app.services.tts_service import TTSService

    await websocket.accept()
    try:
        while True:
            payload = await websocket.receive_json()
            t0 = time.perf_counter()

            token = payload.get("token")
            transcript = (payload.get("transcript") or "").strip()
            session_id = payload.get("session_id")
            language = payload.get("language") or "mr"

            # Resolve user from JWT token (or fallback to demo user)
            user = None
            if token:
                try:
                    decoded = jwt.decode(token, settings.SECRET_KEY, algorithms=[settings.ALGORITHM])
                    uid = decoded.get("sub")
                    if uid:
                        user = db.query(User).filter(User.id == int(uid)).first()
                except Exception:
                    user = None
            if not user:
                user = db.query(User).first()

            if not user:
                await websocket.send_json({"error": "No farmer user found"})
                continue

            profile = db.query(FarmerProfile).filter(FarmerProfile.user_id == user.id).first()
            if not profile:
                profile = FarmerProfile(user_id=user.id)
                db.add(profile)
                db.commit()
                db.refresh(profile)

            log, applied_vocab = ASRService.process_transcription(
                db=db,
                farmer_profile=profile,
                browser_transcript=transcript,
                audio_file=None,
                language_hint=language,
            )

            chat_res = ConversationalService.generate_response(
                db=db,
                farmer_profile=profile,
                farmer_name=user.full_name,
                query=log.adapted_transcript,
                session_id=session_id,
                language=language,
            )

            tts_res = await TTSService.synthesize_speech(
                db=db,
                farmer_profile=profile,
                text=chat_res["reply"],
                language=chat_res["language"],
            )

            latency_ms = int(round((time.perf_counter() - t0) * 1000))
            await websocket.send_json({
                "session_id": chat_res["session_id"],
                "asr": {
                    "log_id": log.id,
                    "raw_transcript": log.raw_transcript,
                    "adapted_transcript": log.adapted_transcript,
                    "confidence": log.confidence,
                    "is_uncertain": log.is_uncertain,
                    "applied_vocab_tokens": applied_vocab,
                    "dialect_adaptations": log.applied_adaptations or [],
                    "provider": "live_ws_whisper_flow",
                },
                "assistant": {
                    "reply": chat_res["reply"],
                    "intent": chat_res["intent"],
                    "confidence": chat_res["confidence"],
                    "ui_action": chat_res["ui_action"],
                    "sources": chat_res["sources"],
                    "location_recommendation": chat_res.get("location_recommendation"),
                },
                "tts": tts_res,
                "total_latency_ms": latency_ms,
            })
    except WebSocketDisconnect:
        pass
