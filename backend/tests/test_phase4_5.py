import os
import pytest
from fastapi.testclient import TestClient

os.environ["DISABLE_SQLALCHEMY_CEXT"] = "1"
os.environ["DATABASE_URL"] = "sqlite:///./test_vaani_p45.db"

from app.main import app, seed_default_data
from app.core.database import Base, engine

client = TestClient(app)


@pytest.fixture(scope="module", autouse=True)
def setup_test_db():
    Base.metadata.create_all(bind=engine)
    seed_default_data()
    yield
    if os.path.exists("./test_vaani_p45.db"):
        try:
            os.remove("./test_vaani_p45.db")
        except Exception:
            pass


def _get_auth_headers():
    login_res = client.post("/api/auth/login", json={"phone": "9822012345", "password": "farmer123"})
    assert login_res.status_code == 200
    token = login_res.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


def test_phase4_personalized_asr_and_correction():
    headers = _get_auth_headers()

    # 1. Transcribe code-switched Maharashtra farmer query
    res = client.post(
        "/api/asr/transcribe",
        data={"browser_transcript": "Vaani majhya kandyacha aaj kay bhaav aahe", "language": "mr"},
        headers=headers,
    )
    assert res.status_code == 200
    data = res.json()
    assert "कांद्याचा" in data["adapted_transcript"]
    assert ("बाजारभाव" in data["adapted_transcript"] or "दर/किंमत" in data["adapted_transcript"])
    assert data["confidence"] >= 0.7
    assert len(data["dialect_adaptations"]) >= 1

    # 2. Submit farmer correction and verify SpeechProfile learns dialect marker
    corr_res = client.post(
        "/api/asr/correct",
        json={
            "log_id": data["log_id"],
            "original_text": "लासल गाव भाव",
            "corrected_text": "लासलगाव बाजारभाव",
            "language": "mr",
        },
        headers=headers,
    )
    assert corr_res.status_code == 200
    corr_data = corr_res.json()
    assert "लासलगाव" in corr_data["updated_vocab_tokens"]

    # 3. Verify WER benchmark endpoint
    wer_res = client.get("/api/asr/evaluate-wer", headers=headers)
    assert wer_res.status_code == 200
    wer_data = wer_res.json()
    assert "average_wer" in wer_data
    assert (
        wer_data["average_wer"]["asr_with_personalized_layer"]
        <= wer_data["average_wer"]["general_multilingual_asr"]
    )


def test_phase4_whisper_flow_endpoint():
    headers = _get_auth_headers()
    import io
    import numpy as np
    import soundfile as sf

    sr = 16000
    t = np.linspace(0, 1.0, sr, False)
    audio_data = 0.4 * np.sin(2 * np.pi * 150 * t)
    wav_io = io.BytesIO()
    sf.write(wav_io, audio_data, sr, format="WAV")
    wav_io.seek(0)

    res = client.post(
        "/api/asr/whisper-flow",
        files={"audio": ("flow_test.wav", wav_io, "audio/wav")},
        data={"browser_transcript": "lasalgao kanda bhaav", "language": "mr"},
        headers=headers,
    )
    assert res.status_code == 200
    data = res.json()
    assert data["vad_speech_detected"] is True
    assert "latency_ms" in data
    assert "लासलगाव" in data["adapted_transcript"]
    assert "कांदा" in data["adapted_transcript"]


def test_phase5_personalized_tts_and_preferences():
    headers = _get_auth_headers()

    # 1. Get TTS preferences
    pref_res = client.get("/api/tts/preferences", headers=headers)
    assert pref_res.status_code == 200
    assert pref_res.json()["preferred_language"] == "mr"

    # 2. Update TTS speed factor & complexity
    upd_res = client.put(
        "/api/tts/preferences",
        json={"tts_speed_factor": 0.85, "explanation_complexity": "simple_practical"},
        headers=headers,
    )
    assert upd_res.status_code == 200
    assert upd_res.json()["tts_speed_factor"] == 0.85

    # 3. Synthesize Marathi speech
    tts_res = client.post(
        "/api/tts/synthesize",
        json={"text": "लासलगाव बाजारात कांद्याचा भाव २४५० रुपये आहे.", "language": "mr"},
        headers=headers,
    )
    assert tts_res.status_code == 200
    tts_data = tts_res.json()
    assert tts_data["language"] == "mr"
    assert tts_data["speed_factor"] == 0.85
    assert tts_data["voice_name"] != ""
