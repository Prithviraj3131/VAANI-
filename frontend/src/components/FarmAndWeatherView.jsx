import React, { useState, useEffect, useRef } from 'react';
import { CloudRain, Wind, Droplets, Thermometer, Volume2, VolumeX, Camera, Sprout, Calendar, MapPin, Plus, CheckCircle2, AlertTriangle, Info } from 'lucide-react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip } from 'recharts';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { weatherService, cropService, ttsService, getBackendOrigin } from '../services/api';

export default function FarmAndWeatherView({ currentLanguage = 'mr' }) {
  const [subTab, setSubTab] = useState('weather'); // 'weather' | 'crop' | 'map'
  const [weather, setWeather] = useState(null);
  const [loadingWeather, setLoadingWeather] = useState(true);
  const [weatherError, setWeatherError] = useState('');
  const [lifecycle, setLifecycle] = useState(null);
  const [calendar, setCalendar] = useState([]);
  const [healthResult, setHealthResult] = useState(null);
  const [leafPreviewUrl, setLeafPreviewUrl] = useState(null);
  const [analyzingImg, setAnalyzingImg] = useState(false);
  const [voiceOverlayOn, setVoiceOverlayOn] = useState(true);
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [isPlaying, setIsPlaying] = useState(false);

  const mapContainerRef = useRef(null);
  const mapInstanceRef = useRef(null);

  useEffect(() => {
    loadData();
    return () => {
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (subTab === 'map') {
      cropService.getMandiMap().then((mp) => initMap(mp)).catch(() => {});
    }
  }, [subTab]);

  const loadData = async () => {
    setLoadingWeather(true);
    setWeatherError('');
    try {
      const [w, lc, cal] = await Promise.all([
        weatherService.getCurrent().catch((err) => {
          setWeatherError(err?.response?.data?.detail || 'Could not load live weather.');
          return null;
        }),
        cropService.getLifecycle().catch(() => null),
        cropService.getCalendar().catch(() => []),
      ]);
      setWeather(w);
      setLifecycle(lc);
      setCalendar(cal || []);
    } catch (e) {
      setWeatherError('Could not load live weather.');
    } finally {
      setLoadingWeather(false);
    }
  };

  const initMap = (mp) => {
    if (!mp || !mapContainerRef.current || mapInstanceRef.current) return;
    const { farmer_location, mandis } = mp;
    const map = L.map(mapContainerRef.current).setView([farmer_location.lat, farmer_location.lng], 9);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { attribution: '© OpenStreetMap' }).addTo(map);
    L.circleMarker([farmer_location.lat, farmer_location.lng], { radius: 8, fillColor: '#243B10', color: '#fff', weight: 2, fillOpacity: 1 })
      .addTo(map).bindPopup(`<b>Your Farm:</b> ${farmer_location.name}`);
    mandis.forEach((m) => {
      L.circleMarker([m.lat, m.lng], { radius: 9, fillColor: '#D97706', color: '#fff', weight: 2, fillOpacity: 0.9 })
        .addTo(map).bindPopup(`<b>${m.name}</b><br/>Modal: ₹${m.modal_price}/qtl (${m.distance_km} km)`);
    });
    mapInstanceRef.current = map;
  };

  const speak = async (text) => {
    if (!text) return;
    setIsPlaying(true);
    try {
      const res = await ttsService.synthesize({ text, language: currentLanguage });
      if (res.audio_url && !res.fallback_to_browser) {
        const a = new Audio(`${getBackendOrigin()}${res.audio_url}`);
        a.onended = () => setIsPlaying(false);
        a.onerror = () => setIsPlaying(false);
        await a.play();
        return;
      }
    } catch (e) {}
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang =
        currentLanguage === 'hi'
          ? 'hi-IN'
          : currentLanguage === 'kn'
          ? 'kn-IN'
          : currentLanguage === 'en'
          ? 'en-IN'
          : 'mr-IN';
      u.rate = 0.92;
      u.onend = () => setIsPlaying(false);
      window.speechSynthesis.speak(u);
    } else {
      setTimeout(() => setIsPlaying(false), 2000);
    }
  };

  const handleImageUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (leafPreviewUrl) URL.revokeObjectURL(leafPreviewUrl);
    setLeafPreviewUrl(URL.createObjectURL(file));
    try {
      setAnalyzingImg(true);
      const res = await cropService.analyzeHealth(file, lifecycle?.crop_name || 'Onion');
      setHealthResult(res);
      if (voiceOverlayOn && res) {
        speak(`${res.possible_condition}. ${res.preventive_guidance}`);
      }
    } catch (err) {} finally {
      setAnalyzingImg(false);
    }
  };

  const handleAddTask = async (e) => {
    e.preventDefault();
    if (!newTaskTitle.trim()) return;
    try {
      const added = await cropService.addTask({ title: newTaskTitle.trim(), category: 'irrigation', due_date: 'This Week', priority: 'medium' });
      setCalendar((prev) => [...prev, added]);
      setNewTaskTitle('');
    } catch (e) {}
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-8 py-6 sm:py-8 flex flex-col gap-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h2 className="font-display text-3xl font-bold text-[#1A1C16]">Farm & Weather</h2>
            {weather && (
              <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-mono font-semibold ${weather.is_live ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}`}>
                {weather.is_live ? 'Live Open-Meteo' : 'Cached Feed'}
              </span>
            )}
          </div>
          <p className="font-body text-sm text-[#5F6652] mt-0.5">
            {weather ? `${weather.district} (${weather.taluka}) • ` : ''}Live weather alerts, crop lifecycle, leaf scanner & APMC map
          </p>
        </div>

        {/* Clean Segmented Switcher */}
        <div className="inline-flex p-1 rounded-2xl bg-[#EFECE0] border border-[#E6E5DC] self-start">
          {[
            { id: 'weather', label: 'Weather' },
            { id: 'crop', label: 'Crop Care' },
            { id: 'map', label: 'Mandi Map' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubTab(tab.id)}
              className={`px-4 py-1.5 rounded-xl text-xs font-label transition-all ${
                subTab === tab.id ? 'bg-white text-[#1A1C16] shadow-sm font-semibold' : 'text-[#5F6652] hover:text-[#1A1C16]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* WEATHER TAB */}
      {subTab === 'weather' && !weather && (
        <div className="rounded-3xl bg-white border border-[#E6E5DC] p-8 flex flex-col items-center justify-center gap-3 text-center">
          <p className="font-body text-sm text-[#5F6652]">
            {loadingWeather ? 'Loading live weather for your farm...' : weatherError || 'Weather data unavailable.'}
          </p>
          {!loadingWeather && (
            <button
              type="button"
              onClick={loadData}
              className="px-4 py-2 rounded-full bg-[#243B10] text-white text-xs font-label font-semibold"
            >
              Retry Weather Sync
            </button>
          )}
        </div>
      )}
      {subTab === 'weather' && weather && (
        <div className="flex flex-col gap-5">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div className="rounded-3xl bg-[#161812] text-white p-5 flex flex-col justify-between gap-2">
              <span className="text-xs font-label text-white/60 flex items-center gap-1.5"><Thermometer size={14} /> Temp</span>
              <p className="font-mono text-3xl font-bold">{weather.current.temperature_c}°C</p>
              <span className="text-[11px] font-mono text-[#B8CF88]">{weather.district}</span>
            </div>
            <div className="rounded-3xl bg-white border border-[#E6E5DC] p-5 flex flex-col justify-between gap-2">
              <span className="text-xs font-label text-[#5F6652] flex items-center gap-1.5"><CloudRain size={14} /> Rain</span>
              <p className="font-mono text-3xl font-bold text-[#1A1C16]">{weather.current.rainfall_probability_pct}%</p>
              <span className="text-[11px] font-mono text-[#5F6652]">{weather.current.rainfall_amount_mm} mm</span>
            </div>
            <div className="rounded-3xl bg-white border border-[#E6E5DC] p-5 flex flex-col justify-between gap-2">
              <span className="text-xs font-label text-[#5F6652] flex items-center gap-1.5"><Droplets size={14} /> Humidity</span>
              <p className="font-mono text-3xl font-bold text-[#1A1C16]">{weather.current.humidity_percent}%</p>
              <span className="text-[11px] font-mono text-[#5F6652]">Relative</span>
            </div>
            <div className="rounded-3xl bg-white border border-[#E6E5DC] p-5 flex flex-col justify-between gap-2">
              <span className="text-xs font-label text-[#5F6652] flex items-center gap-1.5"><Wind size={14} /> Wind</span>
              <p className="font-mono text-3xl font-bold text-[#1A1C16]">{weather.current.wind_speed_kmh}</p>
              <span className="text-[11px] font-mono text-[#5F6652]">km/h</span>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-7 rounded-3xl bg-white border border-[#E6E5DC] p-6 flex flex-col gap-4">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-lg font-semibold text-[#1A1C16]">7-Day Rainfall Probability</h3>
                <button
                  onClick={() => speak(`${weather.district} भागात तापमान ${weather.current.temperature_c} अंश असून पावसाची ${weather.current.rainfall_probability_pct} टक्के शक्यता आहे.`)}
                  className="px-3 py-1.5 rounded-full bg-[#F4F3EB] text-xs font-label text-[#243B10] flex items-center gap-1.5"
                >
                  <Volume2 size={14} />
                  <span>{isPlaying ? 'Playing...' : 'Listen'}</span>
                </button>
              </div>
              <div className="h-52 w-full min-w-0">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={weather.forecast_7d}>
                    <XAxis dataKey="date" tick={{ fill: '#5F6652', fontSize: 11 }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fill: '#5F6652', fontSize: 11 }} axisLine={false} tickLine={false} />
                    <Tooltip contentStyle={{ backgroundColor: '#161812', borderRadius: '12px', border: 'none', color: '#fff', fontSize: '12px' }} />
                    <Bar dataKey="rain_prob" fill="#33450D" radius={[8, 8, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="lg:col-span-5 flex flex-col gap-3">
              {weather.advisories.map((adv, idx) => (
                <div key={idx} className="rounded-3xl bg-white border border-[#E6E5DC] p-5 flex items-start gap-3">
                  {adv.level === 'warning' ? <AlertTriangle size={18} className="text-amber-600 shrink-0 mt-0.5" /> : <Info size={18} className="text-[#243B10] shrink-0 mt-0.5" />}
                  <div>
                    <h4 className="font-display text-sm font-semibold text-[#1A1C16]">{adv.title_mr}</h4>
                    <p className="font-body text-xs text-[#5F6652] mt-1 leading-relaxed">{adv.detail_mr}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* CROP CARE TAB */}
      {subTab === 'crop' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Left: Leaf Scanner + Lifecycle */}
          <div className="lg:col-span-7 flex flex-col gap-5">
            <div className="rounded-3xl bg-[#161812] text-white p-6 flex flex-col gap-4">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h3 className="font-display text-xl font-semibold">Crop Health Scanner</h3>
                  <p className="font-body text-xs text-white/60 mt-0.5">Upload a leaf photo for symptom analysis & KVK referral</p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      const next = !voiceOverlayOn;
                      setVoiceOverlayOn(next);
                      if (!next && 'speechSynthesis' in window) window.speechSynthesis.cancel();
                    }}
                    className={`px-3 py-2 rounded-full text-xs font-label flex items-center gap-1.5 border transition-colors ${
                      voiceOverlayOn
                        ? 'bg-white/15 border-[#B8CF88]/50 text-[#B8CF88]'
                        : 'bg-white/5 border-white/15 text-white/60'
                    }`}
                    title={voiceOverlayOn ? 'Voice Overlay On' : 'Voice Overlay Off'}
                  >
                    {voiceOverlayOn ? <Volume2 size={14} /> : <VolumeX size={14} />}
                    <span>{voiceOverlayOn ? 'Voice On' : 'Muted'}</span>
                  </button>
                  <label className="cursor-pointer px-4 py-2.5 rounded-full bg-[#B8CF88] text-[#161812] font-label text-xs font-semibold flex items-center gap-1.5 hover:bg-[#cbe09c] transition-colors shrink-0">
                    <Camera size={15} />
                    <span>{analyzingImg ? 'Analyzing...' : 'Upload Photo'}</span>
                    <input type="file" accept="image/*" onChange={handleImageUpload} className="hidden" />
                  </label>
                </div>
              </div>

              {(leafPreviewUrl || healthResult) && (
                <div className="rounded-2xl bg-white/10 p-4 flex flex-col sm:flex-row gap-4 items-start">
                  {leafPreviewUrl && (
                    <img
                      src={leafPreviewUrl}
                      alt="Uploaded crop leaf"
                      className="w-full sm:w-32 h-32 object-cover rounded-xl border border-white/15 shrink-0"
                    />
                  )}
                  {healthResult && (
                    <div className="flex-1 flex flex-col gap-2 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-display text-sm font-semibold text-[#B8CF88]">{healthResult.possible_condition}</span>
                        <span className="font-mono text-xs px-2.5 py-0.5 rounded-full bg-white/15 shrink-0">{Math.round(healthResult.confidence * 100)}%</span>
                      </div>
                      {healthResult.symptom_metrics && (
                        <div className="flex flex-wrap gap-1.5 text-[10px] font-mono">
                          <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-200">
                            Green {healthResult.symptom_metrics.green_foliage_pct}%
                          </span>
                          <span className="px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-200">
                            Yellow {healthResult.symptom_metrics.yellowing_pct}%
                          </span>
                          <span className="px-2 py-0.5 rounded-full bg-red-500/20 text-red-200">
                            Lesions {healthResult.symptom_metrics.lesion_spot_pct}%
                          </span>
                        </div>
                      )}
                      <p className="font-body text-xs text-white/80 leading-relaxed">{healthResult.preventive_guidance}</p>
                      <div className="flex items-center justify-between gap-2 pt-1">
                        <span className="text-[10px] font-mono text-white/50">Source: {healthResult.source_attribution}</span>
                        <button
                          type="button"
                          onClick={() => speak(`${healthResult.possible_condition}. ${healthResult.preventive_guidance}`)}
                          className="px-2.5 py-1 rounded-full bg-white/10 hover:bg-white/20 text-[11px] font-label text-[#B8CF88] flex items-center gap-1"
                        >
                          <Volume2 size={12} />
                          <span>{isPlaying ? 'Speaking...' : 'Listen'}</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            {lifecycle && (
              <div className="rounded-3xl bg-white border border-[#E6E5DC] p-6 flex flex-col gap-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Sprout size={18} className="text-[#243B10]" />
                    <h3 className="font-display text-lg font-semibold text-[#1A1C16]">{lifecycle.crop_name} Lifecycle</h3>
                  </div>
                  <span className="font-mono text-xs text-[#5F6652]">Stage {lifecycle.current_stage_index + 1} / 11</span>
                </div>
                <div className="p-4 rounded-2xl bg-[#F7F6F0] flex items-center justify-between gap-3">
                  <div>
                    <p className="font-display text-sm font-semibold text-[#1A1C16]">{lifecycle.current_stage.name_mr}</p>
                    <p className="font-body text-xs text-[#5F6652] mt-0.5">{lifecycle.current_stage.tip}</p>
                  </div>
                  <button onClick={() => speak(`${lifecycle.current_stage.name_mr}. ${lifecycle.current_stage.tip}`)} className="w-9 h-9 rounded-full bg-white border border-[#E6E5DC] flex items-center justify-center text-[#243B10] shrink-0">
                    <Volume2 size={15} />
                  </button>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {lifecycle.stages.map((st) => (
                    <button
                      key={st.index}
                      type="button"
                      onClick={async () => {
                        const u = await cropService.updateStage(st.index);
                        setLifecycle((prev) => ({ ...prev, current_stage_index: u.current_stage_index, current_stage: u.current_stage }));
                      }}
                      className={`px-3 py-1 rounded-full text-xs font-label transition-colors ${
                        st.index === lifecycle.current_stage_index ? 'bg-[#243B10] text-white' : 'bg-[#F4F3EB] text-[#5F6652] hover:bg-[#E9E8DC]'
                      }`}
                    >
                      {st.index + 1}. {st.name_en}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Right: Farming Calendar */}
          <div className="lg:col-span-5 rounded-3xl bg-white border border-[#E6E5DC] p-6 flex flex-col gap-4 h-fit">
            <div className="flex items-center gap-2">
              <Calendar size={18} className="text-[#243B10]" />
              <h3 className="font-display text-lg font-semibold text-[#1A1C16]">Farming Calendar</h3>
            </div>
            <div className="flex flex-col gap-2.5">
              {calendar.map((task) => (
                <div key={task.id} className="p-3.5 rounded-2xl bg-[#F7F6F0] flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <CheckCircle2 size={16} className="text-[#243B10] shrink-0" />
                    <span className="font-body text-xs text-[#1A1C16]">{task.title}</span>
                  </div>
                  <span className="font-mono text-[10px] px-2 py-0.5 rounded-full bg-white text-[#5F6652] shrink-0">{task.due_date}</span>
                </div>
              ))}
            </div>
            <form onSubmit={handleAddTask} className="flex items-center gap-2 pt-1">
              <input
                type="text"
                value={newTaskTitle}
                onChange={(e) => setNewTaskTitle(e.target.value)}
                placeholder="Add reminder..."
                className="flex-1 px-3.5 py-2 rounded-full bg-[#F7F6F0] border border-[#E6E5DC] text-xs focus:outline-none"
              />
              <button type="submit" className="w-9 h-9 rounded-full bg-[#243B10] text-white flex items-center justify-center shrink-0">
                <Plus size={15} />
              </button>
            </form>
          </div>
        </div>
      )}

      {/* MANDI MAP TAB */}
      {subTab === 'map' && (
        <div className="rounded-3xl bg-white border border-[#E6E5DC] p-6 flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <MapPin size={18} className="text-[#243B10]" />
              <h3 className="font-display text-lg font-semibold text-[#1A1C16]">Nearby APMC Markets</h3>
            </div>
            <span className="text-xs font-mono text-[#5F6652]">Nashik Region</span>
          </div>
          <div ref={mapContainerRef} className="h-96 w-full rounded-2xl overflow-hidden border border-[#E6E5DC] z-10" />
        </div>
      )}
    </div>
  );
}
