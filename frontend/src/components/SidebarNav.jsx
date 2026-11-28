import React from 'react';
import { Mic, TrendingUp, CloudSun, AudioWaveform, Sprout, Globe, LogOut } from 'lucide-react';
import { t } from '../utils/i18n';

export default function SidebarNav({
  activeTab,
  onTabChange,
  currentLanguage,
  onLanguageChange,
  farmerContext,
  onOpenProfile,
  onLogout,
}) {
  const navItems = [
    { id: 'voice', label: t(currentLanguage, 'navVoice'), icon: Mic },
    { id: 'mandi', label: t(currentLanguage, 'navMandi'), icon: TrendingUp },
    { id: 'farm', label: t(currentLanguage, 'navFarm'), icon: CloudSun },
    { id: 'knowledge', label: t(currentLanguage, 'navGyan'), icon: Sprout },
    { id: 'enrollment', label: t(currentLanguage, 'navVoiceId'), icon: AudioWaveform },
  ];

  const langLabel =
    currentLanguage === 'mr' ? 'मराठी' : currentLanguage === 'hi' ? 'हिंदी' : currentLanguage === 'kn' ? 'ಕನ್ನಡ' : 'English';

  const cycleLanguage = () => {
    const langs = ['mr', 'hi', 'kn', 'en'];
    onLanguageChange(langs[(langs.indexOf(currentLanguage) + 1) % langs.length]);
  };

  return (
    <>
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex flex-col justify-between w-64 shrink-0 bg-white border-r border-[#E6E5DC] p-5 min-h-screen sticky top-0 h-screen">
        <div className="flex flex-col gap-8">
          {/* Brand */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-[#243B10] text-white flex items-center justify-center shadow-sm">
                <AudioWaveform size={20} />
              </div>
              <div>
                <h1 className="font-display text-xl font-bold tracking-tight text-[#1A1C16] leading-none">VAANI</h1>
                <span className="text-[11px] font-mono text-[#5F6652] tracking-wide">KRISHI AI</span>
              </div>
            </div>
            <button
              type="button"
              onClick={cycleLanguage}
              className="px-2.5 py-1 rounded-full bg-[#F4F3EB] hover:bg-[#E9E8DC] text-xs font-label text-[#243B10] flex items-center gap-1 transition-colors"
              title="Switch Language"
            >
              <Globe size={12} />
              <span>{langLabel}</span>
            </button>
          </div>

          {/* Navigation Links */}
          <nav className="flex flex-col gap-1.5" aria-label="Main navigation">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onTabChange(item.id)}
                  className={`w-full flex items-center gap-3 px-4 py-3 rounded-2xl text-sm font-label transition-all ${
                    isActive
                      ? 'bg-[#243B10] text-white shadow-md'
                      : 'text-[#4B5042] hover:bg-[#F4F3EB] hover:text-[#1A1C16]'
                  }`}
                >
                  <Icon size={18} strokeWidth={isActive ? 2.2 : 1.8} />
                  <span>{item.label}</span>
                  {item.id === 'enrollment' && farmerContext?.has_speech_profile && (
                    <span className={`ml-auto w-2 h-2 rounded-full ${isActive ? 'bg-emerald-300' : 'bg-emerald-500'}`} />
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Bottom Farmer Farm Card + Logout */}
        <div className="flex flex-col gap-2">
          <button
            type="button"
            onClick={onOpenProfile}
            className="w-full text-left p-3.5 rounded-2xl bg-[#F7F6F0] hover:bg-[#EFECE0] border border-[#E6E5DC] transition-colors flex items-center gap-3"
          >
            <div className="w-9 h-9 rounded-xl bg-[#DDE7C3] text-[#243B10] flex items-center justify-center shrink-0">
              <Sprout size={18} />
            </div>
            <div className="min-w-0">
              <p className="font-label text-xs font-semibold text-[#1A1C16] truncate">
                {t(currentLanguage, 'profileBtn')}
              </p>
              <p className="font-body text-[11px] text-[#5F6652] truncate">
                {farmerContext
                  ? `${farmerContext.land_size_acres} Acres • ${farmerContext.location.split(',')[0]}`
                  : '3 Acres • Lasalgaon'}
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={onLogout}
            className="w-full flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-label text-[#5F6652] hover:bg-red-50 hover:text-red-700 transition-colors"
          >
            <LogOut size={15} />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Mobile Top Bar */}
      <header className="md:hidden sticky top-0 z-40 bg-[#F7F6F0]/90 backdrop-blur-md border-b border-[#E6E5DC] px-4 h-14 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-[#243B10] text-white flex items-center justify-center">
            <AudioWaveform size={16} />
          </div>
          <span className="font-display text-lg font-bold text-[#1A1C16]">VAANI</span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={cycleLanguage}
            className="px-3 py-1 rounded-full bg-white border border-[#E6E5DC] text-xs font-label text-[#243B10] flex items-center gap-1"
          >
            <Globe size={12} />
            <span>{langLabel}</span>
          </button>
          <button
            type="button"
            onClick={onOpenProfile}
            className="w-8 h-8 rounded-full bg-white border border-[#E6E5DC] flex items-center justify-center text-[#243B10]"
            title="My Farm"
          >
            <Sprout size={15} />
          </button>
          <button
            type="button"
            onClick={onLogout}
            className="w-8 h-8 rounded-full bg-white border border-[#E6E5DC] flex items-center justify-center text-[#5F6652] hover:text-red-600"
            title="Sign Out"
          >
            <LogOut size={14} />
          </button>
        </div>
      </header>

      {/* Mobile Floating Bottom Dock */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-3 left-3 right-3 z-40 bg-[#1A1C16]/95 backdrop-blur-lg rounded-2xl p-1.5 grid grid-cols-4 gap-1 shadow-2xl border border-white/10"
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onTabChange(item.id)}
              className={`flex flex-col items-center justify-center gap-1 py-2 rounded-xl transition-all ${
                isActive ? 'bg-[#B8CF88] text-[#1A1C16] font-semibold' : 'text-white/70 hover:text-white'
              }`}
            >
              <Icon size={17} />
              <span className="text-[10px] font-label leading-none truncate max-w-full px-1">{item.label}</span>
            </button>
          );
        })}
      </nav>
    </>
  );
}
