import os
import pytest
from fastapi.testclient import TestClient

os.environ["DISABLE_SQLALCHEMY_CEXT"] = "1"
os.environ["DATABASE_URL"] = "sqlite:///./test_vaani_p89.db"

from app.main import app, seed_default_data
from app.core.database import Base, engine

client = TestClient(app)


@pytest.fixture(scope="module", autouse=True)
def setup_test_db():
    Base.metadata.create_all(bind=engine)
    seed_default_data()
    yield
    if os.path.exists("./test_vaani_p89.db"):
        try:
            os.remove("./test_vaani_p89.db")
        except Exception:
            pass


def _get_auth_headers():
    login_res = client.post("/api/auth/login", json={"phone": "9822012345", "password": "farmer123"})
    assert login_res.status_code == 200
    token = login_res.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


def test_phase8_weather_intelligence():
    headers = _get_auth_headers()
    res = client.get("/api/weather/current", headers=headers)
    assert res.status_code == 200
    data = res.json()
    assert data["district"] == "Nashik"
    assert "temperature_c" in data["current"]
    assert len(data["forecast_7d"]) == 7
    assert len(data["advisories"]) >= 1


def test_phase9_rag_agricultural_knowledge():
    # 1. List seeded ICAR/MPKV/KVK documents
    docs_res = client.get("/api/knowledge/documents")
    assert docs_res.status_code == 200
    assert len(docs_res.json()) >= 5

    # 2. Query onion blight (करपा) and verify source attribution
    q_res = client.post(
        "/api/knowledge/query",
        json={"query": "माझ्या कांद्याच्या पानांवर करपा रोग आणि डाग पडले आहेत"},
    )
    assert q_res.status_code == 200
    q_data = q_res.json()
    assert q_data["is_grounded"] is True
    assert len(q_data["sources"]) >= 1
    assert "ICAR-DOGR" in q_data["sources"][0]["source_institution"]

    # 3. Query out-of-domain topic to verify uncertainty gating (no hallucination)
    unk_res = client.post(
        "/api/knowledge/query",
        json={"query": "quantum rocket propulsion fuel equation"},
    )
    assert unk_res.status_code == 200
    assert unk_res.json()["is_grounded"] is False

    # 4. Ingest a new verified document
    ing_res = client.post(
        "/api/knowledge/ingest",
        json={
            "title": "Kharif Onion Nursery Management",
            "source_institution": "KVK Nashik",
            "crop": "Onion",
            "content": "Raise onion seedlings on raised beds of 15 cm height for good drainage during monsoon.",
        },
    )
    assert ing_res.status_code == 200
    assert ing_res.json()["chunks_created"] >= 1
