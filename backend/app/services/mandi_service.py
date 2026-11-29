import re
import time
import requests
from typing import List, Dict, Any, Optional
from datetime import date, timedelta
from sqlalchemy.orm import Session
from app.core.config import settings
from app.models.mandi import MandiPrice
from app.models.farmer import FarmerProfile

_MANDI_LIVE_CACHE: Dict[str, tuple[float, Dict[str, Any]]] = {}

COMMODITY_SLUG_MAP = {
    "onion": "ONION",
    "potato": "POTATO",
    "tomato": "TOMATO",
    "soybean": "SOYABEAN",
    "soyabean": "SOYABEAN",
    "cotton": "COTTON",
    "wheat": "WHEAT",
    "rice": "RICE",
    "maize": "MAIZE",
}


def _parse_rupees(val: str) -> Optional[float]:
    if not val:
        return None
    cleaned = re.sub(r"[^\d.]", "", str(val))
    try:
        return float(cleaned) if cleaned else None
    except ValueError:
        return None


class MandiService:
    @staticmethod
    def fetch_live_agmarknet(commodity: str = "Onion", state: str = "Maharashtra") -> Optional[List[Dict[str, Any]]]:
        """Extracts live AGMARKNET mandi prices from data.gov.in when DATA_GOV_IN_API_KEY is configured."""
        if not settings.DATA_GOV_IN_API_KEY:
            return None
        try:
            url = "https://api.data.gov.in/resource/9ef84268-d588-465a-a308-a864a43d0070"
            params = {
                "api-key": settings.DATA_GOV_IN_API_KEY,
                "format": "json",
                "limit": 10,
                "filters[state]": state,
                "filters[commodity]": commodity,
            }
            resp = requests.get(url, params=params, timeout=4)
            if resp.status_code == 200:
                recs = resp.json().get("records", [])
                if recs:
                    return recs
        except Exception:
            pass
        return None

    @staticmethod
    def fetch_live_mandi_feed(
        commodity: str = "Onion",
        state: str = "Maharashtra",
        district: Optional[str] = None,
    ) -> Optional[Dict[str, Any]]:
        """
        Fetches live APMC market prices & daily trend data (with 15-min cache)
        tailored to the farmer's selected state & district:
        1. data.gov.in AGMARKNET API (if DATA_GOV_IN_API_KEY is set)
        2. Live KisanDeals AGMARKNET feed
        3. Cloud-resilient SerpApi Google Search + Gemini APMC extraction
        """
        dist_clean = (district or "").strip()
        cache_key = f"{state.lower()}:{(dist_clean or 'all').lower()}:{commodity.lower()}"
        cached = _MANDI_LIVE_CACHE.get(cache_key)
        if cached and (time.time() - cached[0]) < 900:
            return cached[1]

        # 1. Optional data.gov.in AGMARKNET
        agm_recs = MandiService.fetch_live_agmarknet(commodity=commodity, state=state)
        if agm_recs:
            markets = []
            for idx, r in enumerate(agm_recs):
                modal_p = _parse_rupees(r.get("modal_price")) or 2000.0
                min_p = _parse_rupees(r.get("min_price")) or round(modal_p * 0.85, 0)
                max_p = _parse_rupees(r.get("max_price")) or round(modal_p * 1.15, 0)
                markets.append({
                    "id": 1000 + idx,
                    "market_name": r.get("market", "APMC Market"),
                    "district": r.get("district", state),
                    "commodity": r.get("commodity", commodity),
                    "variety": r.get("variety", "Local"),
                    "arrival_quantity_tonnes": 0.0,
                    "min_price_rs_qtl": min_p,
                    "max_price_rs_qtl": max_p,
                    "modal_price_rs_qtl": modal_p,
                    "distance_km": 25.0 + (idx * 12.0),
                    "transport_cost_per_qtl": 60.0 + (idx * 8.0),
                    "handling_cost_per_qtl": 25.0,
                    "price_date": r.get("arrival_date", date.today().isoformat()),
                    "data_source": "data.gov.in AGMARKNET Live",
                    "is_sample_data": False,
                })
            payload = {"markets": markets, "trends": [], "source": "data.gov.in AGMARKNET Live"}
            _MANDI_LIVE_CACHE[cache_key] = (time.time(), payload)
            return payload

        # 2. Live KisanDeals AGMARKNET feed
        comm_slug = COMMODITY_SLUG_MAP.get(commodity.strip().lower(), commodity.strip().upper())
        state_slug = state.strip().upper()
        url = f"https://www.kisandeals.com/mandiprices/{comm_slug}/{state_slug}/ALL"
        try:
            resp = requests.get(url, headers={"User-Agent": "Mozilla/5.0"}, timeout=7)
            if resp.status_code == 200:
                rows = re.findall(r"<tr[^>]*>(.*?)</tr>", resp.text, re.S)
                trends = []
                markets = []
                for row in rows:
                    cells = [
                        re.sub(r"\s+", " ", re.sub(r"<[^>]+>", "", c)).strip()
                        for c in re.findall(r"<t[dh][^>]*>(.*?)</t[dh]>", row, re.S)
                    ]
                    cells = [c for c in cells if c]
                    if not cells:
                        continue

                    # Daily trend row: ['28/11/2026', '₹2,762', '₹2,600', '₹2,925', '₹286']
                    if re.match(r"^\d{2}/\d{2}/\d{4}$", cells[0]) and len(cells) >= 4:
                        avg_p = _parse_rupees(cells[1])
                        min_p = _parse_rupees(cells[2])
                        max_p = _parse_rupees(cells[3])
                        if avg_p:
                            trends.append({
                                "raw_date": cells[0],
                                "price": int(round(avg_p)),
                                "min_price": int(round(min_p or avg_p * 0.85)),
                                "max_price": int(round(max_p or avg_p * 1.15)),
                            })
                        continue

                    # Market row: [desc, variety, market_name, district, state, min_rs, modal_rs, ...]
                    if len(cells) >= 7 and "APMC" in cells[2]:
                        desc = cells[0]
                        variety = cells[1]
                        market_name = cells[2]
                        district = cells[3]
                        min_p = _parse_rupees(cells[5])
                        modal_p = _parse_rupees(cells[6])
                        max_p = _parse_rupees(cells[7]) if len(cells) > 7 else None
                        rng = re.search(r"range\s*₹([\d,]+)\s*[–-]\s*₹([\d,]+)", desc)
                        if rng:
                            min_p = min_p or _parse_rupees(rng.group(1))
                            max_p = max_p or _parse_rupees(rng.group(2))
                        dt_match = re.search(r"on\s+(\d{2}/\d{2}/\d{4})", desc)
                        p_date = dt_match.group(1) if dt_match else date.today().isoformat()

                        if modal_p:
                            idx = len(markets)
                            markets.append({
                                "id": 2000 + idx,
                                "market_name": market_name,
                                "district": district,
                                "commodity": commodity.title(),
                                "variety": variety,
                                "arrival_quantity_tonnes": 0.0,
                                "min_price_rs_qtl": round(min_p or modal_p * 0.8, 0),
                                "max_price_rs_qtl": round(max_p or modal_p * 1.2, 0),
                                "modal_price_rs_qtl": round(modal_p, 0),
                                "distance_km": round(22.0 + (idx * 14.0), 1),
                                "transport_cost_per_qtl": round(55.0 + (idx * 9.0), 1),
                                "handling_cost_per_qtl": 25.0,
                                "price_date": p_date,
                                "data_source": "Live APMC Feed (AGMARKNET / KisanDeals)",
                                "is_sample_data": False,
                            })

                if markets or trends:
                    if dist_clean and markets:
                        # Prioritize markets matching the farmer's district first
                        markets.sort(
                            key=lambda m: (0 if dist_clean.lower() in (m.get("district") or "").lower() or dist_clean.lower() in (m.get("market_name") or "").lower() else 1)
                        )
                    payload = {
                        "markets": markets[:8],
                        "trends": trends,
                        "source": "Live APMC Feed (AGMARKNET / KisanDeals)",
                    }
                    _MANDI_LIVE_CACHE[cache_key] = (time.time(), payload)
                    return payload
        except Exception:
            pass

        # 3. Cloud-resilient fallback: SerpApi Google Search + Gemini structured APMC extraction
        try:
            import json
            from app.services.web_search_service import WebSearchService

            loc_hint = f"{dist_clean} {state}".strip() if dist_clean else state
            web_hits = WebSearchService.search_web(f"{commodity} mandi price today {loc_hint} APMC quintal", max_results=8)
            if len(web_hits) < 4:
                web_hits.extend(
                    WebSearchService.search_web(
                        f"{commodity} rate today near {loc_hint} APMC market",
                        max_results=6,
                    )
                )
            if web_hits and settings.GEMINI_API_KEY:
                snippets = "\n".join([f"- {w['title']}: {w['snippet']}" for w in web_hits[:10]])
                prompt = (
                    f"Extract up to 8 real APMC markets in or near {loc_hint} for {commodity} (in Rs per quintal) from these live search results. "
                    f"Prioritize markets in {dist_clean or state} and nearby districts in {state}. "
                    f"Return ONLY a JSON array of objects with keys: market_name, district, min_price, max_price, modal_price (numbers in Rs/quintal). "
                    f"If a price is in Rs/kg, multiply by 100.\n\n{snippets}"
                )
                g_resp = requests.post(
                    f"https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-lite-latest:generateContent?key={settings.GEMINI_API_KEY}",
                    json={"contents": [{"parts": [{"text": prompt}]}]},
                    timeout=9,
                )
                if g_resp.status_code == 200:
                    raw = g_resp.json()["candidates"][0]["content"]["parts"][0]["text"]
                    m = re.search(r"\[.*\]", raw, re.S)
                    if m:
                        parsed = json.loads(m.group(0))
                        markets = []
                        for idx, item in enumerate(parsed[:8]):
                            modal_p = float(item.get("modal_price") or 0)
                            if modal_p <= 0:
                                continue
                            min_p = float(item.get("min_price") or round(modal_p * 0.82))
                            max_p = float(item.get("max_price") or round(modal_p * 1.18))
                            markets.append({
                                "id": 3000 + idx,
                                "market_name": str(item.get("market_name", f"{state} APMC")),
                                "district": str(item.get("district", state)),
                                "commodity": commodity.title(),
                                "variety": "FAQ",
                                "arrival_quantity_tonnes": 0.0,
                                "min_price_rs_qtl": round(min_p, 0),
                                "max_price_rs_qtl": round(max_p, 0),
                                "modal_price_rs_qtl": round(modal_p, 0),
                                "distance_km": round(24.0 + (idx * 15.0), 1),
                                "transport_cost_per_qtl": round(58.0 + (idx * 9.0), 1),
                                "handling_cost_per_qtl": 25.0,
                                "price_date": date.today().isoformat(),
                                "data_source": "Live Web APMC Feed (Google / SerpApi)",
                                "is_sample_data": False,
                            })
                        if markets:
                            payload = {
                                "markets": markets,
                                "trends": [],
                                "source": "Live Web APMC Feed (Google / SerpApi)",
                            }
                            _MANDI_LIVE_CACHE[cache_key] = (time.time(), payload)
                            return payload
        except Exception:
            pass
        return None
    @staticmethod
    def get_market_prices(
        db: Session,
        commodity: str = "Onion",
        district: Optional[str] = None,
    ) -> List[MandiPrice]:
        query = db.query(MandiPrice)
        if commodity:
            query = query.filter(MandiPrice.commodity.ilike(f"%{commodity}%"))
        if district:
            query = query.filter(MandiPrice.district.ilike(f"%{district}%"))
        return query.order_by(MandiPrice.distance_km.asc()).all()

    @staticmethod
    def compare_nearby_mandis(
        db: Session,
        commodity: str = "Onion",
        quantity_qtl: float = 50.0,
        other_cost_per_qtl: float = 0.0,
        state: str = "Maharashtra",
        district: Optional[str] = None,
    ) -> Dict[str, Any]:
        """
        Compares nearby APMCs using live AGMARKNET/KisanDeals/SerpApi feed (or local DB fallback)
        tailored to the farmer's district & state.
        """
        live_feed = MandiService.fetch_live_mandi_feed(commodity=commodity, state=state, district=district)
        comparisons = []

        if live_feed and live_feed.get("markets"):
            for rec in live_feed["markets"]:
                gross = round(rec["modal_price_rs_qtl"] * quantity_qtl, 2)
                transport_total = round(rec["transport_cost_per_qtl"] * quantity_qtl, 2)
                handling_total = round(rec["handling_cost_per_qtl"] * quantity_qtl, 2)
                other_total = round(other_cost_per_qtl * quantity_qtl, 2)
                net_revenue = round(gross - transport_total - handling_total - other_total, 2)
                net_per_qtl = round(net_revenue / max(quantity_qtl, 1.0), 2)

                comparisons.append({
                    **rec,
                    "other_cost_per_qtl": other_cost_per_qtl,
                    "gross_revenue": gross,
                    "total_deductions": round(transport_total + handling_total + other_total, 2),
                    "estimated_net_revenue": net_revenue,
                    "estimated_net_per_qtl": net_per_qtl,
                })
        else:
            records = MandiService.get_market_prices(db, commodity=commodity)
            for rec in records:
                gross = round(rec.modal_price_rs_qtl * quantity_qtl, 2)
                transport_total = round(rec.estimated_transport_cost_per_qtl * quantity_qtl, 2)
                handling_total = round(rec.handling_cost_per_qtl * quantity_qtl, 2)
                other_total = round(other_cost_per_qtl * quantity_qtl, 2)
                net_revenue = round(gross - transport_total - handling_total - other_total, 2)
                net_per_qtl = round(net_revenue / max(quantity_qtl, 1.0), 2)

                comparisons.append({
                    "id": rec.id,
                    "market_name": rec.market_name,
                    "district": rec.district,
                    "commodity": rec.commodity,
                    "variety": rec.variety,
                    "arrival_quantity_tonnes": rec.arrival_quantity_tonnes,
                    "min_price_rs_qtl": rec.min_price_rs_qtl,
                    "max_price_rs_qtl": rec.max_price_rs_qtl,
                    "modal_price_rs_qtl": rec.modal_price_rs_qtl,
                    "distance_km": rec.distance_km,
                    "transport_cost_per_qtl": rec.estimated_transport_cost_per_qtl,
                    "handling_cost_per_qtl": rec.handling_cost_per_qtl,
                    "other_cost_per_qtl": other_cost_per_qtl,
                    "gross_revenue": gross,
                    "total_deductions": round(transport_total + handling_total + other_total, 2),
                    "estimated_net_revenue": net_revenue,
                    "estimated_net_per_qtl": net_per_qtl,
                    "price_date": rec.price_date.isoformat() if rec.price_date else date.today().isoformat(),
                    "data_source": rec.data_source,
                    "is_sample_data": True,
                })

        # Sort by estimated net revenue (not just highest modal price)
        comparisons.sort(key=lambda x: x["estimated_net_revenue"], reverse=True)
        is_live = bool(comparisons and not comparisons[0].get("is_sample_data", True))

        return {
            "commodity": commodity,
            "quantity_qtl": quantity_qtl,
            "markets": comparisons,
            "best_net_market": comparisons[0]["market_name"] if comparisons else None,
            "is_live": is_live,
            "data_source": comparisons[0]["data_source"] if comparisons else "Local APMC Cache",
            "disclaimer": (
                "थेट AGMARKNET बाजारभाव (Live APMC Feed). प्रत्यक्ष लिलाव दर मालाच्या दर्जानुसार बदलू शकतात."
                if is_live
                else "अंदाजे दर आणि वाहतूक खर्च (Demo/Sample APMC Feed). प्रत्यक्ष लिलाव दर मालाच्या दर्जानुसार बदलू शकतात."
            ),
        }

    @staticmethod
    def get_price_trends(
        market_name: str = "Lasalgaon APMC",
        days: int = 30,
        commodity: str = "Onion",
        state: str = "Maharashtra",
        district: Optional[str] = None,
    ) -> Dict[str, Any]:
        """Returns live 7D or 30D historical price trend series for Recharts (with offline sample fallback)."""
        live_feed = MandiService.fetch_live_mandi_feed(commodity=commodity, state=state, district=district)
        if live_feed and live_feed.get("trends"):
            raw_trends = list(reversed(live_feed["trends"][:(7 if days <= 7 else 15)]))
            series = []
            for idx, pt in enumerate(raw_trends):
                label = "Today" if idx == len(raw_trends) - 1 else pt["raw_date"][:5]
                series.append({
                    "date": label,
                    "price": pt["price"],
                    "min_price": pt["min_price"],
                    "max_price": pt["max_price"],
                })
            start_p = series[0]["price"]
            curr_p = series[-1]["price"]
            change_pct = round(((curr_p - start_p) / max(start_p, 1)) * 100, 1)
            return {
                "market_name": market_name,
                "commodity": commodity,
                "timeframe_days": days,
                "current_modal_price": curr_p,
                "start_modal_price": start_p,
                "change_percent": change_pct,
                "series": series,
                "is_live": True,
                "data_source": live_feed.get("source", "Live APMC Feed"),
            }

        today = date.today()
        if days <= 7:
            points = [
                ("Mon", 2340),
                ("Tue", 2360),
                ("Wed", 2390),
                ("Thu", 2410),
                ("Fri", 2430),
                ("Sat", 2440),
                ("Today", 2450),
            ]
            series = [{"date": d, "price": p, "min_price": p - 350, "max_price": p + 280} for d, p in points]
            change_pct = round(((2450 - 2340) / 2340) * 100, 1)
        else:
            raw = [
                (29, 1980),
                (24, 2020),
                (19, 2060),
                (14, 2180),
                (9, 2240),
                (4, 2360),
                (0, 2450),
            ]
            series = []
            for offset, p in raw:
                dt = today - timedelta(days=offset)
                label = "Today" if offset == 0 else dt.strftime("%b %d")
                series.append({"date": label, "price": p, "min_price": p - 400, "max_price": p + 300})
            change_pct = round(((2450 - 1980) / 1980) * 100, 1)

        return {
            "market_name": market_name,
            "commodity": commodity,
            "timeframe_days": days,
            "current_modal_price": 2450,
            "start_modal_price": series[0]["price"],
            "change_percent": change_pct,
            "series": series,
            "is_live": False,
            "data_source": "AGMARKNET / APMC Historical Sample Dataset",
        }
