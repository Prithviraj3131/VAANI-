import React, { useState, useEffect } from 'react';
import { AudioWaveform, Phone, Lock, User, ArrowRight, Globe, AlertCircle, Sparkles, Volume2, VolumeX } from 'lucide-react';
import { authService, farmerService, getBackendOrigin, setBackendOrigin } from '../services/api';

const VOICE_PROMPTS = {
  mr: 'वाणीमध्ये तुमचे स्वागत आहे. तुमची भाषा निवडा आणि नवीन शेतकरी खाते तयार करण्यासाठी तुमचे नाव, मोबाईल नंबर आणि पासवर्ड टाका.',
  hi: 'वाणी में आपका स्वागत है। अपनी भाषा चुनें और नया किसान खाता बनाने के लिए अपना नाम, मोबाइल नंबर और पासवर्ड दर्ज करें।',
  kn: 'ವಾಣಿಗೆ ಸುಸ್ವಾಗತ. ನಿಮ್ಮ ಭಾಷೆಯನ್ನು ಆಯ್ಕೆಮಾಡಿ ಮತ್ತು ಹೊಸ ರೈತ ಖಾತೆಯನ್ನು ರಚಿಸಲು ನಿಮ್ಮ ಹೆಸರು, ಮೊಬೈಲ್ ಸಂಖ್ಯೆ ಮತ್ತು ಪಾಸ್‌ವರ್ಡ್ ನಮೂದಿಸಿ.',
  en: 'Welcome to VAANI. Choose your preferred language and enter your name, mobile number, and password to create your farmer account.',
};

export default function LoginPage({ onAuthSuccess, currentLanguage = 'mr', onLanguageChange }) {
  const [mode, setMode] = useState('login'); // 'login' | 'register'
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [voiceOverlayOn, setVoiceOverlayOn] = useState(true);
  const [showServerConfig, setShowServerConfig] = useState(false);
  const [serverUrl, setServerUrl] = useState(() => getBackendOrigin());

  const speakOnboardingOverlay = (lang) => {
    if (!voiceOverlayOn || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(VOICE_PROMPTS[lang] || VOICE_PROMPTS.en);
      u.lang = lang === 'hi' ? 'hi-IN' : lang === 'kn' ? 'kn-IN' : lang === 'en' ? 'en-IN' : 'mr-IN';
      u.rate = 0.94;
      window.speechSynthesis.speak(u);
    } catch (e) {}
  };

  useEffect(() => {
    if (mode === 'register' && voiceOverlayOn) {
      speakOnboardingOverlay(currentLanguage);
    } else if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, [mode, currentLanguage, voiceOverlayOn]);

  const langLabel =
    currentLanguage === 'mr' ? 'मराठी' : currentLanguage === 'hi' ? 'हिंदी' : currentLanguage === 'kn' ? 'ಕನ್ನಡ' : 'English';

  const cycleLanguage = () => {
    const langs = ['mr', 'hi', 'kn', 'en'];
    if (onLanguageChange) {
      onLanguageChange(langs[(langs.indexOf(currentLanguage) + 1) % langs.length]);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    try {
      setLoading(true);
      if (mode === 'login') {
        await authService.login(phone.trim(), password);
      } else {
        await authService.register(phone.trim(), password, fullName.trim());
        await farmerService.updateProfile({ preferred_language: currentLanguage }).catch(() => {});
      }
      if (onAuthSuccess) onAuthSuccess();
    } catch (err) {
      setError(err?.response?.data?.detail || 'Authentication failed. Please check your details.');
    } finally {
      setLoading(false);
    }
  };

  const handleDemoLogin = async () => {
    setError('');
    try {
      setLoading(true);
      try {
        await authService.login('9822012345', 'farmer123');
      } catch (e) {
        await authService.register('9822012345', 'farmer123', 'Ramesh Kadam');
      }
      if (onAuthSuccess) onAuthSuccess();
    } catch (err) {
      setError('Could not connect to backend server.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F7F6F0] text-[#1A1C16] flex flex-col justify-center items-center p-4 sm:p-6 font-body">
      {/* Top Language Toggle */}
      <div className="w-full max-w-md flex justify-end mb-4">
        <button
          type="button"
          onClick={cycleLanguage}
          className="px-3.5 py-1.5 rounded-full bg-white border border-[#E6E5DC] text-xs font-label text-[#243B10] flex items-center gap-1.5 shadow-sm hover:bg-[#F4F3EB] transition-colors"
        >
          <Globe size={13} />
          <span>{langLabel}</span>
        </button>
      </div>

      {/* Main Auth Card */}
      <div className="w-full max-w-md rounded-3xl bg-white border border-[#E6E5DC] shadow-xl overflow-hidden">
        {/* Hero Dark Header */}
        <div className="bg-[#161812] text-white p-7 flex flex-col gap-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-[#B8CF88] text-[#161812] flex items-center justify-center shadow-sm">
              <AudioWaveform size={22} />
            </div>
            <div>
              <h1 className="font-display text-2xl font-bold tracking-tight leading-none">VAANI</h1>
              <p className="text-[11px] font-mono text-[#B8CF88] tracking-wider mt-1">YOUR FARM. YOUR LANGUAGE. YOUR VOICE.</p>
            </div>
          </div>
          <p className="text-xs text-white/70 leading-relaxed mt-1">
            {currentLanguage === 'mr'
              ? 'तुमच्या शेतासाठी वैयक्तिक आवाज-आधारित कृषी सल्लागार.'
              : currentLanguage === 'hi'
              ? 'आपके खेत के लिए व्यक्तिगत आवाज़-आधारित कृषि सहायक।'
              : 'Personalized voice-first AI agricultural companion for Indian farmers.'}
          </p>
        </div>

        {/* Form Body */}
        <div className="p-6 sm:p-7 flex flex-col gap-5">
          {/* Mode Switcher */}
          <div className="grid grid-cols-2 p-1 rounded-2xl bg-[#F4F3EB]">
            <button
              type="button"
              onClick={() => { setMode('login'); setError(''); }}
              className={`py-2 rounded-xl text-xs font-label transition-all ${
                mode === 'login' ? 'bg-white text-[#1A1C16] font-semibold shadow-sm' : 'text-[#5F6652]'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => { setMode('register'); setError(''); }}
              className={`py-2 rounded-xl text-xs font-label transition-all ${
                mode === 'register' ? 'bg-white text-[#1A1C16] font-semibold shadow-sm' : 'text-[#5F6652]'
              }`}
            >
              Create Account
            </button>
          </div>

          {error && (
            <div className="p-3 rounded-2xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-center gap-2">
              <AlertCircle size={15} className="shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="flex flex-col gap-3.5">
            {mode === 'register' && (
              <>
                {/* Voice Onboarding Overlay */}
                <div className="rounded-2xl bg-[#161812] text-white p-3.5 flex items-start justify-between gap-3">
                  <div className="flex items-start gap-2.5">
                    <span className={`mt-1 w-2.5 h-2.5 rounded-full shrink-0 ${voiceOverlayOn ? 'bg-[#B8CF88] animate-pulse' : 'bg-white/30'}`} />
                    <div>
                      <p className="text-[11px] font-mono text-[#B8CF88] uppercase tracking-wider">Voice Guidance Overlay</p>
                      <p className="text-xs text-white/85 leading-relaxed mt-0.5">
                        {VOICE_PROMPTS[currentLanguage] || VOICE_PROMPTS.en}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => speakOnboardingOverlay(currentLanguage)}
                      className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-[#B8CF88]"
                      title="Replay voice guide"
                    >
                      <Volume2 size={14} />
                    </button>
                    <button
                      type="button"
                      onClick={() => setVoiceOverlayOn((v) => !v)}
                      className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white/70"
                      title={voiceOverlayOn ? 'Mute voice overlay' : 'Enable voice overlay'}
                    >
                      {voiceOverlayOn ? <VolumeX size={14} /> : <Volume2 size={14} />}
                    </button>
                  </div>
                </div>

                {/* Language Choice for New Account */}
                <div>
                  <label className="block text-xs font-label text-[#5F6652] mb-1.5">Select Your Language</label>
                  <div className="grid grid-cols-4 gap-1.5">
                    {[
                      { code: 'mr', label: 'मराठी' },
                      { code: 'hi', label: 'हिंदी' },
                      { code: 'kn', label: 'ಕನ್ನಡ' },
                      { code: 'en', label: 'English' },
                    ].map((l) => (
                      <button
                        key={l.code}
                        type="button"
                        onClick={() => onLanguageChange && onLanguageChange(l.code)}
                        className={`py-2 rounded-xl text-xs font-label border transition-all ${
                          currentLanguage === l.code
                            ? 'bg-[#243B10] text-white border-[#243B10] font-semibold'
                            : 'bg-[#F7F6F0] text-[#1A1C16] border-[#E6E5DC] hover:bg-[#EFECE0]'
                        }`}
                      >
                        {l.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-label text-[#5F6652] mb-1">Full Name</label>
                  <div className="relative">
                    <User size={16} className="absolute left-3.5 top-3 text-[#76786B]" />
                    <input
                      type="text"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="e.g. Ramesh Kadam"
                      required
                      className="w-full pl-10 pr-4 py-2.5 rounded-2xl bg-[#F7F6F0] border border-[#E6E5DC] text-sm focus:outline-none focus:border-[#243B10]"
                    />
                  </div>
                </div>
              </>
            )}

            <div>
              <label className="block text-xs font-label text-[#5F6652] mb-1">Mobile Number</label>
              <div className="relative">
                <Phone size={16} className="absolute left-3.5 top-3 text-[#76786B]" />
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="10-digit mobile number"
                  required
                  className="w-full pl-10 pr-4 py-2.5 rounded-2xl bg-[#F7F6F0] border border-[#E6E5DC] text-sm font-mono focus:outline-none focus:border-[#243B10]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-label text-[#5F6652] mb-1">Password</label>
              <div className="relative">
                <Lock size={16} className="absolute left-3.5 top-3 text-[#76786B]" />
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  required
                  minLength={4}
                  className="w-full pl-10 pr-4 py-2.5 rounded-2xl bg-[#F7F6F0] border border-[#E6E5DC] text-sm focus:outline-none focus:border-[#243B10]"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 mt-1 rounded-full bg-[#243B10] text-white font-label text-sm font-semibold flex items-center justify-center gap-2 hover:bg-[#33450D] transition-colors shadow-md disabled:opacity-50"
            >
              <span>{loading ? 'Please wait...' : mode === 'login' ? 'Sign In' : 'Create Farmer Account'}</span>
              <ArrowRight size={16} />
            </button>
          </form>

          {/* Quick Demo Farmer Sign In */}
          <div className="pt-3 border-t border-[#E6E5DC] flex flex-col gap-2">
            <button
              type="button"
              onClick={handleDemoLogin}
              disabled={loading}
              className="w-full py-2.5 rounded-full bg-[#F4F3EB] hover:bg-[#E9E8DC] text-[#243B10] font-label text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
            >
              <Sparkles size={14} />
              <span>Quick Demo Login (Ramesh Kadam — Nashik)</span>
            </button>

            <div className="text-center pt-1">
              <button
                type="button"
                onClick={() => setShowServerConfig((v) => !v)}
                className="text-[11px] font-mono text-[#5F6652] hover:text-[#243B10] underline"
              >
                Server: {getBackendOrigin()} • Change
              </button>
              {showServerConfig && (
                <div className="mt-2 flex gap-1.5">
                  <input
                    type="text"
                    value={serverUrl}
                    onChange={(e) => setServerUrl(e.target.value)}
                    placeholder="http://10.61.101.56:8000"
                    className="flex-1 px-3 py-1.5 rounded-xl bg-[#F7F6F0] border border-[#E6E5DC] text-xs font-mono focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setBackendOrigin(serverUrl);
                      setShowServerConfig(false);
                      setError('');
                    }}
                    className="px-3 py-1.5 rounded-xl bg-[#243B10] text-white text-xs font-label font-semibold"
                  >
                    Save
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
