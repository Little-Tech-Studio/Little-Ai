
import React, { useState, useEffect, useCallback, useRef } from 'react';
import { AppView, ChatSession, User, MemoryEntry, SessionSnapshot } from './types';
import Sidebar from './components/Sidebar';
import ChatView from './views/ChatView';
import VisionView from './views/VisionView';
import LiveView from './views/LiveView';
import SearchView from './views/SearchView';
import VideoView from './views/VideoView';
import ImageView from './views/ImageView';
import DrawingView from './views/DrawingView';
import MindMapView from './views/MindMapView';
import FlowchartView from './views/FlowchartView';
import FileAnalysisView from './views/FileAnalysisView';
import HistoryView from './views/HistoryView';
import SettingsView from './views/SettingsView';
import AuthModal from './components/AuthModal';
import { ProfileOnboardingModal } from './components/ProfileOnboardingModal';
import { AgenticDashboardView } from './views/AgenticDashboardView';
import { SocialLinkView } from './views/SocialLinkView';
import { CalendarSyncView } from './views/CalendarSyncView';
import { IntegrationsView } from './views/IntegrationsView';
import { AffirmationsView } from './views/AffirmationsView';
import CodeView from './views/CodeView';
import VaultExplorerView from './views/VaultExplorerView';
import VideoToLyricsView from './views/VideoToLyricsView';
import AppBuilderView from './views/AppBuilderView';
import AppAnalystView from './views/AppAnalystView';
import ApiArchitectView from './views/ApiArchitectView';
import WorkspaceView from './views/WorkspaceView';
import { CursorStudioView } from './views/CursorStudioView';
import { PythonTerminal } from './components/PythonTerminal';
import { SpotifyPlayerWidget } from './components/SpotifyPlayerWidget';
import { CommandPalette } from './components/CommandPalette';
import { ErrorBoundary } from './components/ErrorBoundary';
import { PWAPrompt } from './components/PWAPrompt';
import { NetworkStatusIndicator } from './components/NetworkStatusIndicator';
import { SystemHealthMonitor } from './components/SystemHealthMonitor';
import { AutonomousOrchestratorView } from './views/AutonomousOrchestratorView';

import { subscribeToAuthChanges, logoutFirebase } from './services/firebaseService';
import { memoryVault } from './services/memoryService';
import { appStateBridge } from './services/appStateBridge';
import { errorMonitor } from './services/errorMonitoringService';
import { loadSnapshotById } from './services/snapshotService';
import { voiceEngine } from './services/voiceEngine';

const OFFICIAL_LOGO = '/assets/aistudio/file_000000001d648208b41597b0b973c41d_46c5f3da.png';

export interface AppSettings {
  highPerformance: boolean;
  sweetheartMode: boolean; 
  voiceGreetingOnOpen?: boolean;
  girlfriendMode?: boolean;
  girlfriendPersona?: 'loving_girlfriend' | 'caring_companion' | 'playful_flirty' | 'sweet_soulmate';
  affectionLevel?: 'sweet' | 'high' | 'ultra';
  girlfriendNickName?: string;
  preferredLanguage?: 'auto' | 'ur' | 'en' | 'hi' | 'es' | 'ar' | 'tr' | 'de' | 'fr' | 'zh' | 'ja';
  wallpaper: 'none' | 'cyber' | 'galaxy' | 'aurora' | 'custom' | 'petals';
  customWallpaper?: string;
  accentColor: 'rose' | 'sky' | 'emerald' | 'amber' | 'purple';
  buttonStyle: 'rounded' | 'square' | 'pill' | 'neon' | 'glass';
  cursorStyle?: 'default' | 'glow' | 'crosshair' | 'minimal' | 'cyber' | 'sparkle';
  borderStyle?: 'subtle' | 'glow' | 'invisible' | 'sharp' | 'aura';
  soundEffects: boolean;
  soundVolume: number;
  volume?: number;
  glassIntensity: number;
  blurIntensity: number;
  showPetals: boolean;
  darkMode: boolean;
  showSpotifyWidget?: boolean;
  spotifyConnected?: boolean;
  spotifyUserDisplayName?: string;
  themePreset?: 'dark' | 'light' | 'superman' | 'material_file_manager' | 'smoke' | 'transparent';
  showOnlineStatus?: boolean;
  cursorIdeMode?: boolean;
  accountType?: 'personal' | 'team';
}

export interface BuilderState {
  prompt: string;
  code: string | null;
  loading: boolean;
  platform: 'android' | 'ios';
}

const WALLPAPER_PRESETS = {
  petals: 'https://images.unsplash.com/photo-1522383225653-ed111181a951?q=80&w=2076&auto=format&fit=crop',
  cyber: '/src/assets/images/cyberpunk_neon_cityscape_1787206547909.jpg',
  galaxy: 'https://images.unsplash.com/photo-1462331940025-496dfbfc7564?q=80&w=2111&auto=format&fit=crop',
  aurora: 'https://images.unsplash.com/photo-1531366930477-d9cd0c7d51a4?q=80&w=2070&auto=format&fit=crop',
  none: ''
};

const SOUNDS = {
  click: 'https://www.soundjay.com/buttons/sounds/button-16.mp3',
  settings: 'https://www.soundjay.com/buttons/sounds/button-3.mp3',
  scroll: 'https://www.soundjay.com/buttons/sounds/button-20.mp3',
  outside: 'https://www.soundjay.com/buttons/sounds/button-10.mp3'
};

const App: React.FC = () => {
  const [currentView, setCurrentView] = useState<AppView>(AppView.CHAT);
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [sessions, setSessions] = useState<ChatSession[]>([]);
  const [memories, setMemories] = useState<MemoryEntry[]>(() => {
    try {
      const vaultList = memoryVault.getMemories();
      if (vaultList && vaultList.length > 0) return vaultList;
      const saved = localStorage.getItem('little_ai_memories');
      if (saved) return JSON.parse(saved);
    } catch (e) {}
    return [];
  });
  const [user, setUser] = useState<User | null>(() => {
    try {
      const local = localStorage.getItem('little_ai_active_user');
      if (local) {
        const parsed = JSON.parse(local);
        if (parsed && (parsed.isLoggedIn || parsed.username)) return parsed;
      }
    } catch (e) {}
    // Permanent Active User Session (Never locked out or blocked by login modals)
    const permanentUser: User = {
      username: 'Azan',
      name: 'Azan Tariq',
      fullName: 'Azan Tariq',
      firstName: 'Azan',
      lastName: 'Tariq',
      phone: '',
      gender: 'male',
      credit: 1000,
      birthday: { day: '1', month: '1', year: '2000' },
      isLoggedIn: true,
      isOnboarded: true,
      locationRegion: 'Pakistani',
      regionName: 'Pakistan'
    };
    try {
      localStorage.setItem('little_ai_active_user', JSON.stringify(permanentUser));
    } catch (e) {}
    return permanentUser;
  });
  const [systemTime, setSystemTime] = useState(new Date());
  const [apiStatus, setApiStatus] = useState<'stable' | 'error'>('stable');
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [isLiveActive, setIsLiveActive] = useState(false);
  const [authModal, setAuthModal] = useState<{ open: boolean; mode: 'signin' | 'signup'; mandatory?: boolean }>({ 
    open: false, 
    mode: 'signin' 
  });

  const [isSpotifyOverlayOpen, setIsSpotifyOverlayOpen] = useState(false);
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState(false);
  const [isHealthMonitorOpen, setIsHealthMonitorOpen] = useState(false);
  const [isToolsExpanded, setIsToolsExpanded] = useState(false);
  const [isAppBooting, setIsAppBooting] = useState(true);
  const [unresolvedErrorsCount, setUnresolvedErrorsCount] = useState<number>(() => errorMonitor.getStats().unresolved);

  useEffect(() => {
    const bootTimer = setTimeout(() => setIsAppBooting(false), 650);
    return () => clearTimeout(bootTimer);
  }, []);

  useEffect(() => {
    errorMonitor.initGlobalListeners();
    const unsubErr = errorMonitor.subscribe((logs) => {
      const unresolved = logs.filter(l => !l.resolved);
      const renderErrors = unresolved.filter(l => l.service === 'Runtime / UI').length;
      const apiFailures = unresolved.filter(l => l.service === 'API Proxy' || l.service === 'Gemini AI' || l.service === 'Network').length;
      setUnresolvedErrorsCount(unresolved.length);
      appStateBridge.updateSnapshot({
        health: { unresolvedErrors: unresolved.length, renderErrors, apiFailures }
      });
    });
    return () => unsubErr();
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsCommandPaletteOpen(prev => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);


  const [builderState, setBuilderState] = useState<BuilderState>({
    prompt: '',
    code: null,
    loading: false,
    platform: 'android'
  });
  
  const [settings, setSettings] = useState<AppSettings>(() => {
    const saved = localStorage.getItem('little_ai_settings');
    if (saved) {
      try { return JSON.parse(saved); } catch (e) { console.error("Failed to parse settings", e); }
    }
    return {
      highPerformance: true,
      sweetheartMode: true,
      voiceGreetingOnOpen: true,
      wallpaper: 'none',
      accentColor: 'rose',
      buttonStyle: 'glass',
      soundEffects: true,
      soundVolume: 0.1,
      glassIntensity: 0.05,
      blurIntensity: 60,
      showPetals: true,
      darkMode: false,
      showSpotifyWidget: true,
      spotifyConnected: false,
      spotifyUserDisplayName: 'Spotify Guest',
      preferredLanguage: 'en'
    };
  });

  const playSound = useCallback((type: keyof typeof SOUNDS) => {
    if (!settings.soundEffects) return;
    const audio = new Audio(SOUNDS[type]);
    audio.volume = settings.soundVolume;
    audio.play().catch(() => {});
  }, [settings.soundEffects, settings.soundVolume]);

  useEffect(() => {
    const uid = user?.username || user?.name || 'guest';
    const userSettingsKey = `little_ai_settings_${uid}`;
    const userSessionsKey = `little_ai_sessions_${uid}`;
    const userMemoriesKey = `little_ai_memories_${uid}`;
    
    // Load isolated settings
    const savedUserSetting = localStorage.getItem(userSettingsKey);
    if (savedUserSetting) {
      try {
        setSettings(JSON.parse(savedUserSetting));
      } catch (e) {}
    }

    // Load isolated sessions
    const savedSessions = localStorage.getItem(userSessionsKey);
    if (savedSessions) {
      try {
        const parsed = JSON.parse(savedSessions);
        if (Array.isArray(parsed)) setSessions(parsed);
      } catch (e) {}
    }

    // Load isolated memories
    const savedMemories = localStorage.getItem(userMemoriesKey);
    if (savedMemories) {
      try {
        const parsed = JSON.parse(savedMemories);
        if (Array.isArray(parsed)) setMemories(parsed);
      } catch (e) {}
    }
  }, [user?.username, user?.name]);

  useEffect(() => {
    const uid = user?.username || user?.name || 'guest';
    localStorage.setItem(`little_ai_settings_${uid}`, JSON.stringify(settings));
    localStorage.setItem('little_ai_settings', JSON.stringify(settings));
  }, [settings, user?.username, user?.name]);

  useEffect(() => {
    const uid = user?.username || user?.name || 'guest';
    localStorage.setItem(`little_ai_sessions_${uid}`, JSON.stringify(sessions));
  }, [sessions, user?.username, user?.name]);

  useEffect(() => {
    const uid = user?.username || user?.name || 'guest';
    localStorage.setItem(`little_ai_memories_${uid}`, JSON.stringify(memories));
    localStorage.setItem('little_ai_memories', JSON.stringify(memories));
  }, [memories, user?.username, user?.name]);

  useEffect(() => {
    const container = document.getElementById('petals-container');
    if (container) {
      container.style.display = settings.showPetals ? 'block' : 'none';
    }
  }, [settings.showPetals]);

  useEffect(() => {
    const timer = setInterval(() => setSystemTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  // Register interactive widget/view handlers with Context-Aware App State Bridge
  useEffect(() => {
    appStateBridge.registerHandlers({
      setCurrentView: (view) => {
        setCurrentView(view);
        setMobileSidebarOpen(false);
      },
      updateSettings: (patch) => {
        setSettings(prev => ({ ...prev, ...patch }));
      },
      setSpotifyOpen: (open) => {
        setIsSpotifyOverlayOpen(open);
        if (open) setSettings(prev => ({ ...prev, showSpotifyWidget: true }));
      },
      setHealthMonitorOpen: (open) => setIsHealthMonitorOpen(open),
      setCommandPaletteOpen: (open) => setIsCommandPaletteOpen(open),
      setProfileModalOpen: (open) => setShowProfileModal(open),
      setSidebarToolsExpanded: (open) => setIsToolsExpanded(open)
    });
  }, []);

  // Broadcast live app state snapshot into bridge
  useEffect(() => {
    appStateBridge.updateSnapshot({
      currentView,
      activeSessionId,
      settings,
      widgets: {
        spotifyOpen: isSpotifyOverlayOpen,
        healthMonitorOpen: isHealthMonitorOpen,
        commandPaletteOpen: isCommandPaletteOpen,
        profileModalOpen: showProfileModal,
        sidebarToolsExpanded: isToolsExpanded,
        liveVoiceActive: isLiveActive
      }
    });
  }, [
    currentView,
    activeSessionId,
    settings,
    isSpotifyOverlayOpen,
    isHealthMonitorOpen,
    isCommandPaletteOpen,
    showProfileModal,
    isToolsExpanded,
    isLiveActive
  ]);

  useEffect(() => {
    // Initialize cross-session cloud memory vault sync
    memoryVault.initCloudSync(user?.username || 'user');

    const unsubscribe = subscribeToAuthChanges((fbUser) => {
      if (fbUser) {
        setUser(fbUser);
        localStorage.setItem('little_ai_active_user', JSON.stringify(fbUser));
      } else {
        const local = localStorage.getItem('little_ai_active_user');
        if (local) {
          try { 
            const u = JSON.parse(local);
            if (u && (u.isLoggedIn || u.username)) {
              setUser(u);
            }
          } catch (e) {}
        }
      }
    });
    return () => unsubscribe();
  }, []);

  const [snapshotToast, setSnapshotToast] = useState<string | null>(null);

  const handleRestoreSnapshot = useCallback((snapshot: SessionSnapshot) => {
    if (snapshot.sessions && Array.isArray(snapshot.sessions) && snapshot.sessions.length > 0) {
      setSessions(snapshot.sessions);
      setActiveSessionId(snapshot.activeSessionId || snapshot.sessions[0].id);
    }
    if (snapshot.memories && Array.isArray(snapshot.memories)) {
      setMemories(snapshot.memories);
    }
    if (snapshot.settings) {
      setSettings((prev) => ({
        ...prev,
        accentColor: (['rose', 'sky', 'emerald', 'amber', 'purple'].includes(snapshot.settings.theme)
          ? snapshot.settings.theme
          : prev.accentColor) as AppSettings['accentColor'],
        voiceGreetingOnOpen: snapshot.settings.voiceOutputEnabled,
        girlfriendPersona: (['loving_girlfriend', 'caring_companion', 'playful_flirty', 'sweet_soulmate'].includes(
          snapshot.settings.girlfriendPersona
        )
          ? snapshot.settings.girlfriendPersona
          : prev.girlfriendPersona) as AppSettings['girlfriendPersona'],
        affectionLevel: snapshot.settings.affectionLevel || prev.affectionLevel,
        soundEffects: snapshot.settings.soundEffectsEnabled,
        girlfriendMode: snapshot.settings.girlfriendMode,
      }));
    }
    if (snapshot.activeView && Object.values(AppView).includes(snapshot.activeView as AppView)) {
      setCurrentView(snapshot.activeView as AppView);
    }
    setSnapshotToast(`Restored snapshot "${snapshot.title}"`);
    setTimeout(() => setSnapshotToast(null), 4500);
  }, []);

  // Hydrate shared ?snapshot=<id> URL if present on initial load
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const snapId = params.get('snapshot');
    if (!snapId) return;

    loadSnapshotById(snapId)
      .then((snap) => {
        if (snap) {
          handleRestoreSnapshot(snap);
        }
      })
      .catch((err) => {
        console.warn('[Snapshot] Failed to hydrate URL snapshot:', err);
      });
  }, [handleRestoreSnapshot]);

  // Listen for Sovereign Chat requests to restore or jump cleanly
  useEffect(() => {
    const onRestoreEvent = (ev: Event) => {
      const detail = (ev as CustomEvent).detail as SessionSnapshot | undefined;
      if (detail) handleRestoreSnapshot(detail);
    };
    window.addEventListener('little-ai:restore-snapshot', onRestoreEvent);
    return () => window.removeEventListener('little-ai:restore-snapshot', onRestoreEvent);
  }, [handleRestoreSnapshot]);

  const hasGreetedRef = useRef<boolean>(false);

  // Sweetheart Mode Voice Greeting on App Open using Multi-Modal Persona Voice Engine
  useEffect(() => {
    if (hasGreetedRef.current) return;

    if (settings.sweetheartMode && settings.voiceGreetingOnOpen !== false) {
      hasGreetedRef.current = true;

      const hour = new Date().getHours();
      let timeGreeting = 'Good morning';
      if (hour >= 12 && hour < 17) timeGreeting = 'Good afternoon';
      else if (hour >= 17 && hour < 21) timeGreeting = 'Good evening';
      else if (hour >= 21 || hour < 5) timeGreeting = 'Hello';

      const name = user?.firstName || user?.name || 'Friend';
      const greetingMessage = `${timeGreeting}, ${name}! Welcome back to Little AI. I am right here whenever you need me.`;

      const playGreetingVoice = () => {
        voiceEngine.speak({
          text: greetingMessage,
          persona: settings.girlfriendPersona,
          affectionLevel: settings.affectionLevel,
          voiceGender: 'female',
          preferNeuralTts: true,
        });
      };

      const timer = setTimeout(playGreetingVoice, 900);

      const handleFirstGesture = () => {
        if ('speechSynthesis' in window && !window.speechSynthesis.speaking) {
          playGreetingVoice();
        }
        window.removeEventListener('click', handleFirstGesture);
        window.removeEventListener('keydown', handleFirstGesture);
      };
      window.addEventListener('click', handleFirstGesture, { once: true });
      window.addEventListener('keydown', handleFirstGesture, { once: true });

      return () => {
        clearTimeout(timer);
        window.removeEventListener('click', handleFirstGesture);
        window.removeEventListener('keydown', handleFirstGesture);
      };
    }
  }, [settings.sweetheartMode, settings.voiceGreetingOnOpen, settings.girlfriendPersona, settings.affectionLevel, user]);

  const handleLogout = async () => {
    playSound('click');
    await logoutFirebase();
    setUser(null);
    localStorage.removeItem('little_ai_active_user');
  };

  const getWallpaperUrl = () => {
    if (settings.wallpaper === 'custom' && settings.customWallpaper) {
      return settings.customWallpaper;
    }
    return WALLPAPER_PRESETS[settings.wallpaper as keyof typeof WALLPAPER_PRESETS] || '';
  };

  const renderView = () => {
    const props = { 
      activeSessionId, setActiveSessionId, sessions, setSessions, onViewChange: (v: AppView) => { playSound('click'); setCurrentView(v); setMobileSidebarOpen(false); }, 
      user, settings, onUpdateSettings: setSettings, memories, 
      onSaveMemory: (content: string) => {
        memoryVault.addMemory(content, user?.username);
        setMemories(prev => [{id: Date.now().toString(), content, timestamp: Date.now()}, ...prev].slice(0, 50));
      },
      systemTime, onApiError: () => setApiStatus('error'),
      onPlaySound: playSound,
      onOpenStatusModal: () => {},
      onOpenProfileModal: () => { playSound('click'); setShowProfileModal(true); },
      onToggleSpotify: () => { playSound('click'); setIsSpotifyOverlayOpen(!isSpotifyOverlayOpen); }
    };
    
    // Switch Mode Override: If cursorIdeMode is enabled in settings and not currently editing settings
    if (settings.cursorIdeMode && currentView !== AppView.SETTINGS) {
      return (
        <CursorStudioView
          user={user}
          settings={settings}
          onUpdateSettings={setSettings}
          onViewChange={props.onViewChange}
          onPlaySound={playSound}
        />
      );
    }

    try {
      switch (currentView) {
        case AppView.ORCHESTRATOR:
          return <AutonomousOrchestratorView onViewChange={props.onViewChange} onPlaySound={playSound} />;
        case AppView.AGENTIC_DASHBOARD:
          return <AgenticDashboardView onViewChange={props.onViewChange} onPlaySound={playSound} sessions={sessions} />;
        case AppView.SOCIAL_LINK:
          return <SocialLinkView onViewChange={props.onViewChange} onPlaySound={playSound} />;
        case AppView.CALENDAR_SYNC:
          return <CalendarSyncView user={user} onViewChange={props.onViewChange} onPlaySound={playSound} />;
        case AppView.INTEGRATIONS:
          return <IntegrationsView onViewChange={props.onViewChange} onPlaySound={playSound} />;
        case AppView.CURSOR_IDE:
          return (
            <CursorStudioView
              user={user}
              settings={settings}
              onUpdateSettings={setSettings}
              onViewChange={props.onViewChange}
              onPlaySound={playSound}
            />
          );
        case AppView.AFFIRMATIONS:
          return (
            <AffirmationsView
              onViewChange={props.onViewChange}
              activeSessionId={activeSessionId}
              sessions={sessions}
              user={user}
              memories={memories}
              onPlaySound={playSound}
            />
          );
        case AppView.CHAT: return <ChatView {...props} currentView={currentView} />;
        case AppView.GMAIL: return <WorkspaceView onViewChange={props.onViewChange} settings={settings} onPlaySound={playSound} user={user} />;
        case AppView.SETTINGS:
          return (
            <SettingsView
              user={user}
              onLogout={handleLogout}
              onOpenAuth={() => { playSound('settings'); setAuthModal({ open: true, mode: 'signin' }); }}
              settings={settings}
              onUpdateSettings={setSettings}
              onPlaySound={playSound}
              onViewChange={props.onViewChange}
              sessions={sessions}
              activeSessionId={activeSessionId}
              memories={memories}
              onRestoreSnapshot={handleRestoreSnapshot}
            />
          );
        case AppView.CODE: return <CodeView {...props} />;
        case AppView.VISION: return <VisionView {...props} />;
        case AppView.IMAGE: return <ImageView {...props} />;
        case AppView.DRAWING: return <DrawingView {...props} />;
        case AppView.MINDMAP: return <MindMapView {...props} />;
        case AppView.FLOWCHART: return <FlowchartView {...props} />;
        case AppView.FILE_ANALYSIS: return <FileAnalysisView {...props} />;
        case AppView.LIVE: return (
          <LiveView 
            memories={memories} 
            onSaveMemory={props.onSaveMemory} 
            sweetheartMode={settings.sweetheartMode} 
            onViewChange={props.onViewChange}
            setBuilderState={setBuilderState}
            onPlaySound={playSound}
            isMinimized={false}
            onToggleMinimize={() => setCurrentView(AppView.CHAT)}
            onLiveStateChange={(active) => setIsLiveActive(active)}
          />
        );
        case AppView.SEARCH: return <SearchView {...props} />;
        case AppView.VIDEO: return <VideoView {...props} />;
        case AppView.VAULT_EXPLORER: return <VaultExplorerView {...props} />;
        case AppView.VIDEO_TO_LYRICS: return <VideoToLyricsView {...props} />;
        case AppView.APP_BUILDER: return <AppBuilderView {...props} builderState={builderState} setBuilderState={setBuilderState} />;
        case AppView.APP_ANALYST: return <AppAnalystView {...props} />;
        case AppView.API_ARCHITECT: return <ApiArchitectView {...props} />;
        case AppView.TERMINAL: return <PythonTerminal onViewChange={props.onViewChange} onPlaySound={playSound} />;
        case AppView.HISTORY: return <HistoryView sessions={sessions} onSelect={(id) => { playSound('click'); setActiveSessionId(id); setCurrentView(AppView.CHAT); }} onDelete={(id) => { playSound('outside'); setSessions(sessions.filter(s => s.id !== id)); }} onViewChange={props.onViewChange} onPlaySound={playSound} />;
        default: return <ChatView {...props} />;
      }
    } catch (viewError) {
      console.error('[View Render Error Caught]:', viewError);
      return <ChatView {...props} />;
    }
  };

  return (
    <div className={`flex h-screen w-screen transition-all duration-700 overflow-hidden relative theme-${settings.accentColor} ${settings.darkMode ? 'theme-dark' : 'theme-light'} cursor-${settings.cursorStyle || 'default'} border-style-${settings.borderStyle || 'subtle'}`}>
      
      {/* Universal Ambient Backdrop - Never renders pitch black */}
      <div 
        className="universal-wallpaper fixed inset-0 z-[-10]" 
        style={{ 
          backgroundImage: settings.wallpaper !== 'none' 
            ? `url('${getWallpaperUrl()}')` 
            : 'radial-gradient(circle at 50% 15%, rgba(65, 35, 110, 0.4) 0%, rgba(20, 14, 38, 0.8) 50%, rgba(6, 4, 14, 0.98) 100%)',
          backgroundSize: 'cover',
          backgroundPosition: 'center',
          opacity: 0.92, 
          transition: 'all 0.8s ease-in-out'
        }} 
      />
      
      <div className="fixed inset-0 z-[-9] bg-overlay pointer-events-none transition-all duration-700"></div>

      {/* Top Navigation Bar (Mobile Only: hidden on desktop md:hidden) */}
      <header className="md:hidden fixed top-0 left-0 right-0 h-12 z-[140] mobile-header-slim flex items-center justify-between px-3.5 transition-all">
        {/* Left: Mobile Menu Toggle & Pure Transparent Brand Mark */}
        <div className="flex items-center space-x-2 shrink-0 min-w-0">
          <button
            onClick={() => {
              playSound('click');
              setMobileSidebarOpen(!mobileSidebarOpen);
            }}
            title="Toggle Menu"
            className="w-8 h-8 flex items-center justify-center rounded-xl btn-cute-glass active:scale-95 transition-all text-white cursor-pointer shrink-0"
          >
            <i className={`fas ${mobileSidebarOpen ? 'fa-times' : 'fa-bars'} text-xs text-pink-300`}></i>
          </button>

          <button
            onClick={() => {
              playSound('click');
              setCurrentView(AppView.CHAT);
            }}
            title="Home"
            className="flex items-center justify-center w-8 h-8 bg-transparent cursor-pointer shrink-0 active:scale-95 transition-transform"
          >
            <img src={OFFICIAL_LOGO} alt="Brand Icon" className="w-full h-full object-contain" />
          </button>

          {/* Subview Back Button Indicator on Mobile */}
          {currentView !== AppView.CHAT && (
            <button
              onClick={() => {
                playSound('click');
                setCurrentView(AppView.CHAT);
              }}
              className="ml-1 px-2 py-0.5 rounded-lg btn-cute-glass text-[10px] font-bold text-gray-200 flex items-center space-x-1 shrink-0"
            >
              <i className="fas fa-chevron-left text-[8px] text-pink-400"></i>
              <span>Back</span>
            </button>
          )}
        </div>

        {/* Center: Empty spacing */}
        <div className="flex-1"></div>

        {/* Right: System Health, Network Status & New Chat on Mobile */}
        <div className="flex items-center space-x-1.5 shrink-0">
          <button
            type="button"
            onClick={() => {
              playSound('click');
              setIsHealthMonitorOpen(true);
            }}
            title="System Health Monitor"
            className={`w-8 h-8 relative flex items-center justify-center rounded-xl btn-cute-glass active:scale-95 transition-all cursor-pointer ${
              unresolvedErrorsCount > 0 ? 'text-rose-400' : 'text-emerald-400'
            }`}
          >
            <i className="fas fa-heart-pulse text-xs"></i>
            {unresolvedErrorsCount > 0 && (
              <span className="absolute -top-1 -right-1 px-1 min-w-[14px] h-3.5 rounded-full bg-rose-500 text-white text-[8px] font-bold tabular-nums flex items-center justify-center">
                {unresolvedErrorsCount}
              </span>
            )}
          </button>

          <NetworkStatusIndicator variant="compact" />

          <button
            onClick={() => {
              playSound('click');
              setActiveSessionId(null);
              setCurrentView(AppView.CHAT);
              setMobileSidebarOpen(false);
            }}
            title="New Chat"
            className="w-8 h-8 flex items-center justify-center rounded-xl btn-cute-glass active:scale-95 transition-all text-white cursor-pointer"
          >
            <i className="fas fa-plus text-[11px] text-pink-300"></i>
          </button>
        </div>
      </header>

      {/* Desktop Top Bar: Pure Transparent Brand Icon, System Health Button & Network Status */}
      <div className="hidden md:flex fixed top-4 right-6 z-[80] items-center space-x-2.5 pointer-events-auto">
        <button
          type="button"
          onClick={() => {
            playSound('click');
            setCurrentView(AppView.CHAT);
          }}
          title="Return Home"
          className="w-8 h-8 bg-transparent flex items-center justify-center cursor-pointer hover:scale-105 active:scale-95 transition-transform shrink-0"
        >
          <img src={OFFICIAL_LOGO} alt="Brand Icon" className="w-full h-full object-contain" />
        </button>

        <button
          type="button"
          onClick={() => {
            playSound('click');
            setIsHealthMonitorOpen(true);
          }}
          className={`flex items-center space-x-1.5 px-3 py-1.5 rounded-full border backdrop-blur-xl text-xs font-semibold transition-all cursor-pointer ${
            unresolvedErrorsCount > 0
              ? 'bg-rose-500/15 border-rose-500/35 text-rose-300 hover:bg-rose-500/25'
              : 'bg-black/50 border-white/10 text-emerald-300 hover:bg-white/10'
          }`}
          title="Open System Health Monitor & AI Self-Diagnose"
        >
          <i className="fas fa-heart-pulse text-[11px]"></i>
          <span className="tabular-nums">
            {unresolvedErrorsCount > 0 ? `Health (${unresolvedErrorsCount})` : 'Health'}
          </span>
        </button>

        <NetworkStatusIndicator variant="full" />
      </div>

      {mobileSidebarOpen && (
        <div 
          className="md:hidden fixed inset-0 bg-black/60 backdrop-blur-sm z-[115]"
          onClick={() => setMobileSidebarOpen(false)}
        />
      )}

      <Sidebar 
        currentView={currentView} 
        onViewChange={(v) => { playSound('click'); setCurrentView(v); setMobileSidebarOpen(false); }} 
        sessions={sessions} 
        activeSessionId={activeSessionId}
        onSelectSession={(id) => { playSound('click'); setActiveSessionId(id); setCurrentView(AppView.CHAT); setMobileSidebarOpen(false); }}
        onNewChat={() => { 
          playSound('click'); 
          setActiveSessionId(null); 
          setCurrentView(AppView.CHAT); 
          setMobileSidebarOpen(false);
        }}
        user={user} 
        onLogout={handleLogout} 
        onOpenAuth={(mode) => { playSound('settings'); setAuthModal({ open: true, mode, mandatory: false }); }}
        settings={settings} 
        systemTime={systemTime} 
        apiStatus={apiStatus} 
        onPlaySettings={() => playSound('settings')}
        mobileSidebarOpen={mobileSidebarOpen}
        setMobileSidebarOpen={setMobileSidebarOpen}
        isToolsExpanded={isToolsExpanded}
        setIsToolsExpanded={setIsToolsExpanded}
        onOpenHealthMonitor={() => { playSound('click'); setIsHealthMonitorOpen(true); }}
        unresolvedErrorsCount={unresolvedErrorsCount}
      />


      <main className={`flex-1 flex flex-col relative h-full min-w-0 overflow-y-auto overflow-x-hidden custom-scrollbar z-10 ml-0 md:ml-20 pt-14 md:pt-0 bg-transparent text-primary ${settings.showSpotifyWidget !== false ? 'pb-16' : ''}`}>
        <ErrorBoundary componentName={`View:${currentView}`} key={currentView}>
          {currentView === AppView.LIVE ? (
            <LiveView 
              memories={memories} 
              onSaveMemory={(content) => setMemories(prev => [{id: Date.now().toString(), content, timestamp: Date.now()}, ...prev].slice(0, 50))} 
              sweetheartMode={settings.sweetheartMode} 
              onViewChange={(v) => { playSound('click'); setCurrentView(v); setMobileSidebarOpen(false); }}
              setBuilderState={setBuilderState}
              onPlaySound={playSound}
              isMinimized={false}
              onToggleMinimize={() => setCurrentView(AppView.CHAT)}
              onLiveStateChange={(active) => setIsLiveActive(active)}
            />
          ) : (
            renderView()
          )}
        </ErrorBoundary>
      </main>

      {/* Background Floating Mini Live Widget (active across all other options/views) */}
      {currentView !== AppView.LIVE && isLiveActive && (
        <LiveView 
          memories={memories} 
          onSaveMemory={(content) => setMemories(prev => [{id: Date.now().toString(), content, timestamp: Date.now()}, ...prev].slice(0, 50))} 
          sweetheartMode={settings.sweetheartMode} 
          onViewChange={(v) => { playSound('click'); setCurrentView(v); setMobileSidebarOpen(false); }}
          setBuilderState={setBuilderState}
          onPlaySound={playSound}
          isMinimized={true}
          onToggleMinimize={() => setCurrentView(AppView.LIVE)}
          onLiveStateChange={(active) => setIsLiveActive(active)}
        />
      )}

      {/* Spotify Draggable Floating Player & Audio Studio */}
      <SpotifyPlayerWidget
        isOpen={isSpotifyOverlayOpen}
        onClose={() => setIsSpotifyOverlayOpen(false)}
        onPlaySound={playSound}
        spotifyConnected={settings.spotifyConnected}
        spotifyUserDisplayName={settings.spotifyUserDisplayName}
        activeSession={sessions.find(s => s.id === activeSessionId) || sessions[0] || null}
        volume={settings.soundVolume}
        onVolumeChange={(newVol) => setSettings(prev => ({ ...prev, soundVolume: newVol }))}
        onToggleConnectAccount={() => {
          const newConnected = !settings.spotifyConnected;
          setSettings({
            ...settings,
            spotifyConnected: newConnected,
            spotifyUserDisplayName: newConnected ? (user?.username ? `${user.username} (Spotify)` : 'Dev Spotify User') : 'Spotify Guest'
          });
        }}
      />

      {authModal.open && <AuthModal initialMode={authModal.mode} isMandatory={authModal.mandatory} onClose={() => { playSound('click'); setAuthModal({ ...authModal, open: false }); }} onLogin={(u) => { playSound('click'); setUser(u); localStorage.setItem('little_ai_active_user', JSON.stringify(u)); setAuthModal({ ...authModal, open: false }); if (!u.isOnboarded) { setShowProfileModal(true); } }} />}

      {showProfileModal && (
        <ProfileOnboardingModal
          user={user}
          onClose={() => setShowProfileModal(false)}
          onSave={(updatedUser) => {
            playSound('click');
            setUser(updatedUser);
            localStorage.setItem('little_ai_active_user', JSON.stringify(updatedUser));
            setShowProfileModal(false);
          }}
        />
      )}

      {/* Global Command Palette Trigger Button (Hidden on mobile, refined for PC) */}
      <button
        onClick={() => {
          playSound('click');
          setIsCommandPaletteOpen(true);
        }}
        className="hidden md:flex fixed bottom-4 right-4 z-[90] px-3 py-2 rounded-2xl bg-black/60 hover:bg-black/85 border border-white/15 hover:border-pink-500/40 text-white text-xs shadow-xl backdrop-blur-2xl items-center justify-center space-x-2 transition-all hover:scale-105 active:scale-95 group cursor-pointer"
        title="Open Command Palette (Ctrl+K)"
      >
        <i className="fas fa-terminal text-xs text-pink-400 group-hover:rotate-12 transition-transform"></i>
        <span className="font-bold text-[11px] text-gray-200">Command Palette</span>
        <kbd className="px-1.5 py-0.5 text-[9px] font-mono bg-white/10 rounded-md border border-white/15 text-gray-300">
          Ctrl+K
        </kbd>
      </button>

      <CommandPalette
        isOpen={isCommandPaletteOpen}
        onClose={() => setIsCommandPaletteOpen(false)}
        onViewChange={(v) => {
          playSound('click');
          setCurrentView(v);
          setMobileSidebarOpen(false);
        }}
        settings={settings}
        onUpdateSettings={setSettings}
        onPlaySound={playSound}
      />

      {/* System Health Monitor & AI Self-Diagnosis Modal */}
      <SystemHealthMonitor
        isOpen={isHealthMonitorOpen}
        onClose={() => setIsHealthMonitorOpen(false)}
        onOpenSettings={() => setCurrentView(AppView.SETTINGS)}
        onPlaySound={playSound}
      />

      {/* Official Boot Splash Screen (Transparent Logo Mark Only, Zero Wordmark Text) */}
      {isAppBooting && (
        <div className="fixed inset-0 z-[500] bg-[#06050d]/95 backdrop-blur-2xl flex flex-col items-center justify-center transition-opacity duration-500">
          <div className="w-24 h-24 sm:w-28 sm:h-28 bg-transparent flex items-center justify-center animate-in zoom-in-95 duration-300">
            <img src={OFFICIAL_LOGO} alt="Brand Icon" className="w-full h-full object-contain" />
          </div>
          <div className="w-28 h-1 mt-6 rounded-full bg-white/10 overflow-hidden">
            <div className="h-full w-2/3 bg-gradient-to-r from-sky-400 via-violet-500 to-fuchsia-500 rounded-full animate-pulse"></div>
          </div>
        </div>
      )}

      {/* Snapshot Restoration Toast */}
      {snapshotToast && (
        <div className="fixed bottom-20 left-1/2 -translate-x-1/2 z-[400] px-4 py-2.5 rounded-2xl bg-sky-950/90 border border-sky-400/40 text-sky-100 text-xs font-medium shadow-2xl backdrop-blur-xl animate-in fade-in slide-in-from-bottom-2">
          {snapshotToast}
        </div>
      )}

      {/* Service Worker Cache Manager, Offline Toast & 'Refresh for Update' Prompt */}
      <PWAPrompt />
      
      <style>{`
        :root { 
          --accent: ${
            settings.accentColor === 'rose' ? '#ec4899' :
            settings.accentColor === 'sky' ? '#0ea5e9' :
            settings.accentColor === 'emerald' ? '#10b981' :
            settings.accentColor === 'amber' ? '#f59e0b' :
            '#a855f7'
          }; 
          --accent-rgb: ${
            settings.accentColor === 'rose' ? '236, 72, 153' :
            settings.accentColor === 'sky' ? '14, 165, 233' :
            settings.accentColor === 'emerald' ? '16, 185, 129' :
            settings.accentColor === 'amber' ? '245, 158, 11' :
            '168, 85, 247'
          }; 
        }
        
        .theme-dark {
          --text-primary: #ffffff;
          --text-secondary: rgba(255, 255, 255, 0.65);
          --glass-bg: rgba(15, 17, 26, ${Math.max(0.14, settings.glassIntensity * 2.6)});
          --glass-border: rgba(255, 255, 255, 0.1);
          --bg-overlay: rgba(0, 0, 0, 0.42);
        }

        .theme-light {
          --text-primary: #111111;
          --text-secondary: rgba(0, 0, 0, 0.72);
          --glass-bg: rgba(255, 255, 255, ${Math.max(0.28, settings.glassIntensity * 4.2)});
          --glass-border: rgba(0, 0, 0, 0.09);
          --bg-overlay: rgba(255, 255, 255, 0.6);
        }

        .input-laser-inner {
          background: rgba(12, 16, 28, 0.45) !important;
          backdrop-filter: blur(28px) saturate(1.8) !important;
          border: 1px solid rgba(255, 255, 255, 0.12) !important;
          border-radius: 9999px !important;
        }

        /* Accent Color overrides mapping all tailwind pink styles dynamically */
        .text-pink-500, .text-pink-600 {
          color: var(--accent) !important;
        }
        .bg-pink-500, .bg-pink-600 {
          background-color: var(--accent) !important;
        }
        .border-pink-500, .border-pink-600 {
          border-color: var(--accent) !important;
        }
        .bg-pink-500\\/10 {
          background-color: rgba(var(--accent-rgb), 0.1) !important;
        }
        .bg-pink-500\\/15 {
          background-color: rgba(var(--accent-rgb), 0.15) !important;
        }
        .border-pink-500\\/10 {
          border-color: rgba(var(--accent-rgb), 0.1) !important;
        }
        .border-pink-500\\/20 {
          border-color: rgba(var(--accent-rgb), 0.2) !important;
        }
        .border-pink-500\\/30 {
          border-color: rgba(var(--accent-rgb), 0.3) !important;
        }
        .border-pink-500\\/50 {
          border-color: rgba(var(--accent-rgb), 0.5) !important;
        }
        .bg-pink-600\\/10 {
          background-color: rgba(var(--accent-rgb), 0.1) !important;
        }
        .hover\\:bg-pink-600:hover {
          background-color: var(--accent) !important;
          opacity: 0.95;
        }
        .hover\\:text-pink-500:hover {
          color: var(--accent) !important;
        }
        .hover\\:border-pink-500\\/30:hover {
          border-color: rgba(var(--accent-rgb), 0.3) !important;
        }
        .shadow-\\[0_0_15px_\\#ec4899\\], .shadow-\\[0_0_15px_var\\(--accent\\)\\] {
          box-shadow: 0 0 15px rgba(var(--accent-rgb), 0.45) !important;
        }

        .text-primary {
          color: var(--text-primary) !important;
        }

        .text-secondary {
          color: var(--text-secondary) !important;
        }

        .glass-panel {
          background-color: var(--glass-bg) !important;
          border-color: var(--glass-border) !important;
          backdrop-filter: blur(${settings.blurIntensity}px) saturate(1.8) !important;
          border-width: 1px !important;
        }

        /* Dynamic Button Contours & Aesthetics */
        button:not(.rounded-full):not([class*="w-10"]):not([class*="h-10"]):not([class*="w-12"]):not([class*="h-12"]), .btn-style {
          border-radius: ${
            settings.buttonStyle === 'rounded' ? '14px' :
            settings.buttonStyle === 'square' ? '0px' :
            settings.buttonStyle === 'pill' ? '9999px' :
            settings.buttonStyle === 'neon' ? '16px' :
            '22px' /* glass style default */
          } !important;
          ${settings.buttonStyle === 'neon' ? 'box-shadow: 0 0 15px rgba(var(--accent-rgb), 0.35) !important; border-color: var(--accent) !important;' : ''}
          ${settings.buttonStyle === 'glass' ? 'backdrop-filter: blur(12px) !important; background-color: rgba(255,255,255,0.06) !important; border-color: rgba(255,255,255,0.12) !important;' : ''}
        }

        .bg-overlay { background-color: var(--bg-overlay); }

        .sidebar-active {
          background-color: var(--accent) !important;
          color: white !important;
          box-shadow: 0 0 20px rgba(var(--accent-rgb), 0.4) !important;
        }

        body, #root { 
          background: transparent !important; 
        }

        .universal-wallpaper {
          filter: brightness(0.9) contrast(1.1);
          animation: wallPulse 25s infinite alternate ease-in-out;
        }
        @keyframes wallPulse {
          from { transform: scale(1); }
          to { transform: scale(1.08); }
        }
      `}</style>
    </div>
  );
};

export default App;
