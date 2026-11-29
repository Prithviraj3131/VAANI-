from fastapi import APIRouter, Depends, Query
from pydantic import BaseModel
from typing import Optional
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.services.mandi_service import MandiService

router = APIRouter(prefix="/mandi", tags=["Smart Mandi Intelligence (Phase 7)"])


class NetReturnRequest(BaseModel):
    modal_price_rs_qtl: float = 2450.0
    quantity_qtl: float = 50.0
    transport_cost_per_qtl: float = 65.0
    handling_cost_per_qtl: float = 25.0
    other_cost_per_qtl: float = 0.0


@router.get("/compare")
def compare_mandis(
    commodity: str = Query("Onion"),
    quantity_qtl: float = Query(50.0, ge=1.0),
    other_cost_per_qtl: float = Query(0.0, ge=0.0),
    state: str = Query("Maharashtra"),
    district: Optional[str] = Query(None),
    db: Session = Depends(get_db),
):
    return MandiService.compare_nearby_mandis(
        db=db,
        commodity=commodity,
        quantity_qtl=quantity_qtl,
        other_cost_per_qtl=other_cost_per_qtl,
        state=state,
        district=district,
    )


@router.get("/trends")
def get_mandi_trends(
    market_name: str = Query("Lasalgaon APMC"),
    days: int = Query(30, ge=7, le=90),
    commodity: str = Query("Onion"),
    state: str = Query("Maharashtra"),
    district: Optional[str] = Query(None),
):
    return MandiService.get_price_trends(
        market_name=market_name,
        days=days,
        commodity=commodity,
        state=state,
        district=district,
    )


@router.post("/calculate-net-return")
def calculate_net_return(req: NetReturnRequest):
    gross = round(req.modal_price_rs_qtl * req.quantity_qtl, 2)
    transport_total = round(req.transport_cost_per_qtl * req.quantity_qtl, 2)
    handling_total = round(req.handling_cost_per_qtl * req.quantity_qtl, 2)
    other_total = round(req.other_cost_per_qtl * req.quantity_qtl, 2)
    net = round(gross - transport_total - handling_total - other_total, 2)
    return {
        "gross_revenue": gross,
        "transport_total": transport_total,
        "handling_total": handling_total,
        "other_total": other_total,
        "estimated_net_revenue": net,
        "net_per_qtl": round(net / max(req.quantity_qtl, 1.0), 2),
        "formula": "Estimated Net Revenue = Gross Revenue − Transportation Cost − Handling Cost − Other Entered Costs",
        "is_estimate": True,
    }
