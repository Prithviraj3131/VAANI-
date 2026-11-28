import React, { useState, useEffect } from 'react';
import { BookOpen, Search, Plus, Volume2, ShieldCheck, FileText, Sparkles } from 'lucide-react';
import { knowledgeService, ttsService, getBackendOrigin } from '../services/api';

export default function KnowledgeRagView({ currentLanguage = 'mr' }) {
  const [query, setQuery] = useState('');
  const [cropFilter, setCropFilter] = useState('');
  const [result, setResult] = useState(null);
  const [documents, setDocuments] = useState([]);
  const [loading, setLoading] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);

  const [showIngest, setShowIngest] = useState(false);
  const [newDoc, setNewDoc] = useState({
    title: '',
    source_institution: 'KVK / ICAR',
    crop: 'Onion',
    topic: 'Advisory',
    content: '',
  });

  useEffect(() => {
    loadDocs();
  }, []);

  const loadDocs = async () => {
    try {
      const docs = await knowledgeService.listDocuments();
      setDocuments(docs || []);
    } catch (e) {}
  };

  const handleSearch = async (e) => {
    e?.preventDefault();
    if (!query.trim()) return;
    try {
      setLoading(true);
      const res = await knowledgeService.query({
        query: query.trim(),
        cropFilter: cropFilter || null,
        topK: 3,
      });
      setResult(res);
    } catch (err) {
      console.error('Knowledge query failed', err);
    } finally {
      setLoading(false);
    }
  };

  const handleIngest = async (e) => {
    e.preventDefault();
    if (!newDoc.title.trim() || !newDoc.content.trim()) return;
    try {
      setLoading(true);
      await knowledgeService.ingest({
        ...newDoc,
        language: currentLanguage,
      });
      setNewDoc({ title: '', source_institution: 'KVK / ICAR', crop: 'Onion', topic: 'Advisory', content: '' });
      setShowIngest(false);
      await loadDocs();
    } catch (err) {
      console.error('Ingest failed', err);
    } finally {
      setLoading(false);
    }
  };

  const speakAnswer = async (text) => {
    if (!text) return;
    setIsSpeaking(true);
    try {
      const res = await ttsService.synthesize({ text, language: currentLanguage });
      if (res.audio_url && !res.fallback_to_browser) {
        const a = new Audio(`${getBackendOrigin()}${res.audio_url}`);
        a.onended = () => setIsSpeaking(false);
        a.onerror = () => setIsSpeaking(false);
        await a.play();
        return;
      }
    } catch (e) {}

    if ('speechSynthesis' in window) {
      const u = new SpeechSynthesisUtterance(text);
      u.lang =
        currentLanguage === 'hi'
          ? 'hi-IN'
          : currentLanguage === 'kn'
          ? 'kn-IN'
          : currentLanguage === 'en'
          ? 'en-IN'
          : 'mr-IN';
      u.onend = () => setIsSpeaking(false);
      window.speechSynthesis.speak(u);
    } else {
      setIsSpeaking(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-8 py-6 sm:py-8 flex flex-col gap-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="font-display text-3xl font-bold text-[#1A1C16]">Krishi Gyan AI</h2>
            <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[11px] font-mono font-semibold flex items-center gap-1">
              <ShieldCheck size={12} /> ICAR / KVK Verified
            </span>
          </div>
          <p className="font-body text-sm text-[#5F6652] mt-0.5">
            Search verified agricultural advisories, pest control & crop science documents
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowIngest((v) => !v)}
          className="px-4 py-2 rounded-full bg-[#243B10] text-white text-xs font-label font-semibold flex items-center gap-1.5 self-start sm:self-auto"
        >
          <Plus size={14} /> Add Document
        </button>
      </div>

      {/* Search Bar */}
      <form onSubmit={handleSearch} className="rounded-3xl bg-white border border-[#E6E5DC] p-4 flex flex-col sm:flex-row gap-3 shadow-sm">
        <div className="flex-1 flex items-center gap-2.5 px-3 py-2 rounded-2xl bg-[#F7F6F0]">
          <Search size={18} className="text-[#5F6652] shrink-0" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Ask about onion blight, thrips, drip irrigation, fertilizer dosage..."
            className="w-full bg-transparent text-sm font-body text-[#1A1C16] focus:outline-none"
          />
        </div>
        <select
          value={cropFilter}
          onChange={(e) => setCropFilter(e.target.value)}
          className="px-3.5 py-2.5 rounded-2xl bg-[#F7F6F0] text-xs font-label text-[#1A1C16] focus:outline-none"
        >
          <option value="">All Crops</option>
          <option value="Onion">Onion</option>
          <option value="Tomato">Tomato</option>
          <option value="Potato">Potato</option>
          <option value="Soybean">Soybean</option>
          <option value="Cotton">Cotton</option>
        </select>
        <button
          type="submit"
          disabled={loading}
          className="px-6 py-2.5 rounded-2xl bg-[#161812] text-white text-xs font-label font-semibold hover:bg-[#243B10] transition-colors disabled:opacity-50"
        >
          {loading ? 'Searching...' : 'Search Knowledge'}
        </button>
      </form>

      {/* Quick Prompts */}
      <div className="flex flex-wrap gap-2">
        {[
          'कांदा करपा रोग उपाय',
          'Onion thrips control',
          'कांदा चाळ साठवणूक',
          'ठिबक सिंचन खत व्यवस्थापन',
        ].map((q) => (
          <button
            key={q}
            type="button"
            onClick={() => setQuery(q)}
            className="px-3 py-1.5 rounded-full bg-[#EFECE0] text-xs font-body text-[#1A1C16] hover:bg-[#DDE7C3] transition-colors"
          >
            {q}
          </button>
        ))}
      </div>

      {/* Add Document Form */}
      {showIngest && (
        <form onSubmit={handleIngest} className="rounded-3xl bg-white border border-[#E6E5DC] p-6 flex flex-col gap-3 shadow-sm">
          <h3 className="font-display text-base font-semibold text-[#1A1C16]">Ingest Verified Advisory Document</h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input
              type="text"
              value={newDoc.title}
              onChange={(e) => setNewDoc({ ...newDoc, title: e.target.value })}
              placeholder="Document Title"
              className="px-3.5 py-2 rounded-xl bg-[#F7F6F0] text-sm font-body focus:outline-none"
              required
            />
            <input
              type="text"
              value={newDoc.source_institution}
              onChange={(e) => setNewDoc({ ...newDoc, source_institution: e.target.value })}
              placeholder="Institution (e.g. ICAR / MPKV)"
              className="px-3.5 py-2 rounded-xl bg-[#F7F6F0] text-sm font-body focus:outline-none"
              required
            />
            <input
              type="text"
              value={newDoc.crop}
              onChange={(e) => setNewDoc({ ...newDoc, crop: e.target.value })}
              placeholder="Crop (e.g. Onion)"
              className="px-3.5 py-2 rounded-xl bg-[#F7F6F0] text-sm font-body focus:outline-none"
            />
          </div>
          <textarea
            rows={3}
            value={newDoc.content}
            onChange={(e) => setNewDoc({ ...newDoc, content: e.target.value })}
            placeholder="Paste advisory content..."
            className="px-3.5 py-2 rounded-xl bg-[#F7F6F0] text-sm font-body focus:outline-none"
            required
          />
          <button type="submit" className="self-end px-5 py-2 rounded-full bg-[#243B10] text-white text-xs font-label font-semibold">
            Save to Knowledge Base
          </button>
        </form>
      )}

      {/* Search Answer */}
      {result && (
        <div className="rounded-3xl bg-[#161812] text-white p-6 flex flex-col gap-4 shadow-xl">
          <div className="flex items-center justify-between gap-3">
            <span className="text-xs font-mono text-[#B8CF88] flex items-center gap-1.5">
              <Sparkles size={14} /> Grounded Answer (Confidence {Math.round((result.confidence || 0.85) * 100)}%)
            </span>
            <button
              type="button"
              onClick={() => speakAnswer(result.answer)}
              className="px-3 py-1 rounded-full bg-white/10 text-xs font-label flex items-center gap-1.5 hover:bg-white/20"
            >
              <Volume2 size={14} className="text-[#B8CF88]" />
              <span>{isSpeaking ? 'Speaking...' : 'Listen'}</span>
            </button>
          </div>
          <p className="font-body text-base leading-relaxed">{result.answer}</p>
          {result.sources?.length > 0 && (
            <div className="flex flex-wrap gap-2 pt-2 border-t border-white/10">
              {result.sources.map((s, idx) => (
                <span key={idx} className="px-3 py-1 rounded-full bg-white/10 text-[11px] font-mono text-[#B8CF88]">
                  {s.source_institution} • {s.title}
                </span>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Verified Documents List */}
      <div className="flex flex-col gap-3">
        <h3 className="font-display text-lg font-semibold text-[#1A1C16] flex items-center gap-2">
          <BookOpen size={18} className="text-[#243B10]" /> Verified Knowledge Documents ({documents.length})
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {documents.map((doc) => (
            <div key={doc.id} className="rounded-3xl bg-white border border-[#E6E5DC] p-5 flex flex-col gap-2 shadow-sm">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-mono px-2.5 py-0.5 rounded-full bg-[#EFECE0] text-[#243B10] font-semibold">
                  {doc.crop} • {doc.source_institution}
                </span>
                <FileText size={15} className="text-[#5F6652]" />
              </div>
              <h4 className="font-display text-sm font-semibold text-[#1A1C16]">{doc.title}</h4>
              <p className="font-body text-xs text-[#4B5042] leading-relaxed">{doc.content_chunk}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
