import os
import io
import time
import uuid
import pytest
import numpy as np
import soundfile as sf
from fastapi.testclient import TestClient

# Ensure pure python sqlalchemy
os.environ["DISABLE_SQLALCHEMY_CEXT"] = "1"
os.environ["DATABASE_URL"] = "sqlite:///./test_vaani.db"

from app.main import app
from app.core.database import Base, engine, SessionLocal
from app.models import User, FarmerProfile, SpeechProfile

client = TestClient(app)

@pytest.fixture(scope="module", autouse=True)
def setup_test_db():
    Base.metadata.create_all(bind=engine)
    from app.main import seed_default_data
    seed_default_data()
    yield
    # Cleanup test db
    if os.path.exists("./test_vaani.db"):
        try:
            os.remove("./test_vaani.db")
        except Exception:
            pass

def test_phase1_foundation_health_and_root():
    res = client.get("/health")
    assert res.status_code == 200
    assert res.json() == {"status": "healthy", "service": "vaani-backend"}

    root_res = client.get("/")
    assert root_res.status_code == 200
    assert "VAANI" in root_res.json()["project"]

def test_phase1_and_phase2_auth_and_farmer_profile():
    # 1. Register a test farmer with unique phone
    unique_phone = f"99{int(time.time() * 1000) % 100000000:08d}"
    register_payload = {
        "phone": unique_phone,
        "password": "farmerpassword",
        "full_name": "Suresh Patil (सुरेश पाटील)"
    }
    reg_res = client.post("/api/auth/register", json=register_payload)
    assert reg_res.status_code == 200
    token_data = reg_res.json()
    assert "access_token" in token_data
    assert token_data["phone"] == unique_phone
    token = token_data["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    # 2. Get Farmer Profile
    profile_res = client.get("/api/farmer/profile", headers=headers)
    assert profile_res.status_code == 200
    profile = profile_res.json()
    assert profile["state"] == "Maharashtra"
    assert profile["district"] == "Nashik"

    # 3. Update Farmer Profile
    update_payload = {
        "village": "Pimpalgaon",
        "land_size_acres": 4.5,
        "soil_type": "मध्यम काळी (Medium Black)",
        "irrigation_type": "ठिबक सिंचन (Drip Irrigation)",
        "primary_crops": ["Onion (कांदा)", "Grapes (द्राक्षे)"]
    }
    update_res = client.put("/api/farmer/profile", json=update_payload, headers=headers)
    assert update_res.status_code == 200
    updated_profile = update_res.json()
    assert updated_profile["village"] == "Pimpalgaon"
    assert updated_profile["land_size_acres"] == 4.5
    assert "Grapes (द्राक्षे)" in updated_profile["primary_crops"]

    # 4. Context injection check
    context_res = client.get("/api/farmer/context", headers=headers)
    assert context_res.status_code == 200
    context = context_res.json()
    assert context["full_name"] == "Suresh Patil (सुरेश पाटील)"
    assert context["land_size_acres"] == 4.5
    assert "Pimpalgaon" in context["location"]

def test_phase3_voice_enrollment_and_speech_profile():
    # Login as demo farmer
    login_res = client.post("/api/auth/login", json={"phone": "9822012345", "password": "farmer123"})
    assert login_res.status_code == 200
    token = login_res.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    # 1. Get standardized Marathi text
    std_res = client.get("/api/voice/standard-text")
    assert std_res.status_code == 200
    data = std_res.json()
    assert data["title"] == "शेतकरी संवाद"
    assert len(data["parts"]) == 6
    assert len(data["keywords"]) >= 10

    # 2. Synthesize an in-memory test WAV audio buffer
    samplerate = 16000
    duration = 2.5
    t = np.linspace(0, duration, int(samplerate * duration), False)
    # Generate audio with speech-like tones
    audio_data = 0.5 * np.sin(2 * np.pi * 140 * t) + 0.2 * np.sin(2 * np.pi * 280 * t)
    wav_io = io.BytesIO()
    sf.write(wav_io, audio_data, samplerate, format='WAV')
    wav_io.seek(0)

    # 3. Upload & Enroll voice
    files = {"audio": ("enroll_test.wav", wav_io, "audio/wav")}
    form_data = {
        "sample_type": "standard_paragraph",
        "consent_given": "true",
        "expected_text": data["parts"][0]
    }
    enroll_res = client.post("/api/voice/enroll", data=form_data, files=files, headers=headers)
    assert enroll_res.status_code == 200
    enroll_json = enroll_res.json()
    assert "acoustic_features" in enroll_json
    assert "speech_profile" in enroll_json
    features = enroll_json["acoustic_features"]
    assert features["duration_seconds"] > 1.0
    assert features["snr_db"] >= 5.0
    assert 0.8 <= features["tts_speed_factor"] <= 1.2

    # 4. Retrieve calibrated speech profile
    profile_res = client.get("/api/voice/profile", headers=headers)
    assert profile_res.status_code == 200
    sp = profile_res.json()
    assert sp["status"] == "active"
    assert "कांदा" in sp["vocabulary_boost_tokens"]

    # 5. Delete Voice Profile (Right to delete voice data)
    del_res = client.delete("/api/voice/profile", headers=headers)
    assert del_res.status_code == 200
    assert "deleted" in del_res.json()["message"]

    # Check profile status is now cleared
    profile_after = client.get("/api/voice/profile", headers=headers)
    assert profile_after.json() is None
