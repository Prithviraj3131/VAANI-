import os
import io
import pytest
from PIL import Image
from fastapi.testclient import TestClient

os.environ["DISABLE_SQLALCHEMY_CEXT"] = "1"
os.environ["DATABASE_URL"] = "sqlite:///./test_vaani_p1011.db"

from app.main import app, seed_default_data
from app.core.database import Base, engine

client = TestClient(app)


@pytest.fixture(scope="module", autouse=True)
def setup_test_db():
    Base.metadata.create_all(bind=engine)
    seed_default_data()
    yield
    if os.path.exists("./test_vaani_p1011.db"):
        try:
            os.remove("./test_vaani_p1011.db")
        except Exception:
            pass


def _get_auth_headers():
    login_res = client.post("/api/auth/login", json={"phone": "9822012345", "password": "farmer123"})
    assert login_res.status_code == 200
    token = login_res.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


def test_phase10_crop_lifecycle_calendar_health_and_map():
    headers = _get_auth_headers()

    # 1. 11-Stage Crop Lifecycle
    lc_res = client.get("/api/crops/lifecycle", headers=headers)
    assert lc_res.status_code == 200
    assert len(lc_res.json()["stages"]) == 11

    upd_res = client.put("/api/crops/lifecycle/7", headers=headers)
    assert upd_res.status_code == 200
    assert upd_res.json()["current_stage_index"] == 7

    # 2. Farming Calendar
    cal_res = client.get("/api/crops/calendar", headers=headers)
    assert cal_res.status_code == 200
    assert len(cal_res.json()) >= 3

    add_res = client.post(
        "/api/crops/calendar",
        json={"title": "कांदा चाळ तपासणी", "category": "storage", "due_date": "Next Week", "priority": "low"},
        headers=headers,
    )
    assert add_res.status_code == 200

    # 3. Crop Health Image Analysis (synthesized green/yellow leaf test image)
    img = Image.new("RGB", (100, 100), color=(180, 165, 50))
    img_io = io.BytesIO()
    img.save(img_io, format="JPEG")
    img_io.seek(0)

    health_res = client.post(
        "/api/crops/health/analyze",
        files={"image": ("leaf.jpg", img_io, "image/jpeg")},
        data={"crop_name": "Onion (कांदा)"},
        headers=headers,
    )
    assert health_res.status_code == 200
    h_data = health_res.json()
    assert h_data["is_confirmed_diagnosis"] is False
    assert "symptom_metrics" in h_data
    assert h_data["confidence"] > 0.0

    # 4. APMC Map Locations
    map_res = client.get("/api/crops/mandi-map")
    assert map_res.status_code == 200
    assert len(map_res.json()["mandis"]) == 3


def test_phase11_end_to_end_personalized_voice_assistant_turn():
    headers = _get_auth_headers()

    # Complete Maharashtra Onion Farmer Demonstration Scenario:
    # "Vaani, majhya kandyacha aaj kay bhaav aahe?"
    res = client.post(
        "/api/voice/assistant-turn",
        data={"browser_transcript": "Vaani, majhya kandyacha aaj kay bhaav aahe?", "language": "mr"},
        headers=headers,
    )
    assert res.status_code == 200
    data = res.json()
    assert "कांद्याचा" in data["asr"]["adapted_transcript"]
    assert data["assistant"]["intent"] == "mandi_price"
    assert "लासलगाव" in data["assistant"]["reply"] or "2450" in data["assistant"]["reply"]
    assert data["tts"]["language"] == "mr"
    assert data["tts"]["speed_factor"] > 0.7


def test_phase11_live_voice_websocket():
    login_res = client.post("/api/auth/login", json={"phone": "9822012345", "password": "farmer123"})
    token = login_res.json()["access_token"]

    with client.websocket_connect("/api/voice/ws/live") as ws:
        ws.send_json({
            "token": token,
            "transcript": "Vaani majhya kandyacha aaj kay bhaav aahe",
            "language": "mr",
        })
        resp = ws.receive_json()
        assert "asr" in resp
        assert "कांद्याचा" in resp["asr"]["adapted_transcript"]
        assert resp["assistant"]["intent"] == "mandi_price"
        assert "tts" in resp
