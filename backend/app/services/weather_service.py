import time
import requests
from datetime import date, timedelta
from typing import Dict, Any, List, Optional
from sqlalchemy.orm import Session
from app.core.config import settings
from app.models.mandi import WeatherRecord
from app.models.farmer import FarmerProfile

# 15-minute in-memory weather cache to avoid slow external HTTP calls on every voice turn
_WEATHER_CACHE: Dict[str, tuple[float, Dict[str, Any]]] = {}
_CACHE_TTL_SECONDS = 900

# Coordinates for major Maharashtra agricultural districts
DISTRICT_COORDS = {
    "Nashik": (20.0059, 73.7910),
    "Pune": (18.5204, 73.8567),
    "Ahmednagar": (19.0948, 74.7480),
    "Ahilyanagar": (19.0948, 74.7480),
    "Solapur": (17.6599, 75.9064),
    "Jalgaon": (21.0077, 75.5626),
    "Mumbai": (19.0760, 72.8777),
    "Nagpur": (21.1458, 79.0882),
    "Kolhapur": (16.7050, 74.2433),
    "Satara": (17.6805, 74.0183),
    "Sangli": (16.8524, 74.5815),
    "Aurangabad": (19.8762, 75.3433),
    "Chhatrapati Sambhajinagar": (19.8762, 75.3433),
    "Amravati": (20.9320, 77.7523),
    "Amarawati": (20.9320, 77.7523),
    "Jalna": (19.8347, 75.8816),
    "Latur": (18.4088, 76.5604),
    "Nanded": (19.1383, 77.3210),
    "Ratnagiri": (16.9902, 73.3120),
    "Dhule": (20.9042, 74.7749),
    "Akola": (20.7002, 77.0082),
    "Wardha": (20.7453, 78.6022),
    "Chandrapur": (19.9615, 79.2961),
    "Dharashiv": (18.1860, 76.0419),
    "Thane": (19.2183, 72.9781),
}


class WeatherService:
    @staticmethod
    def get_weather_intelligence(
        db: Session,
        farmer_profile: FarmerProfile,
        lat: Optional[float] = None,
        lon: Optional[float] = None,
    ) -> Dict[str, Any]:
        district = farmer_profile.district or "Nashik"
        default_lat, default_lon = DISTRICT_COORDS.get(district, (None, None))
        if default_lat is None and lat is None:
            try:
                geo_resp = requests.get(
                    "https://geocoding-api.open-meteo.com/v1/search",
                    params={"name": district, "count": 1, "language": "en", "format": "json"},
                    timeout=3.0,
                )
                if geo_resp.status_code == 200 and geo_resp.json().get("results"):
                    g0 = geo_resp.json()["results"][0]
                    default_lat, default_lon = g0["latitude"], g0["longitude"]
            except Exception:
                pass
        if default_lat is None:
            default_lat, default_lon = settings.DEFAULT_LATITUDE, settings.DEFAULT_LONGITUDE
        use_lat = lat if lat is not None else default_lat
        use_lon = lon if lon is not None else default_lon

        cache_key = f"{district}:{round(use_lat, 2)}:{round(use_lon, 2)}"
        cached = _WEATHER_CACHE.get(cache_key)
        if cached and (time.time() - cached[0]) < _CACHE_TTL_SECONDS:
            return cached[1]

        # 1. Attempt live OpenWeatherMap fetch if OPENWEATHER_API_KEY is configured
        owm_curr = None
        owm_forecast = None
        if settings.OPENWEATHER_API_KEY:
            try:
                c_resp = requests.get(
                    "https://api.openweathermap.org/data/2.5/weather",
                    params={"lat": use_lat, "lon": use_lon, "appid": settings.OPENWEATHER_API_KEY, "units": "metric"},
                    timeout=4.0,
                )
                f_resp = requests.get(
                    "https://api.openweathermap.org/data/2.5/forecast",
                    params={"lat": use_lat, "lon": use_lon, "appid": settings.OPENWEATHER_API_KEY, "units": "metric"},
                    timeout=4.0,
                )
                if c_resp.status_code == 200:
                    owm_curr = c_resp.json()
                if f_resp.status_code == 200:
                    owm_forecast = f_resp.json()
            except Exception:
                owm_curr = None

        if owm_curr and "main" in owm_curr:
            temp_c = round(float(owm_curr["main"].get("temp", 28.0)), 1)
            humidity = round(float(owm_curr["main"].get("humidity", 60.0)), 1)
            wind_kmh = round(float(owm_curr.get("wind", {}).get("speed", 3.3)) * 3.6, 1)
            rain_mm_today = round(float(owm_curr.get("rain", {}).get("1h", 0.0)), 1)
            rain_prob_today = 0

            forecast_7d = []
            if owm_forecast and owm_forecast.get("list"):
                by_day: Dict[str, Dict[str, Any]] = {}
                for item in owm_forecast["list"]:
                    dt_txt = item.get("dt_txt", "")[:10]
                    if not dt_txt:
                        continue
                    t_max = float(item["main"].get("temp_max", temp_c))
                    t_min = float(item["main"].get("temp_min", temp_c))
                    pop = int(round(float(item.get("pop", 0.0)) * 100))
                    rain_3h = float(item.get("rain", {}).get("3h", 0.0))
                    if dt_txt not in by_day:
                        by_day[dt_txt] = {"date": dt_txt[5:], "temp_max": t_max, "temp_min": t_min, "rain_mm": rain_3h, "rain_prob": pop}
                    else:
                        by_day[dt_txt]["temp_max"] = max(by_day[dt_txt]["temp_max"], t_max)
                        by_day[dt_txt]["temp_min"] = min(by_day[dt_txt]["temp_min"], t_min)
                        by_day[dt_txt]["rain_mm"] = round(by_day[dt_txt]["rain_mm"] + rain_3h, 1)
                        by_day[dt_txt]["rain_prob"] = max(by_day[dt_txt]["rain_prob"], pop)
                forecast_7d = list(by_day.values())[:7]
                if forecast_7d:
                    rain_prob_today = forecast_7d[0]["rain_prob"]
                    rain_mm_today = max(rain_mm_today, forecast_7d[0]["rain_mm"])

            data_source = "OpenWeatherMap Live Weather API"
            is_live = True
        else:
            # 2. Attempt live Open-Meteo fetch (4.5s timeout)
            live_data = None
            try:
                url = (
                    f"https://api.open-meteo.com/v1/forecast?"
                    f"latitude={use_lat}&longitude={use_lon}"
                    f"&current=temperature_2m,relative_humidity_2m,wind_speed_10m,precipitation"
                    f"&daily=temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max"
                    f"&timezone=Asia%2FKolkata&forecast_days=7"
                )
                resp = requests.get(url, timeout=4.5)
                if resp.status_code == 200:
                    live_data = resp.json()
            except Exception:
                live_data = None

            if live_data and "current" in live_data and "daily" in live_data:
                curr = live_data["current"]
                daily = live_data["daily"]
                temp_c = round(curr.get("temperature_2m", 28.0), 1)
                humidity = round(curr.get("relative_humidity_2m", 60.0), 1)
                wind_kmh = round(curr.get("wind_speed_10m", 12.0), 1)
                rain_prob_today = daily.get("precipitation_probability_max", [40])[0] or 0
                rain_mm_today = daily.get("precipitation_sum", [0.0])[0] or 0.0

                forecast_7d = []
                dates = daily.get("time", [])
                for i in range(min(7, len(dates))):
                    forecast_7d.append({
                        "date": dates[i][5:],  # MM-DD
                        "temp_max": daily["temperature_2m_max"][i],
                        "temp_min": daily["temperature_2m_min"][i],
                        "rain_mm": daily["precipitation_sum"][i] or 0.0,
                        "rain_prob": daily["precipitation_probability_max"][i] or 0,
                    })
                data_source = "Open-Meteo Live Weather Feed"
                is_live = True
            else:
                # Fallback to cached/sample WeatherRecord in DB
                rec = db.query(WeatherRecord).filter(WeatherRecord.district == district).first()
                temp_c = rec.temperature_c if rec else 28.0
                humidity = rec.humidity_percent if rec else 65.0
                wind_kmh = rec.wind_speed_kmh if rec else 12.0
                rain_prob_today = rec.rainfall_probability_pct if rec else 72.0
                rain_mm_today = rec.rainfall_amount_mm if rec else 14.0

                today = date.today()
                sample_probs = [72, 55, 25, 10, 15, 30, 20]
                sample_mms = [14.0, 6.5, 1.2, 0.0, 0.0, 2.5, 0.5]
                forecast_7d = []
                for i in range(7):
                    d = today + timedelta(days=i)
                    forecast_7d.append({
                        "date": "Today" if i == 0 else d.strftime("%b %d"),
                        "temp_max": round(31.5 - (i % 3) * 0.8, 1),
                        "temp_min": round(18.5 + (i % 2) * 0.5, 1),
                        "rain_mm": sample_mms[i],
                        "rain_prob": sample_probs[i],
                    })
                data_source = "Cached IMD / Regional Sample Weather Feed"
                is_live = False

        # Generate Crop-Specific Agricultural Advisories
        crops = ", ".join(farmer_profile.primary_crops or ["Onion (कांदा)"])
        advisories: List[Dict[str, str]] = []

        if rain_prob_today >= 50 or rain_mm_today >= 5.0:
            advisories.append({
                "level": "warning",
                "title_mr": "फवारणी पुढे ढकला (Hold Spraying)",
                "detail_mr": f"आज पावसाची {int(rain_prob_today)}% शक्यता ({rain_mm_today} mm) असल्याने औषध फवारणी टाळा; अन्यथा औषध धुऊन जाईल.",
                "detail_en": f"Rain probability is {int(rain_prob_today)}% ({rain_mm_today} mm). Hold pesticide spraying today.",
            })
            advisories.append({
                "level": "info",
                "title_mr": "सिंचन व्यवस्थापन (Irrigation Pause)",
                "detail_mr": f"तुमच्या {farmer_profile.soil_type} मध्ये ओलावा टिकून राहील, त्यामुळे आज {farmer_profile.irrigation_type} बंद ठेवा.",
                "detail_en": f"Pause {farmer_profile.irrigation_type} today to prevent waterlogging in {farmer_profile.soil_type}.",
            })
        else:
            advisories.append({
                "level": "success",
                "title_mr": "फवारणीसाठी अनुकूल हवामान (Favorable for Spraying)",
                "detail_mr": f"वाऱ्याचा वेग ({wind_kmh} km/h) आणि पावसाची कमी शक्यता लक्षात घेता सकाळी ७ ते १० दरम्यान फवारणी करता येईल.",
                "detail_en": f"Low rain risk and moderate wind ({wind_kmh} km/h). Morning hours are suitable for field operations.",
            })

        if humidity >= 70:
            advisories.append({
                "level": "warning",
                "title_mr": "बुरशीजन्य रोग सतर्कता (Fungal Blight Watch)",
                "detail_mr": f"आर्द्रता {int(humidity)}% पेक्षा जास्त असल्याने {crops} पिकावर करपा रोगासाठी नियमित निरीक्षण करा.",
                "detail_en": f"Humidity is {int(humidity)}%. Inspect {crops} closely for early blight symptoms.",
            })

        result = {
            "district": district,
            "taluka": farmer_profile.taluka or "Niphad",
            "coordinates": {"lat": use_lat, "lon": use_lon},
            "current": {
                "temperature_c": temp_c,
                "humidity_percent": humidity,
                "wind_speed_kmh": wind_kmh,
                "rainfall_probability_pct": rain_prob_today,
                "rainfall_amount_mm": rain_mm_today,
            },
            "forecast_7d": forecast_7d,
            "advisories": advisories,
            "data_source": data_source,
            "is_live": is_live,
        }
        _WEATHER_CACHE[cache_key] = (time.time(), result)
        return result
