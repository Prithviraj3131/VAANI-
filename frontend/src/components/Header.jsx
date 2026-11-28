import React from 'react';

export default function Header({ 
  currentLanguage, 
  onLanguageChange, 
  farmerContext,
  onOpenProfile, 
  onOpenEnrollment,
}) {
  const hasVoiceProfile = farmerContext?.has_speech_profile;

  return (
    <header className="sticky top-0 z-40 bg-light-surface/95 backdrop-blur-md border-b border-light-outline-variant/60">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
        {/* Brand */}
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-full bg-light-primary flex items-center justify-center text-light-on-primary shadow-sm shrink-0">
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">graphic_eq</span>
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-title text-title-lg text-light-on-surface font-bold tracking-tight leading-none">VAANI</span>
              <span className="text-[10px] uppercase font-mono px-1.5 py-0.5 rounded bg-light-secondary-container text-light-on-secondary-container font-semibold">
                AI Krishi
              </span>
            </div>
            <p className="font-body text-[11px] text-light-on-surface-variant hidden sm:block leading-tight mt-0.5">
              Your Farm. Your Language. Your Voice.
            </p>
          </div>
        </div>

        {/* Right Controls */}
        <div className="flex items-center gap-2">
          {/* Dialect Toggle */}
          <button 
            id="dialect-toggle" 
            type="button" 
            onClick={() => {
              const langs = ['mr', 'hi', 'en'];
              const next = langs[(langs.indexOf(currentLanguage) + 1) % langs.length];
              onLanguageChange(next);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-light-surface-container-low border border-light-outline-variant text-light-on-surface font-label text-label-sm hover:bg-light-surface-container transition-colors"
            title="Switch Language (Marathi / Hindi / English)"
          >
            <span className="material-symbols-outlined text-title-md text-light-primary" aria-hidden="true">translate</span>
            <span id="dialect-label">
              {currentLanguage === 'mr' ? 'मराठी' : currentLanguage === 'hi' ? 'हिंदी' : 'English'}
            </span>
          </button>

          {/* Voice Setup Pill */}
          <button
            type="button"
            onClick={onOpenEnrollment}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-light-secondary-container text-light-on-secondary-container font-label text-label-sm hover:bg-light-secondary-container/80 transition-colors"
            title="Voice Profile Enrollment"
          >
            <span className={`w-2 h-2 rounded-full ${hasVoiceProfile ? 'bg-success' : 'bg-warning'}`} />
            <span className="material-symbols-outlined text-title-md text-light-primary" aria-hidden="true">record_voice_over</span>
            <span className="hidden sm:inline">Voice Setup</span>
          </button>

          {/* Farmer Profile Button */}
          <button
            type="button"
            onClick={onOpenProfile}
            className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-full bg-light-surface-container-low border border-light-outline-variant text-light-on-surface hover:bg-light-surface-container transition-colors"
            title="Farmer Profile & Farm Details"
          >
            <span className="material-symbols-outlined text-title-md text-light-primary" aria-hidden="true">person</span>
            <span className="hidden md:inline font-label text-label-sm">Profile</span>
          </button>
        </div>
      </div>
    </header>
  );
}
