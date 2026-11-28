import os
import re
import uuid
import asyncio
from typing import Dict, Any, Optional
from sqlalchemy.orm import Session

from app.core.config import settings
from app.models.farmer import FarmerProfile
from app.models.voice import SpeechProfile

# Neural Indic Voices supported by Edge TTS
INDIC_NEURAL_VOICES = {
    "mr": "mr-IN-AarohiNeural",     # Warm, clear Marathi female VAANI identity
    "hi": "hi-IN-SwaraNeural",      # Clear Hindi neural voice
    "en": "en-IN-NeerjaNeural",     # Clear Indian English neural voice
    "kn": "kn-IN-SapnaNeural",      # Clear Kannada neural voice
    "mr-en": "mr-IN-AarohiNeural",
    "hi-en": "hi-IN-SwaraNeural",
    "kn-en": "kn-IN-SapnaNeural",
}


class TTSService:
    @staticmethod
    def _speed_to_edge_rate(speed_factor: float) -> str:
        """Converts float speed factor (e.g. 0.92 or 1.05) to Edge TTS rate string like '-8%' or '+5%'."""
        pct = int(round((speed_factor - 1.0) * 100))
        if pct >= 0:
            return f"+{pct}%"
        return f"{pct}%"

    @staticmethod
    def _pitch_to_edge_pitch(pitch_factor: float) -> str:
        hz = int(round((pitch_factor - 1.0) * 30))
        return f"+{hz}Hz" if hz >= 0 else f"{hz}Hz"

    @staticmethod
    async def synthesize_speech(
        db: Session,
        farmer_profile: FarmerProfile,
        text: str,
        language: Optional[str] = None,
        speed_factor: Optional[float] = None,
        pitch_factor: Optional[float] = None,
    ) -> Dict[str, Any]:
        """
        Generates personalized Indic TTS audio using farmer's SpeechProfile preferences:
        - Preferred language
        - Speaking pace (tts_speed_factor)
        - Pitch & prosody
        Maintains consistent VAANI assistant voice identity (never clones farmer voice).
        """
        speech_profile = (
            db.query(SpeechProfile)
            .filter(SpeechProfile.farmer_profile_id == farmer_profile.id, SpeechProfile.status == "active")
            .first()
        )

        lang = language or (speech_profile.preferred_language if speech_profile else farmer_profile.preferred_language) or "mr"
        base_lang = lang.split("-")[0]
        rate_val = speed_factor if speed_factor is not None else (speech_profile.tts_speed_factor if speech_profile else 0.92)
        pitch_val = pitch_factor if pitch_factor is not None else (speech_profile.tts_pitch_factor if speech_profile else 1.0)

        voice_name = INDIC_NEURAL_VOICES.get(lang, INDIC_NEURAL_VOICES.get(base_lang, "mr-IN-AarohiNeural"))
        tts_text = re.sub(r"[*_`#]+", " ", text or "").strip()
        tts_text = re.sub(r"\s+", " ", tts_text)
        filename = f"vaani_tts_{uuid.uuid4().hex[:10]}.mp3"
        output_path = os.path.join(settings.TTS_OUTPUT_DIR, filename)

        # Try Edge-TTS first (supports neural Marathi/Hindi with rate & pitch control)
        try:
            import edge_tts

            rate_str = TTSService._speed_to_edge_rate(rate_val)
            pitch_str = TTSService._pitch_to_edge_pitch(pitch_val)
            communicate = edge_tts.Communicate(tts_text, voice_name, rate=rate_str, pitch=pitch_str)
            await communicate.save(output_path)

            if os.path.exists(output_path) and os.path.getsize(output_path) > 0:
                return {
                    "audio_url": f"/static/tts/{filename}",
                    "text": text,
                    "language": base_lang,
                    "speed_factor": rate_val,
                    "voice_name": voice_name,
                    "provider": "edge_neural_indic_tts",
                    "fallback_to_browser": False,
                }
        except Exception as e:
            print(f"Edge-TTS unavailable or offline ({e}), trying gTTS fallback...")

        # Fallback to gTTS
        try:
            from gtts import gTTS

            tts = gTTS(text=tts_text, lang=base_lang if base_lang in ["mr", "hi", "en", "kn"] else "mr", slow=(rate_val < 0.88))
            tts.save(output_path)
            if os.path.exists(output_path) and os.path.getsize(output_path) > 0:
                return {
                    "audio_url": f"/static/tts/{filename}",
                    "text": text,
                    "language": base_lang,
                    "speed_factor": rate_val,
                    "voice_name": f"gTTS-{base_lang}",
                    "provider": "gtts_indic",
                    "fallback_to_browser": False,
                }
        except Exception as e2:
            print(f"gTTS unavailable ({e2}), instructing frontend to use Web Speech Synthesis...")

        # Offline fallback: return personalized speech parameters for browser Web Speech API
        return {
            "audio_url": None,
            "text": text,
            "language": base_lang,
            "speed_factor": rate_val,
            "voice_name": "browser-indic-synthesis",
            "provider": "browser_webspeech_fallback",
            "fallback_to_browser": True,
        }
