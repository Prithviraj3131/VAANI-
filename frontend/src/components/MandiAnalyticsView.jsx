import React, { useState, useEffect } from 'react';
import { Volume2, Navigation, TrendingUp, Calculator } from 'lucide-react';
import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip } from 'recharts';
import { mandiService, ttsService, getBackendOrigin } from '../services/api';

export default function MandiAnalyticsView({ farmerContext, onVoiceAsk }) {
  const [commodity, setCommodity] = useState('Onion');
  const [timeframe, setTimeframe] = useState('30D');
  const [isListeningSpeech, setIsListeningSpeech] = useState(false);
  const [quantityQtl, setQuantityQtl] = useState(50);
  const [transportRate, setTransportRate] = useState(65);
  const [handlingRate, setHandlingRate] = useState(25);
  const [markets, setMarkets] = useState([]);
  const [trendSeries, setTrendSeries] = useState([]);
  const [trendPct, setTrendPct] = useState(0);
  const [isLive, setIsLive] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [disclaimer, setDisclaimer] = useState('');

  // Extract district and state from farmerContext.location (e.g. "Lasalgaon, Nashik, Maharashtra")
  const locParts = (farmerContext?.location || '').split(',').map((s) => s.trim()).filter(Boolean);
  const activeDistrict = locParts.length >= 2 ? locParts[locParts.length - 2] : locParts[0] || 'Nashik';
  const activeState = locParts.length >= 3 ? locParts[locParts.length - 1] : 'Maharashtra';

  useEffect(() => {
    loadMandiData();
  }, [commodity, timeframe, quantityQtl, activeDistrict, activeState]);

  const loadMandiData = async () => {
    setIsLoading(true);
    try {
      const [compRes, trendRes] = await Promise.all([
        mandiService.compare(commodity, quantityQtl, activeDistrict, activeState),
        mandiService.getTrends(`${activeDistrict} APMC`, timeframe === '30D' ? 30 : 7, commodity, activeDistrict, activeState),
      ]);
      if (compRes?.markets) {
        setMarkets(compRes.markets);
        setIsLive(Boolean(compRes.is_live));
        setDisclaimer(compRes.disclaimer || '');
      }
      if (trendRes?.series) {
        setTrendSeries(trendRes.series);
        setTrendPct(trendRes.change_percent ?? 0);
      }
    } catch (err) {
      console.error('Failed to load mandi analytics', err);
    } finally {
      setIsLoading(false);
    }
  };

  const modalPrice = markets[0]?.modal_price_rs_qtl || trendSeries[trendSeries.length - 1]?.price || 2450;
  const topMarketName = markets[0]?.market_name || 'Lasalgaon APMC';
  const grossRevenue = modalPrice * quantityQtl;
  const totalDeductions = (transportRate + handlingRate) * quantityQtl;
  const estimatedNetReturn = grossRevenue - totalDeductions;

  const handleSpeakSummary = async () => {
    const text = `लासलगाव बाजारपेठेत गेल्या ${timeframe === '30D' ? '३०' : '७'} दिवसांत कांद्याचे भाव ${trendPct} टक्क्यांनी वाढून आज ₹${modalPrice} प्रति क्विंटल झाले आहेत.`;
    setIsListeningSpeech(true);
    try {
      const res = await ttsService.synthesize({ text, language: 'mr' });
      if (res.audio_url && !res.fallback_to_browser) {
        const audio = new Audio(`${getBackendOrigin()}${res.audio_url}`);
        audio.onended = () => setIsListeningSpeech(false);
        audio.onerror = () => setIsListeningSpeech(false);
        await audio.play();
        return;
      }
    } catch (e) {}

    if ('speechSynthesis' in window) {
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = 'mr-IN';
      utterance.rate = 0.92;
      utterance.onend = () => setIsListeningSpeech(false);
      utterance.onerror = () => setIsListeningSpeech(false);
      window.speechSynthesis.speak(utterance);
    } else {
      setTimeout(() => setIsListeningSpeech(false), 2500);
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-8 py-6 sm:py-8 flex flex-col gap-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <div className="flex items-center gap-2.5">
            <h2 className="font-display text-3xl font-bold text-[#1A1C16]">Mandi Intelligence</h2>
            <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-mono font-semibold ${isLive ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}`}>
              {isLoading ? 'Syncing...' : isLive ? 'Live APMC' : 'Demo Feed'}
            </span>
          </div>
          <p className="font-body text-sm text-[#5F6652] mt-0.5">{topMarketName} • {commodity} live prices & net return comparison</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex p-1 rounded-full bg-[#EFECE0]">
            {['Onion', 'Potato', 'Tomato', 'Soybean', 'Wheat'].map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setCommodity(c)}
                className={`px-3 py-1 rounded-full text-xs font-label transition-colors ${
                  commodity === c ? 'bg-[#243B10] text-white font-semibold' : 'text-[#5F6652] hover:text-[#1A1C16]'
                }`}
              >
                {c}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={handleSpeakSummary}
            className="px-4 py-2 rounded-full bg-[#161812] text-white text-xs font-label flex items-center gap-2 shadow-sm"
          >
            <Volume2 size={15} className="text-[#B8CF88]" />
            <span>{isListeningSpeech ? 'Speaking...' : 'Listen Summary'}</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left 7 Cols: Price Chart */}
        <div className="lg:col-span-7 rounded-3xl bg-white border border-[#E6E5DC] p-6 flex flex-col gap-5 shadow-sm">
          <div className="flex items-center justify-between">
            <div>
              <span className="font-mono text-3xl font-bold text-[#1A1C16]">₹{modalPrice.toLocaleString('en-IN')}</span>
              <span className="text-xs font-mono text-[#5F6652] ml-1.5">/ qtl today</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="inline-flex p-1 rounded-xl bg-[#F4F3EB]">
                {['7D', '30D'].map((tf) => (
                  <button
                    key={tf}
                    type="button"
                    onClick={() => setTimeframe(tf)}
                    className={`px-3 py-1 rounded-lg text-xs font-mono transition-colors ${
                      timeframe === tf ? 'bg-white text-[#1A1C16] font-semibold shadow-sm' : 'text-[#5F6652]'
                    }`}
                  >
                    {tf}
                  </button>
                ))}
              </div>
              <span className={`px-2.5 py-1 rounded-full text-xs font-mono font-semibold flex items-center gap-1 ${trendPct >= 0 ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}`}>
                <TrendingUp size={13} /> {trendPct >= 0 ? `+${trendPct}` : trendPct}%
              </span>
            </div>
          </div>

          <div className="h-56 w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={trendSeries} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="mandiGradNew" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#B8CF88" stopOpacity={0.7} />
                    <stop offset="95%" stopColor="#B8CF88" stopOpacity={0.05} />
                  </linearGradient>
                </defs>
                <XAxis dataKey="date" tick={{ fill: '#5F6652', fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis domain={['auto', 'auto']} tick={{ fill: '#5F6652', fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{ backgroundColor: '#161812', borderRadius: '12px', border: 'none', color: '#fff', fontSize: '12px' }}
                  formatter={(val) => [`₹${val} / qtl`, 'Modal']}
                />
                <Area type="monotone" dataKey="price" stroke="#243B10" strokeWidth={3} fill="url(#mandiGradNew)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>

          {/* Nearby Mandis Comparison */}
          <div className="flex flex-col gap-2.5 pt-2 border-t border-[#E6E5DC]">
            <p className="text-xs font-label uppercase tracking-wider text-[#5F6652]">Nearby APMC Comparison ({quantityQtl} Qtl)</p>
            {markets.map((m, idx) => (
              <div
                key={m.id}
                className={`p-4 rounded-2xl border flex items-center justify-between gap-3 ${
                  idx === 0 ? 'bg-[#F7F6F0] border-[#243B10]/30' : 'bg-white border-[#E6E5DC]'
                }`}
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-display text-sm font-semibold text-[#1A1C16]">{m.market_name}</span>
                    {idx === 0 && (
                      <span className="text-[10px] font-label px-2 py-0.5 rounded-full bg-[#243B10] text-white">Best Net</span>
                    )}
                  </div>
                  <p className="text-xs font-mono text-[#5F6652] mt-0.5">
                    {m.distance_km} km • Min ₹{m.min_price_rs_qtl} – Max ₹{m.max_price_rs_qtl}
                  </p>
                </div>
                <div className="text-right">
                  <p className="font-mono text-sm font-bold text-[#1A1C16]">₹{m.modal_price_rs_qtl}/qtl</p>
                  <p className="font-mono text-xs text-emerald-700 font-semibold">Net ₹{m.estimated_net_revenue.toLocaleString('en-IN')}</p>
                </div>
              </div>
            ))}
            {disclaimer && <p className="text-[11px] text-[#5F6652] italic">{disclaimer}</p>}
          </div>
        </div>

        {/* Right 5 Cols: Net Return Calculator */}
        <div className="lg:col-span-5 flex flex-col gap-5">
          <div className="rounded-3xl bg-[#161812] text-white p-6 flex flex-col gap-4 shadow-xl">
            <div className="flex items-center gap-2">
              <Calculator size={18} className="text-[#B8CF88]" />
              <h3 className="font-display text-lg font-semibold">Net Return Estimator</h3>
            </div>

            <div className="grid grid-cols-3 gap-2.5 text-xs">
              <div>
                <label className="text-white/60 block mb-1">Qty (Qtl)</label>
                <input
                  type="number"
                  value={quantityQtl}
                  onChange={(e) => setQuantityQtl(Number(e.target.value) || 1)}
                  className="w-full px-3 py-2 rounded-xl bg-white/10 border border-white/15 text-white font-mono focus:outline-none"
                />
              </div>
              <div>
                <label className="text-white/60 block mb-1">Transport/Qtl</label>
                <input
                  type="number"
                  value={transportRate}
                  onChange={(e) => setTransportRate(Number(e.target.value) || 0)}
                  className="w-full px-3 py-2 rounded-xl bg-white/10 border border-white/15 text-white font-mono focus:outline-none"
                />
              </div>
              <div>
                <label className="text-white/60 block mb-1">Handling/Qtl</label>
                <input
                  type="number"
                  value={handlingRate}
                  onChange={(e) => setHandlingRate(Number(e.target.value) || 0)}
                  className="w-full px-3 py-2 rounded-xl bg-white/10 border border-white/15 text-white font-mono focus:outline-none"
                />
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-white/10 flex items-center justify-between">
              <div>
                <p className="text-xs text-white/60">Estimated Net Revenue</p>
                <p className="font-mono text-2xl font-bold text-[#B8CF88] mt-0.5">
                  ₹{estimatedNetReturn.toLocaleString('en-IN')}
                </p>
              </div>
              <div className="text-right font-mono text-xs text-white/60">
                <p>Gross: ₹{grossRevenue.toLocaleString('en-IN')}</p>
                <p>Costs: -₹{totalDeductions.toLocaleString('en-IN')}</p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => window.open(`https://maps.google.com/?q=${encodeURIComponent(topMarketName + ' Maharashtra')}`, '_blank')}
              className="w-full py-3 rounded-full bg-[#B8CF88] text-[#161812] font-label text-sm font-semibold flex items-center justify-center gap-2 hover:bg-[#cbe09c] transition-colors"
            >
              <Navigation size={16} />
              <span>Open {topMarketName} Route</span>
            </button>
          </div>

          <button
            type="button"
            onClick={onVoiceAsk}
            className="w-full py-3.5 rounded-full bg-white border border-[#E6E5DC] text-[#243B10] font-label text-sm font-semibold hover:bg-[#F4F3EB] transition-colors"
          >
            Ask VAANI About Another Crop
          </button>
        </div>
      </div>
    </div>
  );
}
