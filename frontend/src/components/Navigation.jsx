import React from 'react';

export default function Navigation({ activeTab, onTabChange }) {
  const tabs = [
    { id: 'voice', label: 'Voice', sub: 'आवाज', icon: 'mic' },
    { id: 'mandi', label: 'Mandi', sub: 'बाजारभाव', icon: 'storefront' },
    { id: 'weather', label: 'Weather', sub: 'हवामान', icon: 'partly_cloudy_day' },
    { id: 'knowledge', label: 'Gyan', sub: 'कृषी ज्ञान', icon: 'menu_book' },
    { id: 'crops', label: 'Crop', sub: 'पीक व नकाशा', icon: 'eco' },
    { id: 'enrollment', label: 'Voice ID', sub: 'नोंदणी', icon: 'record_voice_over', desktopOnly: true },
  ];

  return (
    <>
      {/* Desktop Slim Navigation Rail */}
      <aside
        aria-label="Desktop navigation"
        className="hidden md:flex flex-col w-56 shrink-0 py-6 px-3 gap-1.5 border-r border-light-outline-variant/50 bg-light-surface-container-low/50"
      >
        <p className="px-3 pb-2 font-label text-[11px] uppercase tracking-wider text-light-on-surface-variant">
          Navigation
        </p>
        {tabs.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onTabChange(tab.id)}
              className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-left transition-all ${
                isActive
                  ? 'bg-light-secondary-container text-light-on-secondary-container font-semibold shadow-sm'
                  : 'text-light-on-surface-variant hover:bg-light-surface-container hover:text-light-on-surface'
              }`}
            >
              <span
                className="material-symbols-outlined text-title-lg"
                style={{ fontVariationSettings: isActive ? "'FILL' 1" : "'FILL' 0" }}
                aria-hidden="true"
              >
                {tab.icon}
              </span>
              <div className="leading-tight">
                <span className="font-label text-sm block">{tab.label}</span>
                <span className="font-body text-[11px] opacity-75">{tab.sub}</span>
              </div>
            </button>
          );
        })}
      </aside>

      {/* Mobile Bottom Navigation Bar */}
      <nav 
        aria-label="Mobile navigation" 
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-light-surface-container-lowest/95 backdrop-blur-md border-t border-light-outline-variant px-2 py-1.5 grid grid-cols-5 gap-1 shadow-lg"
      >
        {tabs.filter((t) => !t.desktopOnly).map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onTabChange(tab.id)}
              className={`flex flex-col items-center justify-center gap-0.5 py-1.5 min-h-[48px] rounded-xl transition-all ${
                isActive
                  ? 'bg-light-secondary-container text-light-on-secondary-container font-semibold'
                  : 'text-light-on-surface-variant hover:text-light-on-surface'
              }`}
            >
              <span
                className="material-symbols-outlined text-title-md"
                style={{ fontVariationSettings: isActive ? "'FILL' 1" : "'FILL' 0" }}
                aria-hidden="true"
              >
                {tab.icon}
              </span>
              <span className="font-label text-[11px] leading-none">{tab.label}</span>
            </button>
          );
        })}
      </nav>
    </>
  );
}
