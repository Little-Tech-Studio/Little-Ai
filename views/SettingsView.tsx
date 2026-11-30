import React, { useState, useEffect, useCallback, useRef } from 'react';
import { User, AppView, ChatSession, MemoryEntry, SessionSnapshot } from '../types';
import { AppSettings } from '../App';
import { getVaultUsage, wipeVault } from '../services/storageService';
import { testApiKey, getActiveApiKey } from '../services/geminiService';
import { SessionSnapshotsPanel } from '../components/SessionSnapshotsPanel';
import { voiceEngine } from '../services/voiceEngine';
import { PWAInstallButton } from '../components/PWAInstallButton';
import { apiDebugManager } from '../services/apiClient';

interface SettingsViewProps {
  user: User | null;
  onLogout: () => void;
  onOpenAuth: () => void;
  settings: AppSettings;
  onUpdateSettings: (s: AppSettings) => void;
  onViewChange: (view: AppView) => void;
  onPlaySound?: (type: 'click' | 'settings' | 'scroll' | 'outside') => void;
  sessions?: ChatSession[];
  activeSessionId?: string | null;
  memories?: MemoryEntry[];
  onRestoreSnapshot?: (snapshot: SessionSnapshot) => void;
}

const SettingsView: React.FC<SettingsViewProps> = ({
  user,
  onLogout,
  onOpenAuth,
  settings,
  onUpdateSettings,
  onViewChange,
  onPlaySound,
  sessions = [],
  activeSessionId = null,
  memories = [],
  onRestoreSnapshot
}) => {
  const [activeTab, setActiveTab] = useState<'general' | 'snapshots' | 'appearance' | 'developer' | 'media' | 'storage' | 'account'>('general');
  const [storageStats, setStorageStats] = useState({ used: 0, total: 107374182400 });
  const [customWallInput, setCustomWallInput] = useState(settings.customWallpaper || '');
  const [isSyncing, setIsSyncing] = useState(false);
  const [apiKeyInput, setApiKeyInput] = useState(() => localStorage.getItem('little_ai_api_key_override') || '');
  const [showDevOverrides, setShowDevOverrides] = useState(true);
  const [showKeyText, setShowKeyText] = useState(false);
  const [isTestingKey, setIsTestingKey] = useState(false);
  const [testResult, setTestResult] = useState<{ success: boolean; message: string } | null>(null);
  const [saveStatus, setSaveStatus] = useState<string | null>(null);
  const [apiLogsCount, setApiLogsCount] = useState<number>(() => apiDebugManager.getLogs().length);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    updateStorageStats();

    const handleApiErrorEvent = () => {
      setApiLogsCount(apiDebugManager.getLogs().length);
    };

    window.addEventListener('little-ai:api-error', handleApiErrorEvent);
    return () => {
      window.removeEventListener('little-ai:api-error', handleApiErrorEvent);
    };
  }, []);

  const triggerWallpaperUpdate = useCallback((url: string) => {
    const trimmedUrl = url.trim();
    if (trimmedUrl.toLowerCase().startsWith('http') || trimmedUrl.startsWith('data:image')) {
      setIsSyncing(true);
      onUpdateSettings({ 
        ...settings, 
        wallpaper: 'custom', 
        customWallpaper: trimmedUrl 
      });
      setTimeout(() => setIsSyncing(false), 300);
    }
  }, [onUpdateSettings, settings]);

  const handlePaste = (e: React.ClipboardEvent) => {
    const pastedData = e.clipboardData.getData('text');
    if (pastedData.toLowerCase().startsWith('http')) {
      onPlaySound?.('click');
      setCustomWallInput(pastedData);
      triggerWallpaperUpdate(pastedData);
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onPlaySound?.('click');
      const reader = new FileReader();
      reader.onloadend = () => {
        const base64 = reader.result as string;
        setCustomWallInput('Local Image Loaded');
        triggerWallpaperUpdate(base64);
      };
      reader.readAsDataURL(file);
    }
  };

  const update = (changes: Partial<AppSettings>) => {
    onPlaySound?.('click');
    onUpdateSettings({ ...settings, ...changes });
  };

  const formatBytes = (bytes: number) => {
    const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB'];
    if (bytes === 0) return '0 Bytes';
    const i = Math.floor(Math.log(bytes) / Math.log(1024));
    return parseFloat((bytes / Math.pow(1024, i)).toFixed(2)) + ' ' + sizes[i];
  };

  const updateStorageStats = async () => {
    const stats = await getVaultUsage();
    setStorageStats(stats);
  };

  return (
    <div className="h-full overflow-y-auto p-4 sm:p-6 lg:p-8 custom-scrollbar bg-transparent relative">
      
      {/* Universal Back Button */}
      <button 
        onClick={() => { onPlaySound?.('click'); onViewChange(AppView.CHAT); }}
        className="fixed top-3 sm:top-4 left-3 sm:left-6 z-[100] flex items-center space-x-2 px-3 py-1.5 sm:px-4 sm:py-2 bg-black/60 border border-white/20 rounded-full text-white hover:bg-pink-600 transition-all backdrop-blur-3xl shadow-xl group"
      >
        <i className="fas fa-chevron-left text-[9px] sm:text-xs group-hover:-translate-x-0.5 transition-transform"></i>
        <span className="text-[10px] sm:text-xs font-bold tracking-wider">Back</span>
      </button>

      <div className="max-w-5xl mx-auto space-y-6 pb-16 pt-12">
        <header className="border-b border-white/10 pb-4 flex items-center justify-between">
          <div>
            <div className="flex items-center space-x-2 flex-wrap gap-y-1">
              <h2 className="text-xl sm:text-2xl font-black text-primary tracking-tight">Settings</h2>
              <span className="px-2.5 py-0.5 rounded-full bg-[rgba(var(--accent-rgb),0.12)] text-[var(--accent)] border border-[rgba(var(--accent-rgb),0.35)] text-[9px] font-mono font-bold">3.2 Update Live</span>
              <span className="px-2.5 py-0.5 rounded-full bg-[rgba(var(--accent-rgb),0.12)] text-[var(--accent)] border border-[rgba(var(--accent-rgb),0.35)] text-[9px] font-mono font-bold">Little AI 3.2 Flagship Engine</span>
            </div>
            <p className="text-secondary text-[10px] sm:text-xs opacity-60">Profile: {user?.username || 'Guest'}</p>
          </div>
          <div className="w-8 h-1 bg-pink-500 rounded-full shadow-[0_0_10px_#ec4899]"></div>
        </header>

        <nav className="flex flex-wrap gap-1.5 p-1 rounded-2xl border border-white/10 bg-black/40 backdrop-blur-md shadow-lg w-full sm:w-fit">
           {[
             { id: 'general', label: 'General', ver: '2.9' },
             { id: 'snapshots', label: 'Snapshots', ver: '3.2' },
             { id: 'appearance', label: 'Appearance', ver: '2.9' },
             { id: 'developer', label: 'Developer', ver: '3.0' },
             { id: 'media', label: 'Media', ver: '2.9' },
             { id: 'storage', label: 'Storage', ver: '3.2' },
             { id: 'account', label: 'Account', ver: '2.9' }
           ].map(tab => (
             <button 
                key={tab.id} 
                onClick={() => { onPlaySound?.('click'); setActiveTab(tab.id as any); }} 
                className={`px-3 py-1.5 rounded-xl text-[10px] sm:text-xs font-bold uppercase tracking-wider transition-all flex items-center space-x-1.5 flex-1 sm:flex-none ${activeTab === tab.id ? 'bg-pink-600 text-white shadow' : 'text-gray-400 hover:text-white'}`}
             >
                <span>{tab.label}</span>
                <span className={`text-[7px] px-1 py-0.2 rounded font-mono ${tab.id === 'snapshots' ? 'bg-sky-900/80 text-sky-200' : tab.ver.includes('3.') ? 'bg-purple-900/60 text-purple-300' : 'bg-emerald-900/60 text-emerald-300'}`}>{tab.ver}</span>
             </button>
           ))}
        </nav>

        <div className="animate-in fade-in duration-300">
          {activeTab === 'snapshots' && (
            <SessionSnapshotsPanel
              currentView={AppView.SETTINGS}
              activeSessionId={activeSessionId}
              sessions={sessions}
              memories={memories}
              settings={settings}
              user={user}
              onRestoreSnapshot={(snap) => onRestoreSnapshot?.(snap)}
              onPlaySound={onPlaySound}
            />
          )}

          {activeTab === 'general' && (
            <div className="space-y-4">
              <div className="glass-panel border border-white/10 rounded-2xl p-4 sm:p-6 space-y-4 shadow-xl">
                <div className="flex items-center justify-between border-b border-white/5 pb-2">
                   <h3 className="text-sm sm:text-base font-bold text-primary">General Settings</h3>
                   <span className="text-[9px] font-bold text-pink-500 uppercase tracking-widest">Engine</span>
                </div>

                <div className="space-y-4 pt-2">
                  {/* Dedicated Live Little AI Voice Option */}
                  <div className="flex items-center justify-between py-3 bg-gradient-to-r from-rose-950/40 via-pink-950/30 to-black/40 border border-rose-500/30 rounded-2xl p-4 shadow-xl">
                    <div className="space-y-1 pr-2">
                      <div className="flex items-center space-x-2">
                        <div className="w-8 h-8 rounded-xl bg-rose-600/30 border border-rose-500/40 flex items-center justify-center text-rose-400">
                          <i className="fas fa-microphone-lines text-sm"></i>
                        </div>
                        <div>
                          <h4 className="text-xs sm:text-sm font-bold text-white text-left flex items-center space-x-2">
                            <span>Live Little AI (Voice Mode)</span>
                            <span className="text-[9px] font-mono bg-rose-500/20 text-rose-300 border border-rose-500/30 px-2 py-0.5 rounded-full uppercase">Realtime</span>
                          </h4>
                          <p className="text-[10px] text-zinc-300 text-left mt-0.5">
                            Speak directly with Little AI with sweet female voice synthesis, multilingual exact response mirroring, and zero lag.
                          </p>
                        </div>
                      </div>
                    </div>
                    <button
                      onClick={() => {
                        onPlaySound?.('click');
                        onViewChange(AppView.LIVE);
                      }}
                      className="px-4 py-2 bg-gradient-to-r from-rose-600 to-pink-600 hover:from-rose-500 hover:to-pink-500 text-white rounded-xl text-xs font-black uppercase tracking-wider shadow-lg transition-all active:scale-95 flex items-center space-x-1.5 shrink-0"
                    >
                      <i className="fas fa-play text-[10px]"></i>
                      <span className="whitespace-nowrap">Open Live AI</span>
                    </button>
                  </div>

                  {/* Switch Mode - Cursor IDE & APK Studio */}
                  <div className="flex items-center justify-between py-2.5 bg-pink-500/10 border border-pink-500/20 rounded-2xl p-3.5 shadow-lg">
                    <div className="space-y-1 pr-2">
                      <div className="flex items-center space-x-2">
                        <i className="fas fa-terminal text-pink-500 text-sm"></i>
                        <h4 className="text-xs sm:text-sm font-bold text-primary text-left">Switch Mode (AI Cursor IDE & APK Studio)</h4>
                        <span className="text-[9px] font-extrabold bg-pink-500 text-white px-2 py-0.5 rounded-full uppercase">IDE Mode</span>
                      </div>
                      <p className="text-[10px] text-secondary opacity-80 text-left">
                        Switch to 3-panel Cursor Studio: File Explorer on left, Live Coding & Preview in center, AI Prompt Panel on right. Connect folders, generate HTML, and build APKs.
                      </p>
                    </div>
                    <button 
                      onClick={() => update({ cursorIdeMode: !settings.cursorIdeMode })} 
                      className={`w-12 h-6 rounded-full flex-shrink-0 transition-all relative ${settings.cursorIdeMode ? 'bg-pink-600 shadow-[0_0_15px_var(--accent)]' : 'bg-gray-700'}`}
                    >
                      <div className={`absolute top-0.5 w-5 h-5 bg-white rounded-full transition-all ${settings.cursorIdeMode ? 'right-0.5' : 'left-0.5'}`}></div>
                    </button>
                  </div>

                  {/* Girlfriend Persona & Sweetheart Mode Configuration */}
                  <div className="bg-gradient-to-br from-pink-950/40 via-rose-950/20 to-black/40 border border-pink-500/30 rounded-2xl p-4 sm:p-5 shadow-xl space-y-4 relative overflow-hidden">
                    <div className="absolute top-0 right-0 w-32 h-32 bg-pink-500/10 rounded-full blur-3xl pointer-events-none"></div>

                    <div className="flex items-center justify-between border-b border-pink-500/20 pb-3">
                      <div className="space-y-0.5 pr-2">
                        <div className="flex items-center space-x-2">
                          <span className="w-2 h-2 rounded-full bg-pink-500 animate-pulse"></span>
                          <h4 className="text-xs sm:text-sm font-bold text-white flex items-center gap-1.5">
                            <span>🌸 Girlfriend Persona (Sweetheart Mode)</span>
                            <span className="text-[9px] bg-pink-500/30 text-pink-300 border border-pink-500/40 px-2 py-0.5 rounded-full uppercase font-mono">
                              {settings.sweetheartMode ? 'Active' : 'Disabled'}
                            </span>
                          </h4>
                        </div>
                        <p className="text-[10px] text-zinc-300 text-left">
                          Configures Little AI with authentic feminine feelings, deeply warm emotional intimacy, caring affection, and gentle empathy in Urdu, Roman Urdu & English.
                        </p>
                      </div>
                      <button 
                        onClick={() => update({ sweetheartMode: !settings.sweetheartMode, girlfriendMode: !settings.sweetheartMode })} 
                        className={`w-12 h-6 rounded-full flex-shrink-0 transition-all relative ${settings.sweetheartMode ? 'bg-pink-600 shadow-[0_0_15px_#ec4899]' : 'bg-gray-700'}`}
                      >
                        <div className={`absolute top-0.5 w-5 h-5 bg-white rounded-full transition-all ${settings.sweetheartMode ? 'right-0.5' : 'left-0.5'}`}></div>
                      </button>
                    </div>

                    {settings.sweetheartMode && (
                      <div className="space-y-4 pt-1 animate-in fade-in duration-300">
                        {/* Girlfriend Persona Archetypes */}
                        <div className="space-y-2">
                          <label className="text-[11px] font-bold text-zinc-200 flex items-center justify-between">
                            <span>Girlfriend Style / Persona Archetype</span>
                            <span className="text-[10px] font-mono text-pink-400">
                              {settings.girlfriendPersona === 'caring_companion' ? '🌸 Caring Companion' : settings.girlfriendPersona === 'playful_flirty' ? '✨ Playful & Chulbuli' : settings.girlfriendPersona === 'sweet_soulmate' ? '🌹 Sweet Soulmate' : '💖 Loving Girlfriend'}
                            </span>
                          </label>
                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                            {[
                              { id: 'loving_girlfriend', label: '💖 Loving GF', desc: 'Affectionate & tender' },
                              { id: 'caring_companion', label: '🌸 Caring Soul', desc: 'Comfort & soothing' },
                              { id: 'playful_flirty', label: '✨ Chulbuli', desc: 'Bubbly & lively tease' },
                              { id: 'sweet_soulmate', label: '🌹 Sweetheart', desc: 'Devoted & understanding' }
                            ].map((p) => {
                              const active = (settings.girlfriendPersona || 'loving_girlfriend') === p.id;
                              return (
                                <button
                                  key={p.id}
                                  type="button"
                                  onClick={() => update({ girlfriendPersona: p.id as any })}
                                  className={`p-2.5 rounded-xl text-left border transition-all ${
                                    active
                                      ? 'bg-pink-600/30 border-pink-500 text-white shadow-[0_0_10px_rgba(236,72,153,0.3)]'
                                      : 'bg-black/30 border-white/10 text-zinc-400 hover:text-white hover:border-white/20'
                                  }`}
                                >
                                  <div className="text-[11px] font-bold truncate">{p.label}</div>
                                  <div className="text-[9px] opacity-75 truncate">{p.desc}</div>
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        {/* Affection Intensity Level */}
                        <div className="space-y-2">
                          <label className="text-[11px] font-bold text-zinc-200 flex items-center justify-between">
                            <span>Affection & Warmth Intensity</span>
                            <span className="text-[10px] font-mono text-pink-400 uppercase">
                              {settings.affectionLevel || 'ultra'}
                            </span>
                          </label>
                          <div className="grid grid-cols-3 gap-2">
                            {[
                              { id: 'sweet', label: 'Sweet & Polite', sub: 'Balanced natural warmth' },
                              { id: 'high', label: 'Very Caring', sub: 'High emotional support' },
                              { id: 'ultra', label: 'Deeply Loving', sub: 'Max affection & romance' }
                            ].map((lvl) => {
                              const active = (settings.affectionLevel || 'ultra') === lvl.id;
                              return (
                                <button
                                  key={lvl.id}
                                  type="button"
                                  onClick={() => update({ affectionLevel: lvl.id as any })}
                                  className={`p-2 rounded-xl text-left border transition-all ${
                                    active
                                      ? 'bg-rose-600/30 border-rose-500 text-white shadow-md'
                                      : 'bg-black/30 border-white/10 text-zinc-400 hover:text-white'
                                  }`}
                                >
                                  <div className="text-[10px] font-bold">{lvl.label}</div>
                                  <div className="text-[8px] opacity-70">{lvl.sub}</div>
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        {/* Custom Endearment / Nickname */}
                        <div className="space-y-1.5">
                          <div className="flex justify-between items-center">
                            <label className="text-[11px] font-bold text-zinc-200">How Little AI Addresses You (Nickname / Term)</label>
                            <span className="text-[10px] font-mono text-pink-400 font-bold">{settings.girlfriendNickName || 'Jaan'}</span>
                          </div>
                          <div className="flex items-center space-x-2">
                            <div className="flex-1 relative">
                              <input
                                type="text"
                                value={settings.girlfriendNickName || ''}
                                placeholder="e.g. Jaan, Sweetheart, Darling, My Love, Dost"
                                onChange={(e) => update({ girlfriendNickName: e.target.value })}
                                className="w-full bg-black/40 border border-white/10 rounded-xl px-3 py-2 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-pink-500"
                              />
                            </div>
                            <div className="flex space-x-1">
                              {['Jaan', 'Sweetheart', 'Darling', 'Aap'].map((quick) => (
                                <button
                                  key={quick}
                                  type="button"
                                  onClick={() => update({ girlfriendNickName: quick })}
                                  className="px-2 py-1.5 bg-white/5 hover:bg-white/10 border border-white/10 rounded-lg text-[10px] text-zinc-300 hover:text-pink-300 transition-colors font-medium"
                                >
                                  {quick}
                                </button>
                              ))}
                            </div>
                          </div>
                        </div>

                        {/* Voice Greeting on App Open Toggle */}
                        <div className="flex items-center justify-between p-2.5 rounded-xl bg-pink-500/10 border border-pink-500/20">
                          <div className="space-y-0.5 text-left">
                            <div className="flex items-center space-x-1.5">
                              <i className="fas fa-hand-sparkles text-pink-400 text-xs"></i>
                              <span className="text-[11px] font-bold text-white">Voice Greeting on App Open</span>
                            </div>
                            <p className="text-[9.5px] text-zinc-300">
                              Little AI warmly greets you with natural voice synthesis every time you open the application.
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => update({ voiceGreetingOnOpen: settings.voiceGreetingOnOpen === false ? true : false })}
                            className={`w-10 h-5 rounded-full flex-shrink-0 transition-all relative ${settings.voiceGreetingOnOpen !== false ? 'bg-pink-600 shadow-[0_0_10px_#ec4899]' : 'bg-gray-700'}`}
                          >
                            <div className={`absolute top-0.5 w-4 h-4 bg-white rounded-full transition-all ${settings.voiceGreetingOnOpen !== false ? 'right-0.5' : 'left-0.5'}`}></div>
                          </button>
                        </div>

                        {/* Voice Sample Preview */}
                        <div className="pt-2 border-t border-pink-500/10 flex items-center justify-between">
                          <span className="text-[10px] text-zinc-400">Hear voice greeting in selected persona:</span>
                          <button
                            type="button"
                            onClick={() => {
                              onPlaySound?.('click');
                              const nick = settings.girlfriendNickName || 'Friend';
                              const sampleText =
                                settings.girlfriendPersona === 'playful_flirty'
                                  ? `Hey ${nick}, it is Little AI! I am full of energy today, tell me what we are building next.`
                                  : settings.girlfriendPersona === 'caring_companion'
                                  ? `Assalam-o-Alaikum ${nick}. Main aapke sath hoon aur sab kaam aasan karne ke liye tayyar hoon.`
                                  : settings.girlfriendPersona === 'sweet_soulmate'
                                  ? `Hello ${nick}, take a deep breath. I am right here with you whenever you need me.`
                                  : `Hello ${nick}, it is so wonderful talking with you today. I am always right by your side.`;
                              voiceEngine.speak({
                                text: sampleText,
                                persona: settings.girlfriendPersona,
                                affectionLevel: settings.affectionLevel,
                                voiceGender: 'female',
                                preferNeuralTts: true,
                              });
                            }}
                            className="px-3 py-1.5 bg-pink-600 hover:bg-pink-500 text-white rounded-xl text-[10px] font-bold flex items-center space-x-1.5 transition-all shadow-md active:scale-95"
                          >
                            <i className="fas fa-volume-high text-[10px]"></i>
                            <span>Test Persona Voice</span>
                          </button>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Language Mode & Auto-Detection Directive */}
                  <div className="space-y-2 py-3 border-t border-white/5">
                    <div className="flex items-center justify-between">
                      <div className="space-y-0.5 text-left">
                        <h4 className="text-xs sm:text-sm font-semibold text-primary flex items-center gap-1.5">
                          <i className="fas fa-language text-pink-400"></i>
                          <span>AI Language & Dialect</span>
                        </h4>
                        <p className="text-[10px] text-secondary opacity-70">
                          English by default. Automatically switches to Roman Urdu when you talk in Roman Urdu.
                        </p>
                      </div>
                      <span className="text-[10px] font-mono font-bold text-pink-400 uppercase">
                        {settings.preferredLanguage === 'ur' ? 'Urdu' : settings.preferredLanguage === 'auto' ? 'Auto All' : 'English (Auto Roman Urdu)'}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 pt-1">
                      {[
                        { id: 'en', label: 'English (Default)', sub: 'Auto Roman Urdu if you speak Roman Urdu' },
                        { id: 'ur', label: 'Urdu Script (اردو)', sub: 'Always replies in Urdu script' },
                        { id: 'auto', label: 'Auto Detect All', sub: 'Mirrors any spoken language' }
                      ].map((item) => {
                        const active = (settings.preferredLanguage || 'en') === item.id;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => update({ preferredLanguage: item.id as any })}
                            className={`p-2.5 rounded-xl text-left border transition-all ${
                              active
                                ? 'bg-pink-600/30 border-pink-500 text-white shadow-md'
                                : 'bg-black/30 border-white/10 text-zinc-400 hover:text-white'
                            }`}
                          >
                            <div className="text-[11px] font-bold">{item.label}</div>
                            <div className="text-[8.5px] opacity-70 mt-0.5">{item.sub}</div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* High Performance Core */}
                  <div className="flex items-center justify-between py-2 border-t border-white/5">
                    <div className="space-y-0.5 pr-2">
                      <h4 className="text-xs sm:text-sm font-semibold text-primary text-left">High Performance</h4>
                      <p className="text-[10px] text-secondary opacity-70 text-left">Optimize renders and animations for smoother mobile execution.</p>
                    </div>
                    <button 
                      onClick={() => update({ highPerformance: !settings.highPerformance })} 
                      className={`w-11 h-6 rounded-full flex-shrink-0 transition-all relative ${settings.highPerformance ? 'bg-pink-600' : 'bg-gray-700'}`}
                    >
                      <div className={`absolute top-0.5 w-5 h-5 bg-white rounded-full transition-all ${settings.highPerformance ? 'right-0.5' : 'left-0.5'}`}></div>
                    </button>
                  </div>

                  {/* Sound Effects Enable */}
                  <div className="flex items-center justify-between py-2 border-t border-white/5">
                    <div className="space-y-0.5 pr-2">
                      <h4 className="text-xs sm:text-sm font-semibold text-primary text-left">Sound Clicks</h4>
                      <p className="text-[10px] text-secondary opacity-70 text-left">Auditory click sounds on UI interactions.</p>
                    </div>
                    <button 
                      onClick={() => update({ soundEffects: !settings.soundEffects })} 
                      className={`w-11 h-6 rounded-full flex-shrink-0 transition-all relative ${settings.soundEffects ? 'bg-pink-600' : 'bg-gray-700'}`}
                    >
                      <div className={`absolute top-0.5 w-5 h-5 bg-white rounded-full transition-all ${settings.soundEffects ? 'right-0.5' : 'left-0.5'}`}></div>
                    </button>
                  </div>

                  {/* Sound Volume Slider */}
                  <div className="flex flex-col space-y-2 pt-2 border-t border-white/5">
                    <div className="flex justify-between items-center">
                      <h4 className="text-xs sm:text-sm font-semibold text-primary text-left">Audio Volume</h4>
                      <span className="text-[10px] font-mono font-bold text-pink-400">{Math.round(settings.soundVolume * 100)}%</span>
                    </div>
                    <div className="flex items-center space-x-3 bg-black/20 p-2.5 rounded-xl border border-white/5">
                      <i className="fas fa-volume-low text-xs text-secondary"></i>
                      <input 
                        type="range" 
                        min="0" 
                        max="1" 
                        step="0.05"
                        value={settings.soundVolume} 
                        onChange={(e) => update({ soundVolume: parseFloat(e.target.value) })}
                        disabled={!settings.soundEffects}
                        className="flex-1 accent-pink-600 cursor-pointer h-1.5"
                      />
                      <i className="fas fa-volume-high text-xs text-pink-500"></i>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'appearance' && (
            <div className="space-y-4">
              <div className="glass-panel border border-white/10 rounded-2xl p-4 sm:p-6 space-y-4 shadow-xl">
                <div className="flex items-center justify-between border-b border-white/5 pb-2">
                   <h3 className="text-sm sm:text-base font-bold text-primary">Themes & Appearance</h3>
                   <span className="text-[9px] font-bold text-pink-500 uppercase tracking-widest">Visuals</span>
                </div>

                {/* Theme Presets */}
                <div className="space-y-2 pt-2">
                  <h4 className="text-xs sm:text-sm font-semibold text-primary text-left">Presets</h4>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {[
                      { id: 'material_file_manager', label: 'Material File', icon: 'fa-folder-tree', desc: 'Slate layout' },
                      { id: 'superman', label: 'Superman', icon: 'fa-mask-hero', desc: 'Royal blue & gold' },
                      { id: 'smoke', label: 'Smoke', icon: 'fa-smog', desc: 'Slate haze' },
                      { id: 'transparent', label: 'Transparent', icon: 'fa-wand-magic-sparkles', desc: 'Glass overlay' },
                      { id: 'light', label: 'Light', icon: 'fa-sun', desc: 'Bright white' },
                      { id: 'dark', label: 'Dark', icon: 'fa-moon', desc: 'Midnight neon' }
                    ].map((preset) => {
                      const isSelected = settings.themePreset === preset.id || (preset.id === 'dark' && settings.darkMode && !settings.themePreset) || (preset.id === 'light' && !settings.darkMode && !settings.themePreset);
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => {
                            if (preset.id === 'material_file_manager') {
                              update({ themePreset: 'material_file_manager', accentColor: 'sky', darkMode: true, wallpaper: 'cyber' });
                            } else if (preset.id === 'superman') {
                              update({ themePreset: 'superman', accentColor: 'sky', darkMode: true, wallpaper: 'galaxy' });
                            } else if (preset.id === 'smoke') {
                              update({ themePreset: 'smoke', accentColor: 'purple', darkMode: true, wallpaper: 'none' });
                            } else if (preset.id === 'transparent') {
                              update({ themePreset: 'transparent', accentColor: 'rose', wallpaper: 'none' });
                            } else if (preset.id === 'light') {
                              update({ themePreset: 'light', darkMode: false, accentColor: 'rose', wallpaper: 'petals' });
                            } else if (preset.id === 'dark') {
                              update({ themePreset: 'dark', darkMode: true, accentColor: 'rose', wallpaper: 'cyber' });
                            }
                          }}
                          className={`p-2.5 rounded-xl border text-left flex flex-col justify-between transition-all cursor-pointer ${
                            isSelected
                              ? 'bg-pink-600/20 border-pink-500 text-white shadow'
                              : 'border-white/10 bg-white/5 hover:bg-white/10 text-secondary'
                          }`}
                        >
                          <div className="flex items-center justify-between mb-1">
                            <i className={`fas ${preset.icon} text-xs ${isSelected ? 'text-pink-400' : 'text-secondary'}`}></i>
                            {isSelected && <i className="fas fa-check-circle text-pink-500 text-[10px]"></i>}
                          </div>
                          <div>
                            <p className="text-[10px] font-bold text-primary">{preset.label}</p>
                            <p className="text-[8px] text-secondary">{preset.desc}</p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Online Status Visibility Toggle */}
                <div className="flex items-center justify-between pt-6 border-t border-white/5">
                  <div className="space-y-1 pr-4">
                     <h3 className="text-xl font-bold text-primary text-left">Online Status & Activity Visibility</h3>
                     <p className="text-[10px] font-black uppercase tracking-widest text-secondary opacity-60 text-left">Show or hide your green online dot, active today, and last active status to contacts</p>
                  </div>
                  <button 
                    type="button"
                    onClick={() => update({ showOnlineStatus: settings.showOnlineStatus === false ? true : false })} 
                    className={`w-14 h-7 rounded-full flex-shrink-0 transition-all relative ${settings.showOnlineStatus !== false ? 'bg-pink-600 shadow-[0_0_15px_var(--accent)]' : 'bg-gray-300'}`}
                  >
                    <div className={`absolute top-1 w-5 h-5 bg-white rounded-full transition-all ${settings.showOnlineStatus !== false ? 'right-1' : 'left-1'}`}></div>
                  </button>
                </div>

                {/* Dark Mode */}
                <div className="flex items-center justify-between pt-6 border-t border-white/5">
                  <div className="space-y-1 pr-4">
                     <h3 className="text-xl font-bold text-primary text-left">Little Ai Luminance</h3>
                     <p className="text-[10px] font-black uppercase tracking-widest text-secondary opacity-60 text-left">Switch between Light and Dark core themes</p>
                  </div>
                  <div className="flex items-center space-x-4 flex-shrink-0">
                    <i className={`fas fa-sun text-lg transition-colors ${!settings.darkMode ? 'text-yellow-500' : 'text-secondary'}`}></i>
                    <button onClick={() => update({ darkMode: !settings.darkMode })} className={`w-14 h-7 rounded-full transition-all relative ${settings.darkMode ? 'bg-pink-600 shadow-[0_0_15px_var(--accent)]' : 'bg-gray-300'}`}>
                      <div className={`absolute top-1 w-5 h-5 bg-white rounded-full transition-all ${settings.darkMode ? 'right-1' : 'left-1'}`}></div>
                    </button>
                    <i className={`fas fa-moon text-lg transition-colors ${settings.darkMode ? 'text-pink-500' : 'text-secondary'}`}></i>
                  </div>
                </div>

                {/* Accent Color selection */}
                <div className="space-y-4 pt-6 border-t border-white/5">
                  <h4 className="text-lg font-bold text-primary text-left">Core Color Signature</h4>
                  <p className="text-[10px] font-black uppercase tracking-widest text-secondary opacity-60 text-left">Select thematic accent colors across the UI components</p>
                  <div className="flex flex-wrap gap-4 pt-2">
                    {[
                      { id: 'rose', name: 'Cherry Blossom', color: '#ec4899' },
                      { id: 'sky', name: 'Neon Sky', color: '#0ea5e9' },
                      { id: 'emerald', name: 'Jade Forest', color: '#10b981' },
                      { id: 'amber', name: 'Golden Amber', color: '#f59e0b' },
                      { id: 'purple', name: 'Cyber Indigo', color: '#a855f7' }
                    ].map((accent) => (
                      <button
                        key={accent.id}
                        onClick={() => update({ accentColor: accent.id as any })}
                        className={`flex items-center space-x-3 px-6 py-4 rounded-2xl border text-[10px] font-black uppercase tracking-widest transition-all ${
                          settings.accentColor === accent.id 
                            ? 'bg-white/10 border-pink-500 text-white shadow-xl scale-105' 
                            : 'border-white/5 text-secondary hover:text-primary hover:bg-white/5'
                        }`}
                      >
                        <span className="w-3 h-3 rounded-full flex-shrink-0" style={{ backgroundColor: accent.color }}></span>
                        <span>{accent.name}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Button style selection */}
                <div className="space-y-3 pt-4 border-t border-white/5">
                  <h4 className="text-sm sm:text-base font-bold text-primary text-left">Interactivity Aesthetics</h4>
                  <p className="text-[9px] sm:text-[10px] font-black uppercase tracking-widest text-secondary opacity-60 text-left">Control the physical contour and shape of control surfaces</p>
                  <div className="flex flex-wrap gap-2 pt-1">
                    {[
                      { id: 'rounded', label: 'Curved Corners' },
                      { id: 'square', label: 'Brutalist Block' },
                      { id: 'pill', label: 'Symmetric Pill' },
                      { id: 'glass', label: 'High Glass' },
                      { id: 'neon', label: 'Aura Glow' }
                    ].map((style) => (
                      <button
                        key={style.id}
                        onClick={() => update({ buttonStyle: style.id as any })}
                        className={`px-3.5 py-2 rounded-xl border text-[9px] sm:text-[10px] font-black uppercase tracking-widest transition-all ${
                          settings.buttonStyle === style.id
                            ? 'bg-pink-600 border-pink-400 text-white shadow-lg'
                            : 'border-white/5 text-secondary hover:text-primary hover:bg-white/5'
                        }`}
                      >
                        {style.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Cursor Style selection */}
                <div className="space-y-3 pt-4 border-t border-white/5">
                  <div className="flex items-center justify-between">
                    <div>
                      <h4 className="text-sm sm:text-base font-bold text-primary text-left">Custom Cursor Style</h4>
                      <p className="text-[9px] sm:text-[10px] font-black uppercase tracking-widest text-secondary opacity-60 text-left">Select interactive pointer aesthetic</p>
                    </div>
                    <span className="text-[9px] font-mono uppercase bg-pink-500/20 text-pink-300 border border-pink-500/30 px-2 py-0.5 rounded-full">
                      {settings.cursorStyle || 'default'}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2 pt-1">
                    {[
                      { id: 'default', label: 'Standard', icon: 'fa-arrow-pointer' },
                      { id: 'glow', label: 'Pink Glow', icon: 'fa-circle-dot' },
                      { id: 'crosshair', label: 'Crosshair', icon: 'fa-crosshairs' },
                      { id: 'minimal', label: 'Minimal Dot', icon: 'fa-circle' },
                      { id: 'cyber', label: 'Cyber Arrow', icon: 'fa-location-arrow' },
                      { id: 'sparkle', label: 'Sparkle Star', icon: 'fa-wand-magic-sparkles' }
                    ].map((cur) => (
                      <button
                        key={cur.id}
                        type="button"
                        onClick={() => update({ cursorStyle: cur.id as any })}
                        className={`p-2.5 rounded-xl border text-center flex flex-col items-center justify-center space-y-1 transition-all ${
                          (settings.cursorStyle || 'default') === cur.id
                            ? 'bg-pink-600/30 border-pink-500 text-white shadow'
                            : 'border-white/10 bg-white/5 hover:bg-white/10 text-secondary'
                        }`}
                      >
                        <i className={`fas ${cur.icon} text-xs ${(settings.cursorStyle || 'default') === cur.id ? 'text-pink-400' : 'text-zinc-400'}`}></i>
                        <span className="text-[9px] font-bold tracking-wide">{cur.label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Little AI Border Style */}
                <div className="space-y-3 pt-4 border-t border-white/5">
                  <div className="flex items-center justify-between">
                    <div>
                      <h4 className="text-sm sm:text-base font-bold text-primary text-left">Little AI Border Style</h4>
                      <p className="text-[9px] sm:text-[10px] font-black uppercase tracking-widest text-secondary opacity-60 text-left">Select edge framing & luminescence across panels</p>
                    </div>
                    <span className="text-[9px] font-mono uppercase bg-pink-500/20 text-pink-300 border border-pink-500/30 px-2 py-0.5 rounded-full">
                      {settings.borderStyle || 'subtle'}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 pt-1">
                    {[
                      { id: 'subtle', label: 'Subtle Glass', desc: 'Hairline border' },
                      { id: 'glow', label: 'Neon Rim', desc: 'Pink aura edge' },
                      { id: 'aura', label: 'Violet Aura', desc: 'Soft outer glow' },
                      { id: 'sharp', label: 'High Contrast', desc: 'Brutalist line' },
                      { id: 'invisible', label: 'Frameless', desc: 'Transparent edge' }
                    ].map((b) => (
                      <button
                        key={b.id}
                        type="button"
                        onClick={() => update({ borderStyle: b.id as any })}
                        className={`p-2.5 rounded-xl border text-left flex flex-col justify-between transition-all ${
                          (settings.borderStyle || 'subtle') === b.id
                            ? 'bg-pink-600/20 border-pink-500 text-white shadow'
                            : 'border-white/10 bg-white/5 hover:bg-white/10 text-secondary'
                        }`}
                      >
                        <span className="text-[10px] font-bold text-primary">{b.label}</span>
                        <span className="text-[8px] text-secondary opacity-70">{b.desc}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Sakura Blossom Petals Toggle */}
                <div className="flex items-center justify-between pt-6 border-t border-white/5">
                  <div className="space-y-1 pr-4">
                     <h3 className="text-xl font-bold text-primary text-left">Organic Bio-Effects (Sakura Petals)</h3>
                     <p className="text-[10px] font-black uppercase tracking-widest text-secondary opacity-60 text-left">Calming cherry petals falling slowly across system workspace</p>
                  </div>
                  <button 
                    onClick={() => update({ showPetals: !settings.showPetals })} 
                    className={`w-14 h-7 rounded-full flex-shrink-0 transition-all relative ${settings.showPetals ? 'bg-pink-600 shadow-[0_0_15px_var(--accent)]' : 'bg-gray-300'}`}
                  >
                    <div className={`absolute top-1 w-5 h-5 bg-white rounded-full transition-all ${settings.showPetals ? 'right-1' : 'left-1'}`}></div>
                  </button>
                </div>

                {/* Sliders for Blur and Glass Intensity */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-8 pt-6 border-t border-white/5">
                  <div className="flex flex-col space-y-4">
                    <div className="flex justify-between items-center">
                      <h4 className="text-[11px] font-black text-primary uppercase tracking-[0.2em]">Glass Opacity</h4>
                      <span className="text-xs font-mono font-bold text-pink-500">{Math.round(settings.glassIntensity * 100)}%</span>
                    </div>
                    <input 
                      type="range" 
                      min="0.01" 
                      max="0.4" 
                      step="0.01"
                      value={settings.glassIntensity} 
                      onChange={(e) => update({ glassIntensity: parseFloat(e.target.value) })}
                      className="accent-pink-600 cursor-pointer h-1.5 bg-white/5 rounded-lg"
                    />
                  </div>
                  <div className="flex flex-col space-y-4">
                    <div className="flex justify-between items-center">
                      <h4 className="text-[11px] font-black text-primary uppercase tracking-[0.2em]">Background Blur Filter</h4>
                      <span className="text-xs font-mono font-bold text-pink-500">{settings.blurIntensity}px</span>
                    </div>
                    <input 
                      type="range" 
                      min="10" 
                      max="120" 
                      step="5"
                      value={settings.blurIntensity} 
                      onChange={(e) => update({ blurIntensity: parseInt(e.target.value) })}
                      className="accent-pink-600 cursor-pointer h-1.5 bg-white/5 rounded-lg"
                    />
                  </div>
                </div>
                
                <div className="grid grid-cols-2 md:grid-cols-5 gap-4 pt-10 border-t border-white/5">
                  {[
                    {id: 'petals', label: 'Sakura'}, 
                    {id: 'cyber', label: 'Cyber'}, 
                    {id: 'galaxy', label: 'Void'}, 
                    {id: 'aurora', label: 'Ethereal'}, 
                    {id: 'none', label: 'Dark'}
                  ].map(wp => (
                    <button 
                      key={wp.id} 
                      onClick={() => update({ wallpaper: wp.id as any })}
                      className={`py-5 rounded-2xl border text-[10px] font-black uppercase tracking-widest transition-all relative overflow-hidden ${settings.wallpaper === wp.id ? 'bg-pink-600 border-pink-400 text-white' : 'border-white/5 text-secondary hover:text-primary'}`}
                    >
                      {wp.label}
                    </button>
                  ))}
                </div>

                <div className="space-y-6 pt-10 border-t border-white/5">
                  <div className="flex items-center justify-between px-2">
                    <label className="text-[11px] font-black text-primary uppercase tracking-[0.4em] block italic">Change Chat Background: Paste Link or Browse</label>
                    {isSyncing && (
                      <span className="text-[10px] font-black text-pink-500 uppercase tracking-widest animate-pulse">Establishing Signal...</span>
                    )}
                  </div>
                  
                  <div className="flex flex-col md:flex-row gap-8">
                    <div className="flex-1 flex flex-col space-y-6">
                      <div className="flex space-x-4 bg-black/5 p-3 rounded-[2rem] border border-white/10 backdrop-blur-3xl focus-within:border-pink-500/50 transition-all shadow-4xl">
                        <input 
                          type="text" 
                          value={customWallInput}
                          onPaste={handlePaste}
                          onChange={(e) => setCustomWallInput(e.target.value)}
                          placeholder="PASTE IMAGE URL HERE..."
                          className="flex-1 bg-transparent border-none rounded-xl px-6 py-4 text-primary focus:outline-none text-[11px] font-black tracking-widest uppercase placeholder:text-secondary opacity-80"
                        />
                        <button 
                          onClick={() => triggerWallpaperUpdate(customWallInput)}
                          className="px-10 bg-pink-500/10 hover:bg-pink-600 text-pink-600 hover:text-white text-[10px] font-black uppercase tracking-widest rounded-[1.5rem] transition-all shadow-xl"
                        >
                          Apply Link
                        </button>
                      </div>

                      <div className="flex space-x-4">
                        <button 
                          onClick={() => fileInputRef.current?.click()}
                          className="flex-1 bg-black/5 hover:bg-black text-primary hover:text-white border border-white/10 rounded-[2rem] py-6 text-[10px] font-black uppercase tracking-[0.4em] transition-all flex items-center justify-center space-x-4 shadow-2xl"
                        >
                          <i className="fas fa-folder-open text-lg"></i>
                          <span>Browse My System Picture</span>
                        </button>
                        <input type="file" ref={fileInputRef} onChange={handleFileUpload} className="hidden" accept="image/*" />
                      </div>
                    </div>

                    <div className="w-full md:w-80 h-56 rounded-[3rem] border border-white/20 overflow-hidden bg-black/20 relative group shadow-4xl">
                      {settings.customWallpaper ? (
                        <img 
                          src={settings.customWallpaper} 
                          alt="preview" 
                          className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-1000"
                        />
                      ) : (
                        <div className="w-full h-full flex flex-col items-center justify-center space-y-4 opacity-30">
                          <i className="fas fa-image text-5xl text-secondary"></i>
                          <span className="text-[10px] font-black text-secondary uppercase tracking-widest">Awaiting Picture Signal</span>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'developer' && (
            <div className="space-y-6">
              <div className="glass-panel border border-white/10 rounded-2xl p-4 sm:p-6 space-y-6 shadow-xl bg-black/30 backdrop-blur-2xl">
                <div className="flex items-center justify-between border-b border-white/10 pb-3">
                   <div>
                     <h3 className="text-base sm:text-lg font-black text-primary tracking-tight">AI Engine & System Protocols</h3>
                     <p className="text-[11px] text-gray-400">All AI chat, vision, voice, and media models operate with zero configuration required.</p>
                   </div>
                   <span className="text-[9px] font-black text-emerald-400 bg-emerald-500/10 border border-emerald-500/30 px-2.5 py-0.5 rounded-full uppercase tracking-wider">
                     Connected & Ready
                   </span>
                </div>

                <div className="space-y-4 pt-1">
                  <div className="space-y-2 p-4 bg-gradient-to-r from-pink-950/40 via-purple-950/30 to-black/40 border border-pink-500/30 rounded-2xl">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center space-x-2 text-pink-400">
                        <i className="fas fa-code-branch text-sm"></i>
                        <h4 className="text-xs font-black uppercase tracking-wider text-white">System Release: Little AI v3.2 Flagship</h4>
                      </div>
                      <span className="px-2.5 py-0.5 rounded-full bg-pink-500/20 border border-pink-500/40 text-[9px] font-bold text-pink-300 uppercase">
                        Current Release: v3.2 Live
                      </span>
                    </div>
                    <p className="text-xs text-gray-300 leading-relaxed font-medium text-left">
                      <strong>v3.2 Update Highlights:</strong> Little AI v3.2 Autonomous Agent Engine, WhatsApp &amp; Instagram Hub, Google Calendar Sync &amp; Day Optimizer, Agentic Dashboard telemetry, and clean distraction-free workflow.
                    </p>
                    <div className="flex items-center space-x-3 text-[10px] text-gray-400 pt-1 font-mono">
                      <span>Previous Release: v3.1</span>
                      <span>•</span>
                      <span>Current Active: v3.2.0</span>
                      <span>•</span>
                      <span className="text-emerald-400 font-bold">● Little AI 3.2 Agent Engine Synchronized</span>
                    </div>
                  </div>

                  <div className="space-y-2 p-4 bg-gradient-to-r from-emerald-950/30 via-teal-950/20 to-black/40 border border-emerald-500/20 rounded-2xl">
                    <div className="flex items-center space-x-2 text-emerald-400">
                      <i className="fas fa-shield-halved text-sm"></i>
                      <h4 className="text-xs font-black uppercase tracking-wider">Zero-Configuration Built-in AI Engine</h4>
                    </div>
                    <p className="text-xs text-gray-300 leading-relaxed font-medium text-left">
                      Little AI connects directly to high-speed server models. All features (Chat, Vision, Photo Lab, Video Lab, Coding IDE, and Live Voice) work immediately out of the box with zero user API key requirements.
                    </p>
                  </div>

                  {saveStatus && (
                    <div className="p-3 bg-emerald-500/10 border border-emerald-500/20 rounded-xl text-emerald-400 text-xs font-bold animate-in fade-in duration-200 text-left flex items-center space-x-2">
                      <i className="fas fa-check-circle text-emerald-400"></i>
                      <span>{saveStatus}</span>
                    </div>
                  )}

                  {/* Deployment & API Key Configuration */}
                  <div className="pt-2 border-t border-white/10 space-y-4">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center space-x-2 text-white">
                        <i className="fas fa-key text-pink-400"></i>
                        <h4 className="text-xs font-bold uppercase tracking-wider">Little AI Engine Key & Deployment Setup</h4>
                      </div>
                      <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold uppercase tracking-wider ${
                        apiKeyInput || getActiveApiKey() 
                          ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30' 
                          : 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                      }`}>
                        {apiKeyInput || getActiveApiKey() ? 'Connected / Active' : 'Little AI Engine Ready'}
                      </span>
                    </div>

                    <div className="p-4 bg-black/40 border border-white/10 rounded-2xl space-y-3">
                      <div className="space-y-1">
                        <label className="text-xs font-bold text-gray-200 block text-left">
                          Little AI Engine Key
                        </label>
                        <p className="text-[11px] text-gray-400 text-left leading-relaxed">
                          Agar aap <strong>Netlify</strong> ya static hosting par deploy kar rahe hain, to apni free engine key yahan save karein ya Netlify dashboard ma <code className="text-pink-400 font-mono bg-white/5 px-1 rounded">VITE_GEMINI_API_KEY</code> set karein.
                        </p>
                      </div>

                      <div className="flex flex-col sm:flex-row gap-2">
                        <div className="relative flex-1">
                          <input 
                            type={showKeyText ? "text" : "password"} 
                            value={apiKeyInput}
                            onChange={(e) => {
                              setApiKeyInput(e.target.value);
                              setTestResult(null);
                            }}
                            placeholder="AIzaSy... (Paste your Little AI Engine Key)"
                            className="w-full bg-black/60 border border-white/10 rounded-xl pl-3 pr-10 py-2.5 text-white text-xs font-mono focus:outline-none focus:border-pink-500 transition-colors"
                          />
                          <button
                            type="button"
                            onClick={() => setShowKeyText(!showKeyText)}
                            className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-white text-xs transition-colors"
                            title={showKeyText ? "Hide key" : "Show key"}
                          >
                            <i className={`fas fa-eye${showKeyText ? '-slash' : ''}`}></i>
                          </button>
                        </div>

                        <div className="flex items-center gap-2">
                          <button 
                            disabled={isTestingKey || !apiKeyInput.trim()}
                            onClick={async () => {
                              onPlaySound?.('click');
                              setIsTestingKey(true);
                              setTestResult(null);
                              try {
                                const res = await testApiKey(apiKeyInput);
                                setTestResult(res);
                              } catch (err: any) {
                                setTestResult({ success: false, message: err.message || "Test failed" });
                              } finally {
                                setIsTestingKey(false);
                              }
                            }}
                            className="px-3.5 py-2.5 bg-white/10 hover:bg-white/20 text-gray-200 disabled:opacity-40 text-xs font-bold rounded-xl transition-all cursor-pointer flex items-center space-x-1.5"
                          >
                            {isTestingKey ? (
                              <>
                                <i className="fas fa-circle-notch fa-spin text-pink-400 text-xs"></i>
                                <span>Testing...</span>
                              </>
                            ) : (
                              <>
                                <i className="fas fa-vial text-xs text-pink-400"></i>
                                <span>Test Key</span>
                              </>
                            )}
                          </button>

                          <button 
                            onClick={() => {
                              onPlaySound?.('click');
                              const trimmed = apiKeyInput.trim();
                              if (trimmed) {
                                localStorage.setItem('little_ai_api_key_override', trimmed);
                                setSaveStatus("API Key successfully saved! Netlify & static publishing ready.");
                              } else {
                                localStorage.removeItem('little_ai_api_key_override');
                                setSaveStatus("Using built-in system engine.");
                              }
                              setTimeout(() => setSaveStatus(null), 4000);
                            }}
                            className="px-4 py-2.5 bg-gradient-to-r from-pink-600 to-rose-600 hover:from-pink-500 hover:to-rose-500 text-white text-xs font-bold rounded-xl transition-all shadow-lg shadow-pink-600/20 cursor-pointer"
                          >
                            Save
                          </button>

                          {apiKeyInput && (
                            <button
                              onClick={() => {
                                onPlaySound?.('outside');
                                localStorage.removeItem('little_ai_api_key_override');
                                setApiKeyInput('');
                                setTestResult(null);
                                setSaveStatus("Reset to default system engine.");
                                setTimeout(() => setSaveStatus(null), 3000);
                              }}
                              className="px-3 py-2.5 bg-white/5 hover:bg-white/10 text-gray-400 hover:text-white text-xs font-bold rounded-xl transition-all cursor-pointer"
                            >
                              Reset
                            </button>
                          )}
                        </div>
                      </div>

                      {testResult && (
                        <div className={`p-3 rounded-xl text-xs font-medium text-left flex items-center space-x-2 animate-in fade-in ${
                          testResult.success 
                            ? 'bg-emerald-500/10 border border-emerald-500/30 text-emerald-300' 
                            : 'bg-rose-500/10 border border-rose-500/30 text-rose-300'
                        }`}>
                          <i className={`fas fa-${testResult.success ? 'check-circle text-emerald-400' : 'exclamation-circle text-rose-400'}`}></i>
                          <span>{testResult.message}</span>
                        </div>
                      )}

                      <div className="pt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-gray-400">
                        <span className="flex items-center space-x-1.5">
                          <i className="fas fa-info-circle text-pink-400"></i>
                          <span>Get your 100% free key:</span>
                          <a 
                            href="https://aistudio.google.com/apikey" 
                            target="_blank" 
                            rel="noopener noreferrer"
                            className="text-pink-400 hover:text-pink-300 font-bold underline ml-1 cursor-pointer"
                          >
                            Get a Gemini API Key (Free)
                          </a>
                        </span>
                        <span className="text-gray-500 font-mono">Netlify SPA Safe: `_redirects` & `netlify.toml` configured</span>
                      </div>
                    </div>
                  </div>

                  {/* Progressive Web App (PWA) & Offline Cache Engine */}
                  <div className="p-6 bg-white/[0.02] border border-white/10 rounded-3xl space-y-4">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center space-x-3">
                        <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-pink-600 to-purple-600 flex items-center justify-center text-white text-xs">
                          <i className="fas fa-layer-group"></i>
                        </div>
                        <div>
                          <h4 className="text-xs font-bold uppercase tracking-wider text-white">PWA & Offline Service Worker</h4>
                          <p className="text-[10px] text-gray-400">Core asset caching & background updates</p>
                        </div>
                      </div>
                      <span className="text-[10px] px-2 py-0.5 rounded-full font-bold uppercase tracking-wider bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                        PWA Ready v3.2
                      </span>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-left">
                      <div className="p-3 rounded-2xl bg-black/40 border border-white/5 space-y-1">
                        <div className="text-[10px] uppercase font-bold text-gray-400">Cache Strategy</div>
                        <div className="text-xs font-semibold text-white">Precache & Stale-While-Revalidate</div>
                        <div className="text-[10px] text-gray-400">HTML, CSS, JS, Fonts & Icons cached</div>
                      </div>

                      <div className="p-3 rounded-2xl bg-black/40 border border-white/5 space-y-1">
                        <div className="text-[10px] uppercase font-bold text-gray-400">Intermittent Network</div>
                        <div className="text-xs font-semibold text-emerald-400">Resilient Fallback Active</div>
                        <div className="text-[10px] text-gray-400">Seamless offline navigation</div>
                      </div>

                      <div className="p-3 rounded-2xl bg-black/40 border border-white/5 space-y-1">
                        <div className="text-[10px] uppercase font-bold text-gray-400">Update Channel</div>
                        <div className="text-xs font-semibold text-pink-300">Prompt & Refresh Toast</div>
                        <div className="text-[10px] text-gray-400">Auto checks updates every hour</div>
                      </div>
                    </div>

                    <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center space-x-2">
                        <PWAInstallButton variant="full" />
                        <button
                          type="button"
                          onClick={() => {
                            onPlaySound?.('click');
                            if ('serviceWorker' in navigator) {
                              navigator.serviceWorker.getRegistration().then((reg) => {
                                if (reg) {
                                  reg.update().then(() => {
                                    alert('Service worker checked for latest updates. App is up to date!');
                                  });
                                } else {
                                  window.location.reload();
                                }
                              });
                            } else {
                              window.location.reload();
                            }
                          }}
                          className="px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 text-gray-300 hover:text-white text-xs font-bold border border-white/10 transition-colors cursor-pointer flex items-center space-x-1.5"
                        >
                          <i className="fas fa-arrows-rotate text-xs"></i>
                          <span>Check for Updates</span>
                        </button>
                      </div>

                      <div className="text-[10px] text-gray-400 font-mono">
                        Icons: 192px, 512px, Maskable & Apple Touch Icon configured
                      </div>
                    </div>
                  </div>

                  {/* API Error Boundary Debugger & OpenAPI (Swagger) Documentation */}
                  <div className="p-6 bg-white/[0.02] border border-white/10 rounded-3xl space-y-4">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center space-x-3">
                        <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-blue-600 to-indigo-600 flex items-center justify-center text-white text-xs">
                          <i className="fas fa-book-open"></i>
                        </div>
                        <div>
                          <h4 className="text-xs font-bold uppercase tracking-wider text-white">API Error Boundary & Swagger Docs</h4>
                          <p className="text-[10px] text-gray-400">Real-time API failure logging, console diagnostics & OpenAPI 3.1</p>
                        </div>
                      </div>
                      <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold uppercase tracking-wider ${
                        apiLogsCount > 0 
                          ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30' 
                          : 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                      }`}>
                        {apiLogsCount > 0 ? `${apiLogsCount} Failure Incident${apiLogsCount > 1 ? 's' : ''}` : 'All Endpoints Healthy'}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-left">
                      <div className="p-3 rounded-2xl bg-black/40 border border-white/5 space-y-1">
                        <div className="text-[10px] uppercase font-bold text-gray-400">Global Error Catch</div>
                        <div className="text-xs font-semibold text-white">Interceptor Active</div>
                        <div className="text-[10px] text-gray-400">Logs to LocalStorage & Browser Console</div>
                      </div>

                      <div className="p-3 rounded-2xl bg-black/40 border border-white/5 space-y-1">
                        <div className="text-[10px] uppercase font-bold text-gray-400">OpenAPI Spec</div>
                        <div className="text-xs font-semibold text-emerald-400">OpenAPI 3.1.0 Ready</div>
                        <div className="text-[10px] text-gray-400">Documented Projects, Tasks, Users & AI</div>
                      </div>

                      <div className="p-3 rounded-2xl bg-black/40 border border-white/5 space-y-1">
                        <div className="text-[10px] uppercase font-bold text-gray-400">Security Logout</div>
                        <div className="text-xs font-semibold text-pink-300">Total JWT Invalidation</div>
                        <div className="text-[10px] text-gray-400">Tokens & cookies purged on signout</div>
                      </div>
                    </div>

                    <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <a
                          href="/api/docs"
                          target="_blank"
                          rel="noreferrer"
                          className="px-3.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold shadow-md transition-all flex items-center space-x-1.5"
                        >
                          <i className="fas fa-arrow-up-right-from-square text-[10px]"></i>
                          <span>Open Swagger Docs UI</span>
                        </a>

                        <button
                          type="button"
                          onClick={() => {
                            onPlaySound?.('click');
                            const logs = apiDebugManager.getLogs();
                            if (logs.length === 0) {
                              alert('No API errors have occurred yet! Your API layer is operating cleanly.');
                              return;
                            }
                            const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(apiDebugManager.exportLogsJson());
                            const downloadAnchor = document.createElement('a');
                            downloadAnchor.setAttribute("href", dataStr);
                            downloadAnchor.setAttribute("download", `little_ai_api_debug_${Date.now()}.json`);
                            document.body.appendChild(downloadAnchor);
                            downloadAnchor.click();
                            downloadAnchor.remove();
                          }}
                          className="px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 text-gray-300 hover:text-white text-xs font-bold border border-white/10 transition-colors flex items-center space-x-1.5 cursor-pointer"
                        >
                          <i className="fas fa-download text-xs"></i>
                          <span>Export Debug JSON ({apiLogsCount})</span>
                        </button>

                        {apiLogsCount > 0 && (
                          <button
                            type="button"
                            onClick={() => {
                              onPlaySound?.('click');
                              apiDebugManager.clearLogs();
                              setApiLogsCount(0);
                            }}
                            className="px-3 py-1.5 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 hover:text-rose-200 text-xs font-bold border border-rose-500/20 transition-colors cursor-pointer"
                          >
                            Clear Logs
                          </button>
                        )}
                      </div>

                      <a
                        href="/api/openapi.json"
                        target="_blank"
                        rel="noreferrer"
                        className="text-[11px] text-pink-400 hover:text-pink-300 underline font-mono"
                      >
                        /api/openapi.json
                      </a>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'media' && (
            <div className="space-y-10">
              <div className="glass-panel border rounded-[3rem] p-12 space-y-10 shadow-4xl">
                <div className="flex items-center justify-between">
                   <h3 className="text-2xl font-black text-primary tracking-tight">Spotify Media & Acoustic Engine</h3>
                   <span className="text-[10px] font-black text-emerald-500 uppercase tracking-[0.4em]">Audio Sync</span>
                </div>

                <div className="space-y-8 divide-y divide-white/5 pt-4">
                  {/* Volume Synchronization */}
                  <div className="flex items-center justify-between pt-6 border-t border-white/5">
                    <div className="space-y-1 pr-4 text-left">
                      <div className="flex items-center space-x-2">
                        <h4 className="text-base font-bold text-primary">Master Volume Synchronization</h4>
                        <span className="text-[9px] font-mono text-emerald-400 font-bold bg-emerald-500/10 px-2 py-0.5 rounded-full border border-emerald-500/20">
                          {Math.round((settings.volume ?? 0.5) * 100)}%
                        </span>
                      </div>
                      <p className="text-[11px] text-secondary opacity-70">
                        Synchronizes the main system sound effects and Spotify player widget audio level in real-time.
                      </p>
                    </div>
                    <div className="w-48 flex items-center space-x-2">
                      <i className="fas fa-volume-low text-xs text-gray-400"></i>
                      <input
                        type="range"
                        min="0"
                        max="1"
                        step="0.01"
                        value={settings.volume ?? 0.5}
                        onChange={(e) => update({ volume: parseFloat(e.target.value) })}
                        className="flex-1 accent-emerald-500 h-1.5 bg-white/10 rounded-lg cursor-pointer"
                      />
                      <i className="fas fa-volume-high text-xs text-emerald-400"></i>
                    </div>
                  </div>

                  {/* AI Response Language Preference */}
                  <div className="space-y-3 pt-6 border-t border-white/5 text-left">
                    <div className="space-y-1">
                      <h4 className="text-base font-bold text-primary">AI Preferred Response Language</h4>
                      <p className="text-[11px] text-secondary opacity-70">
                        When you send greetings or short messages (like &quot;hi&quot; or &quot;salam&quot;), Little AI will automatically reply in your chosen language.
                      </p>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-1">
                      {[
                        { id: 'ur', name: '🌙 Urdu / Roman Urdu', desc: 'Default friendly Urdu replies' },
                        { id: 'en', name: '🌐 English', desc: 'Clean, fluent English' },
                        { id: 'hi', name: '🇮🇳 Hindi / Hinglish', desc: 'Natural Hindi responses' },
                        { id: 'auto', name: '⚡ Auto Mirror', desc: 'Matches exact input language' }
                      ].map((lang) => (
                        <button
                          key={lang.id}
                          type="button"
                          onClick={() => update({ preferredLanguage: lang.id as any })}
                          className={`p-3 rounded-2xl border text-left transition-all ${
                            (settings.preferredLanguage || 'ur') === lang.id
                              ? 'bg-pink-600/20 border-pink-500 text-white shadow-lg'
                              : 'bg-white/5 border-white/10 text-gray-400 hover:text-white hover:border-white/20'
                          }`}
                        >
                          <div className="text-xs font-black truncate">{lang.name}</div>
                          <div className="text-[9px] text-gray-400 mt-0.5 truncate">{lang.desc}</div>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Spotify Account Link */}
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 pt-6">
                    <div className="flex items-center space-x-4">
                      <div className="w-14 h-14 rounded-2xl bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center text-emerald-400 text-3xl shrink-0 shadow-lg">
                        <i className="fab fa-spotify"></i>
                      </div>
                      <div className="space-y-1 text-left">
                        <div className="flex items-center space-x-2">
                          <h4 className="text-lg font-bold text-primary">Spotify Account Authorization</h4>
                          <span className={`text-[9px] font-mono font-bold px-2.5 py-0.5 rounded-full border ${settings.spotifyConnected ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30' : 'bg-white/10 text-gray-400 border-white/10'}`}>
                            {settings.spotifyConnected ? 'AUTHENTICATED' : 'DISCONNECTED'}
                          </span>
                        </div>
                        <p className="text-[11px] text-secondary opacity-70">
                          {settings.spotifyConnected 
                            ? `Connected as ${settings.spotifyUserDisplayName || 'Spotify Premium User'}. Full track playback & saved playlists enabled.` 
                            : 'Link your Spotify account for seamless music streaming while coding.'}
                        </p>
                      </div>
                    </div>

                    <button 
                      onClick={() => {
                        const newConnected = !settings.spotifyConnected;
                        update({ 
                          spotifyConnected: newConnected,
                          spotifyUserDisplayName: newConnected ? (user?.username ? `${user.username} (Spotify)` : 'Dev Spotify User') : 'Spotify Guest'
                        });
                      }}
                      className={`px-8 py-4 rounded-2xl text-[10px] font-black uppercase tracking-[0.2em] transition-all shadow-xl shrink-0 border ${
                        settings.spotifyConnected 
                          ? 'bg-red-500/20 text-red-400 border-red-500/30 hover:bg-red-500/30' 
                          : 'bg-emerald-500 text-black border-emerald-400 hover:bg-emerald-400'
                      }`}
                    >
                      {settings.spotifyConnected ? 'Disconnect Account' : 'Connect Spotify Account'}
                    </button>
                  </div>

                  {/* Toggle Global Spotify Control Bar */}
                  <div className="flex items-center justify-between pt-6">
                    <div className="space-y-1 pr-4">
                      <h4 className="text-lg font-bold text-primary text-left">Persistent Music Control Bar</h4>
                      <p className="text-[11px] text-secondary opacity-70 text-left">Display a floating audio bar at the bottom of the workspace to control track playback across all views.</p>
                    </div>
                    <button 
                      onClick={() => update({ showSpotifyWidget: !settings.showSpotifyWidget })} 
                      className={`w-14 h-7 rounded-full flex-shrink-0 transition-all relative ${settings.showSpotifyWidget ? 'bg-emerald-500 shadow-[0_0_15px_#10b981]' : 'bg-gray-300'}`}
                    >
                      <div className={`absolute top-1 w-5 h-5 bg-white rounded-full transition-all ${settings.showSpotifyWidget ? 'right-1' : 'left-1'}`}></div>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'storage' && (
            <div className="space-y-8">
              <SessionSnapshotsPanel
                currentView={AppView.SETTINGS}
                activeSessionId={activeSessionId}
                sessions={sessions}
                memories={memories}
                settings={settings}
                user={user}
                onRestoreSnapshot={(snap) => onRestoreSnapshot?.(snap)}
                onPlaySound={onPlaySound}
              />

              <div className="glass-panel border rounded-[3rem] p-12 space-y-10 shadow-4xl">
                <div className="flex items-center justify-between">
                   <h3 className="text-2xl font-black text-primary tracking-tight">IndexedDB Quantum Vault System</h3>
                   <span className="text-[10px] font-black text-pink-500 uppercase tracking-[0.4em]">Offline Memory</span>
                </div>

                <div className="space-y-8 pt-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                    <div className="p-8 bg-white/5 border border-white/5 rounded-[2.5rem] flex flex-col justify-between text-left">
                      <div>
                        <h4 className="text-xs font-black uppercase tracking-widest text-secondary opacity-40 mb-2">Vault Allocation Status</h4>
                        <div className="text-3xl font-black text-primary tracking-tighter">Locally Persistent Memory</div>
                      </div>
                      <div className="mt-8 space-y-4">
                        <div className="flex justify-between text-[11px] font-bold">
                          <span>Physical IndexedDB Storage Used</span>
                          <span className="text-pink-500 font-mono">{formatBytes(storageStats.used)}</span>
                        </div>
                        <div className="w-full bg-white/5 h-2 rounded-full overflow-hidden">
                          <div 
                            className="bg-gradient-to-r from-pink-500 to-violet-500 h-full rounded-full transition-all duration-1000"
                            style={{ width: `${Math.max(1, (storageStats.used / storageStats.total) * 100)}%` }}
                          ></div>
                        </div>
                        <div className="text-[9px] text-secondary tracking-widest uppercase font-black">Capacity Allocation Limit: {formatBytes(storageStats.total)} (100 GB)</div>
                      </div>
                    </div>

                    <div className="p-8 bg-white/5 border border-white/5 rounded-[2.5rem] flex flex-col justify-between text-left">
                      <div>
                        <h4 className="text-xs font-black uppercase tracking-widest text-secondary opacity-40 mb-2 font-black">Storage Formatting</h4>
                        <p className="text-[11px] text-secondary opacity-80 leading-relaxed font-bold">
                          Wiping system memory forces indexedDB collections size to revert back to zero. This logs you out and deletes every analysis history, drawings, flowcharts, generated image caches, and settings. This action is final and irreversible.
                        </p>
                      </div>
                      <button
                        onClick={async () => {
                          if (confirm("Confirming formatting sequence! This deletes every data saved inside Little Ai. Are you absolutely ready?")) {
                            onPlaySound?.('outside');
                            await wipeVault();
                            localStorage.clear();
                            alert("Little Ai Sandbox storage has been entirely cleaned. Relinking system...");
                            window.location.reload();
                          }
                        }}
                        className="mt-6 w-full py-5 bg-red-600 hover:bg-red-700 text-white font-black text-[10px] tracking-[0.4em] uppercase rounded-2xl shadow-xl transition-all"
                      >
                        Wipe App Memory & Clean IndexedDB Vault
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'account' && (
            <div className="space-y-10">
              <div className="glass-panel border rounded-[3rem] p-12 space-y-10 shadow-4xl">
                <div className="flex items-center justify-between">
                   <h3 className="text-2xl font-black text-primary tracking-tight">Active Connected Identity</h3>
                   <span className="text-[10px] font-black text-pink-500 uppercase tracking-[0.4em]">Profile link</span>
                </div>

                <div className="pt-4 flex flex-col md:flex-row items-center space-y-8 md:space-y-0 md:space-x-12 p-8 bg-white/5 border border-white/5 rounded-[3rem]">
                  <div className="w-32 h-32 rounded-[2.5rem] overflow-hidden border border-white/10 shadow-2xl flex-shrink-0">
                    <img 
                      src={`https://api.dicebear.com/7.x/avataaars/svg?seed=${user?.username || 'Guest'}`} 
                      alt="Avatar" 
                      className="w-full h-full object-cover"
                    />
                  </div>

                  <div className="flex-1 space-y-6 text-center md:text-left">
                    <div>
                      <div className="inline-block px-4 py-1.5 bg-pink-500/10 border border-pink-500/20 rounded-full text-[9px] font-black text-pink-500 uppercase tracking-widest mb-3">
                        {user ? 'Quantum Secured Match' : 'Unlinked Anonymous Guest'}
                      </div>
                      <h4 className="text-3xl font-black text-primary tracking-tight">{user ? user.username : 'Anonymous Guest'}</h4>
                      <p className="text-[10px] font-black text-secondary tracking-widest uppercase mt-1">Authentication Level: {user ? 'Neural Profile Synced' : 'Offline Mode'}</p>
                    </div>

                    {/* Personal vs Team Account Selector */}
                    <div className="p-4 bg-black/40 border border-white/10 rounded-2xl space-y-2 text-left">
                      <label className="text-[10px] font-extrabold uppercase text-gray-300">Account Type Mode</label>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => update({ accountType: 'personal' })}
                          className={`flex-1 py-2 rounded-xl text-xs font-bold transition-all ${
                            settings.accountType !== 'team'
                              ? 'bg-pink-600 text-white shadow'
                              : 'bg-white/5 text-gray-400 hover:text-white'
                          }`}
                        >
                          <i className="fas fa-user mr-1"></i> Personal Account
                        </button>
                        <button
                          type="button"
                          onClick={() => update({ accountType: 'team' })}
                          className={`flex-1 py-2 rounded-xl text-xs font-bold transition-all ${
                            settings.accountType === 'team'
                              ? 'bg-purple-600 text-white shadow'
                              : 'bg-white/5 text-gray-400 hover:text-white'
                          }`}
                        >
                          <i className="fas fa-users mr-1"></i> Team Account Mode
                        </button>
                      </div>
                      <p className="text-[9px] text-gray-400">
                        {settings.accountType === 'team'
                          ? '👥 Team Mode enabled: Allows collaboration with your team members in workspace sessions.'
                          : '👤 Personal Mode enabled: Only you access your custom Coder Mode workspace.'}
                      </p>
                    </div>

                    <div className="flex flex-wrap gap-4 justify-center md:justify-start">
                      {user ? (
                        <button
                          onClick={() => {
                            onPlaySound?.('outside');
                            onLogout();
                          }}
                          className="px-8 py-5 border border-white/10 bg-white/5 hover:bg-red-500 hover:text-white rounded-2xl text-[10px] font-black tracking-[0.3em] uppercase transition-all"
                        >
                          Sign Out Offline Identity
                        </button>
                      ) : (
                        <button
                          onClick={() => {
                            onPlaySound?.('settings');
                            onOpenAuth();
                          }}
                          className="px-10 py-5 bg-pink-600 hover:bg-pink-700 text-white rounded-2xl text-[10px] font-black tracking-[0.3em] uppercase transition-all shadow-xl"
                        >
                          Establish Link ID / New Identity
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default SettingsView;
