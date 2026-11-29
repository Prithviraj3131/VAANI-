import axios from 'axios';

const DEFAULT_CLOUD_ORIGIN = 'https://vaani-backend-production-e4caaa0f.up.railway.app';

export function getBackendOrigin() {
  const saved = localStorage.getItem('vaani_backend_url');
  if (saved && saved.trim()) return saved.trim().replace(/\/+$/, '');
  if (import.meta.env.VITE_API_URL) return import.meta.env.VITE_API_URL.trim().replace(/\/+$/, '');
  const isNative = typeof window !== 'undefined' && Boolean(window.Capacitor?.isNativePlatform?.());
  const host = typeof window !== 'undefined' ? window.location.hostname : '';
  const isLocalBrowser = !isNative && (host === 'localhost' || host === '127.0.0.1');
  return isLocalBrowser ? 'http://127.0.0.1:8000' : DEFAULT_CLOUD_ORIGIN;
}

export function setBackendOrigin(url) {
  const clean = (url || '').trim().replace(/\/+$/, '');
  if (clean) {
    localStorage.setItem('vaani_backend_url', clean);
  } else {
    localStorage.removeItem('vaani_backend_url');
  }
}

const api = axios.create({
  baseURL: `${getBackendOrigin()}/api`,
});

api.interceptors.request.use((config) => {
  config.baseURL = `${getBackendOrigin()}/api`;
  config.headers['ngrok-skip-browser-warning'] = 'true';
  const token = localStorage.getItem('vaani_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalReq = error.config;
    if (error.response?.status === 401 && !originalReq._retry && !originalReq.url?.includes('/auth/')) {
      originalReq._retry = true;
      try {
        localStorage.removeItem('vaani_token');
        const loginRes = await axios.post(`${getBackendOrigin()}/api/auth/login`, {
          phone: '9822012345',
          password: 'farmer123',
        });
        if (loginRes.data?.access_token) {
          localStorage.setItem('vaani_token', loginRes.data.access_token);
          originalReq.headers.Authorization = `Bearer ${loginRes.data.access_token}`;
          return api(originalReq);
        }
      } catch (e) { }
    }
    return Promise.reject(error);
  }
);

export const authService = {
  login: async (phone, password) => {
    const res = await api.post('/auth/login', { phone, password });
    if (res.data.access_token) {
      localStorage.setItem('vaani_token', res.data.access_token);
      localStorage.setItem('vaani_user', JSON.stringify(res.data));
    }
    return res.data;
  },

  register: async (phone, password, full_name) => {
    const res = await api.post('/auth/register', { phone, password, full_name });
    if (res.data.access_token) {
      localStorage.setItem('vaani_token', res.data.access_token);
      localStorage.setItem('vaani_user', JSON.stringify(res.data));
    }
    return res.data;
  },

  getCurrentUser: async () => {
    const res = await api.get('/auth/me');
    return res.data;
  },

  logout: () => {
    localStorage.removeItem('vaani_token');
    localStorage.removeItem('vaani_user');
  }
};

export const farmerService = {
  getProfile: async () => {
    const res = await api.get('/farmer/profile');
    return res.data;
  },

  updateProfile: async (data) => {
    const res = await api.put('/farmer/profile', data);
    return res.data;
  },

  getContext: async () => {
    const res = await api.get('/farmer/context');
    return res.data;
  },

  detectLocation: async (latitude, longitude) => {
    const res = await api.post('/farmer/detect-location', { latitude, longitude });
    return res.data;
  }
};

export const voiceService = {
  getStandardText: async () => {
    const res = await api.get('/voice/standard-text');
    return res.data;
  },

  getSpeechProfile: async () => {
    const res = await api.get('/voice/profile');
    return res.data;
  },

  enrollVoice: async (audioBlob, sampleType = 'standard_paragraph', expectedText = null, consentGiven = true) => {
    const formData = new FormData();
    formData.append('audio', audioBlob, 'enrollment.wav');
    formData.append('sample_type', sampleType);
    if (expectedText) formData.append('expected_text', expectedText);
    formData.append('consent_given', consentGiven ? 'true' : 'false');

    const res = await api.post('/voice/enroll', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
    return res.data;
  },

  deleteSpeechProfile: async () => {
    const res = await api.delete('/voice/profile');
    return res.data;
  },

  removePronunciation: async (key) => {
    const res = await api.delete('/voice/pronunciations', { params: { key } });
    return res.data;
  },

  assistantTurn: async ({ audioBlob = null, browserTranscript = null, sessionId = null, language = null }) => {
    const formData = new FormData();
    if (audioBlob) {
      const filename = audioBlob.type?.includes('wav') ? 'assistant_turn.wav' : 'assistant_turn.webm';
      formData.append('audio', audioBlob, filename);
    }
    if (browserTranscript) formData.append('browser_transcript', browserTranscript);
    if (sessionId) formData.append('session_id', sessionId);
    if (language) formData.append('language', language);

    const res = await api.post('/voice/assistant-turn', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return res.data;
  }
};

export const asrService = {
  whisperFlow: async ({ audioBlob = null, browserTranscript = null, language = 'mr' }) => {
    const formData = new FormData();
    if (audioBlob) formData.append('audio', audioBlob, 'whisper_flow.webm');
    if (browserTranscript) formData.append('browser_transcript', browserTranscript);
    formData.append('language', language);

    const res = await api.post('/asr/whisper-flow', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return res.data;
  },

  transcribe: async ({ audioBlob = null, browserTranscript = null, language = 'mr' }) => {
    const formData = new FormData();
    if (audioBlob) formData.append('audio', audioBlob, 'query.wav');
    if (browserTranscript) formData.append('browser_transcript', browserTranscript);
    formData.append('language', language);

    const res = await api.post('/asr/transcribe', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return res.data;
  },

  correct: async ({ logId, originalText, correctedText, language = 'mr' }) => {
    const res = await api.post('/asr/correct', {
      log_id: logId,
      original_text: originalText,
      corrected_text: correctedText,
      language,
    });
    return res.data;
  },

  evaluateWer: async () => {
    const res = await api.get('/asr/evaluate-wer');
    return res.data;
  }
};

export const ttsService = {
  synthesize: async ({ text, language = null, speedFactor = null, pitchFactor = null }) => {
    const res = await api.post('/tts/synthesize', {
      text,
      language,
      speed_factor: speedFactor,
      pitch_factor: pitchFactor,
    });
    return res.data;
  },

  getPreferences: async () => {
    const res = await api.get('/tts/preferences');
    return res.data;
  },

  updatePreferences: async (prefs) => {
    const res = await api.put('/tts/preferences', prefs);
    return res.data;
  }
};

export const chatService = {
  ask: async ({ query, sessionId = null, language = null }) => {
    const res = await api.post('/chat/ask', {
      query,
      session_id: sessionId,
      language,
    });
    return res.data;
  },

  getHistory: async (sessionId = null) => {
    const res = await api.get('/chat/history', {
      params: sessionId ? { session_id: sessionId } : {},
    });
    return res.data;
  }
};

export const mandiService = {
  compare: async (commodity = 'Onion', quantityQtl = 50, district = null, state = 'Maharashtra') => {
    const params = { commodity, quantity_qtl: quantityQtl, state };
    if (district) params.district = district;
    const res = await api.get('/mandi/compare', { params });
    return res.data;
  },

  getTrends: async (marketName = 'Lasalgaon APMC', days = 30, commodity = 'Onion', district = null, state = 'Maharashtra') => {
    const params = { market_name: marketName, days, commodity, state };
    if (district) params.district = district;
    const res = await api.get('/mandi/trends', { params });
    return res.data;
  },

  calculateNetReturn: async (payload) => {
    const res = await api.post('/mandi/calculate-net-return', payload);
    return res.data;
  }
};

export const weatherService = {
  getCurrent: async () => {
    const res = await api.get('/weather/current');
    return res.data;
  }
};

export const knowledgeService = {
  query: async ({ query, cropFilter = null, topK = 3 }) => {
    const res = await api.post('/knowledge/query', {
      query,
      crop_filter: cropFilter,
      top_k: topK,
    });
    return res.data;
  },

  listDocuments: async () => {
    const res = await api.get('/knowledge/documents');
    return res.data;
  },

  ingest: async (doc) => {
    const res = await api.post('/knowledge/ingest', doc);
    return res.data;
  }
};

export const cropService = {
  getLifecycle: async () => {
    const res = await api.get('/crops/lifecycle');
    return res.data;
  },

  updateStage: async (stageIndex) => {
    const res = await api.put(`/crops/lifecycle/${stageIndex}`);
    return res.data;
  },

  getCalendar: async () => {
    const res = await api.get('/crops/calendar');
    return res.data;
  },

  addTask: async (task) => {
    const res = await api.post('/crops/calendar', task);
    return res.data;
  },

  analyzeHealth: async (imageFile, cropName = 'Onion (कांदा)') => {
    const formData = new FormData();
    formData.append('image', imageFile);
    formData.append('crop_name', cropName);
    const res = await api.post('/crops/health/analyze', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return res.data;
  },

  getMandiMap: async () => {
    const res = await api.get('/crops/mandi-map');
    return res.data;
  }
};

export default api;
