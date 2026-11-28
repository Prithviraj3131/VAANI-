import requests
from typing import Dict, Any, List, Optional, Tuple
from sqlalchemy.orm import Session

from app.core.config import settings
from app.models.farmer import FarmerProfile
from app.models.voice import SpeechProfile
from app.models.conversation import ConversationSession, ConversationMessage
from app.services.mandi_service import MandiService
from app.services.weather_service import WeatherService
from app.services.rag_service import RAGService
from app.services.web_search_service import WebSearchService


class ConversationalService:
    @staticmethod
    def classify_intent(query: str) -> Tuple[str, float, Optional[str]]:
        """
        Classifies farmer's multilingual query for UI action triggers and context enrichment.
        """
        q = query.lower()

        if any(k in q for k in ["graph", "chart", "trend", "आलेख", "आलेखा", "पिछले महीने", "pichle mahine", "last month"]):
            return "mandi_trend_graph", 0.94, "show_mandi_chart"

        if any(k in q for k in ["भाव", "bhaav", "bhav", "rate", "price", "दर", "किंमत", "रेट", "मार्केट", "मंडी", "mandi", "बाजार", "लासलगाव", "पिंपळगाव"]):
            return "mandi_price", 0.93, "show_mandi_summary"

        if any(k in q for k in ["पाऊस", "paus", "barish", "rain", "हवामान", "weather", "तापमान", "forecast"]):
            return "weather_forecast", 0.92, "show_weather"

        if any(k in q for k in ["पाणी", "pani", "सिंचन", "irrigation", "drip", "ठिबक"]):
            return "irrigation_advice", 0.90, None

        if any(k in q for k in ["डाग", "पिवळी", "कीड", "रोग", "फवारणी", "disease", "pest", "spray", "करपा", "मावा", "फुलकिडे"]):
            return "crop_health", 0.89, None

        return "general_advisory", 0.88, None

    @staticmethod
    def _build_location_recommendation(
        query: str, farmer_profile: FarmerProfile, detected_city: Optional[str] = None
    ) -> Optional[Dict[str, Any]]:
        """Builds a GPS map & Google Maps route recommendation when the user asks about a location."""
        q_lower = (query or "").lower()
        location_triggers = [
            "where", "route", "map", "direction", "distance", "how far", "location", "near", "nearest",
            "कुठे", "किती दूर", "रस्ता", "नकाशा", "जवळ", "कृषी केंद्र", "kvk",
            "कहाँ", "दूरी", "रास्ता", "नक्शा", "पास", "कृषि केंद्र",
            "ಎಲ್ಲಿ", "ದೂರ", "ದಾರಿ", "ನಕ್ಷೆ", "ಹತ್ತಿರ", "ಕೃಷಿ ಕೇಂದ್ರ",
            "lasalgaon", "लासलगाव", "pimpalgaon", "पिंपळगाव", "apmc", "बाजारपेठ", "मंडी", "mandi",
        ]
        if not detected_city and not any(tok in q_lower for tok in location_triggers):
            return None

        from urllib.parse import quote
        from app.services.weather_service import DISTRICT_COORDS

        origin_district = farmer_profile.district or "Nashik"
        origin_village = farmer_profile.village or "Niphad"
        origin_label = f"{origin_village}, {origin_district}, {farmer_profile.state or 'Maharashtra'}"

        if "kvk" in q_lower or "कृषी केंद्र" in q_lower or "कृषि केंद्र" in q_lower or "ಕೃಷಿ ಕೇಂದ್ರ" in q_lower:
            dest_city = detected_city or origin_district
            dest_label = f"Krishi Vigyan Kendra {dest_city}, Maharashtra"
            lat, lng = DISTRICT_COORDS.get(dest_city, (20.0059, 73.7910))
        elif "lasalgaon" in q_lower or "लासलगाव" in q_lower:
            dest_label = "Lasalgaon APMC Market, Nashik, Maharashtra"
            lat, lng = (20.1419, 74.2398)
        elif "pimpalgaon" in q_lower or "पिंपळगाव" in q_lower:
            dest_label = "Pimpalgaon Baswant APMC, Nashik, Maharashtra"
            lat, lng = (20.1667, 73.9833)
        elif detected_city:
            dest_label = f"{detected_city} APMC Market, Maharashtra"
            lat, lng = DISTRICT_COORDS.get(detected_city, (20.0059, 73.7910))
        else:
            dest_label = f"{origin_district} APMC Market, Maharashtra"
            lat, lng = DISTRICT_COORDS.get(origin_district, (20.0059, 73.7910))

        return {
            "origin": origin_label,
            "destination": dest_label,
            "lat": lat,
            "lng": lng,
            "maps_url": f"https://www.google.com/maps/dir/?api=1&origin={quote(origin_label)}&destination={quote(dest_label)}",
        }

    @staticmethod
    def _call_generative_llm(system_prompt: str, messages: List[Dict[str, str]], lang_name: str = "Marathi (मराठी)") -> Optional[str]:
        """
        Calls configured generative LLM:
        1. Gemini (GEMINI_API_KEY)
        2. Groq Llama-3.3-70B (GROQ_API_KEY)
        3. OpenAI GPT-4o-mini (OPENAI_API_KEY)
        4. Keyless Pollinations AI OpenAI-compatible endpoint (zero hardcoded replies!)
        """
        full_prompt = system_prompt + "\n\n" + "\n".join([f"{m['role']}: {m['content']}" for m in messages])

        if settings.GEMINI_API_KEY:
            for gemini_model in ("gemini-flash-latest", "gemini-flash-lite-latest", "gemini-2.5-flash-lite"):
                try:
                    url = f"https://generativelanguage.googleapis.com/v1beta/models/{gemini_model}:generateContent?key={settings.GEMINI_API_KEY}"
                    resp = requests.post(url, json={"contents": [{"parts": [{"text": full_prompt}]}]}, timeout=12)
                    if resp.status_code == 200:
                        candidates = resp.json().get("candidates", [])
                        if candidates:
                            return candidates[0]["content"]["parts"][0]["text"].strip()
                except Exception:
                    pass

        if settings.GROQ_API_KEY:
            try:
                resp = requests.post(
                    "https://api.groq.com/openai/v1/chat/completions",
                    headers={"Authorization": f"Bearer {settings.GROQ_API_KEY}"},
                    json={
                        "model": "llama-3.3-70b-versatile",
                        "messages": [{"role": "system", "content": system_prompt}] + messages,
                        "max_tokens": 300,
                    },
                    timeout=12,
                )
                if resp.status_code == 200:
                    return resp.json()["choices"][0]["message"]["content"].strip()
            except Exception:
                pass

        if settings.OPENAI_API_KEY:
            try:
                resp = requests.post(
                    "https://api.openai.com/v1/chat/completions",
                    headers={"Authorization": f"Bearer {settings.OPENAI_API_KEY}"},
                    json={
                        "model": "gpt-4o-mini",
                        "messages": [{"role": "system", "content": system_prompt}] + messages,
                        "max_tokens": 300,
                    },
                    timeout=12,
                )
                if resp.status_code == 200:
                    return resp.json()["choices"][0]["message"]["content"].strip()
            except Exception:
                pass

        # Keyless generative LLM fallback (fast GET endpoint, 6s timeout)
        try:
            short_prompt = (
                f"You are VAANI, a concise Indian farming AI assistant. Reply in 2 short sentences in {lang_name}. "
                f"Context: {system_prompt[:250]} Question: {messages[-1]['content']}"
            )
            resp = requests.get(
                "https://text.pollinations.ai/" + requests.utils.quote(short_prompt),
                timeout=10,
            )
            if resp.status_code == 200 and resp.text.strip():
                return resp.text.strip()
        except Exception:
            pass

        return None

    @staticmethod
    def generate_response(
        db: Session,
        farmer_profile: FarmerProfile,
        farmer_name: str,
        query: str,
        session_id: Optional[int] = None,
        language: Optional[str] = None,
    ) -> Dict[str, Any]:
        speech_profile = (
            db.query(SpeechProfile)
            .filter(SpeechProfile.farmer_profile_id == farmer_profile.id, SpeechProfile.status == "active")
            .first()
        )
        lang = language or (speech_profile.preferred_language if speech_profile else farmer_profile.preferred_language) or "mr"

        session = None
        if session_id:
            session = (
                db.query(ConversationSession)
                .filter(ConversationSession.id == session_id, ConversationSession.farmer_profile_id == farmer_profile.id)
                .first()
            )
        if not session:
            # Resume the farmer's most recent conversation session so memory persists across refreshes
            session = (
                db.query(ConversationSession)
                .filter(ConversationSession.farmer_profile_id == farmer_profile.id)
                .order_by(ConversationSession.updated_at.desc())
                .first()
            )
        if not session:
            session = ConversationSession(
                farmer_profile_id=farmer_profile.id,
                language=lang,
                title=f"VAANI Samvad ({farmer_profile.district})",
            )
            db.add(session)
            db.flush()

        # Handle empty/silent audio cleanly
        if not query or not query.strip():
            msg = (
                "तुमचा आवाज स्पष्ट ऐकू आला नाही, कृपया पुन्हा बोला."
                if lang == "mr"
                else "आपकी आवाज़ स्पष्ट नहीं सुनाई दी, कृपया फिर से बोलें।"
                if lang == "hi"
                else "ನಿಮ್ಮ ಧ್ವನಿ ಸ್ಪಷ್ಟವಾಗಿ ಕೇಳಿಸಲಿಲ್ಲ, ದಯವಿಟ್ಟು ಮತ್ತೆ ಮಾತನಾಡಿ."
                if lang == "kn"
                else "I couldn't hear any words clearly. Please speak again."
            )
            return {
                "session_id": session.id,
                "message_id": 0,
                "query": "",
                "reply": msg,
                "intent": "no_speech",
                "confidence": 0.4,
                "is_uncertain": True,
                "ui_action": None,
                "language": lang,
                "sources": [],
                "mandi_snapshot": None,
            }

        recent_msgs = (
            db.query(ConversationMessage)
            .filter(ConversationMessage.session_id == session.id)
            .order_by(ConversationMessage.created_at.desc())
            .limit(10)
            .all()
        )

        # Carry forward context for short follow-ups (e.g., "what about tomato?" or "and in Pune?")
        prev_farmer_q = next((m.content for m in recent_msgs if m.role == "farmer"), "")
        intent, confidence, ui_action = ConversationalService.classify_intent(query)
        if intent == "general_advisory" and len(query.split()) <= 5 and prev_farmer_q:
            prev_intent, _, _ = ConversationalService.classify_intent(prev_farmer_q)
            if prev_intent in ["mandi_price", "weather_forecast", "irrigation_advice", "crop_health"]:
                intent = prev_intent

        farmer_msg = ConversationMessage(
            session_id=session.id,
            role="farmer",
            content=query,
            intent=intent,
            confidence=confidence,
        )
        db.add(farmer_msg)

        # Detect if user asked about a specific crop or city other than default Onion / Nashik
        q_lower = query.lower()
        crop_aliases = {
            "Onion": ["onion", "कांदा", "कांद्या", "pyaaz", "pyaj", "प्याज"],
            "Potato": ["potato", "बटाटा", "बटाट्या", "बटाटे", "aloo", "आलू"],
            "Tomato": ["tomato", "टोमॅटो", "टमाटर"],
            "Soybean": ["soybean", "soyabean", "सोयाबीन"],
            "Cotton": ["cotton", "कापूस", "कापसा", "कपास"],
            "Wheat": ["wheat", "गहू", "गव्हा", "गेहूं"],
            "Rice": ["rice", "तांदूळ", "चावल"],
        }
        detected_crop = "Onion"
        for c_name, aliases in crop_aliases.items():
            if any(a in q_lower for a in aliases):
                detected_crop = c_name
                break

        city_map = {
            "Pune": ["pune", "पुणे", "पुण्या"],
            "Mumbai": ["mumbai", "मुंबई"],
            "Nagpur": ["nagpur", "नागपूर", "नागपुर"],
            "Solapur": ["solapur", "सोलापूर"],
            "Kolhapur": ["kolhapur", "कोल्हापूर"],
            "Jalgaon": ["jalgaon", "जळगाव"],
            "Ahmednagar": ["ahmednagar", "अहमदनगर"],
            "Aurangabad": ["aurangabad", "छत्रपती संभाजीनगर"],
            "Satara": ["satara", "सातारा"],
            "Sangli": ["sangli", "सांगली"],
        }
        detected_city = None
        for city_en, aliases in city_map.items():
            if any(a in q_lower for a in aliases):
                detected_city = city_en
                break

        # Gather live grounded context (Mandi + Weather + RAG)
        mandi_comparison = MandiService.compare_nearby_mandis(db, commodity=detected_crop, quantity_qtl=50.0)
        # If user asked for a specific city not in our local Nashik APMC DB, don't force Nashik markets
        local_markets = mandi_comparison["markets"] if (not detected_city or detected_city.lower() in ["nashik", "lasalgaon", "pimpalgaon"]) else []

        weather_data = WeatherService.get_weather_intelligence(db, farmer_profile)
        rag_res = RAGService.retrieve_and_answer(db, query=query, top_k=2)

        crops_str = ", ".join(farmer_profile.primary_crops or ["Onion (कांदा)"])
        top_market = local_markets[0] if local_markets else {}
        curr_w = weather_data["current"]

        sources = []
        rag_context = ""
        if rag_res.get("is_grounded") and rag_res.get("sources"):
            rag_context = "\n".join([f"- {s['content']} (Source: {s['source_institution']})" for s in rag_res["sources"]])
            sources.append(rag_res["sources"][0]["source_institution"])

        # Live Internet / Google Search when local DB doesn't have the requested crop/city OR general_advisory
        web_context = ""
        web_results = []
        needs_web_for_mandi = (intent in ["mandi_price", "mandi_trend_graph"] and not local_markets)
        needs_web_for_general = (intent == "general_advisory" and (not rag_res.get("is_grounded") or rag_res.get("confidence", 0) < 0.85))
        if needs_web_for_mandi or needs_web_for_general:
            if needs_web_for_mandi:
                search_q = f"{detected_crop} mandi price {detected_city or ''} Maharashtra today".strip()
            elif len(query.split()) <= 6 and prev_farmer_q:
                search_q = f"{prev_farmer_q} {query}"
            else:
                search_q = query
            web_results = WebSearchService.search_web(search_q, max_results=3)
            if web_results:
                web_context = "\n".join([f"- {w['title']}: {w['snippet']}" for w in web_results])
                sources.append(web_results[0]["engine"])

        if local_markets and intent in ["mandi_price", "mandi_trend_graph"]:
            sources.append("AGMARKNET / APMC Sample Feed")
        if intent == "weather_forecast":
            sources.append(weather_data["data_source"])

        lang_name = (
            "Marathi (मराठी)" if lang == "mr"
            else "Hindi (हिंदी)" if lang == "hi"
            else "Kannada (ಕನ್ನಡ)" if lang == "kn"
            else "English"
        )

        mandi_line = (
            f"- Nearby Top Mandi ({top_market.get('market_name')}): Modal ₹{top_market.get('modal_price_rs_qtl')}/qtl (Min ₹{top_market.get('min_price_rs_qtl')}, Max ₹{top_market.get('max_price_rs_qtl')})\n"
            if top_market
            else f"- Requested Market/Crop ({detected_crop} in {detected_city or 'requested location'}): Not in local Nashik APMC cache. Use the Live Internet Search Results below and do NOT quote Lasalgaon onion prices.\n"
        )

        pronunciation_note = ""
        if speech_profile and speech_profile.dialect_markers:
            sample_markers = list(speech_profile.dialect_markers.items())[:12]
            pairs = ", ".join([f"'{k}' means '{v}'" for k, v in sample_markers])
            pronunciation_note = f"- Farmer's Personal Pronunciations / Dialect: {pairs}\n"

        system_prompt = (
            f"You are VAANI, an intelligent, warm, and helpful AI Agricultural Companion for Indian farmers.\n"
            f"Respond naturally and concisely (2-4 sentences) in {lang_name} unless the user asks in another language.\n"
            f"Write plain spoken sentences only. Do NOT use markdown formatting, asterisks (* or **), bullet symbols, or hashtags (#).\n"
            f"IMPORTANT: Always read the conversation history below. The user's current message may be a follow-up or a direct answer to your previous question.\n\n"
            f"Farmer Context:\n"
            f"- Name: {farmer_name}, Location: {farmer_profile.village}, {farmer_profile.district}, {farmer_profile.state}\n"
            f"- Farm: {farmer_profile.land_size_acres} acres, Soil: {farmer_profile.soil_type}, Irrigation: {farmer_profile.irrigation_type}, Crops: {crops_str}\n"
            f"- Live Weather ({weather_data['district']}): {curr_w['temperature_c']}°C, Humidity {curr_w['humidity_percent']}%, Rain probability {curr_w['rainfall_probability_pct']}%\n"
            + pronunciation_note
            + mandi_line
        )
        if rag_context:
            system_prompt += f"\nVerified ICAR/KVK Knowledge:\n{rag_context}\n"
        if web_context:
            system_prompt += f"\nLive Internet Search Results:\n{web_context}\n"

        system_prompt += "\nSafety rule: Never invent specific chemical pesticide dosages; advise consulting KVK if exact dosage is needed."

        history_msgs = [
            {"role": "assistant" if m.role == "vaani" else "user", "content": m.content}
            for m in reversed(recent_msgs)
        ]
        history_msgs.append({"role": "user", "content": query})

        reply_text = ConversationalService._call_generative_llm(system_prompt, history_msgs, lang_name=lang_name)
        if reply_text:
            import re as _re
            reply_text = _re.sub(r"[*_`#]+", "", reply_text).strip()

        # Offline deterministic fallback ONLY if internet/LLM endpoints are completely unreachable
        if not reply_text:
            if web_results:
                reply_text = f"{web_results[0]['snippet']} (Source: {web_results[0]['engine']})"
            elif intent == "mandi_price" and top_market:
                reply_text = f"आज {top_market['market_name']} मध्ये कांद्याचा सरासरी भाव ₹{int(top_market['modal_price_rs_qtl'])}/क्विंटल आहे (किमान ₹{int(top_market['min_price_rs_qtl'])}, कमाल ₹{int(top_market['max_price_rs_qtl'])})."
            elif intent == "mandi_price" and not top_market:
                if lang == "en":
                    reply_text = f"Live market rates for {detected_crop} in {detected_city or 'your requested market'} are not in the local Nashik APMC cache. Add DATA_GOV_IN_API_KEY or a Google Search API key in backend/.env to fetch live mandi prices."
                else:
                    reply_text = f"सध्या {detected_city or 'संबंधित बाजारपेठ'} मधील {detected_crop} पिकाचे थेट भाव स्थानिक प्रणालीत उपलब्ध नाहीत. थेट भावासाठी DATA_GOV_IN_API_KEY किंवा Google Search की जोडा."
            elif intent == "mandi_trend_graph":
                trend = MandiService.get_price_trends("Lasalgaon APMC", days=30)
                reply_text = f"लासलगाव बाजारपेठेत गेल्या ३० दिवसांत कांद्याचा भाव ₹{trend['start_modal_price']} वरून {trend['change_percent']}% वाढून आज ₹{trend['current_modal_price']} प्रति क्विंटल झाला आहे."
            elif intent == "weather_forecast":
                reply_text = f"{weather_data['district']} मध्ये आज तापमान {curr_w['temperature_c']}°C असून पावसाची {int(curr_w['rainfall_probability_pct'])}% शक्यता आहे."
            elif rag_res.get("is_grounded") and rag_res.get("sources"):
                reply_text = f"{rag_res['answer']} (स्रोत: {rag_res['sources'][0]['source_institution']})"
            else:
                reply_text = f"तुमचा प्रश्न ('{query}') नोंदवला आहे. सध्या इंटरनेट किंवा AI सर्व्हर उपलब्ध नसल्याने सविस्तर उत्तर देता आले नाही; कृपया नेटवर्क तपासा."

        if not sources:
            sources.append("VAANI Generative AI")

        vaani_msg = ConversationMessage(
            session_id=session.id,
            role="vaani",
            content=reply_text,
            intent=intent,
            confidence=confidence,
            ui_action=ui_action,
            context_snapshot={"sources": sources},
        )
        db.add(vaani_msg)
        db.commit()
        db.refresh(vaani_msg)

        location_rec = ConversationalService._build_location_recommendation(
            query=query, farmer_profile=farmer_profile, detected_city=detected_city
        )
        if location_rec and not ui_action:
            ui_action = "show_location_route"

        return {
            "session_id": session.id,
            "message_id": vaani_msg.id,
            "query": query,
            "reply": reply_text,
            "intent": intent,
            "confidence": confidence,
            "is_uncertain": confidence < 0.75,
            "ui_action": ui_action,
            "language": lang,
            "sources": sources,
            "location_recommendation": location_rec,
            "mandi_snapshot": mandi_comparison["markets"][:3] if intent in ["mandi_price", "mandi_trend_graph"] else None,
        }
