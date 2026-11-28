from sqlalchemy import Column, Integer, String, Float, DateTime, Date
from datetime import datetime, date
from app.core.database import Base

class MandiPrice(Base):
    __tablename__ = "mandi_prices"

    id = Column(Integer, primary_key=True, index=True)
    state = Column(String(50), default="Maharashtra", index=True)
    district = Column(String(50), default="Nashik", index=True)
    market_name = Column(String(100), default="Lasalgaon APMC", index=True)
    commodity = Column(String(50), default="Onion (कांदा)", index=True)
    variety = Column(String(50), default="Red Onion (गावरान / लाल कांदा)")
    arrival_quantity_tonnes = Column(Float, default=1250.0)
    
    min_price_rs_qtl = Column(Float, default=1800.0)
    max_price_rs_qtl = Column(Float, default=2750.0)
    modal_price_rs_qtl = Column(Float, default=2450.0)
    
    distance_km = Column(Float, default=14.0)
    estimated_transport_cost_per_qtl = Column(Float, default=65.0)
    handling_cost_per_qtl = Column(Float, default=25.0)
    
    price_date = Column(Date, default=date.today, index=True)
    data_source = Column(String(50), default="AGMARKNET / APMC Direct Feed")
    is_live = Column(Integer, default=1)
    created_at = Column(DateTime, default=datetime.utcnow)

class WeatherRecord(Base):
    __tablename__ = "weather_records"

    id = Column(Integer, primary_key=True, index=True)
    district = Column(String(50), default="Nashik", index=True)
    taluka = Column(String(50), default="Niphad")
    temperature_c = Column(Float, default=28.5)
    temp_min_c = Column(Float, default=19.0)
    temp_max_c = Column(Float, default=32.0)
    humidity_percent = Column(Float, default=62.0)
    rainfall_probability_pct = Column(Float, default=70.0)
    rainfall_amount_mm = Column(Float, default=12.5)
    wind_speed_kmh = Column(Float, default=14.0)
    forecast_summary = Column(String(200), default="दुपारी ४ नंतर मध्यम ते मुसळधार पाऊस. फवारणी टाळा.")
    advisory_notice = Column(String(300), default="Hold pesticide spraying today due to evening rains. Ensure clear drainage in onion fields.")
    record_date = Column(Date, default=date.today, index=True)
    created_at = Column(DateTime, default=datetime.utcnow)
