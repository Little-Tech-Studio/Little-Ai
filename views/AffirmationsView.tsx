import React, { useState, useEffect, useMemo, useRef } from 'react';
import { AppView, ChatSession, User, MemoryEntry, AffirmationPackage } from '../types';
import { generatePersonalizedAffirmation } from '../services/geminiService';
import { memoryVault } from '../services/memoryService';

interface AffirmationsViewProps {
  onViewChange: (view: AppView) => void;
  activeSessionId: string | null;
  sessions: ChatSession[];
  user: User | null;
  memories?: MemoryEntry[];
  onPlaySound?: (type: 'click' | 'settings' | 'scroll' | 'outside') => void;
}

const THEMES = [
  { id: 'balance', label: 'Inner Balance', icon: 'fa-scale-balanced', color: 'from-violet-500/20 to-purple-500/20 text-purple-300 border-purple-500/30' },
  { id: 'confidence', label: 'Courage & Power', icon: 'fa-fire', color: 'from-amber-500/20 to-rose-500/20 text-amber-300 border-amber-500/30' },
  { id: 'calm', label: 'Anxiety Relief', icon: 'fa-water', color: 'from-sky-500/20 to-cyan-500/20 text-sky-300 border-sky-500/30' },
  { id: 'focus', label: 'Deep Focus & Work', icon: 'fa-bullseye', color: 'from-emerald-500/20 to-teal-500/20 text-emerald-300 border-emerald-500/30' },
  { id: 'gratitude', label: 'Gratitude & Joy', icon: 'fa-heart', color: 'from-pink-500/20 to-rose-500/20 text-pink-300 border-pink-500/30' },
  { id: 'resilience', label: 'Unshakable Resilience', icon: 'fa-shield-halved', color: 'from-indigo-500/20 to-blue-500/20 text-indigo-300 border-indigo-500/30' }
];

const LOCAL_FAVORITES_KEY = 'little_ai_favorite_affirmations';
const LOCAL_STREAK_KEY = 'little_ai_affirmation_streak';

export const AffirmationsView: React.FC<AffirmationsViewProps> = ({
  onViewChange,
  activeSessionId,
  sessions,
  user,
  memories = [],
  onPlaySound
}) => {
  // Theme & Language
  const [selectedTheme, setSelectedTheme] = useState('balance');
  const [selectedLanguage, setSelectedLanguage] = useState<'en' | 'ur_roman' | 'ur'>('en');

  // Affirmation Data
  const [currentAffirmation, setCurrentAffirmation] = useState<AffirmationPackage | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [favorites, setFavorites] = useState<AffirmationPackage[]>(() => {
    try {
      const saved = localStorage.getItem(LOCAL_FAVORITES_KEY);
      if (saved) return JSON.parse(saved);
    } catch {}
    return [];
  });

  // Active View Tab
  const [activeTab, setActiveTab] = useState<'today' | 'breathe' | 'favorites'>('today');

  // Audio TTS Read-Aloud
  const [isPlayingAudio, setIsPlayingAudio] = useState(false);
  const speechRef = useRef<SpeechSynthesisUtterance | null>(null);

  // Breathing Pacer State
  const [breathPhase, setBreathPhase] = useState<'Inhale' | 'Hold' | 'Exhale' | 'Rest'>('Inhale');
  const [breathSeconds, setBreathSeconds] = useState(4);
  const [isBreatheActive, setIsBreatheActive] = useState(false);

  // Copied Toast
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Calculate Streak
  const streak = useMemo(() => {
    try {
      const data = localStorage.getItem(LOCAL_STREAK_KEY);
      if (data) {
        const parsed = JSON.parse(data);
        const lastDate = new Date(parsed.lastVisit).toDateString();
        const today = new Date().toDateString();
        if (lastDate === today) return parsed.count;
        const yesterday = new Date(Date.now() - 86400000).toDateString();
        if (lastDate === yesterday) return parsed.count + 1;
      }
    } catch {}
    return 1;
  }, []);

  // Update streak on mount
  useEffect(() => {
    try {
      localStorage.setItem(LOCAL_STREAK_KEY, JSON.stringify({ count: streak, lastVisit: Date.now() }));
    } catch {}
  }, [streak]);

  // Derive Current Session Context
  const activeSession = useMemo(() => {
    if (activeSessionId) {
      return sessions.find(s => s.id === activeSessionId) || sessions[0] || null;
    }
    return sessions[0] || null;
  }, [activeSessionId, sessions]);

  const sessionContextString = useMemo(() => {
    if (!activeSession) return 'Starting a fresh day with clarity and positive energy.';
    const recentMessages = activeSession.messages.slice(-6);
    const contextLines = recentMessages.map(m => `${m.role === 'user' ? 'User' : 'Little AI'}: ${m.content.slice(0, 100)}`);
    return `Chat Title: "${activeSession.title || 'Conversation'}".\nRecent messages:\n${contextLines.join('\n')}`;
  }, [activeSession]);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 2500);
  };

  // Generate Personalized Affirmation
  const handleFetchAffirmation = async (themeOverride?: string, langOverride?: string) => {
    setIsLoading(true);
    onPlaySound?.('click');
    window.speechSynthesis?.cancel();
    setIsPlayingAudio(false);

    try {
      const vaultMemories = memoryVault.getMemories().map(m => m.content);
      const combinedMemories = Array.from(new Set([
        ...vaultMemories,
        ...memories.map(m => typeof m === 'string' ? m : m.content)
      ])).slice(-8);

      const res = await generatePersonalizedAffirmation({
        userName: user?.firstName || user?.name || 'Friend',
        sessionContext: sessionContextString,
        memories: combinedMemories,
        theme: themeOverride || selectedTheme,
        language: langOverride || selectedLanguage
      });

      const packaged: AffirmationPackage = {
        ...res,
        id: `aff_${Date.now()}`,
        timestamp: Date.now(),
        isFavorite: false
      };

      setCurrentAffirmation(packaged);
    } catch (err) {
      console.error('Failed to generate affirmation:', err);
      showToast('Could not reach Gemini service. Using soothing offline baseline.');
    } finally {
      setIsLoading(false);
    }
  };

  // Initial Load on mount
  useEffect(() => {
    handleFetchAffirmation();
    return () => {
      window.speechSynthesis?.cancel();
    };
  }, []);

  // Text-To-Speech Read-Aloud
  const handleToggleAudio = () => {
    if (!currentAffirmation?.affirmation) return;
    onPlaySound?.('click');

    if (isPlayingAudio) {
      window.speechSynthesis?.cancel();
      setIsPlayingAudio(false);
      return;
    }

    if (!('speechSynthesis' in window)) {
      showToast('Speech synthesis not supported in this browser.');
      return;
    }

    window.speechSynthesis.cancel();
    const textToSpeak = `${currentAffirmation.affirmation}. ${currentAffirmation.reflection}`;
    const utterance = new SpeechSynthesisUtterance(textToSpeak);
    utterance.rate = 0.92;
    utterance.pitch = 1.05;

    const voices = window.speechSynthesis.getVoices();
    const femaleVoice = voices.find(v => {
      const n = v.name.toLowerCase();
      return (n.includes('female') || n.includes('samantha') || n.includes('natural') || n.includes('zira') || n.includes('swara') || n.includes('google')) && !n.includes('male');
    }) || voices[0];
    if (femaleVoice) utterance.voice = femaleVoice;

    utterance.onend = () => setIsPlayingAudio(false);
    utterance.onerror = () => setIsPlayingAudio(false);

    speechRef.current = utterance;
    window.speechSynthesis.speak(utterance);
    setIsPlayingAudio(true);
  };

  // Copy to clipboard
  const handleCopy = () => {
    if (!currentAffirmation) return;
    onPlaySound?.('click');
    const text = `✨ Today's Affirmation:\n"${currentAffirmation.affirmation}"\n\n🌿 Reflection:\n${currentAffirmation.reflection}\n\n— Generated with Little AI v3.2`;
    navigator.clipboard?.writeText(text);
    showToast('Affirmation copied to clipboard!');
  };

  // Toggle Favorite
  const handleToggleFavorite = () => {
    if (!currentAffirmation) return;
    onPlaySound?.('click');
    const isNowFav = !currentAffirmation.isFavorite;
    const updated = { ...currentAffirmation, isFavorite: isNowFav };
    setCurrentAffirmation(updated);

    let nextFavs: AffirmationPackage[];
    if (isNowFav) {
      nextFavs = [updated, ...favorites.filter(f => f.affirmation !== updated.affirmation)];
      showToast('Saved to your Mindful Favorites!');
    } else {
      nextFavs = favorites.filter(f => f.affirmation !== updated.affirmation);
      showToast('Removed from favorites.');
    }
    setFavorites(nextFavs);
    try {
      localStorage.setItem(LOCAL_FAVORITES_KEY, JSON.stringify(nextFavs));
    } catch {}
  };

  // Interactive Breath Exercise Loop
  useEffect(() => {
    let timer: any;
    if (isBreatheActive) {
      timer = setInterval(() => {
        setBreathSeconds(prev => {
          if (prev > 1) return prev - 1;
          // Transition cycle: Inhale(4s) -> Hold(4s) -> Exhale(4s) -> Rest(2s)
          setBreathPhase(current => {
            if (current === 'Inhale') return 'Hold';
            if (current === 'Hold') return 'Exhale';
            if (current === 'Exhale') return 'Rest';
            return 'Inhale';
          });
          return 4;
        });
      }, 1000);
    } else {
      setBreathSeconds(4);
      setBreathPhase('Inhale');
    }
    return () => clearInterval(timer);
  }, [isBreatheActive]);

  return (
    <div className="min-h-full p-4 sm:p-6 lg:p-8 text-white relative custom-scrollbar pb-28">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed top-6 right-6 z-[200] px-4 py-2.5 rounded-2xl bg-black/85 border border-pink-500/40 text-white text-xs font-bold shadow-2xl backdrop-blur-xl animate-in fade-in slide-in-from-top-4 flex items-center space-x-2">
          <i className="fas fa-sparkles text-pink-400"></i>
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 mb-8 border-b border-white/10 pb-5">
        <div className="flex items-center space-x-3.5">
          <div className="w-12 h-12 rounded-2xl flex items-center justify-center text-xl shrink-0 border bg-[rgba(var(--accent-rgb),0.15)] border-[rgba(var(--accent-rgb),0.35)] text-[var(--accent)]">
            <i className="fas fa-sun animate-pulse"></i>
          </div>
          <div>
            <div className="flex items-center space-x-2.5">
              <h1 className="text-xl sm:text-2xl font-black tracking-tight text-white">
                Daily Affirmations & Mindful Sanctuary
              </h1>
              <span className="px-2.5 py-0.5 rounded-full bg-[rgba(var(--accent-rgb),0.12)] text-[var(--accent)] border border-[rgba(var(--accent-rgb),0.35)] text-[10px] font-mono font-bold whitespace-nowrap">
                Gemini Powered
              </span>
            </div>
            <p className="text-xs text-gray-400 mt-0.5">
              Personalized affirmations tuned to your active conversation context, mood & inner goals
            </p>
          </div>
        </div>

        {/* Right Action: Streak & Navigation */}
        <div className="flex items-center space-x-2.5">
          <div className="px-3 py-1.5 rounded-xl bg-white/5 border border-white/10 flex items-center space-x-2 text-xs font-bold">
            <span className="text-amber-400">🔥</span>
            <span>{streak} Day Streak</span>
          </div>

          <button
            onClick={() => { onPlaySound?.('click'); onViewChange(AppView.CHAT); }}
            className="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-xs font-bold text-gray-200 flex items-center space-x-1.5 transition-all cursor-pointer"
          >
            <i className="fas fa-arrow-left text-xs text-pink-400"></i>
            <span>Back to Chat</span>
          </button>
        </div>
      </div>

      {/* Session Context Banner */}
      <div className="mb-6 p-3.5 rounded-2xl bg-gradient-to-r from-pink-950/30 via-purple-950/20 to-black/40 border border-pink-500/20 flex flex-wrap items-center justify-between gap-3 backdrop-blur-xl">
        <div className="flex items-center space-x-2.5 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-pink-500/15 border border-pink-500/30 flex items-center justify-center text-pink-300 shrink-0">
            <i className="fas fa-bolt-lightning text-xs"></i>
          </div>
          <div className="min-w-0">
            <span className="text-[10px] uppercase font-bold text-pink-400 tracking-wider block">
              Context Synced From Active Chat
            </span>
            <p className="text-xs font-semibold text-gray-200 truncate">
              {activeSession ? `"${activeSession.title || 'Untitled Session'}"` : 'General Mindset & Day Start'}
            </p>
          </div>
        </div>

        <div className="flex items-center space-x-2">
          {/* Language Selector */}
          <div className="flex items-center bg-black/40 p-1 rounded-xl border border-white/10">
            <button
              onClick={() => { setSelectedLanguage('en'); handleFetchAffirmation(selectedTheme, 'en'); }}
              className={`px-2.5 py-1 text-[11px] font-bold rounded-lg transition-all cursor-pointer ${
                selectedLanguage === 'en' ? 'bg-pink-600 text-white shadow-sm' : 'text-gray-400 hover:text-white'
              }`}
            >
              English
            </button>
            <button
              onClick={() => { setSelectedLanguage('ur_roman'); handleFetchAffirmation(selectedTheme, 'ur_roman'); }}
              className={`px-2.5 py-1 text-[11px] font-bold rounded-lg transition-all cursor-pointer ${
                selectedLanguage === 'ur_roman' ? 'bg-pink-600 text-white shadow-sm' : 'text-gray-400 hover:text-white'
              }`}
            >
              Roman Urdu
            </button>
            <button
              onClick={() => { setSelectedLanguage('ur'); handleFetchAffirmation(selectedTheme, 'ur'); }}
              className={`px-2.5 py-1 text-[11px] font-bold rounded-lg transition-all cursor-pointer ${
                selectedLanguage === 'ur' ? 'bg-pink-600 text-white shadow-sm' : 'text-gray-400 hover:text-white'
              }`}
            >
              اردو
            </button>
          </div>

          <button
            onClick={() => handleFetchAffirmation()}
            disabled={isLoading}
            className="px-3.5 py-1.5 rounded-xl bg-pink-600/90 hover:bg-pink-500 text-white text-xs font-bold transition-all flex items-center space-x-1.5 shadow-lg shadow-pink-600/25 active:scale-95 disabled:opacity-50 cursor-pointer"
          >
            <i className={`fas fa-rotate text-xs ${isLoading ? 'fa-spin' : ''}`}></i>
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex space-x-2 mb-6 border-b border-white/10 pb-3">
        <button
          onClick={() => { onPlaySound?.('click'); setActiveTab('today'); }}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center space-x-2 cursor-pointer ${
            activeTab === 'today'
              ? 'bg-white/15 text-white border border-white/20 shadow-md'
              : 'text-gray-400 hover:text-white hover:bg-white/5'
          }`}
        >
          <i className="fas fa-sun text-pink-400 text-xs"></i>
          <span>Today's Affirmation</span>
        </button>

        <button
          onClick={() => { onPlaySound?.('click'); setActiveTab('breathe'); }}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center space-x-2 cursor-pointer ${
            activeTab === 'breathe'
              ? 'bg-white/15 text-white border border-white/20 shadow-md'
              : 'text-gray-400 hover:text-white hover:bg-white/5'
          }`}
        >
          <i className="fas fa-wind text-sky-400 text-xs"></i>
          <span>Guided Breath Pacer</span>
        </button>

        <button
          onClick={() => { onPlaySound?.('click'); setActiveTab('favorites'); }}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center space-x-2 cursor-pointer ${
            activeTab === 'favorites'
              ? 'bg-white/15 text-white border border-white/20 shadow-md'
              : 'text-gray-400 hover:text-white hover:bg-white/5'
          }`}
        >
          <i className="fas fa-bookmark text-amber-400 text-xs"></i>
          <span>Saved Favorites ({favorites.length})</span>
        </button>
      </div>

      {/* Theme Pill Carousel */}
      <div className="flex items-center space-x-2 overflow-x-auto pb-4 mb-6 custom-scrollbar">
        {THEMES.map(th => (
          <button
            key={th.id}
            onClick={() => {
              setSelectedTheme(th.id);
              handleFetchAffirmation(th.id);
            }}
            className={`px-3.5 py-1.5 rounded-xl border text-xs font-bold whitespace-nowrap transition-all flex items-center space-x-2 cursor-pointer ${
              selectedTheme === th.id
                ? 'bg-pink-600 text-white border-pink-400 shadow-[0_0_15px_rgba(236,72,153,0.35)] scale-105'
                : 'bg-white/5 border-white/10 text-gray-300 hover:bg-white/10 hover:text-white'
            }`}
          >
            <i className={`fas ${th.icon} text-[11px]`}></i>
            <span>{th.label}</span>
          </button>
        ))}
      </div>

      {/* Tab 1: Today's Affirmation */}
      {activeTab === 'today' && (
        <div className="space-y-6">
          {/* Main Celestial Card */}
          <div className="relative rounded-3xl p-6 sm:p-10 md:p-12 overflow-hidden border border-pink-500/30 bg-gradient-to-b from-purple-950/40 via-black/60 to-black/80 backdrop-blur-2xl shadow-[0_20px_60px_rgba(0,0,0,0.6)]">
            {/* Ambient Background Aura */}
            <div className="absolute -top-24 -right-24 w-80 h-80 bg-pink-500/15 rounded-full blur-[100px] pointer-events-none"></div>
            <div className="absolute -bottom-24 -left-24 w-80 h-80 bg-purple-500/15 rounded-full blur-[100px] pointer-events-none"></div>

            <div className="relative z-10 space-y-6">
              {/* Top Badges */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
                <div className="flex items-center space-x-2">
                  <span className="px-3 py-1 rounded-xl bg-pink-500/20 text-pink-300 border border-pink-500/30 text-xs font-bold uppercase tracking-wider flex items-center space-x-1.5">
                    <i className="fas fa-sparkles text-[11px]"></i>
                    <span>{currentAffirmation?.theme || 'Daily Inspiration'}</span>
                  </span>

                  {currentAffirmation?.energyVibe && (
                    <span className="px-2.5 py-1 rounded-xl bg-white/5 border border-white/10 text-xs text-gray-300 font-medium">
                      ✨ {currentAffirmation.energyVibe}
                    </span>
                  )}
                </div>

                <div className="text-[11px] font-mono text-gray-400">
                  {new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' })}
                </div>
              </div>

              {/* Affirmation Text Hero */}
              <div className="py-4 sm:py-6">
                {isLoading ? (
                  <div className="space-y-4 py-8 animate-pulse text-center">
                    <div className="h-8 bg-white/10 rounded-2xl w-3/4 mx-auto"></div>
                    <div className="h-6 bg-white/5 rounded-2xl w-1/2 mx-auto"></div>
                    <p className="text-xs text-pink-400 font-mono mt-4">
                      Tuning into your thoughts & weaving your daily affirmation...
                    </p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div className="relative">
                      <span className="text-4xl sm:text-6xl text-pink-500/30 font-serif leading-none absolute -top-6 -left-3 select-none">“</span>
                      <blockquote className="text-xl sm:text-2xl md:text-3xl font-extrabold tracking-tight text-white leading-relaxed pl-4 sm:pl-6 border-l-2 border-pink-500/40">
                        {currentAffirmation?.affirmation || 'I embrace this day with clarity, inner peace, and limitless potential.'}
                      </blockquote>
                    </div>

                    {currentAffirmation?.reflection && (
                      <div className="mt-4 p-4 rounded-2xl bg-white/5 border border-white/10 text-xs sm:text-sm text-gray-300 leading-relaxed font-normal">
                        <span className="font-bold text-pink-400 block mb-1">🌿 Mindful Reflection:</span>
                        {currentAffirmation.reflection}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Action Toolbar */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-white/10">
                <div className="flex items-center space-x-2">
                  {/* Listen Read-Aloud Button */}
                  <button
                    onClick={handleToggleAudio}
                    disabled={isLoading}
                    className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center space-x-2 cursor-pointer ${
                      isPlayingAudio
                        ? 'bg-rose-600 text-white shadow-lg shadow-rose-600/30 animate-pulse'
                        : 'bg-white/10 hover:bg-white/20 text-gray-200 border border-white/15'
                    }`}
                  >
                    <i className={`fas ${isPlayingAudio ? 'fa-volume-xmark' : 'fa-volume-high'} text-xs text-pink-400`}></i>
                    <span>{isPlayingAudio ? 'Pause Voice' : 'Listen with Little AI Voice'}</span>
                  </button>

                  {/* Copy Button */}
                  <button
                    onClick={handleCopy}
                    className="p-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-gray-200 border border-white/15 text-xs transition-all cursor-pointer"
                    title="Copy Affirmation"
                  >
                    <i className="fas fa-copy"></i>
                  </button>

                  {/* Favorite Button */}
                  <button
                    onClick={handleToggleFavorite}
                    className={`p-2.5 rounded-xl border text-xs transition-all cursor-pointer ${
                      currentAffirmation?.isFavorite
                        ? 'bg-pink-600 text-white border-pink-400 shadow-md'
                        : 'bg-white/10 hover:bg-white/20 text-gray-200 border-white/15'
                    }`}
                    title="Save to Favorites"
                  >
                    <i className={`${currentAffirmation?.isFavorite ? 'fas' : 'far'} fa-heart text-xs`}></i>
                  </button>
                </div>

                {/* Regenerate Button */}
                <button
                  onClick={() => handleFetchAffirmation()}
                  disabled={isLoading}
                  className="px-4 py-2 rounded-xl bg-gradient-to-r from-pink-600 to-purple-600 hover:from-pink-500 hover:to-purple-500 text-white text-xs font-bold shadow-lg shadow-pink-600/20 transition-all flex items-center space-x-2 cursor-pointer active:scale-95 disabled:opacity-50"
                >
                  <i className="fas fa-wand-magic-sparkles text-xs"></i>
                  <span>New Affirmation for this Moment</span>
                </button>
              </div>
            </div>
          </div>

          {/* Micro-Mantras Grid */}
          {currentAffirmation?.mantras && currentAffirmation.mantras.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {currentAffirmation.mantras.map((mantra, idx) => {
                const labels = ['🌅 Morning Anchor', '☀️ Midday Breather', '🌙 Evening Peace'];
                return (
                  <div key={idx} className="p-5 rounded-2xl bg-black/40 border border-white/10 backdrop-blur-xl space-y-2 hover:border-pink-500/30 transition-all">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-pink-400 block">
                      {labels[idx] || `Anchor #${idx + 1}`}
                    </span>
                    <p className="text-sm font-bold text-gray-100 leading-snug">
                      "{mantra}"
                    </p>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Tab 2: Guided Breath Pacer */}
      {activeTab === 'breathe' && (
        <div className="max-w-2xl mx-auto p-8 rounded-3xl bg-black/50 border border-sky-500/25 backdrop-blur-2xl text-center space-y-8 shadow-2xl">
          <div className="space-y-2">
            <span className="px-3 py-1 rounded-xl bg-sky-500/20 text-sky-300 border border-sky-500/30 text-xs font-bold uppercase tracking-wider">
              {currentAffirmation?.breathExercise?.name || 'Box Breathing Rhythm'}
            </span>
            <h2 className="text-2xl font-black text-white">Reset Your Nervous System</h2>
            <p className="text-xs text-gray-400 max-w-md mx-auto">
              {currentAffirmation?.breathExercise?.purpose || 'Synchronize with the pulsating ring. Inhale courage, exhale doubt.'}
            </p>
          </div>

          {/* Circular Breathing Visualizer */}
          <div className="relative w-56 h-56 mx-auto flex items-center justify-center">
            {/* Outer Pulsing Rings */}
            <div
              className={`absolute inset-0 rounded-full border border-sky-400/40 transition-all duration-1000 ${
                isBreatheActive && breathPhase === 'Inhale'
                  ? 'scale-110 opacity-100 shadow-[0_0_50px_rgba(56,189,248,0.4)]'
                  : isBreatheActive && breathPhase === 'Exhale'
                  ? 'scale-90 opacity-40'
                  : 'scale-100 opacity-60'
              }`}
            ></div>

            {/* Inner Glow Orb */}
            <div
              className={`w-40 h-40 rounded-full bg-gradient-to-tr from-sky-600/30 via-indigo-600/20 to-pink-500/20 border border-sky-400/30 flex flex-col items-center justify-center transition-all duration-700 ${
                isBreatheActive && breathPhase === 'Inhale' ? 'scale-105' : 'scale-95'
              }`}
            >
              <span className="text-xs uppercase font-extrabold tracking-widest text-sky-300">
                {isBreatheActive ? breathPhase : 'Ready'}
              </span>
              <span className="text-3xl font-black text-white my-1">
                {isBreatheActive ? breathSeconds : '4'}
              </span>
              <span className="text-[10px] text-gray-400">Seconds</span>
            </div>
          </div>

          {/* Control Button */}
          <div className="pt-2">
            <button
              onClick={() => {
                onPlaySound?.('click');
                setIsBreatheActive(!isBreatheActive);
              }}
              className={`px-6 py-3 rounded-2xl text-xs font-extrabold transition-all cursor-pointer shadow-lg active:scale-95 ${
                isBreatheActive
                  ? 'bg-rose-600 text-white shadow-rose-600/30'
                  : 'bg-gradient-to-r from-sky-500 to-indigo-600 text-white shadow-sky-500/30 hover:scale-105'
              }`}
            >
              <i className={`fas ${isBreatheActive ? 'fa-pause' : 'fa-play'} mr-2`}></i>
              <span>{isBreatheActive ? 'Stop Exercise' : 'Begin 1-Minute Breath Flow'}</span>
            </button>
          </div>
        </div>
      )}

      {/* Tab 3: Saved Favorites */}
      {activeTab === 'favorites' && (
        <div className="space-y-4">
          {favorites.length === 0 ? (
            <div className="p-12 text-center rounded-3xl bg-black/40 border border-white/10 backdrop-blur-xl space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center mx-auto text-pink-400 text-xl">
                <i className="far fa-heart"></i>
              </div>
              <h3 className="text-sm font-bold text-white">No Saved Affirmations Yet</h3>
              <p className="text-xs text-gray-400 max-w-sm mx-auto">
                When you find an affirmation that speaks deeply to you, tap the heart icon to save it here.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {favorites.map((fav, i) => (
                <div key={i} className="p-6 rounded-2xl bg-black/40 border border-white/10 backdrop-blur-xl space-y-3 relative group hover:border-pink-500/40 transition-all">
                  <div className="flex items-center justify-between text-[11px] text-gray-400">
                    <span className="font-bold text-pink-400 uppercase tracking-wider">{fav.theme}</span>
                    <span>{new Date(fav.timestamp || Date.now()).toLocaleDateString()}</span>
                  </div>
                  <blockquote className="text-sm sm:text-base font-bold text-white leading-relaxed">
                    "{fav.affirmation}"
                  </blockquote>
                  <p className="text-xs text-gray-300 leading-normal">{fav.reflection}</p>

                  <div className="flex items-center justify-end space-x-2 pt-2 border-t border-white/5">
                    <button
                      onClick={() => {
                        navigator.clipboard?.writeText(fav.affirmation);
                        showToast('Affirmation copied!');
                      }}
                      className="px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-gray-300 text-[11px] font-bold"
                    >
                      <i className="fas fa-copy mr-1 text-pink-400"></i> Copy
                    </button>
                    <button
                      onClick={() => {
                        const filtered = favorites.filter(f => f.affirmation !== fav.affirmation);
                        setFavorites(filtered);
                        try { localStorage.setItem(LOCAL_FAVORITES_KEY, JSON.stringify(filtered)); } catch {}
                        showToast('Removed from favorites.');
                      }}
                      className="px-2.5 py-1 rounded-lg bg-white/5 hover:bg-rose-500/20 text-rose-300 text-[11px] font-bold"
                    >
                      <i className="fas fa-trash mr-1"></i> Remove
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
