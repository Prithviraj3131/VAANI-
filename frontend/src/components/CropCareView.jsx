import React, { useState, useEffect, useRef } from 'react';
import { ArrowLeft, Camera, CheckCircle2, AlertTriangle, Calendar, MapPin, Volume2, Sprout, Plus } from 'lucide-react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { cropService, ttsService } from '../services/api';

export default function CropCareView({ onBack }) {
  const [lifecycle, setLifecycle] = useState(null);
  const [calendar, setCalendar] = useState([]);
  const [healthResult, setHealthResult] = useState(null);
  const [analyzingImg, setAnalyzingImg] = useState(false);
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [mapData, setMapData] = useState(null);
  const [isPlaying, setIsPlaying] = useState(false);

  const mapContainerRef = useRef(null);
  const mapInstanceRef = useRef(null);

  useEffect(() => {
    loadAll();
    return () => {
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
      }
    };
  }, []);

  const loadAll = async () => {
    try {
      const [lc, cal, mp] = await Promise.all([
        cropService.getLifecycle(),
        cropService.getCalendar(),
        cropService.getMandiMap(),
      ]);
      setLifecycle(lc);
      setCalendar(cal);
      setMapData(mp);
      initLeafletMap(mp);
    } catch (err) {
      console.error('Failed to load crop care data', err);
    }
  };

  const initLeafletMap = (mp) => {
    if (!mp || !mapContainerRef.current || mapInstanceRef.current) return;
    const { farmer_location, mandis } = mp;
    const map = L.map(mapContainerRef.current).setView([farmer_location.lat, farmer_location.lng], 9);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '© OpenStreetMap',
    }).addTo(map);

    L.circleMarker([farmer_location.lat, farmer_location.lng], {
      radius: 8,
      fillColor: '#33450D',
      color: '#FFFFFF',
      weight: 2,
      fillOpacity: 1,
    })
      .addTo(map)
      .bindPopup(`<b>Your Farm:</b> ${farmer_location.name}`);

    mandis.forEach((m) => {
      L.circleMarker([m.lat, m.lng], {
        radius: 9,
        fillColor: '#9A5B13',
        color: '#FFFFFF',
        weight: 2,
        fillOpacity: 0.9,
      })
        .addTo(map)
        .bindPopup(`<b>${m.name}</b><br/>Modal: ₹${m.modal_price}/qtl (${m.distance_km} km)`);
    });

    mapInstanceRef.current = map;
  };

  const handleStageSelect = async (idx) => {
    try {
      const updated = await cropService.updateStage(idx);
      setLifecycle((prev) => ({
        ...prev,
        current_stage_index: updated.current_stage_index,
        current_stage: updated.current_stage,
      }));
    } catch (err) {
      console.error('Stage update failed', err);
    }
  };

  const handleImageUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      setAnalyzingImg(true);
      const res = await cropService.analyzeHealth(file, lifecycle?.crop_name || 'Onion (कांदा)');
      setHealthResult(res);
    } catch (err) {
      console.error('Image analysis failed', err);
    } finally {
      setAnalyzingImg(false);
    }
  };

  const handleAddTask = async (e) => {
    e.preventDefault();
    if (!newTaskTitle.trim()) return;
    try {
      const added = await cropService.addTask({
        title: newTaskTitle.trim(),
        category: 'irrigation',
        due_date: 'This Week',
        priority: 'medium',
      });
      setCalendar((prev) => [...prev, added]);
      setNewTaskTitle('');
    } catch (err) {
      console.error('Add task failed', err);
    }
  };

  const speakText = async (text) => {
    setIsPlaying(true);
    try {
      const res = await ttsService.synthesize({ text, language: 'mr' });
      if (res.audio_url && !res.fallback_to_browser) {
        const audio = new Audio(`http://localhost:8000${res.audio_url}`);
        audio.onended = () => setIsPlaying(false);
        audio.onerror = () => setIsPlaying(false);
        await audio.play();
        return;
      }
    } catch (e) {}
    if ('speechSynthesis' in window) {
      const u = new SpeechSynthesisUtterance(text);
      u.lang = 'mr-IN';
      u.rate = 0.92;
      u.onend = () => setIsPlaying(false);
      window.speechSynthesis.speak(u);
    } else {
      setTimeout(() => setIsPlaying(false), 2500);
    }
  };

  return (
    <main className="px-4 sm:px-6 py-5 sm:py-6 flex flex-col gap-5 max-w-5xl mx-auto w-full">
        
        <section className="flex items-center justify-between gap-3">
          <div>
            <h1 className="font-display text-display-lg-mobile sm:text-headline-lg text-light-on-surface">
              पीक आरोग्य, वेळापत्रक व नकाशा
            </h1>
            <p className="font-body text-sm text-light-on-surface-variant">
              Crop Health Scanner, 11-Stage Lifecycle, Calendar & Nearby APMC Map
            </p>
          </div>
          <span className="text-[11px] font-mono px-2.5 py-1 rounded-full bg-light-secondary-container text-light-on-secondary-container shrink-0">
            11-Stage Tracker
          </span>
        </section>
        
        {/* 1. Crop Health Image Analysis */}
        <section className="rounded-2xl bg-light-inverse-surface text-light-inverse-on-surface p-gutter-lg flex flex-col gap-3 shadow-lg">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-title text-title-md font-semibold">पीक आरोग्य तपासणी (Crop Health Scanner)</h2>
              <p className="font-body text-xs text-light-surface-dim">Upload a leaf photo for visible symptom analysis & KVK referral</p>
            </div>
            <label className="cursor-pointer inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-light-primary-container text-white font-label text-xs hover:bg-light-primary transition-colors">
              <Camera size={15} />
              <span>{analyzingImg ? 'तपासत आहे...' : 'फोटो अपलोड'}</span>
              <input type="file" accept="image/*" onChange={handleImageUpload} className="hidden" />
            </label>
          </div>

          {healthResult && (
            <div className="p-3.5 rounded-xl bg-white/10 border border-white/15 flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <span className="font-title text-sm font-semibold text-light-inverse-primary">
                  {healthResult.possible_condition}
                </span>
                <span className="font-mono text-xs px-2 py-0.5 rounded-full bg-white/15">
                  {Math.round(healthResult.confidence * 100)}% Confidence
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2 text-center text-[11px] font-mono">
                <div className="p-1.5 rounded bg-black/30">Green: {healthResult.symptom_metrics.green_foliage_pct}%</div>
                <div className="p-1.5 rounded bg-black/30">Yellow: {healthResult.symptom_metrics.yellowing_pct}%</div>
                <div className="p-1.5 rounded bg-black/30">Spots: {healthResult.symptom_metrics.lesion_spot_pct}%</div>
              </div>
              <p className="font-body text-xs text-light-surface-dim leading-relaxed">{healthResult.preventive_guidance}</p>
              <div className="flex items-center justify-between pt-1">
                <span className="text-[11px] font-mono text-amber-200">
                  {healthResult.expert_referral_recommended ? '⚠ KVK Expert Referral Recommended' : `Source: ${healthResult.source_attribution}`}
                </span>
                <button
                  onClick={() => speakText(`${healthResult.possible_condition}. ${healthResult.preventive_guidance}`)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/15 text-xs"
                >
                  <Volume2 size={13} />
                  <span>{isPlaying ? '...' : 'ऐका'}</span>
                </button>
              </div>
            </div>
          )}
        </section>

        {/* 2. 11-Stage Crop Lifecycle Tracker */}
        {lifecycle && (
          <section className="rounded-xl bg-light-surface-container-lowest border border-light-outline-variant p-gutter-lg flex flex-col gap-3 shadow-sm">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Sprout size={18} className="text-light-primary" />
                <h2 className="font-title text-title-md font-semibold">{lifecycle.crop_name} — अवस्था (Lifecycle)</h2>
              </div>
              <span className="font-mono text-xs text-light-primary">
                Stage {lifecycle.current_stage_index + 1} / 11
              </span>
            </div>

            <div className="p-3 rounded-lg bg-light-secondary-container/40 border border-light-primary/20 flex items-center justify-between gap-2">
              <div>
                <p className="font-title text-sm font-semibold text-light-on-surface">
                  {lifecycle.current_stage.name_mr} ({lifecycle.current_stage.name_en})
                </p>
                <p className="font-body text-xs text-light-on-surface-variant mt-0.5">{lifecycle.current_stage.tip}</p>
              </div>
              <button
                onClick={() => speakText(`${lifecycle.current_stage.name_mr}. ${lifecycle.current_stage.tip}`)}
                className="w-8 h-8 rounded-full bg-light-surface-container-lowest border border-light-outline-variant flex items-center justify-center text-light-primary shrink-0"
              >
                <Volume2 size={15} />
              </button>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {lifecycle.stages.map((st) => (
                <button
                  key={st.index}
                  type="button"
                  onClick={() => handleStageSelect(st.index)}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-label transition-colors ${
                    st.index === lifecycle.current_stage_index
                      ? 'bg-light-primary text-light-on-primary'
                      : st.index < lifecycle.current_stage_index
                      ? 'bg-success/15 text-success'
                      : 'bg-light-surface-container text-light-on-surface-variant'
                  }`}
                >
                  {st.index + 1}. {st.name_en}
                </button>
              ))}
            </div>
          </section>
        )}

        {/* 3. Farming Calendar & Reminders */}
        <section className="rounded-xl bg-light-surface-container-low border border-light-outline-variant p-gutter-lg flex flex-col gap-3">
          <div className="flex items-center gap-2">
            <Calendar size={18} className="text-light-primary" />
            <h2 className="font-title text-title-md font-semibold">शेती वेळापत्रक (Farming Calendar)</h2>
          </div>

          <div className="flex flex-col gap-2">
            {calendar.map((task) => (
              <div key={task.id} className="p-3 rounded-lg bg-light-surface-container-lowest border border-light-outline-variant/60 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <CheckCircle2 size={16} className="text-light-primary shrink-0" />
                  <span className="font-body text-sm text-light-on-surface">{task.title}</span>
                </div>
                <span className="font-mono text-[11px] px-2 py-0.5 rounded-full bg-light-secondary-container text-light-on-secondary-container shrink-0">
                  {task.due_date}
                </span>
              </div>
            ))}
          </div>

          <form onSubmit={handleAddTask} className="flex items-center gap-2 pt-1">
            <input
              type="text"
              value={newTaskTitle}
              onChange={(e) => setNewTaskTitle(e.target.value)}
              placeholder="नवीन काम जोडा (Add reminder)..."
              className="flex-1 px-3 py-1.5 rounded-full border border-light-outline-variant bg-light-surface-container-lowest text-xs font-body focus:outline-none"
            />
            <button
              type="submit"
              className="px-3 py-1.5 rounded-full bg-light-primary text-white text-xs font-label flex items-center gap-1"
            >
              <Plus size={14} /> Add
            </button>
          </form>
        </section>

        {/* 4. Interactive APMC Mandi Map (Leaflet) */}
        <section className="rounded-xl bg-light-surface-container-lowest border border-light-outline-variant p-gutter-lg flex flex-col gap-3 shadow-sm">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <MapPin size={18} className="text-light-primary" />
              <h2 className="font-title text-title-md font-semibold">बाजारपेठ नकाशा (Nearby APMC Map)</h2>
            </div>
            <span className="text-[11px] font-mono text-light-on-surface-variant">Leaflet • Nashik</span>
          </div>
          <div ref={mapContainerRef} className="h-56 w-full rounded-lg overflow-hidden border border-light-outline-variant/60 z-10" />
        </section>

      </main>
  );
}
