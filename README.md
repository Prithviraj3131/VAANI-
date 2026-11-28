# VAANI — Your Farm. Your Language. Your Voice.
**A Voice-First, Multilingual & Personalized AI Agricultural Companion for Indian Farmers**

## Overview
VAANI bridges the digital and linguistic divide for Indian farmers through a **bidirectional personalized voice intelligence pipeline** (Whisper Flow ASR + farmer speech adaptation + neural Indic TTS) coupled with **localized agricultural intelligence**:
- **Bidirectional Voice Personalization:** Consent-based Marathi voice enrollment (*शेतकरी संवाद*), acoustic profiling (SNR, F0 pitch, WPM, pause ratio, WER), vocabulary biasing, and adaptive TTS speaking rate.
- **Whisper Flow Voice AI:** Real-time audio capture, live Web Audio API frequency visualization, multi-tier Whisper transcription, and inline farmer correction learning.
- **Smart Mandi Intelligence:** Multi-APMC price comparison (Lasalgaon, Pimpalgaon, Nashik), 7D/30D historical trends, and Net Return Estimator (`Gross − Transport − Handling`).
- **Weather Intelligence:** Live Open-Meteo / cached regional forecasts, 7-day rainfall charts, and crop-specific spraying/irrigation advisories.
- **Verified Agricultural RAG:** Grounded retrieval over ICAR-DOGR, MPKV Rahuri, and KVK Nashik publications with strict source attribution and uncertainty gating.
- **Crop Care, Calendar & Map:** Leaf symptom image scanner with KVK expert referral, 11-stage crop lifecycle tracker, farming calendar, and Leaflet APMC map.

## Quick Start (Local Development)

### 1. Backend (FastAPI)
```powershell
cd d:\hackathon\scaler
$env:PYTHONPATH="backend"
$env:DISABLE_SQLALCHEMY_CEXT="1"
python -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```
API Docs: `http://127.0.0.1:8000/docs`

### 2. Frontend (React + Vite + Tailwind)
```powershell
cd d:\hackathon\scaler\frontend
npm install
npm run dev
```
Live App: `http://127.0.0.1:5173`

### 3. Run All Automated Tests
```powershell
cd d:\hackathon\scaler
$env:PYTHONPATH="backend"
$env:DISABLE_SQLALCHEMY_CEXT="1"
python -m pytest backend/tests -v
```

### 4. Docker Deployment
```bash
docker-compose up --build
```
