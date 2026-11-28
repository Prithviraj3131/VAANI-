import os
import pytest
from fastapi.testclient import TestClient

os.environ["DISABLE_SQLALCHEMY_CEXT"] = "1"
os.environ["DATABASE_URL"] = "sqlite:///./test_vaani_p67.db"

from app.main import app, seed_default_data
from app.core.database import Base, engine

client = TestClient(app)


@pytest.fixture(scope="module", autouse=True)
def setup_test_db():
    Base.metadata.create_all(bind=engine)
    seed_default_data()
    yield
    if os.path.exists("./test_vaani_p67.db"):
        try:
            os.remove("./test_vaani_p67.db")
        except Exception:
            pass


def _get_auth_headers():
    login_res = client.post("/api/auth/login", json={"phone": "9822012345", "password": "farmer123"})
    assert login_res.status_code == 200
    token = login_res.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


def test_phase6_conversational_ai_and_intent_routing():
    headers = _get_auth_headers()

    # 1. Mandi Price query in Marathi
    res1 = client.post(
        "/api/chat/ask",
        json={"query": "माझ्या कांद्याचा आज काय भाव आहे?", "language": "mr"},
        headers=headers,
    )
    assert res1.status_code == 200
    d1 = res1.json()
    assert d1["intent"] == "mandi_price"
    assert d1["session_id"] is not None
    assert "२४५०" in d1["reply"] or "2450" in d1["reply"] or "लासलगाव" in d1["reply"]

    # 2. Follow-up graph query in Hinglish
    res2 = client.post(
        "/api/chat/ask",
        json={"query": "Pichle mahine ka graph dikhao", "session_id": d1["session_id"], "language": "mr"},
        headers=headers,
    )
    assert res2.status_code == 200
    d2 = res2.json()
    assert d2["intent"] == "mandi_trend_graph"
    assert d2["ui_action"] == "show_mandi_chart"

    # 3. Conversation history persistence
    hist_res = client.get(f"/api/chat/history?session_id={d1['session_id']}", headers=headers)
    assert hist_res.status_code == 200
    assert len(hist_res.json()["messages"]) == 4


def test_phase7_smart_mandi_intelligence():
    # 1. Compare nearby mandis
    comp_res = client.get("/api/mandi/compare?commodity=Onion&quantity_qtl=50")
    assert comp_res.status_code == 200
    comp = comp_res.json()
    assert len(comp["markets"]) >= 3
    top = comp["markets"][0]
    assert top["gross_revenue"] == top["modal_price_rs_qtl"] * 50
    assert top["estimated_net_revenue"] < top["gross_revenue"]

    # 2. Historical trends
    trend_res = client.get("/api/mandi/trends?market_name=Lasalgaon+APMC&days=30")
    assert trend_res.status_code == 200
    assert len(trend_res.json()["series"]) == 7

    # 3. Net return calculator endpoint
    calc_res = client.post(
        "/api/mandi/calculate-net-return",
        json={
            "modal_price_rs_qtl": 2450,
            "quantity_qtl": 50,
            "transport_cost_per_qtl": 65,
            "handling_cost_per_qtl": 25,
            "other_cost_per_qtl": 10,
        },
    )
    assert calc_res.status_code == 200
    calc = calc_res.json()
    assert calc["gross_revenue"] == 122500.0
    assert calc["estimated_net_revenue"] == 117500.0
