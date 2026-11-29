import React, { useState, useRef, useEffect } from 'react';
import { Mic, Volume2, ArrowRight, Edit3, Check, X, Gauge, Send, PhoneOff, TrendingUp, CloudRain, Sparkles, AlertCircle, RotateCcw, MapPin, Navigation } from 'lucide-react';
import { asrService, ttsService, voiceService, chatService, mandiService, weatherService, getBackendOrigin } from '../services/api';
import { t } from '../utils/i18n';

export default function HomeDashboard({
  user,
  farmerContext,
  currentLanguage = 'mr',
  onOpenAnalytics,
  onOpenFarm,
  onOpenEnrollment,
}) {
  const [liveState, setLiveState] = useState('idle'); // 'idle' | 'listening' | 'thinking' | 'speaking'
  const [isLiveSession, setIsLiveSession] = useState(false);
  const [queryText, setQueryText] = useState('माझ्या कांद्याचा आज काय भाव आहे?');
  const [replyText, setReplyText] = useState('लासलगाव बाजारपेठेत आज ₹२,४५० / क्विंटल दर चालू आहे (+८.४%).');
  const [errorBanner, setErrorBanner] = useState('');

  const [asrMeta, setAsrMeta] = useState({
    logId: null,
    confidence: 0.94,
    isUncertain: false,
    latencyMs: null,
  });
  const [isEditingTranscript, setIsEditingTranscript] = useState(false);
  const [editedText, setEditedText] = useState('');
  const [correctionSavedMsg, setCorrectionSavedMsg] = useState('');
  const [micLevels, setMicLevels] = useState([12, 22, 16, 30, 18, 24, 12]);

  const [ttsSpeed, setTtsSpeed] = useState(0.92);
  const [sessionId, setSessionId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [textInput, setTextInput] = useState('');
  const [locationRec, setLocationRec] = useState(null);
  const [liveMandi, setLiveMandi] = useState(null);
  const [liveWeather, setLiveWeather] = useState(null);

  const isLiveSessionRef = useRef(false);
  const recognitionRef = useRef(null);
  const mediaRecorderRef = useRef(null);
  const audioChunksRef = useRef([]);
  const liveTranscriptRef = useRef('');
  const wsRef = useRef(null);
  const audioPlayerRef = useRef(null);
  const animFrameRef = useRef(null);
  const audioCtxRef = useRef(null);
  const micStreamRef = useRef(null);
  const silenceTimerRef = useRef(null);

  useEffect(() => {
    if (farmerContext?.speech_summary?.tts_speed_factor) {
      setTtsSpeed(farmerContext.speech_summary.tts_speed_factor);
    }
  }, [farmerContext]);

  useEffect(() => {
    chatService.getHistory().then((hist) => {
      if (hist?.session_id) setSessionId(hist.session_id);
      if (hist?.messages?.length > 0) {
        setMessages(hist.messages.slice(-6));
        const lastFarmer = [...hist.messages].reverse().find((m) => m.role === 'farmer');
        const lastVaani = [...hist.messages].reverse().find((m) => m.role === 'vaani');
        if (lastFarmer) setQueryText(lastFarmer.content);
        if (lastVaani) setReplyText(lastVaani.content);
      }
    }).catch(() => { });
    return () => stopLiveSession();
  }, []);

  useEffect(() => {
    const primaryCrop = farmerContext?.primary_crops?.[0]?.split('(')[0]?.trim() || 'Onion';
    const locParts = (farmerContext?.location || '').split(',').map((s) => s.trim()).filter(Boolean);
    const activeDistrict = farmerContext?.district || (locParts.length >= 2 ? locParts[locParts.length - 2] : locParts[0]) || 'Nashik';
    const activeState = farmerContext?.state || (locParts.length >= 2 ? locParts[locParts.length - 1] : 'Maharashtra');
    Promise.all([
      mandiService.compare(primaryCrop, 50, activeDistrict, activeState).catch(() => null),
      mandiService.getTrends(`${activeDistrict} APMC`, 7, primaryCrop, activeDistrict, activeState).catch(() => null),
      weatherService.getCurrent().catch(() => null),
    ]).then(([mRes, tRes, wRes]) => {
      if (mRes?.markets?.[0]) {
        setLiveMandi({
          ...mRes.markets[0],
          change_percent: tRes?.change_percent ?? 0,
          is_live: mRes.is_live,
        });
      }
      if (wRes) setLiveWeather(wRes);
    });
  }, [farmerContext?.location]);

  const farmerName = user?.full_name ? user.full_name.split(' ')[0] : 'Ramesh';

  const stopAudioCapture = () => {
    if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
    if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current);
    if (recognitionRef.current) {
      try { recognitionRef.current.abort(); } catch (e) { }
      recognitionRef.current = null;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      try { mediaRecorderRef.current.stop(); } catch (e) { }
    }
    if (audioCtxRef.current && audioCtxRef.current.state !== 'closed') {
      audioCtxRef.current.close().catch(() => { });
      audioCtxRef.current = null;
    }
    if (micStreamRef.current) {
      micStreamRef.current.getTracks().forEach((tr) => tr.stop());
      micStreamRef.current = null;
    }
    setMicLevels([12, 22, 16, 30, 18, 24, 12]);
  };

  const stopLiveSession = () => {
    isLiveSessionRef.current = false;
    setIsLiveSession(false);
    setLiveState('idle');
    stopAudioCapture();
    if (wsRef.current) {
      try { wsRef.current.close(); } catch (e) { }
      wsRef.current = null;
    }
    if (audioPlayerRef.current) audioPlayerRef.current.pause();
    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
  };

  const speakWithBrowserFallback = (text, lang, rate, onDone) => {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = lang === 'hi' ? 'hi-IN' : lang === 'kn' ? 'kn-IN' : lang === 'en' ? 'en-IN' : 'mr-IN';
      utterance.rate = rate || ttsSpeed;
      utterance.onend = () => onDone && onDone();
      utterance.onerror = () => onDone && onDone();
      window.speechSynthesis.speak(utterance);
    } else {
      setTimeout(() => onDone && onDone(), 2400);
    }
  };

  const handleAssistantResponse = async (turn) => {
    setErrorBanner('');
    setQueryText(turn.asr.adapted_transcript);
    setAsrMeta({
      logId: turn.asr.log_id,
      confidence: turn.asr.confidence,
      isUncertain: turn.asr.is_uncertain,
      latencyMs: turn.total_latency_ms,
    });
    setSessionId(turn.session_id);
    setReplyText(turn.assistant.reply);
    setLocationRec(turn.assistant.location_recommendation || null);
    setMessages((prev) => [
      ...prev.slice(-4),
      { id: Date.now(), role: 'farmer', content: turn.asr.adapted_transcript },
      { id: Date.now() + 1, role: 'vaani', content: turn.assistant.reply },
    ]);
    setLiveState('speaking');

    const onSpeechFinished = () => {
      if (isLiveSessionRef.current) {
        startListeningCycle();
      } else {
        setLiveState('idle');
      }
    };

    if (turn.tts?.audio_url && !turn.tts.fallback_to_browser) {
      if (audioPlayerRef.current) audioPlayerRef.current.pause();
      const audio = new Audio(`${getBackendOrigin()}${turn.tts.audio_url}`);
      audioPlayerRef.current = audio;
      audio.onended = onSpeechFinished;
      audio.onerror = () => speakWithBrowserFallback(turn.assistant.reply, turn.tts.language, turn.tts.speed_factor, onSpeechFinished);
      await audio.play().catch(() => speakWithBrowserFallback(turn.assistant.reply, turn.tts.language, turn.tts.speed_factor, onSpeechFinished));
    } else {
      speakWithBrowserFallback(turn.assistant.reply, turn.tts?.language || currentLanguage, turn.tts?.speed_factor || ttsSpeed, onSpeechFinished);
    }

    if (turn.assistant.ui_action === 'show_mandi_chart' && onOpenAnalytics) {
      setTimeout(() => onOpenAnalytics(), 1500);
    }
  };

  const sendUtteranceLive = async (spokenText, audioBlob = null) => {
    const cleanText = (spokenText || '').trim();
    if (!cleanText && !audioBlob) {
      if (isLiveSessionRef.current) startListeningCycle();
      return;
    }

    setLiveState('thinking');
    setErrorBanner('');
    if (cleanText) setQueryText(cleanText);

    // If we only have text and WebSocket is open, use WebSocket for ultra-low latency
    if (!audioBlob && cleanText && wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({
        token: localStorage.getItem('vaani_token'),
        transcript: cleanText,
        session_id: sessionId,
        language: currentLanguage,
      }));
      return;
    }

    // Otherwise use unified HTTP /api/voice/assistant-turn (supports audioBlob + transcript)
    try {
      const turn = await voiceService.assistantTurn({
        audioBlob,
        browserTranscript: cleanText || null,
        sessionId,
        language: currentLanguage,
      });
      await handleAssistantResponse(turn);
    } catch (err) {
      console.error('Live turn failed', err);
      setErrorBanner('Could not reach VAANI backend. Please check that server is running on port 8000.');
      setLiveState('idle');
      isLiveSessionRef.current = false;
      setIsLiveSession(false);
    }
  };

  const encodeWavFromBlob = async (webmBlob) => {
    try {
      const arrayBuf = await webmBlob.arrayBuffer();
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      const ctx = new AudioCtx({ sampleRate: 16000 });
      const audioBuf = await ctx.decodeAudioData(arrayBuf);
      const pcm = audioBuf.getChannelData(0);
      const buffer = new ArrayBuffer(44 + pcm.length * 2);
      const view = new DataView(buffer);
      const writeStr = (off, str) => {
        for (let i = 0; i < str.length; i++) view.setUint8(off + i, str.charCodeAt(i));
      };
      writeStr(0, 'RIFF');
      view.setUint32(4, 36 + pcm.length * 2, true);
      writeStr(8, 'WAVE');
      writeStr(12, 'fmt ');
      view.setUint32(16, 16, true);
      view.setUint16(20, 1, true);
      view.setUint16(22, 1, true);
      view.setUint32(24, audioBuf.sampleRate, true);
      view.setUint32(28, audioBuf.sampleRate * 2, true);
      view.setUint16(32, 2, true);
      view.setUint16(34, 16, true);
      writeStr(36, 'data');
      view.setUint32(40, pcm.length * 2, true);
      let offset = 44;
      for (let i = 0; i < pcm.length; i++, offset += 2) {
        const s = Math.max(-1, Math.min(1, pcm[i]));
        view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7fff, true);
      }
      ctx.close().catch(() => { });
      return new Blob([buffer], { type: 'audio/wav' });
    } catch (e) {
      return webmBlob;
    }
  };

  const finishCurrentListeningAndSend = () => {
    if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current);
    if (recognitionRef.current) {
      try { recognitionRef.current.stop(); } catch (e) { }
      recognitionRef.current = null;
    }
    if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);

    if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
      mediaRecorderRef.current.onstop = async () => {
        const rawBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
        const wavBlob = await encodeWavFromBlob(rawBlob);
        const spoken = liveTranscriptRef.current.trim();
        sendUtteranceLive(spoken, wavBlob);
      };
      mediaRecorderRef.current.stop();
    } else {
      sendUtteranceLive(liveTranscriptRef.current.trim(), null);
    }
  };

  const startListeningCycle = async () => {
    if (!isLiveSessionRef.current) return;
    setLiveState('listening');
    setErrorBanner('');
    liveTranscriptRef.current = '';
    setQueryText(t(currentLanguage, 'listening'));

    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;

    // 1. Start Web Speech Recognition (with 150ms safety delay so previous instance is fully closed)
    if (SpeechRecognition) {
      setTimeout(() => {
        if (!isLiveSessionRef.current) return;
        try {
          const recognition = new SpeechRecognition();
          recognition.lang = currentLanguage === 'hi' ? 'hi-IN' : currentLanguage === 'kn' ? 'kn-IN' : currentLanguage === 'en' ? 'en-IN' : 'mr-IN';
          recognition.interimResults = true;
          recognition.continuous = true;
          recognitionRef.current = recognition;

          recognition.onresult = (event) => {
            let full = '';
            for (let i = 0; i < event.results.length; i++) {
              full += event.results[i][0].transcript + ' ';
            }
            const trimmed = full.trim();
            if (trimmed) {
              liveTranscriptRef.current = trimmed;
              setQueryText(trimmed);

              if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current);
              silenceTimerRef.current = setTimeout(() => {
                if (isLiveSessionRef.current) {
                  finishCurrentListeningAndSend();
                }
              }, 1300);
            }
          };

          recognition.onerror = (e) => {
            if (e.error === 'not-allowed') {
              setErrorBanner('Microphone permission denied. Please allow mic access in your browser.');
            }
          };

          recognition.start();
        } catch (e) { }
      }, 150);
    }

    // 2. Start MediaRecorder + Adaptive Noise-Floor AudioContext VAD
    try {
      const stream = micStreamRef.current || (await navigator.mediaDevices.getUserMedia({ audio: true }));
      micStreamRef.current = stream;

      audioChunksRef.current = [];
      const mr = new MediaRecorder(stream);
      mediaRecorderRef.current = mr;
      mr.ondataavailable = (e) => {
        if (e.data.size > 0) audioChunksRef.current.push(e.data);
      };
      mr.start();

      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        if (audioCtxRef.current && audioCtxRef.current.state !== 'closed') {
          await audioCtxRef.current.close().catch(() => { });
        }
        const ctx = new AudioCtx();
        audioCtxRef.current = ctx;
        const src = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 32;
        src.connect(analyser);
        const dataArr = new Uint8Array(analyser.frequencyBinCount);

        const startedAt = Date.now();
        let noiseSamples = [];
        let noiseFloor = 12;
        let hasSpoken = false;
        let firstSpeechAt = 0;
        let lastSpeechAt = Date.now();

        const monitorAudio = () => {
          if (!isLiveSessionRef.current) return;
          analyser.getByteFrequencyData(dataArr);
          const avg = dataArr.reduce((a, b) => a + b, 0) / dataArr.length;

          const bars = [0, 1, 2, 3, 4, 5, 6].map((idx) =>
            Math.max(8, Math.min(34, Math.round((dataArr[idx + 1] || 0) / 6)))
          );
          setMicLevels(bars);

          // Calibrate ambient noise floor during first 350ms
          if (Date.now() - startedAt < 350) {
            noiseSamples.push(avg);
            noiseFloor = Math.max(10, noiseSamples.reduce((a, b) => a + b, 0) / noiseSamples.length);
          } else {
            const speechThreshold = Math.max(18, noiseFloor * 1.55);
            if (avg > speechThreshold) {
              if (!hasSpoken) firstSpeechAt = Date.now();
              hasSpoken = true;
              lastSpeechAt = Date.now();
            } else if (hasSpoken && Date.now() - lastSpeechAt > 1400) {
              finishCurrentListeningAndSend();
              return;
            }
            // Safety cap: if speaking continuously > 10s, send turn
            if (hasSpoken && Date.now() - firstSpeechAt > 10000) {
              finishCurrentListeningAndSend();
              return;
            }
          }

          animFrameRef.current = requestAnimationFrame(monitorAudio);
        };
        monitorAudio();
      }
    } catch (micErr) {
      setErrorBanner('Microphone unavailable — you can still type below or tap a quick question.');
      setLiveState('idle');
      isLiveSessionRef.current = false;
      setIsLiveSession(false);
    }
  };

  const handleOrbClick = () => {
    // While listening, tapping the orb sends the current utterance immediately
    if (isLiveSession && liveState === 'listening') {
      finishCurrentListeningAndSend();
      return;
    }

    if (isLiveSession) {
      stopLiveSession();
      return;
    }

    isLiveSessionRef.current = true;
    setIsLiveSession(true);

    try {
      const wsUrl = getBackendOrigin().replace(/^http/, 'ws') + '/api/voice/ws/live';
      const ws = new WebSocket(wsUrl);
      ws.onmessage = (event) => {
        const data = JSON.parse(event.data);
        if (!data.error) handleAssistantResponse(data);
      };
      ws.onerror = () => { wsRef.current = null; };
      wsRef.current = ws;
    } catch (e) {
      wsRef.current = null;
    }

    startListeningCycle();
  };

  const handleSaveCorrection = async () => {
    if (!editedText.trim()) return;
    try {
      await asrService.correct({
        logId: asrMeta.logId,
        originalText: queryText,
        correctedText: editedText.trim(),
        language: currentLanguage,
      });
      setQueryText(editedText.trim());
      setIsEditingTranscript(false);
      setAsrMeta((prev) => ({ ...prev, isUncertain: false, confidence: 0.96 }));
      setCorrectionSavedMsg('Saved!');
      setTimeout(() => setCorrectionSavedMsg(''), 2500);
    } catch (err) {
      console.error(err);
    }
  };

  const handleSpeedCycle = async () => {
    const speeds = [0.85, 0.92, 1.0, 1.08];
    const nextSpeed = speeds[(speeds.indexOf(ttsSpeed) + 1) % speeds.length];
    setTtsSpeed(nextSpeed);
    try { await ttsService.updatePreferences({ tts_speed_factor: nextSpeed }); } catch (e) { }
  };

  const handleTextSubmit = async (e) => {
    e.preventDefault();
    if (!textInput.trim()) return;
    const q = textInput.trim();
    setTextInput('');
    await sendUtteranceLive(q, null);
  };

  const stateTitle = {
    idle: t(currentLanguage, 'tapToTalk'),
    listening: t(currentLanguage, 'listening'),
    thinking: t(currentLanguage, 'thinking'),
    speaking: t(currentLanguage, 'speaking'),
  }[liveState];

  const orbClass = {
    idle: 'bg-[#33450D] orb-idle',
    listening: 'bg-emerald-600 orb-listening',
    thinking: 'bg-amber-600 animate-pulse',
    speaking: 'bg-[#4A5D23] orb-speaking',
  }[liveState];

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-8 py-6 sm:py-8 flex flex-col gap-6">
      {/* Top Greeting Bar */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <p className="font-mono text-xs uppercase tracking-widest text-[#5F6652]">
            {t(currentLanguage, 'tagline')}
          </p>
          <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#1A1C16] mt-1">
            {t(currentLanguage, 'greeting')}, {farmerName}
          </h2>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleSpeedCycle}
            className="px-3 py-1.5 rounded-full bg-white border border-[#E6E5DC] text-xs font-mono text-[#4B5042] hover:bg-[#F4F3EB] flex items-center gap-1.5 transition-colors"
            title="Speaking Speed"
          >
            <Gauge size={14} className="text-[#33450D]" />
            <span>{ttsSpeed}x</span>
          </button>
          <button
            type="button"
            onClick={onOpenEnrollment}
            className={`px-3 py-1.5 rounded-full text-xs font-label flex items-center gap-1.5 border transition-colors ${farmerContext?.has_speech_profile
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-amber-50 border-amber-200 text-amber-800'
              }`}
          >
            <Sparkles size={13} />
            <span>{farmerContext?.has_speech_profile ? 'Voice Calibrated' : 'Setup Voice ID'}</span>
          </button>
        </div>
      </div>

      {errorBanner && (
        <div className="p-3.5 rounded-2xl bg-red-50 border border-red-200 text-red-700 text-xs font-label flex items-center justify-between gap-2">
          <span className="flex items-center gap-2"><AlertCircle size={15} /> {errorBanner}</span>
          <button onClick={() => setErrorBanner('')} className="text-red-500 hover:text-red-800"><X size={14} /></button>
        </div>
      )}

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">

        {/* Left 7 Cols: Serene Live Voice Stage */}
        <section className="lg:col-span-7 rounded-3xl bg-[#161812] text-white p-6 sm:p-8 flex flex-col justify-between gap-6 shadow-2xl relative overflow-hidden">

          {/* Center Voice Orb */}
          <div className="flex flex-col items-center justify-center py-4 gap-4">
            <button
              type="button"
              onClick={handleOrbClick}
              className={`w-28 h-28 sm:w-32 sm:h-32 rounded-full flex items-center justify-center text-white transition-all cursor-pointer ${orbClass}`}
              aria-label={stateTitle}
            >
              {isLiveSession ? <PhoneOff size={34} /> : <Mic size={38} />}
            </button>

            <div className="text-center">
              <p className="font-display text-lg sm:text-xl font-semibold tracking-tight text-white">
                {stateTitle}
              </p>
              {isLiveSession && (
                <button
                  type="button"
                  onClick={stopLiveSession}
                  className="mt-1.5 text-[11px] font-mono text-red-300 hover:text-red-200 underline"
                >
                  {t(currentLanguage, 'endLive')}
                </button>
              )}
              <div className="flex items-center justify-center gap-1.5 h-7 mt-2">
                {micLevels.map((lvl, i) => (
                  <span
                    key={i}
                    className={`w-1.5 rounded-full transition-all duration-75 ${liveState === 'listening'
                        ? 'bg-emerald-400'
                        : liveState === 'speaking'
                          ? 'bg-[#B8CF88]'
                          : 'bg-white/25'
                      }`}
                    style={{
                      height: liveState === 'listening' ? `${lvl}px` : liveState === 'speaking' ? `${12 + (i % 4) * 5}px` : '8px',
                    }}
                  />
                ))}
              </div>
            </div>
          </div>

          {/* Live Conversation Bubble + Recent Memory */}
          <div className="rounded-2xl bg-white/[0.06] border border-white/10 p-4 sm:p-5 flex flex-col gap-3">
            {messages.length > 2 && (
              <div className="max-h-28 overflow-y-auto space-y-1.5 pb-2 border-b border-white/10 text-xs">
                {messages.slice(0, -2).map((m, idx) => (
                  <p key={m.id || idx} className={m.role === 'farmer' ? 'text-white/60' : 'text-[#B8CF88]/80'}>
                    <span className="font-mono uppercase text-[10px] mr-1.5">{m.role === 'farmer' ? 'You:' : 'VAANI:'}</span>
                    {m.content}
                  </p>
                ))}
              </div>
            )}
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-mono text-[#B8CF88]">
                {Math.round(asrMeta.confidence * 100)}% Match{asrMeta.latencyMs ? ` • ${asrMeta.latencyMs}ms` : ''}
              </span>
              <div className="flex items-center gap-3">
                {messages.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setMessages([]);
                      setSessionId(null);
                    }}
                    className="text-xs font-label text-white/50 hover:text-white flex items-center gap-1"
                    title="Start fresh conversation"
                  >
                    <RotateCcw size={11} />
                    <span>New</span>
                  </button>
                )}
                {!isEditingTranscript && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditedText(queryText);
                      setIsEditingTranscript(true);
                    }}
                    className="text-xs font-label text-white/60 hover:text-white flex items-center gap-1"
                  >
                    <Edit3 size={12} />
                    <span>{t(currentLanguage, 'correctBtn')}</span>
                  </button>
                )}
              </div>
            </div>

            {isEditingTranscript ? (
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={editedText}
                  onChange={(e) => setEditedText(e.target.value)}
                  className="flex-1 px-3 py-1.5 rounded-xl bg-white/10 border border-white/20 text-white text-sm focus:outline-none"
                />
                <button type="button" onClick={handleSaveCorrection} className="p-2 rounded-xl bg-emerald-600 text-white">
                  <Check size={15} />
                </button>
                <button type="button" onClick={() => setIsEditingTranscript(false)} className="p-2 rounded-xl bg-white/10 text-white">
                  <X size={15} />
                </button>
              </div>
            ) : (
              <p className="font-display text-lg sm:text-xl font-medium text-white leading-snug">
                “{queryText}”
              </p>
            )}
            {correctionSavedMsg && <span className="text-xs text-emerald-400">{correctionSavedMsg}</span>}

            <div className="pt-3 border-t border-white/10 flex items-start justify-between gap-3">
              <p className="font-body text-sm sm:text-base text-white/80 leading-relaxed">
                {replyText}
              </p>
              <button
                type="button"
                onClick={() => {
                  setLiveState('speaking');
                  speakWithBrowserFallback(replyText, currentLanguage, ttsSpeed, () =>
                    setLiveState(isLiveSessionRef.current ? 'listening' : 'idle')
                  );
                }}
                className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center shrink-0 text-[#B8CF88] transition-colors"
                title="Listen"
              >
                <Volume2 size={16} />
              </button>
            </div>
          </div>

          {locationRec && (
            <div className="rounded-2xl bg-white/[0.07] border border-white/15 p-3.5 flex flex-col gap-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <MapPin size={15} className="text-[#B8CF88] shrink-0" />
                  <div className="min-w-0">
                    <p className="text-xs font-label text-white font-semibold truncate">{locationRec.destination}</p>
                    <p className="text-[11px] font-mono text-white/60 truncate">From: {locationRec.origin}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => window.open(locationRec.maps_url, '_blank')}
                  className="px-3 py-1.5 rounded-full bg-[#B8CF88] text-[#161812] text-[11px] font-label font-semibold flex items-center gap-1 shrink-0 hover:bg-[#cbe09c]"
                >
                  <Navigation size={12} /> Route
                </button>
              </div>
              <iframe
                title="Recommended Location Map"
                className="w-full h-36 rounded-xl border border-white/10"
                loading="lazy"
                src={`https://www.openstreetmap.org/export/embed.html?bbox=${locationRec.lng - 0.08}%2C${locationRec.lat - 0.06}%2C${locationRec.lng + 0.08}%2C${locationRec.lat + 0.06}&layer=mapnik&marker=${locationRec.lat}%2C${locationRec.lng}`}
              />
            </div>
          )}

          {/* Quick Prompts + Clean Type Input */}
          <div className="flex flex-col gap-3">
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => sendUtteranceLive('Pichle mahine ka graph dikhao', null)}
                className="px-3.5 py-1.5 rounded-full bg-white/10 hover:bg-white/20 text-xs font-label text-white/90 transition-colors"
              >
                “Pichle mahine ka graph”
              </button>
              <button
                type="button"
                onClick={() => sendUtteranceLive('उद्या पाऊस पडणार आहे का?', null)}
                className="px-3.5 py-1.5 rounded-full bg-white/10 hover:bg-white/20 text-xs font-label text-white/90 transition-colors"
              >
                “उद्या पाऊस पडेल का?”
              </button>
              <button
                type="button"
                onClick={() => sendUtteranceLive('माझ्या पिकाला पाणी कधी देऊ?', null)}
                className="px-3.5 py-1.5 rounded-full bg-white/10 hover:bg-white/20 text-xs font-label text-white/90 transition-colors"
              >
                “पाणी कधी देऊ?”
              </button>
            </div>

            <form onSubmit={handleTextSubmit} className="flex items-center gap-2">
              <input
                type="text"
                value={textInput}
                onChange={(e) => setTextInput(e.target.value)}
                placeholder={t(currentLanguage, 'typePlaceholder')}
                className="flex-1 px-4 py-2.5 rounded-full bg-white/[0.08] border border-white/15 text-white placeholder-white/40 text-sm focus:outline-none focus:border-[#B8CF88]"
              />
              <button
                type="submit"
                className="w-10 h-10 rounded-full bg-[#B8CF88] text-[#161812] flex items-center justify-center hover:bg-[#cbe09c] transition-colors shrink-0"
              >
                <Send size={16} />
              </button>
            </form>
          </div>
        </section>

        {/* Right 5 Cols: Clean Glanceable Cards */}
        <div className="lg:col-span-5 flex flex-col gap-5">
          <button
            type="button"
            onClick={onOpenAnalytics}
            className="text-left rounded-3xl bg-white border border-[#E6E5DC] p-6 flex flex-col justify-between gap-4 shadow-sm hover:shadow-md hover:border-[#243B10]/30 transition-all group"
          >
            <div className="flex items-center justify-between w-full">
              <span className="text-xs font-label text-[#5F6652] uppercase tracking-wider">
                {t(currentLanguage, 'bestMandi')}
              </span>
              <div className="w-9 h-9 rounded-full bg-[#F4F3EB] group-hover:bg-[#243B10] group-hover:text-white text-[#243B10] flex items-center justify-center transition-colors">
                <TrendingUp size={17} />
              </div>
            </div>
            <div>
              <h3 className="font-display text-2xl font-bold text-[#1A1C16]">
                {liveMandi ? liveMandi.market_name : 'Syncing APMC...'}
              </h3>
              <div className="flex items-baseline gap-2.5 mt-1">
                <span className="font-mono text-2xl font-bold text-[#243B10]">
                  {liveMandi ? `₹${Number(liveMandi.modal_price_rs_qtl).toLocaleString('en-IN')}` : '—'}
                </span>
                <span className="text-xs font-mono text-[#5F6652]">
                  {liveMandi ? `/ quintal • ${liveMandi.distance_km} km` : 'Loading live feed...'}
                </span>
                {liveMandi && (
                  <span className={`ml-auto text-xs font-mono px-2.5 py-0.5 rounded-full font-semibold ${
                    liveMandi.change_percent >= 0 ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                  }`}>
                    {liveMandi.change_percent >= 0 ? `+${liveMandi.change_percent}` : liveMandi.change_percent}%
                  </span>
                )}
              </div>
            </div>
            <div className="flex items-center gap-1.5 text-xs font-label text-[#243B10]">
              <span>View 30-day trend & net return</span>
              <ArrowRight size={14} className="group-hover:translate-x-1 transition-transform" />
            </div>
          </button>

          <button
            type="button"
            onClick={onOpenFarm}
            className="text-left rounded-3xl bg-white border border-[#E6E5DC] p-6 flex flex-col justify-between gap-4 shadow-sm hover:shadow-md hover:border-[#243B10]/30 transition-all group"
          >
            <div className="flex items-center justify-between w-full">
              <span className="text-xs font-label text-[#5F6652] uppercase tracking-wider">
                {t(currentLanguage, 'weatherAlert')}
              </span>
              <div className="w-9 h-9 rounded-full bg-amber-50 text-amber-700 flex items-center justify-center">
                <CloudRain size={18} />
              </div>
            </div>
            <div>
              <h3 className="font-display text-2xl font-bold text-[#1A1C16]">
                {liveWeather
                  ? `${liveWeather.current.temperature_c}°C • ${liveWeather.district}`
                  : 'Syncing Weather...'}
              </h3>
              <p className="font-body text-sm text-[#5F6652] mt-1">
                {liveWeather
                  ? `${liveWeather.advisories?.[0]?.title_mr || 'Live Forecast'} • ${liveWeather.current.rainfall_probability_pct}% rain chance`
                  : 'Fetching live district weather...'}
              </p>
            </div>
            <div className="flex items-center gap-1.5 text-xs font-label text-[#243B10]">
              <span>Open 7-day forecast & crop tracker</span>
              <ArrowRight size={14} className="group-hover:translate-x-1 transition-transform" />
            </div>
          </button>

          <div className="rounded-3xl bg-[#EFECE0]/70 border border-[#E6E5DC] p-5 flex items-center justify-between">
            <div>
              <p className="text-[11px] font-mono uppercase tracking-wider text-[#5F6652]">Active Farm Context</p>
              <p className="font-display text-base font-semibold text-[#1A1C16] mt-0.5">
                {farmerContext ? `${farmerContext.land_size_acres} Acres • ${farmerContext.location.split(',')[0]}` : '3 Acres • Lasalgaon'}
              </p>
              <p className="font-body text-xs text-[#5F6652] mt-0.5">
                {farmerContext
                  ? `${farmerContext.soil_type.split('(')[0].trim()} • ${farmerContext.irrigation_type.split('(')[0].trim()}`
                  : 'Black Soil • Drip Irrigation'}
              </p>
            </div>
            <span className="px-3 py-1 rounded-full bg-white text-xs font-mono text-[#243B10] border border-[#E6E5DC]">
              Onion
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
