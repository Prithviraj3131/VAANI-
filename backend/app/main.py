import os
os.environ["DISABLE_SQLALCHEMY_CEXT"] = "1"

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from app.core.config import settings
from app.core.database import engine, Base, SessionLocal
from app.models import User, FarmerProfile, SpeechProfile, MandiPrice, WeatherRecord
from app.core.security import get_password_hash
from app.routers import auth, farmer, voice, asr, tts, chat, mandi, weather, knowledge, crops

# Create database tables
Base.metadata.create_all(bind=engine)

app = FastAPI(
    title=settings.PROJECT_NAME,
    version=settings.VERSION,
    description="Multilingual Voice-First AI Agricultural Companion for Indian Farmers"
)

# CORS configuration
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.BACKEND_CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Mount audio storage for serving playback
if os.path.exists(settings.AUDIO_UPLOAD_DIR):
    app.mount("/static/audio", StaticFiles(directory=settings.AUDIO_UPLOAD_DIR), name="audio")
if os.path.exists(settings.TTS_OUTPUT_DIR):
    app.mount("/static/tts", StaticFiles(directory=settings.TTS_OUTPUT_DIR), name="tts")

# Include Routers
app.include_router(auth.router, prefix=settings.API_V1_STR)
app.include_router(farmer.router, prefix=settings.API_V1_STR)
app.include_router(voice.router, prefix=settings.API_V1_STR)
app.include_router(asr.router, prefix=settings.API_V1_STR)
app.include_router(tts.router, prefix=settings.API_V1_STR)
app.include_router(chat.router, prefix=settings.API_V1_STR)
app.include_router(mandi.router, prefix=settings.API_V1_STR)
app.include_router(weather.router, prefix=settings.API_V1_STR)
app.include_router(knowledge.router, prefix=settings.API_V1_STR)
app.include_router(crops.router, prefix=settings.API_V1_STR)

@app.on_event("startup")
def seed_default_data():
    db = SessionLocal()
    try:
        # Check if default demo farmer Ramesh Kadam exists
        demo_farmer = db.query(User).filter(User.phone == "9822012345").first()
        if not demo_farmer:
            demo_farmer = User(
                phone="9822012345",
                full_name="Ramesh Kadam (रमेश कदम)",
                hashed_password=get_password_hash("farmer123"),
                role="farmer"
            )
            db.add(demo_farmer)
            db.flush()

            profile = FarmerProfile(
                user_id=demo_farmer.id,
                state="Maharashtra",
                district="Nashik",
                taluka="Niphad",
                village="Lasalgaon",
                pincode="422306",
                land_size_acres=3.0,
                soil_type="काळी माती (Black Soil)",
                irrigation_type="ठिबक सिंचन (Drip Irrigation)",
                primary_crops=["Onion (कांदा)", "Soybean (सोयाबीन)"],
                farming_type="बागायती शेती (Irrigated Commercial)",
                preferred_language="mr",
                preferred_dialect="Deshi Marathi (Nashik)"
            )
            db.add(profile)
            db.flush()

            # Seed pre-calibrated speech profile for the demonstration scenario
            speech_profile = SpeechProfile(
                farmer_profile_id=profile.id,
                snr_db=26.4,
                speech_rate_syllables_sec=3.6,
                speech_pace_wpm=112.0,
                pitch_f0_mean=138.5,
                pitch_f0_min=92.0,
                pitch_f0_max=210.0,
                pause_ratio=0.22,
                estimated_wer=0.065,
                audio_clarity="उत्कृष्ट (High Clarity)",
                preferred_language="mr",
                tts_speed_factor=0.92,
                tts_pitch_factor=1.0,
                conversational_style="respectful_elder_farmer",
                explanation_complexity="simple_practical",
                vocabulary_boost_tokens=[
                    "कांदा", "बाजारभाव", "लिलाव", "क्विंटल", "फवारणी", "ठिबक", 
                    "खत", "युरिया", "पाऊस", "हवामान", "लासलगाव", "पिंपळगाव", "नाशिक"
                ],
                status="active"
            )
            db.add(speech_profile)

            # Seed APMC Mandi prices
            mandi1 = MandiPrice(
                market_name="Lasalgaon APMC (लासलगाव)",
                district="Nashik",
                commodity="Onion (कांदा)",
                variety="Red Onion (गावरान / उन्हाळी कांदा)",
                arrival_quantity_tonnes=1450.0,
                min_price_rs_qtl=1950.0,
                max_price_rs_qtl=2800.0,
                modal_price_rs_qtl=2450.0,
                distance_km=14.0,
                estimated_transport_cost_per_qtl=65.0,
                handling_cost_per_qtl=25.0
            )
            mandi2 = MandiPrice(
                market_name="Pimpalgaon APMC (पिंपळगाव बसवंत)",
                district="Nashik",
                commodity="Onion (कांदा)",
                variety="Red Onion (गावरान)",
                arrival_quantity_tonnes=1120.0,
                min_price_rs_qtl=1850.0,
                max_price_rs_qtl=2680.0,
                modal_price_rs_qtl=2380.0,
                distance_km=28.0,
                estimated_transport_cost_per_qtl=95.0,
                handling_cost_per_qtl=25.0
            )
            mandi3 = MandiPrice(
                market_name="Nashik APMC (नाशिक मुख्य बाजारपेठ)",
                district="Nashik",
                commodity="Onion (कांदा)",
                variety="Red Onion (गावरान)",
                arrival_quantity_tonnes=890.0,
                min_price_rs_qtl=1800.0,
                max_price_rs_qtl=2600.0,
                modal_price_rs_qtl=2310.0,
                distance_km=45.0,
                estimated_transport_cost_per_qtl=130.0,
                handling_cost_per_qtl=25.0
            )
            db.add_all([mandi1, mandi2, mandi3])

            # Seed Weather Record
            weather = WeatherRecord(
                district="Nashik",
                taluka="Niphad",
                temperature_c=28.0,
                temp_min_c=18.5,
                temp_max_c=31.5,
                humidity_percent=65.0,
                rainfall_probability_pct=72.0,
                rainfall_amount_mm=14.0,
                wind_speed_kmh=12.0,
                forecast_summary="दुपारी ४ नंतर मेघगर्जनेसह पाऊस पडण्याची शक्यता.",
                advisory_notice="आज संध्याकाळी पाऊस पडण्याची शक्यता असल्याने औषध फवारणी टाळा. कांदा चाळीत किंवा शेतात पाणी साचू देऊ नका."
            )
            db.add(weather)

            db.commit()
    finally:
        db.close()

@app.get("/")
def root():
    return {
        "project": "VAANI - AI Agricultural Companion for Indian Farmers",
        "tagline": "Your Farm. Your Language. Your Voice.",
        "status": "online",
        "version": settings.VERSION,
        "docs_url": "/docs"
    }

@app.get("/health")
def healthcheck():
    return {"status": "healthy", "service": "vaani-backend"}
