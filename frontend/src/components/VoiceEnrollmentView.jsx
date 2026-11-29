import React, { useState, useEffect, useRef } from 'react';
import { Mic, Square, Play, RotateCcw, Trash2, AlertCircle, ChevronRight, ChevronLeft, Sparkles, Plus, X } from 'lucide-react';
import { voiceService, asrService } from '../services/api';

const ENROLLMENT_CONTENT = {
  mr: {
    title: "शेतकरी संवाद",
    subtitle: "Read the Marathi passage once so VAANI adapts to your pace and dialect",
    parts: [
      "माझे नाव __________ आहे. मी __________ गावात राहतो आणि शेती हा माझा मुख्य व्यवसाय आहे. माझ्याकडे दोन एकर जमीन आहे, ज्यामध्ये मी गहू, तांदूळ, ज्वारी, बाजरी, मका, ऊस आणि भाजीपाला पिकवतो. माझ्या शेतातील माती काळी, लाल किंवा मध्यम प्रकारची आहे. मी पिकांना योग्य वेळी पाणी देतो आणि हवामानाचा अंदाज घेऊन शेतीची कामे करतो.",
      "मला पाऊस, तापमान, वाऱ्याचा वेग, जमिनीतील ओलावा आणि पाण्याची पातळी यांची माहिती हवी असते. माझ्या पिकांवर कीड किंवा रोग पडल्यास त्यावर योग्य उपाय काय करावा? कोणते खत वापरावे, किती प्रमाणात वापरावे आणि औषध फवारणी कधी करावी, हे मला समजावून सांगा.",
      "आज सकाळी मी शेतात गेलो होतो. तिथे पिकांची पाने पिवळी पडलेली दिसली. काही झाडांची वाढ कमी झाली आहे. मला याचे कारण समजून घ्यायचे आहे. उद्या पाऊस पडणार आहे का? बाजारात कांदा, टोमॅटो, सोयाबीन आणि कापसाचे आजचे भाव किती आहेत?",
      "माझ्या गावापासून कृषी केंद्र किती दूर आहे? मला जवळच्या बाजारपेठेची माहिती द्या. जर माझ्या शेतात पाण्याची कमतरता असेल, तर मी कोणती पिके घ्यावीत? कमी खर्चात जास्त उत्पादन कसे मिळवता येईल?",
      "एक, दोन, तीन, चार, पाच, दहा, वीस, पन्नास आणि शंभर. सकाळी सहा वाजता, दुपारी बारा वाजता आणि संध्याकाळी सात वाजता मी शेतातील कामे करतो.",
      "मला शेतीविषयी योग्य, सोपी आणि विश्वासार्ह माहिती हवी आहे. कृपया माझ्याशी माझ्या भाषेत बोला. मला एखादी गोष्ट समजली नाही, तर ती पुन्हा सोप्या शब्दांत समजावून सांगा. धन्यवाद!"
    ],
    keywords: [
      "कांदा", "बाजारभाव", "लिलाव", "क्विंटल", "फवारणी", "ठिबक",
      "खत", "युरिया", "पाऊस", "हवामान", "लासलगाव", "पिंपळगाव",
      "करपा", "मावा", "तुडतुडे"
    ],
  },
  hi: {
    title: "किसान संवाद",
    subtitle: "Read the Hindi passage once so VAANI adapts to your pace and pronunciation",
    parts: [
      "मेरा नाम __________ है। मैं __________ गाँव में रहता हूँ और खेती मेरा मुख्य व्यवसाय है। मेरे पास दो एकड़ ज़मीन है, जिसमें मैं गेहूँ, धान, ज्वार, बाजरा, मक्का, गन्ना और सब्ज़ियाँ उगाता हूँ। मेरे खेत की मिट्टी काली, लाल या मध्यम प्रकार की है। मैं फसलों को सही समय पर पानी देता हूँ और मौसम का अनुमान देखकर खेती के काम करता हूँ।",
      "मुझे बारिश, तापमान, हवा की गति, मिट्टी की नमी और पानी के स्तर की जानकारी चाहिए। अगर मेरी फसलों पर कीट या रोग लग जाएँ, तो उसका सही उपाय क्या करना चाहिए? कौन सा खाद डालें, कितनी मात्रा में डालें और दवा का छिड़काव कब करें, यह मुझे समझाइए।",
      "आज सुबह मैं खेत गया था। वहाँ फसलों के पत्ते पीले पड़े हुए दिखे। कुछ पौधों की बढ़वार कम हो गई है। मुझे इसका कारण जानना है। क्या कल बारिश होने वाली है? बाज़ार में प्याज़, टमाटर, सोयाबीन और कपास के आज के भाव क्या हैं?",
      "मेरे गाँव से कृषि विज्ञान केंद्र कितनी दूर है? मुझे पास की मंडी की जानकारी दीजिए। अगर मेरे खेत में पानी की कमी हो, तो मुझे कौन सी फसलें उगानी चाहिए? कम खर्च में अधिक उपज कैसे मिल सकती है?",
      "एक, दो, तीन, चार, पाँच, दस, बीस, पचास और सौ। सुबह छह बजे, दोपहर बारह बजे और शाम सात बजे मैं खेत के काम करता हूँ।",
      "मुझे खेती के बारे में सही, आसान और भरोसेमंद जानकारी चाहिए। कृपया मुझसे मेरी भाषा में बात करें। अगर मुझे कोई बात समझ न आए, तो उसे फिर से सरल शब्दों में समझाइए। धन्यवाद!"
    ],
    keywords: [
      "प्याज़", "मंडी भाव", "नीलामी", "क्विंटल", "छिड़काव", "टपक सिंचाई",
      "खाद", "यूरिया", "बारिश", "मौसम", "नाशिक", "पुणे",
      "झुलसा", "माहू", "थ्रिप्स"
    ],
  },
  en: {
    title: "Farmer Dialogue",
    subtitle: "Read the English passage once so VAANI adapts to your pace and pronunciation",
    parts: [
      "My name is __________. I live in __________ village and farming is my main occupation. I have two acres of land where I grow wheat, rice, sorghum, millet, maize, sugarcane, and vegetables. My soil is black, red, or medium loam. I irrigate my crops on time and plan field work according to the weather forecast.",
      "I need updates on rainfall, temperature, wind speed, soil moisture, and water levels. If pests or diseases appear on my crops, what remedy should I apply? Please guide me on which fertilizer to use, in what quantity, and when to spray.",
      "This morning I visited my field and noticed yellow leaves on some plants. A few crops are showing slow growth, and I want to understand why. Will it rain tomorrow? What are today's market rates for onion, tomato, soybean, and cotton?",
      "How far is the Krishi Vigyan Kendra from my village? Please tell me about the nearest APMC market. If water is scarce in my farm, which crops should I cultivate, and how can I increase yield at lower cost?",
      "One, two, three, four, five, ten, twenty, fifty, and one hundred. I work in the field at six in the morning, twelve noon, and seven in the evening.",
      "I want accurate, simple, and trustworthy farming advice. Please speak with me in my preferred language, and if I do not understand something, explain it again in simple words. Thank you!"
    ],
    keywords: [
      "Onion", "Mandi Rate", "Auction", "Quintal", "Spraying", "Drip Irrigation",
      "Fertilizer", "Urea", "Rainfall", "Weather", "Lasalgaon", "Pune",
      "Blight", "Aphids", "Thrips"
    ],
  },
  kn: {
    title: "ರೈತ ಸಂವಾದ",
    subtitle: "Read the Kannada passage once so VAANI adapts to your pace and pronunciation",
    parts: [
      "ನನ್ನ ಹೆಸರು __________. ನಾನು __________ ಗ್ರಾಮದಲ್ಲಿ ವಾಸಿಸುತ್ತೇನೆ ಮತ್ತು ಕೃಷಿ ನನ್ನ ಮುಖ್ಯ ವೃತ್ತಿಯಾಗಿದೆ. ನನ್ನಲ್ಲಿ ಎರಡು ಎಕರೆ ಜಮೀನಿದೆ, ಅದರಲ್ಲಿ ಗೋಧಿ, ಭತ್ತ, ಜೋಳ, ರಾಗಿ, ಮೆಕ್ಕೆಜೋಳ, ಕಬ್ಬು ಮತ್ತು ತರಕಾರಿಗಳನ್ನು ಬೆಳೆಯುತ್ತೇನೆ.",
      "ನನಗೆ ಮಳೆ, ತಾಪಮಾನ, ಗಾಳಿಯ ವೇಗ ಮತ್ತು ಮಣ್ಣಿನ ತೇವಾಂಶದ ಮಾಹಿತಿ ಬೇಕು. ಬೆಳೆಗಳಿಗೆ ಕೀಟ ಅಥವಾ ರೋಗ ಬಂದರೆ ಯಾವ ಕ್ರಮ ಕೈಗೊಳ್ಳಬೇಕು? ಯಾವ ಗೊಬ್ಬರವನ್ನು ಎಷ್ಟು ಪ್ರಮಾಣದಲ್ಲಿ ಬಳಸಬೇಕು ಎಂಬುದನ್ನು ತಿಳಿಸಿ.",
      "ಇಂದು ಬೆಳಿಗ್ಗೆ ಹೊಲಕ್ಕೆ ಹೋದಾಗ ಕೆಲವು ಎಲೆಗಳು ಹಳದಿಯಾಗಿರುವುದು ಕಂಡಿತು. ನಾಳೆ ಮಳೆ ಬರುತ್ತದೆಯೇ? ಮಾರುಕಟ್ಟೆಯಲ್ಲಿ ಈರುಳ್ಳಿ, ಟೊಮೆಟೊ, ಸೋಯಾಬೀನ್ ಮತ್ತು ಹತ್ತಿಯ ಇಂದಿನ ದರ ಎಷ್ಟಿದೆ?",
      "ನನ್ನ ಗ್ರಾಮದಿಂದ ಕೃಷಿ ಕೇಂದ್ರ ಎಷ್ಟು ದೂರದಲ್ಲಿದೆ? ಹತ್ತಿರದ ಮಾರುಕಟ್ಟೆಯ ಮಾಹಿತಿ ನೀಡಿ. ನೀರಿನ ಕೊರತೆ ಇದ್ದರೆ ಯಾವ ಬೆಳೆಗಳನ್ನು ಬೆಳೆಯುವುದು ಉತ್ತಮ?",
      "ಒಂದು, ಎರಡು, ಮೂರು, ನಾಲ್ಕು, ಐದು, ಹತ್ತು, ಇಪ್ಪತ್ತು, ಐವತ್ತು ಮತ್ತು ನೂರು. ಬೆಳಿಗ್ಗೆ ಆರು, ಮಧ್ಯಾಹ್ನ ಹನ್ನೆರಡು ಮತ್ತು ಸಂಜೆ ಏಳು ಗಂಟೆಗೆ ನಾನು ಹೊಲದ ಕೆಲಸ ಮಾಡುತ್ತೇನೆ.",
      "ನನಗೆ ಕೃಷಿಯ ಬಗ್ಗೆ ಸರಳ ಮತ್ತು ವಿಶ್ವಾಸಾರ್ಹ ಮಾಹಿತಿ ಬೇಕು. ದಯವಿಟ್ಟು ನನ್ನ ಭಾಷೆಯಲ್ಲೇ ಮಾತನಾಡಿ. ಧನ್ಯವಾದಗಳು!"
    ],
    keywords: [
      "ಈರುಳ್ಳಿ", "ಮಂಡಿ ದರ", "ಹರಾಜು", "ಕ್ವಿಂಟಲ್", "ಸಿಂಪಡಣೆ", "ಹನಿ ನೀರಾವರಿ",
      "ಗೊಬ್ಬರ", "ಯೂರಿಯಾ", "ಮಳೆ", "ಹವಾಮಾನ", "ಬೆಂಗಳೂರು", "ಮೈಸೂರು"
    ],
  },
};

export default function VoiceEnrollmentView({ onComplete, currentLanguage = 'mr' }) {
  const langKey = ENROLLMENT_CONTENT[currentLanguage] ? currentLanguage : 'mr';
  const activeContent = ENROLLMENT_CONTENT[langKey];
  const enrollmentParts = activeContent.parts;
  const agriculturalKeywords = activeContent.keywords;
  const [currentPart, setCurrentPart] = useState(0);
  const [consentGiven, setConsentGiven] = useState(true);
  const [activeTab, setActiveTab] = useState('paragraph');

  const [isRecording, setIsRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [audioBlob, setAudioBlob] = useState(null);
  const [audioUrl, setAudioUrl] = useState(null);
  const [isPlaying, setIsPlaying] = useState(false);

  const [isProcessing, setIsProcessing] = useState(false);
  const [acousticReport, setAcousticReport] = useState(null);
  const [existingProfile, setExistingProfile] = useState(null);
  const [statusMessage, setStatusMessage] = useState('Ready to record');
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [targetWord, setTargetWord] = useState('');
  const [heardWord, setHeardWord] = useState('');
  const [learnedMap, setLearnedMap] = useState({});
  const [actualTranscript, setActualTranscript] = useState('');

  const mediaRecorderRef = useRef(null);
  const audioChunksRef = useRef([]);
  const timerRef = useRef(null);
  const audioElementRef = useRef(null);

  useEffect(() => {
    voiceService.getSpeechProfile().then((p) => p && setExistingProfile(p)).catch(() => {});
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      if (audioUrl) URL.revokeObjectURL(audioUrl);
    };
  }, []);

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
      ctx.close().catch(() => {});
      return new Blob([buffer], { type: 'audio/wav' });
    } catch (e) {
      return webmBlob;
    }
  };

  const startRecording = async () => {
    if (!consentGiven) {
      setErrorMessage('Please provide recording consent first.');
      return;
    }
    try {
      setErrorMessage('');
      setSuccessMessage('');
      setActualTranscript('');
      setLearnedMap({});
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      audioChunksRef.current = [];
      const mr = new MediaRecorder(stream);
      mediaRecorderRef.current = mr;
      mr.ondataavailable = (e) => e.data.size > 0 && audioChunksRef.current.push(e.data);
      mr.onstop = async () => {
        const rawBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
        const wavBlob = await encodeWavFromBlob(rawBlob);
        setAudioBlob(wavBlob);
        setAudioUrl(URL.createObjectURL(wavBlob));
        audioElementRef.current = null;
        setStatusMessage('Audio recorded clearly');
        stream.getTracks().forEach((tr) => tr.stop());
      };
      mr.start();
      setIsRecording(true);
      setRecordingSeconds(0);
      setStatusMessage('Recording...');
      timerRef.current = setInterval(() => setRecordingSeconds((s) => s + 1), 1000);
    } catch (err) {
      setErrorMessage('Microphone access unavailable.');
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
      clearInterval(timerRef.current);
    }
  };

  const handleRetake = () => {
    if (isPlaying && audioElementRef.current) {
      audioElementRef.current.pause();
      setIsPlaying(false);
    }
    setAudioBlob(null);
    if (audioUrl) URL.revokeObjectURL(audioUrl);
    setAudioUrl(null);
    audioElementRef.current = null;
    setRecordingSeconds(0);
    setAcousticReport(null);
    setSuccessMessage('');
    setStatusMessage('Ready to record');
  };

  const handlePlayToggle = () => {
    if (!audioUrl) return;
    if (!audioElementRef.current) {
      audioElementRef.current = new Audio(audioUrl);
      audioElementRef.current.onended = () => setIsPlaying(false);
    }
    if (isPlaying) {
      audioElementRef.current.pause();
      setIsPlaying(false);
    } else {
      audioElementRef.current.play();
      setIsPlaying(true);
    }
  };

  const handleAnalyzeAndSave = async () => {
    if (!audioBlob) return;
    if (activeTab === 'pronunciations' && !targetWord.trim()) {
      setErrorMessage('Please enter the word or phrase you pronounced.');
      return;
    }
    try {
      setIsProcessing(true);
      setErrorMessage('');
      setSuccessMessage('');
      const expectedText =
        activeTab === 'paragraph'
          ? enrollmentParts[currentPart]
          : activeTab === 'keywords'
          ? agriculturalKeywords.join(' ')
          : targetWord.trim();
      const sampleType = activeTab === 'paragraph' ? 'standard_paragraph' : 'keywords';
      const res = await voiceService.enrollVoice(audioBlob, sampleType, expectedText, consentGiven);
      setAcousticReport(res.acoustic_features);
      setExistingProfile(res.speech_profile);
      setActualTranscript(res.actual_transcript || '');
      setLearnedMap(res.learned_pronunciations || {});
      setStatusMessage('Voice & pronunciation calibrated!');
      const learnedCount = Object.keys(res.learned_pronunciations || {}).length;
      setSuccessMessage(
        learnedCount > 0
          ? `Voice calibrated! Learned ${learnedCount} personal pronunciation match(es).`
          : 'Voice profile calibrated and saved successfully!'
      );
      if (activeTab === 'pronunciations') {
        setTargetWord('');
        handleRetake();
      }
    } catch (err) {
      const detail = err?.response?.data?.detail || err?.message || 'Failed to calibrate voice profile.';
      setErrorMessage(detail);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleAddManualPronunciation = async () => {
    if (!heardWord.trim() || !targetWord.trim()) return;
    try {
      setIsProcessing(true);
      setErrorMessage('');
      const res = await asrService.correctTranscription(heardWord.trim(), targetWord.trim(), null, langKey);
      setExistingProfile((prev) => ({
        ...(prev || {}),
        dialect_markers: res.updated_dialect_markers,
        vocabulary_boost_tokens: res.updated_vocab_tokens,
      }));
      setHeardWord('');
      setTargetWord('');
      setSuccessMessage('Saved personal pronunciation rule!');
    } catch (err) {
      setErrorMessage('Could not save pronunciation rule.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleRemovePronunciation = async (key) => {
    try {
      const res = await voiceService.removePronunciation(key);
      setExistingProfile((prev) => (prev ? { ...prev, dialect_markers: res.dialect_markers } : prev));
    } catch (e) {}
  };

  const handleDeleteProfile = async () => {
    if (window.confirm('Delete all stored voice recordings and speech profile?')) {
      await voiceService.deleteSpeechProfile();
      setExistingProfile(null);
      setAcousticReport(null);
      handleRetake();
    }
  };

  const fmt = (s) => `${Math.floor(s / 60).toString().padStart(2, '0')}:${(s % 60).toString().padStart(2, '0')}`;

  return (
    <div className="max-w-4xl mx-auto px-3.5 sm:px-8 py-5 sm:py-8 flex flex-col gap-4 sm:gap-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#1A1C16]">Voice ID Enrollment</h2>
          <p className="font-body text-xs sm:text-sm text-[#5F6652] mt-0.5">{activeContent.subtitle}</p>
        </div>
        <div className="grid grid-cols-3 sm:inline-flex w-full sm:w-auto p-1 rounded-2xl bg-[#EFECE0] shrink-0">
          <button
            type="button"
            onClick={() => setActiveTab('paragraph')}
            className={`px-2.5 sm:px-3.5 py-2 sm:py-1.5 rounded-xl text-[11px] sm:text-xs font-label truncate ${activeTab === 'paragraph' ? 'bg-white text-[#1A1C16] font-semibold shadow-sm' : 'text-[#5F6652]'}`}
          >
            {activeContent.title}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('keywords')}
            className={`px-2.5 sm:px-3.5 py-2 sm:py-1.5 rounded-xl text-[11px] sm:text-xs font-label truncate ${activeTab === 'keywords' ? 'bg-white text-[#1A1C16] font-semibold shadow-sm' : 'text-[#5F6652]'}`}
          >
            Keywords
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('pronunciations')}
            className={`px-2.5 sm:px-3.5 py-2 sm:py-1.5 rounded-xl text-[11px] sm:text-xs font-label truncate ${activeTab === 'pronunciations' ? 'bg-white text-[#1A1C16] font-semibold shadow-sm' : 'text-[#5F6652]'}`}
          >
            Pronunciations
          </button>
        </div>
      </div>

      {/* Consent */}
      <label className="rounded-2xl bg-white border border-[#E6E5DC] px-4 py-3 flex items-center gap-3 cursor-pointer">
        <input
          type="checkbox"
          checked={consentGiven}
          onChange={(e) => setConsentGiven(e.target.checked)}
          className="w-4 h-4 rounded border-[#76786B] text-[#243B10] focus:ring-[#243B10]"
        />
        <span className="font-body text-xs text-[#4B5042]">
          I consent to record my voice solely for personalizing my VAANI agricultural profile.
        </span>
      </label>

      {/* Reader Card */}
      {activeTab === 'paragraph' ? (
        <div className="rounded-3xl bg-white border border-[#E6E5DC] p-4 sm:p-6 flex flex-col gap-3.5 sm:gap-4 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="font-display text-sm sm:text-base font-semibold text-[#1A1C16]">{activeContent.title}</span>
            <span className="font-mono text-xs text-[#5F6652]">Part {currentPart + 1} / {enrollmentParts.length}</span>
          </div>
          <div className="p-4 sm:p-5 rounded-2xl bg-[#F7F6F0]">
            <p className="font-body text-base sm:text-lg text-[#1A1C16] leading-relaxed">{enrollmentParts[currentPart]}</p>
          </div>
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={() => setCurrentPart((p) => (p > 0 ? p - 1 : enrollmentParts.length - 1))}
              className="px-4 py-2 rounded-full bg-[#F4F3EB] text-xs font-label text-[#1A1C16] flex items-center gap-1"
            >
              <ChevronLeft size={15} /> Previous
            </button>
            <button
              type="button"
              onClick={() => setCurrentPart((p) => (p + 1) % enrollmentParts.length)}
              className="px-4 py-2 rounded-full bg-[#DDE7C3] text-xs font-label text-[#243B10] flex items-center gap-1 font-semibold"
            >
              Next <ChevronRight size={15} />
            </button>
          </div>
        </div>
      ) : activeTab === 'keywords' ? (
        <div className="rounded-3xl bg-white border border-[#E6E5DC] p-6 flex flex-wrap gap-2">
          {agriculturalKeywords.map((w, i) => (
            <span key={i} className="px-3.5 py-1.5 rounded-full bg-[#F7F6F0] border border-[#E6E5DC] font-body text-base text-[#1A1C16]">
              {w}
            </span>
          ))}
        </div>
      ) : (
        <div className="rounded-3xl bg-white border border-[#E6E5DC] p-6 flex flex-col gap-4 shadow-sm">
          <div>
            <h3 className="font-display text-base font-semibold text-[#1A1C16]">Teach VAANI Your Pronunciation</h3>
            <p className="font-body text-xs text-[#5F6652] mt-0.5">
              Type the word you mean (e.g. बटाटा, पुणे, लासलगाव) and record yourself saying it, or add a direct mapping below.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="text"
              value={targetWord}
              onChange={(e) => setTargetWord(e.target.value)}
              placeholder="Word I mean (e.g. बटाटा / पुणे)"
              className="px-3.5 py-2.5 rounded-xl bg-[#F7F6F0] border border-[#E6E5DC] font-body text-sm text-[#1A1C16] focus:outline-none focus:border-[#243B10]"
            />
            <div className="flex gap-2 min-w-0">
              <input
                type="text"
                value={heardWord}
                onChange={(e) => setHeardWord(e.target.value)}
                placeholder="Optional: how ASR hears it"
                className="min-w-0 flex-1 px-3.5 py-2.5 rounded-xl bg-[#F7F6F0] border border-[#E6E5DC] font-body text-sm text-[#1A1C16] focus:outline-none focus:border-[#243B10]"
              />
              <button
                type="button"
                onClick={handleAddManualPronunciation}
                disabled={!heardWord.trim() || !targetWord.trim() || isProcessing}
                className="px-4 py-2.5 rounded-xl bg-[#243B10] text-white text-xs font-label font-semibold flex items-center gap-1 disabled:opacity-40"
              >
                <Plus size={14} /> Add
              </button>
            </div>
          </div>

          {existingProfile?.dialect_markers && Object.keys(existingProfile.dialect_markers).length > 0 && (
            <div className="pt-2 border-t border-[#E6E5DC]">
              <p className="text-[11px] font-label uppercase tracking-wider text-[#5F6652] mb-2">
                Learned Personal Pronunciations ({Object.keys(existingProfile.dialect_markers).length})
              </p>
              <div className="flex flex-wrap gap-2">
                {Object.entries(existingProfile.dialect_markers).map(([src, tgt]) => (
                  <span key={src} className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#EFECE0] text-xs font-body text-[#1A1C16]">
                    <span className="text-[#5F6652]">{src}</span>
                    <span>→</span>
                    <span className="font-semibold text-[#243B10]">{tgt}</span>
                    <button
                      type="button"
                      onClick={() => handleRemovePronunciation(src)}
                      className="text-[#5F6652] hover:text-red-600 ml-0.5"
                      title="Remove rule"
                    >
                      <X size={12} />
                    </button>
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Recording Dock */}
      <div className="rounded-3xl bg-[#161812] text-white p-6 flex flex-col gap-4 shadow-xl">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <span className={`w-3 h-3 rounded-full ${isRecording ? 'bg-red-500 animate-pulse' : 'bg-[#B8CF88]'}`} />
            <span className="font-mono text-xl tabular-nums">{fmt(recordingSeconds)}</span>
            <span className="text-xs text-white/60">{statusMessage}</span>
          </div>
          {audioBlob && (
            <div className="flex items-center gap-2">
              <button type="button" onClick={handlePlayToggle} className="w-9 h-9 rounded-full bg-white text-[#161812] flex items-center justify-center">
                {isPlaying ? <Square size={14} /> : <Play size={16} className="ml-0.5" />}
              </button>
              <button type="button" onClick={handleRetake} className="w-9 h-9 rounded-full bg-white/15 text-white flex items-center justify-center">
                <RotateCcw size={15} />
              </button>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={isRecording ? stopRecording : startRecording}
          className={`w-full py-3.5 rounded-full font-label text-sm font-semibold flex items-center justify-center gap-2 transition-colors ${
            isRecording ? 'bg-red-600 text-white' : 'bg-[#B8CF88] text-[#161812] hover:bg-[#cbe09c]'
          }`}
        >
          {isRecording ? <Square size={17} /> : <Mic size={18} />}
          <span>{isRecording ? 'Stop Recording' : audioBlob ? 'Record Again' : 'Start Recording'}</span>
        </button>
      </div>

      {errorMessage && (
        <div className="p-3 rounded-2xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-center gap-2">
          <AlertCircle size={15} /> {errorMessage}
        </div>
      )}

      {successMessage && (
        <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-label flex items-center gap-2">
          <Sparkles size={15} /> {successMessage}
        </div>
      )}

      {(acousticReport || existingProfile) && (
        <div className="rounded-3xl bg-white border border-[#E6E5DC] p-6 flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <span className="font-display text-base font-semibold text-[#1A1C16] flex items-center gap-2">
              <Sparkles size={16} className="text-[#243B10]" /> Calibrated Acoustic Profile
            </span>
            <span className="text-xs font-mono px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800">Active</span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
            <div className="p-3 rounded-2xl bg-[#F7F6F0]">
              <p className="text-[11px] text-[#5F6652]">SNR Clarity</p>
              <p className="font-mono text-lg font-bold text-[#243B10]">{acousticReport?.snr_db || existingProfile?.snr_db} dB</p>
            </div>
            <div className="p-3 rounded-2xl bg-[#F7F6F0]">
              <p className="text-[11px] text-[#5F6652]">Pace</p>
              <p className="font-mono text-lg font-bold text-[#243B10]">{acousticReport?.speech_pace_wpm || existingProfile?.speech_pace_wpm} WPM</p>
            </div>
            <div className="p-3 rounded-2xl bg-[#F7F6F0]">
              <p className="text-[11px] text-[#5F6652]">TTS Speed</p>
              <p className="font-mono text-lg font-bold text-[#243B10]">{acousticReport?.tts_speed_factor || existingProfile?.tts_speed_factor}x</p>
            </div>
            <div className="p-3 rounded-2xl bg-[#F7F6F0]">
              <p className="text-[11px] text-[#5F6652]">Est. WER</p>
              <p className="font-mono text-lg font-bold text-[#243B10]">{((acousticReport?.estimated_wer || existingProfile?.estimated_wer || 0.065) * 100).toFixed(1)}%</p>
            </div>
          </div>
          {actualTranscript && (
            <div className="p-3 rounded-2xl bg-[#F7F6F0] text-xs font-body text-[#1A1C16]">
              <span className="font-semibold text-[#243B10]">Heard from your voice: </span>
              {actualTranscript}
            </div>
          )}
          {Object.keys(learnedMap).length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {Object.entries(learnedMap).map(([src, tgt]) => (
                <span key={src} className="px-2.5 py-1 rounded-full bg-[#DDE7C3] text-[11px] font-body text-[#243B10]">
                  Matched: {src} → {tgt}
                </span>
              ))}
            </div>
          )}
        </div>
      )}

      <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-3">
        {existingProfile && (
          <button type="button" onClick={handleDeleteProfile} className="w-full sm:w-auto justify-center px-4 py-2.5 rounded-full text-red-600 text-xs font-label flex items-center gap-1.5 hover:bg-red-50">
            <Trash2 size={14} /> Delete Voice Data
          </button>
        )}
        <div className="sm:ml-auto flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 w-full sm:w-auto">
          {audioBlob && (
            <button
              type="button"
              onClick={handleAnalyzeAndSave}
              disabled={isProcessing}
              className="w-full sm:w-auto px-7 py-3 rounded-full bg-[#243B10] text-white font-label text-sm font-semibold hover:bg-[#33450D] transition-colors disabled:opacity-50"
            >
              {isProcessing ? 'Calibrating...' : 'Calibrate & Save'}
            </button>
          )}
          <button
            type="button"
            onClick={onComplete}
            disabled={isProcessing}
            className="w-full sm:w-auto px-6 py-3 rounded-full bg-[#EFECE0] text-[#1A1C16] font-label text-sm font-semibold hover:bg-[#E6E5DC] transition-colors disabled:opacity-50"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
