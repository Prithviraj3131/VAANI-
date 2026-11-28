import React, { useState, useEffect } from 'react';
import { X, Check, Sprout, MapPin, Layers, Droplets } from 'lucide-react';
import { farmerService } from '../services/api';

export default function FarmerProfileModal({ isOpen, onClose, onProfileUpdated, user }) {
  const [loading, setLoading] = useState(false);
  const [detectingLoc, setDetectingLoc] = useState(false);
  const [successMsg, setSuccessMsg] = useState('');
  const [formData, setFormData] = useState({
    village: 'Lasalgaon',
    taluka: 'Niphad',
    district: 'Nashik',
    state: 'Maharashtra',
    land_size_acres: 3.0,
    soil_type: 'काळी माती (Black Soil)',
    irrigation_type: 'ठिबक सिंचन (Drip Irrigation)',
    primary_crops: ['Onion (कांदा)', 'Soybean (सोयाबीन)'],
    farming_type: 'बागायती शेती (Irrigated Commercial)',
    preferred_language: 'mr',
  });

  useEffect(() => {
    if (isOpen) {
      loadProfile().then(() => {
        handleDetectGPS();
      });
    }
  }, [isOpen]);

  const loadProfile = async () => {
    try {
      setLoading(true);
      const data = await farmerService.getProfile();
      if (data) {
        setFormData({
          village: data.village || 'Lasalgaon',
          taluka: data.taluka || 'Niphad',
          district: data.district || 'Nashik',
          state: data.state || 'Maharashtra',
          land_size_acres: data.land_size_acres || 3.0,
          soil_type: data.soil_type || 'काळी माती (Black Soil)',
          irrigation_type: data.irrigation_type || 'ठिबक सिंचन (Drip Irrigation)',
          primary_crops: data.primary_crops || ['Onion (कांदा)'],
          farming_type: data.farming_type || 'बागायती शेती (Irrigated Commercial)',
          preferred_language: data.preferred_language || 'mr',
        });
      }
    } catch (err) {
      console.error('Failed to load farmer profile', err);
    } finally {
      setLoading(false);
    }
  };

  const handleCropToggle = (crop) => {
    const crops = [...formData.primary_crops];
    const index = crops.indexOf(crop);
    if (index > -1) {
      if (crops.length > 1) crops.splice(index, 1);
    } else {
      crops.push(crop);
    }
    setFormData({ ...formData, primary_crops: crops });
  };

  const handleDetectGPS = () => {
    if (!navigator.geolocation) return;
    setDetectingLoc(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const loc = await farmerService.detectLocation(pos.coords.latitude, pos.coords.longitude);
          setFormData((prev) => ({
            ...prev,
            village: loc.village,
            taluka: loc.taluka,
            district: loc.district,
            state: loc.state,
          }));
          setSuccessMsg(`GPS Location detected: ${loc.village}, ${loc.district}`);
        } catch (e) {} finally {
          setDetectingLoc(false);
        }
      },
      () => setDetectingLoc(false),
      { timeout: 6000 }
    );
  };

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      setLoading(true);
      const updated = await farmerService.updateProfile(formData);
      setSuccessMsg('शेतकरी माहिती यशस्वीरीत्या जतन केली! (Profile saved successfully)');
      if (onProfileUpdated) onProfileUpdated(updated);
      setTimeout(() => {
        setSuccessMsg('');
        onClose();
      }, 1200);
    } catch (err) {
      console.error('Save failed', err);
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  const availableCrops = [
    'Onion (कांदा)',
    'Soybean (सोयाबीन)',
    'Cotton (कापूस)',
    'Wheat (गहू)',
    'Maize (मका)',
    'Tomato (टोमॅटो)',
    'Sugarcane (ऊस)',
    'Pomegranate (डाळिंब)'
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink-black/60 backdrop-blur-sm animate-fadeIn">
      <div className="bg-light-surface w-full max-w-xl rounded-2xl shadow-2xl border border-light-outline-variant max-h-[90vh] flex flex-col overflow-hidden">
        
        {/* Modal Header */}
        <div className="px-6 py-4 border-b border-light-outline-variant flex items-center justify-between bg-light-surface-container-low">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-full bg-light-primary text-light-on-primary flex items-center justify-center">
              <span className="material-symbols-outlined text-title-md">agriculture</span>
            </div>
            <div>
              <h2 className="font-title text-title-lg text-light-on-surface">शेतकरी प्रोफाइल (Farmer Profile)</h2>
              <p className="font-body text-xs text-light-on-surface-variant">Your farm parameters empower contextual AI advisories</p>
            </div>
          </div>
          <button 
            onClick={onClose}
            className="w-8 h-8 rounded-full hover:bg-light-surface-container flex items-center justify-center text-light-on-surface-variant"
          >
            <X size={18} />
          </button>
        </div>

        {/* Modal Body */}
        <form onSubmit={handleSave} className="p-6 overflow-y-auto space-y-5 flex-1">
          {successMsg && (
            <div className="p-3 rounded-xl bg-success/10 border border-success/30 text-success font-label text-sm flex items-center gap-2">
              <Check size={16} />
              <span>{successMsg}</span>
            </div>
          )}

          {/* Location Details */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 font-label text-label-md text-light-primary">
                <MapPin size={16} />
                <span>शेताचे स्थान (Farm Location)</span>
              </div>
              <button
                type="button"
                onClick={handleDetectGPS}
                disabled={detectingLoc}
                className="px-3 py-1 rounded-full bg-light-secondary-container text-light-on-secondary-container text-xs font-label hover:opacity-80 transition-opacity"
              >
                {detectingLoc ? 'Locating...' : 'Use GPS Location'}
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-label text-label-sm text-light-on-surface-variant mb-1">गाव (Village)</label>
                <input 
                  type="text" 
                  value={formData.village}
                  onChange={(e) => setFormData({ ...formData, village: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-body text-sm focus:outline-none focus:ring-2 focus:ring-light-primary"
                  required
                />
              </div>
              <div>
                <label className="block font-label text-label-sm text-light-on-surface-variant mb-1">तालुका (Taluka)</label>
                <input 
                  type="text" 
                  value={formData.taluka}
                  onChange={(e) => setFormData({ ...formData, taluka: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-body text-sm focus:outline-none focus:ring-2 focus:ring-light-primary"
                  required
                />
              </div>
              <div>
                <label className="block font-label text-label-sm text-light-on-surface-variant mb-1">जिल्हा (District)</label>
                <input 
                  type="text" 
                  value={formData.district}
                  onChange={(e) => setFormData({ ...formData, district: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-body text-sm focus:outline-none focus:ring-2 focus:ring-light-primary"
                  required
                />
              </div>
              <div>
                <label className="block font-label text-label-sm text-light-on-surface-variant mb-1">राज्य (State)</label>
                <input 
                  type="text" 
                  value={formData.state}
                  onChange={(e) => setFormData({ ...formData, state: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-body text-sm focus:outline-none focus:ring-2 focus:ring-light-primary"
                  required
                />
              </div>
            </div>
          </div>

          {/* Farm Land & Soil */}
          <div className="space-y-3 pt-2 border-t border-light-outline-variant">
            <div className="flex items-center gap-1.5 font-label text-label-md text-light-primary">
              <Layers size={16} />
              <span>जमीन आणि माती (Land & Soil)</span>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-label text-label-sm text-light-on-surface-variant mb-1">जमीन क्षेत्र (Acres)</label>
                <input 
                  type="number" 
                  step="0.5"
                  value={formData.land_size_acres}
                  onChange={(e) => setFormData({ ...formData, land_size_acres: parseFloat(e.target.value) || 1.0 })}
                  className="w-full px-3 py-2 rounded-xl border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-body text-sm focus:outline-none focus:ring-2 focus:ring-light-primary"
                  required
                />
              </div>
              <div>
                <label className="block font-label text-label-sm text-light-on-surface-variant mb-1">मातीचा प्रकार (Soil Type)</label>
                <select 
                  value={formData.soil_type}
                  onChange={(e) => setFormData({ ...formData, soil_type: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-body text-sm focus:outline-none focus:ring-2 focus:ring-light-primary"
                >
                  <option value="काळी माती (Black Soil)">काळी माती (Black Soil / Regur)</option>
                  <option value="लाल माती (Red Soil)">लाल माती (Red Soil)</option>
                  <option value="मध्यम काळी (Medium Black)">मध्यम काळी (Medium Black)</option>
                  <option value="मुरमाड / हलकी (Alluvial / Light)">मुरमाड / हलकी (Light Soil)</option>
                </select>
              </div>
            </div>
          </div>

          {/* Irrigation */}
          <div className="space-y-3 pt-2 border-t border-light-outline-variant">
            <div className="flex items-center gap-1.5 font-label text-label-md text-light-primary">
              <Droplets size={16} />
              <span>सिंचन पद्धत (Irrigation Method)</span >
            </div>
            <div>
              <select 
                value={formData.irrigation_type}
                onChange={(e) => setFormData({ ...formData, irrigation_type: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-body text-sm focus:outline-none focus:ring-2 focus:ring-light-primary"
              >
                <option value="ठिबक सिंचन (Drip Irrigation)">ठिबक सिंचन (Drip Irrigation)</option>
                <option value="तुषार सिंचन (Sprinkler)">तुषार सिंचन (Sprinkler)</option>
                <option value="पाट पाणी (Flood / Furrow)">पाट पाणी (Flood / Surface)</option>
                <option value="पावसाच्या पाण्यावर (Rainfed)">पावसाच्या पाण्यावर (Rainfed)</option>
              </select>
            </div>
          </div>

          {/* Crops Multi-Select */}
          <div className="space-y-3 pt-2 border-t border-light-outline-variant">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 font-label text-label-md text-light-primary">
                <Sprout size={16} />
                <span>मुख्य पिके (Primary Crops)</span>
              </div>
              <span className="font-body text-xs text-light-on-surface-variant">टॅप करून निवडा</span>
            </div>
            <div className="flex flex-wrap gap-2">
              {availableCrops.map((crop) => {
                const isSelected = formData.primary_crops.includes(crop);
                return (
                  <button
                    key={crop}
                    type="button"
                    onClick={() => handleCropToggle(crop)}
                    className={`px-3 py-1.5 rounded-full font-label text-xs transition-colors flex items-center gap-1.5 ${
                      isSelected 
                        ? 'bg-light-primary text-light-on-primary' 
                        : 'bg-light-surface-container border border-light-outline-variant text-light-on-surface hover:bg-light-surface-container-high'
                    }`}
                  >
                    {isSelected && <Check size={12} />}
                    <span>{crop}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Footer Save Button */}
          <div className="pt-4 flex items-center justify-end gap-3 border-t border-light-outline-variant">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-full border border-light-outline-variant text-light-on-surface font-label text-sm hover:bg-light-surface-container-low"
            >
              रद्द करा (Cancel)
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-6 py-2 rounded-full bg-light-primary text-light-on-primary font-label text-sm hover:bg-light-primary-container transition-colors shadow-sm disabled:opacity-50"
            >
              {loading ? 'जतन करत आहे...' : 'जतन करा (Save Profile)'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
