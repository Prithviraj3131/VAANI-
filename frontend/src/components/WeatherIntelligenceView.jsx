import React, { useState, useEffect } from 'react';
import { ArrowLeft, CloudRain, Wind, Droplets, Thermometer, Volume2, AlertTriangle, CheckCircle2, Info } from 'lucide-react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip } from 'recharts';
import { weatherService, ttsService } from '../services/api';

export default function WeatherIntelligenceView({ onBack }) {
  const [weather, setWeather] = useState(null);
  const [loading, setLoading] = useState(true);
  const [isPlaying, setIsPlaying] = useState(false);

  useEffect(() => {
    loadWeather();
  }, []);

  const loadWeather = async () => {
    try {
      setLoading(true);
      const data = await weatherService.getCurrent();
      setWeather(data);
    } catch (err) {
      console.error('Failed to load weather', err);
    } finally {
      setLoading(false);
    }
  };

  const handleListenSummary = async () => {
    if (!weather) return;
    const adv = weather.advisories?.[0]?.detail_mr || '';
    const text = `${weather.district} भागात आज तापमान ${weather.current.temperature_c} अंश सेल्सिअस असून पावसाची ${weather.current.rainfall_probability_pct} टक्के शक्यता आहे. ${adv}`;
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
        {loading ? (
          <div className="p-8 text-center text-light-on-surface-variant font-body">हवामान माहिती लोड होत आहे...</div>
        ) : weather && (
          <>
            <section className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <h1 className="font-display text-display-lg-mobile sm:text-headline-lg text-light-on-surface">
                    {weather.district} ({weather.taluka})
                  </h1>
                  <span className="text-[11px] font-mono px-2.5 py-0.5 rounded-full bg-light-secondary-container text-light-on-secondary-container">
                    {weather.is_live ? 'Live Open-Meteo' : 'Cached Feed'}
                  </span>
                </div>
                <p className="font-body text-sm text-light-on-surface-variant">{weather.data_source}</p>
              </div>
              <button
                onClick={handleListenSummary}
                className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-light-inverse-surface text-light-inverse-on-surface font-label text-xs shadow-md self-start sm:self-auto ${
                  isPlaying ? 'ring-2 ring-light-primary' : ''
                }`}
              >
                <Volume2 size={15} />
                <span>{isPlaying ? 'ऐकत आहे...' : 'ऐका (Listen)'}</span>
              </button>
            </section>

            {/* Current Metrics Grid */}
            <section className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="p-4 rounded-xl bg-light-inverse-surface text-light-inverse-on-surface flex flex-col gap-1">
                <div className="flex items-center gap-1.5 text-light-inverse-primary text-xs font-label">
                  <Thermometer size={14} />
                  <span>Temperature</span>
                </div>
                <p className="font-mono text-2xl font-bold">{weather.current.temperature_c}°C</p>
              </div>
              <div className="p-4 rounded-xl bg-light-surface-container-lowest border border-light-outline-variant flex flex-col gap-1">
                <div className="flex items-center gap-1.5 text-light-primary text-xs font-label">
                  <CloudRain size={14} />
                  <span>Rain Chance</span>
                </div>
                <p className="font-mono text-2xl font-bold">{weather.current.rainfall_probability_pct}%</p>
              </div>
              <div className="p-4 rounded-xl bg-light-surface-container-lowest border border-light-outline-variant flex flex-col gap-1">
                <div className="flex items-center gap-1.5 text-light-primary text-xs font-label">
                  <Droplets size={14} />
                  <span>Humidity</span>
                </div>
                <p className="font-mono text-2xl font-bold">{weather.current.humidity_percent}%</p>
              </div>
              <div className="p-4 rounded-xl bg-light-surface-container-lowest border border-light-outline-variant flex flex-col gap-1">
                <div className="flex items-center gap-1.5 text-light-primary text-xs font-label">
                  <Wind size={14} />
                  <span>Wind Speed</span>
                </div>
                <p className="font-mono text-2xl font-bold">{weather.current.wind_speed_kmh} <span className="text-xs font-normal">km/h</span></p>
              </div>
            </section>

            {/* 7-Day Rainfall Chart */}
            <article className="rounded-xl bg-light-surface-container-lowest border border-light-outline-variant p-gutter-lg flex flex-col gap-3 shadow-sm">
              <h2 className="font-title text-title-md font-semibold">७ दिवसांचा पाऊस अंदाज (7-Day Rainfall Forecast)</h2>
              <div className="h-48 w-full bg-light-surface-container rounded-lg p-2">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={weather.forecast_7d}>
                    <XAxis dataKey="date" tick={{ fill: '#76786B', fontSize: 11 }} />
                    <YAxis tick={{ fill: '#76786B', fontSize: 11 }} />
                    <Tooltip
                      contentStyle={{ backgroundColor: '#1B1C17', borderRadius: '8px', border: 'none', color: '#fff', fontSize: '12px' }}
                      formatter={(val, name) => [name === 'rain_mm' ? `${val} mm` : `${val}%`, name === 'rain_mm' ? 'Rainfall' : 'Probability']}
                    />
                    <Bar dataKey="rain_prob" fill="#4A5D23" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </article>

            {/* Crop-Specific Weather Advisories */}
            <section className="flex flex-col gap-3">
              <h2 className="font-title text-title-md font-semibold">पीक-निहाय हवामान सल्ला (Crop Advisories)</h2>
              {weather.advisories.map((adv, idx) => (
                <div
                  key={idx}
                  className={`p-4 rounded-xl border flex items-start gap-3 ${
                    adv.level === 'warning'
                      ? 'bg-warning/10 border-warning/30'
                      : adv.level === 'success'
                      ? 'bg-success/10 border-success/30'
                      : 'bg-light-surface-container-low border-light-outline-variant'
                  }`}
                >
                  {adv.level === 'warning' ? (
                    <AlertTriangle size={20} className="text-warning shrink-0 mt-0.5" />
                  ) : adv.level === 'success' ? (
                    <CheckCircle2 size={20} className="text-success shrink-0 mt-0.5" />
                  ) : (
                    <Info size={20} className="text-light-primary shrink-0 mt-0.5" />
                  )}
                  <div>
                    <h3 className="font-title text-sm font-semibold text-light-on-surface">{adv.title_mr}</h3>
                    <p className="font-body text-sm text-light-on-surface-variant mt-0.5">{adv.detail_mr}</p>
                    <p className="font-body text-xs text-light-on-surface-variant/80 mt-1">{adv.detail_en}</p>
                  </div>
                </div>
              ))}
            </section>
          </>
        )}
      </main>
  );
}
