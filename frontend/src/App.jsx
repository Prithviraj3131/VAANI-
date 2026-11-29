import React, { useState, useEffect } from 'react';
import SidebarNav from './components/SidebarNav';
import LoginPage from './components/LoginPage';
import HomeDashboard from './components/HomeDashboard';
import MandiAnalyticsView from './components/MandiAnalyticsView';
import FarmAndWeatherView from './components/FarmAndWeatherView';
import KnowledgeRagView from './components/KnowledgeRagView';
import VoiceEnrollmentView from './components/VoiceEnrollmentView';
import FarmerProfileModal from './components/FarmerProfileModal';
import { authService, farmerService } from './services/api';

export default function App() {
  const [isAuthenticated, setIsAuthenticated] = useState(Boolean(localStorage.getItem('vaani_token')));
  const [activeTab, setActiveTab] = useState('voice');
  const [currentLanguage, setCurrentLanguage] = useState('mr');
  const [user, setUser] = useState(null);
  const [farmerContext, setFarmerContext] = useState(null);
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);
  const [installPrompt, setInstallPrompt] = useState(null);

  useEffect(() => {
    const onBeforeInstall = (e) => {
      e.preventDefault();
      setInstallPrompt(e);
    };
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    return () => window.removeEventListener('beforeinstallprompt', onBeforeInstall);
  }, []);

  const handleInstallApp = async () => {
    if (!installPrompt) return;
    installPrompt.prompt();
    await installPrompt.userChoice.catch(() => {});
    setInstallPrompt(null);
  };

  useEffect(() => {
    if (isAuthenticated) {
      loadUserData();
    }
  }, [isAuthenticated]);

  const loadUserData = async () => {
    try {
      const [userData, ctx] = await Promise.all([
        authService.getCurrentUser().catch(() => null),
        farmerService.getContext().catch(() => null),
      ]);
      if (!userData) {
        handleLogout();
        return;
      }
      setUser(userData);
      if (ctx) {
        setFarmerContext(ctx);
        if (ctx.preferred_language) setCurrentLanguage(ctx.preferred_language);
      }
      // Auto-capture GPS location once per session so weather, profile & mandi map match farmer's live location
      if (navigator.geolocation && !sessionStorage.getItem('vaani_gps_synced')) {
        navigator.geolocation.getCurrentPosition(
          async (pos) => {
            try {
              sessionStorage.setItem('vaani_gps_synced', '1');
              await farmerService.detectLocation(pos.coords.latitude, pos.coords.longitude);
              const refreshed = await farmerService.getContext().catch(() => null);
              if (refreshed) setFarmerContext(refreshed);
            } catch (e) {}
          },
          () => {},
          { timeout: 6000 }
        );
      }
    } catch (err) {
      console.error('Init error', err);
    }
  };

  const handleLogout = () => {
    authService.logout();
    setUser(null);
    setFarmerContext(null);
    setIsAuthenticated(false);
    setActiveTab('voice');
  };

  const handleProfileUpdated = async () => {
    const ctx = await farmerService.getContext().catch(() => null);
    if (ctx) setFarmerContext(ctx);
  };

  const handleLanguageChange = async (newLang) => {
    setCurrentLanguage(newLang);
    if (isAuthenticated) {
      try {
        await farmerService.updateProfile({ preferred_language: newLang });
      } catch (e) {}
    }
  };

  if (!isAuthenticated) {
    return (
      <LoginPage
        currentLanguage={currentLanguage}
        onLanguageChange={handleLanguageChange}
        onAuthSuccess={() => setIsAuthenticated(true)}
      />
    );
  }

  return (
    <div className="min-h-screen bg-[#F7F6F0] text-[#1A1C16] antialiased flex flex-col md:flex-row font-body">
      <SidebarNav
        activeTab={activeTab}
        onTabChange={setActiveTab}
        currentLanguage={currentLanguage}
        onLanguageChange={handleLanguageChange}
        farmerContext={farmerContext}
        onOpenProfile={() => setIsProfileModalOpen(true)}
        onLogout={handleLogout}
      />

      <main className="flex-1 min-w-0 pb-24 md:pb-10">
        {activeTab === 'voice' && (
          <HomeDashboard
            user={user}
            farmerContext={farmerContext}
            currentLanguage={currentLanguage}
            onOpenAnalytics={() => setActiveTab('mandi')}
            onOpenFarm={() => setActiveTab('farm')}
            onOpenEnrollment={() => setActiveTab('enrollment')}
          />
        )}

        {activeTab === 'mandi' && (
          <MandiAnalyticsView
            farmerContext={farmerContext}
            onBack={() => setActiveTab('voice')}
            onVoiceAsk={() => setActiveTab('voice')}
          />
        )}

        {activeTab === 'farm' && <FarmAndWeatherView currentLanguage={currentLanguage} />}

        {activeTab === 'knowledge' && <KnowledgeRagView currentLanguage={currentLanguage} />}

        {activeTab === 'enrollment' && (
          <VoiceEnrollmentView
            currentLanguage={currentLanguage}
            onBack={() => setActiveTab('voice')}
            onComplete={() => {
              setActiveTab('voice');
              handleProfileUpdated();
            }}
          />
        )}
      </main>

      <FarmerProfileModal
        isOpen={isProfileModalOpen}
        onClose={() => setIsProfileModalOpen(false)}
        onProfileUpdated={handleProfileUpdated}
        user={user}
      />

      {installPrompt && (
        <button
          type="button"
          onClick={handleInstallApp}
          className="fixed bottom-20 md:bottom-6 right-5 z-40 px-4 py-2.5 rounded-full bg-[#161812] text-[#B8CF88] border border-[#B8CF88]/40 text-xs font-label font-semibold shadow-xl hover:bg-[#243B10] transition-colors"
        >
          Install VAANI App
        </button>
      )}
    </div>
  );
}
