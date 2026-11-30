
import React, { useState } from 'react';
import { AppView, ChatSession, User } from '../types';
import { AppSettings } from '../App';
import { PWAInstallButton } from './PWAInstallButton';

import { appStateBridge } from '../services/appStateBridge';

const OFFICIAL_LOGO = '/assets/aistudio/file_000000001d648208b41597b0b973c41d_46c5f3da.png';

interface SidebarProps {
  currentView: AppView;
  onViewChange: (view: AppView) => void;
  sessions: ChatSession[];
  activeSessionId: string | null;
  onSelectSession: (id: string) => void;
  onNewChat: () => void;
  user: User | null;
  onLogout: () => void;
  onOpenAuth: (mode: 'signin' | 'signup') => void;
  settings: AppSettings;
  systemTime: Date;
  apiStatus?: 'stable' | 'error';
  onPlaySettings?: () => void;
  mobileSidebarOpen?: boolean;
  setMobileSidebarOpen?: (open: boolean) => void;
  isToolsExpanded: boolean;
  setIsToolsExpanded: (open: boolean) => void;
  onOpenHealthMonitor?: () => void;
  unresolvedErrorsCount?: number;
}

const Sidebar: React.FC<SidebarProps> = ({ 
  currentView, 
  onViewChange, 
  user,
  onOpenAuth,
  onNewChat,
  systemTime,
  apiStatus = 'stable',
  onPlaySettings,
  settings,
  sessions,
  activeSessionId,
  onSelectSession,
  mobileSidebarOpen = false,
  setMobileSidebarOpen,
  isToolsExpanded,
  setIsToolsExpanded,
  onOpenHealthMonitor,
  unresolvedErrorsCount = 0
}) => {
  const specializedTools = [
    { view: AppView.ORCHESTRATOR, icon: 'fa-diagram-successor', label: 'Autonomous Orchestrator', version: 'Queue AI' },
    { view: AppView.AFFIRMATIONS, icon: 'fa-sun', label: 'Daily Affirmations', version: 'Gemini AI' },
    { view: AppView.INTEGRATIONS, icon: 'fa-puzzle-piece', label: 'Apps & Integrations', version: 'Plugin Store' },
    { view: AppView.AGENTIC_DASHBOARD, icon: 'fa-robot', label: 'Agent Mission Control', version: 'v3.2' },
    { view: AppView.SOCIAL_LINK, icon: 'fa-share-nodes', label: 'WhatsApp & Insta Hub', version: 'v3.2' },
    { view: AppView.CALENDAR_SYNC, icon: 'fa-calendar-days', label: 'Calendar & Day Planner', version: 'v3.2' },
    { view: AppView.TERMINAL, icon: 'fa-terminal', label: 'Terminal Mode', version: 'v3.2' },
    { view: AppView.CURSOR_IDE, icon: 'fa-laptop-code', label: 'Cursor IDE', version: 'v3.2' },
    { view: AppView.GMAIL, icon: 'fa-cubes', label: 'Workspace Hub', version: 'v3.2' },
    { view: AppView.API_ARCHITECT, icon: 'fa-server', label: 'API Architect', version: 'v3.2' },
    { view: AppView.APP_BUILDER, icon: 'fa-cube', label: 'App Builder (APK & Web)', version: 'v3.2' },
    { view: AppView.APP_ANALYST, icon: 'fa-shield-halved', label: 'App Analyst', version: 'v3.2' },
    { view: AppView.VAULT_EXPLORER, icon: 'fa-vault', label: 'Vault (100GB)', version: 'v3.2' },
    { view: AppView.IMAGE, icon: 'fa-paintbrush', label: 'Image Lab (Multimodal)', version: 'v3.2' },
    { view: AppView.CODE, icon: 'fa-code', label: 'Code Master', version: 'v3.2' },
    { view: AppView.VISION, icon: 'fa-eye', label: 'Vision Hub', version: 'v3.2' },
    { view: AppView.SEARCH, icon: 'fa-globe', label: 'Web Intelligence', version: 'v3.2' },
    { view: AppView.VIDEO, icon: 'fa-film', label: 'Video Render', version: 'v3.2' },
  ];

  const handleToolClick = (view: AppView) => {
    onViewChange(view);
    setIsToolsExpanded(false);
  };

  const handleSettingsClick = () => {
    onPlaySettings?.();
    onViewChange(AppView.SETTINGS);
  };

  const iconColorClass = settings.darkMode ? 'text-white/80 hover:text-white' : 'text-black/80 hover:text-black';

  return (
    <>
      {/* Backdrop overlay for closing tools drawer when clicking outside */}
      {isToolsExpanded && (
        <div 
          className="fixed inset-0 bg-black/50 backdrop-blur-xs z-[120]"
          onClick={() => setIsToolsExpanded(false)}
        />
      )}

      <aside className={`fixed left-0 top-0 bottom-0 w-16 md:w-20 border-r border-white/10 flex flex-col items-center pt-16 pb-4 md:py-6 z-[130] bg-black/95 md:bg-black/40 backdrop-blur-3xl transition-all duration-300 ${mobileSidebarOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'}`}>
        {/* Brand Logo Button (Pure Icon, Transparent Background) */}
        <button
          onClick={() => { onViewChange(AppView.CHAT); setIsToolsExpanded(false); }}
          title="Home"
          className="w-10 h-10 md:w-11 md:h-11 mb-3 rounded-xl bg-transparent hover:scale-105 active:scale-95 transition-all flex items-center justify-center cursor-pointer shrink-0"
        >
          <img src={OFFICIAL_LOGO} alt="Brand Icon" className="w-full h-full object-contain" />
        </button>

        <button 
          onClick={() => { setIsToolsExpanded(!isToolsExpanded); onPlaySettings?.(); }}
          title="Instruments & Tools Drawer"
          className={`w-10 h-10 md:w-11 md:h-11 relative flex items-center justify-center transition-all duration-300 mb-3 rounded-xl ${
            isToolsExpanded ? 'sidebar-active text-white shadow-md' : `${iconColorClass} bg-white/10 backdrop-blur-xl border border-white/10 hover:bg-white/20`
          }`}
        >
          <i className={`fas ${isToolsExpanded ? 'fa-times' : 'fa-grip'} text-sm`}></i>
        </button>

        <div className="flex-1 w-full flex flex-col items-center space-y-3 overflow-y-auto custom-scrollbar py-1">
          {/* New Chat Button */}
          <button 
            onClick={() => { onNewChat(); setIsToolsExpanded(false); }} 
            title="New Chat" 
            className={`w-9 h-9 md:w-10 md:h-10 flex items-center justify-center rounded-xl transition-all ${!activeSessionId && currentView === AppView.CHAT ? 'sidebar-active text-white shadow-md' : `${iconColorClass} bg-white/10 border border-white/10 hover:bg-white/20`}`}
          >
            <i className="fas fa-plus text-xs text-white"></i>
          </button>

          {/* Main Chat Mode */}
          <button
            onClick={() => { onViewChange(AppView.CHAT); setIsToolsExpanded(false); }}
            title="Chat Studio"
            className={`w-9 h-9 md:w-10 md:h-10 flex items-center justify-center rounded-xl transition-all ${currentView === AppView.CHAT ? 'sidebar-active text-white shadow-md' : `${iconColorClass} bg-white/10 border border-white/10 hover:bg-white/20`}`}
          >
            <i className="fas fa-comment-dots text-xs"></i>
          </button>

          {/* Autonomous Orchestrator Quick Button */}
          <button
            onClick={() => { onViewChange(AppView.ORCHESTRATOR); setIsToolsExpanded(false); }}
            title="Autonomous Orchestrator"
            className={`w-9 h-9 md:w-10 md:h-10 flex items-center justify-center rounded-xl transition-all ${currentView === AppView.ORCHESTRATOR ? 'sidebar-active text-white shadow-md' : `${iconColorClass} bg-white/10 border border-white/10 hover:bg-white/20`}`}
          >
            <i className="fas fa-diagram-successor text-xs"></i>
          </button>

          {/* Coder Studio Mode (Terminal) */}
          <button
            onClick={() => { onViewChange(AppView.CURSOR_IDE); setIsToolsExpanded(false); }}
            title="Cursor Coder Studio"
            className={`w-9 h-9 md:w-10 md:h-10 flex items-center justify-center rounded-xl transition-all ${currentView === AppView.CURSOR_IDE ? 'sidebar-active text-white shadow-md' : `${iconColorClass} bg-white/10 border border-white/10 hover:bg-white/20`}`}
          >
            <i className="fas fa-terminal text-xs"></i>
          </button>
          
          <div className="w-6 h-[1px] bg-white/10 rounded-full my-1"></div>

          {sessions.slice(0, 6).map((session) => (
            <button 
              key={session.id}
              onClick={() => { onSelectSession(session.id); setIsToolsExpanded(false); }}
              title={session.title || 'Untitled Link'}
              className={`w-9 h-9 md:w-10 md:h-10 flex items-center justify-center rounded-xl transition-all group relative ${
                activeSessionId === session.id && currentView === AppView.CHAT 
                  ? 'sidebar-active text-white shadow-md' 
                  : `${iconColorClass} bg-white/5 border border-white/5 hover:bg-white/10`
              }`}
            >
              <i className="far fa-message text-[10px]"></i>
              <div className="absolute left-full ml-3 px-2.5 py-1 bg-black/90 backdrop-blur-xl border border-white/10 rounded-lg text-[9px] text-white opacity-0 group-hover:opacity-100 pointer-events-none transition-all whitespace-nowrap z-[200]">
                {session.title || 'Untitled Link'}
              </div>
            </button>
          ))}

          {/* Chat History View Button */}
          <button 
            onClick={() => { onViewChange(AppView.HISTORY); setIsToolsExpanded(false); }} 
            title="Chat History"
            className={`w-9 h-9 md:w-10 md:h-10 flex items-center justify-center rounded-xl transition-all ${currentView === AppView.HISTORY ? 'sidebar-active text-white shadow-md' : `${iconColorClass} bg-white/10 border border-white/10 hover:bg-white/20`}`}
          >
            <i className="fas fa-history text-xs"></i>
          </button>
        </div>

        <div className="mt-auto flex flex-col items-center space-y-3 pt-2">
          <button
            type="button"
            onClick={() => {
              setIsToolsExpanded(false);
              if (onOpenHealthMonitor) {
                onOpenHealthMonitor();
              } else {
                appStateBridge.controlWidget('health_monitor', 'open');
              }
            }}
            title="System Health Monitor & AI Self-Diagnose"
            className={`w-9 h-9 md:w-10 md:h-10 relative flex items-center justify-center rounded-xl transition-all border cursor-pointer ${
              unresolvedErrorsCount > 0
                ? 'bg-rose-500/15 border-rose-500/40 text-rose-400'
                : apiStatus === 'stable'
                ? 'bg-emerald-500/10 border-emerald-500/25 text-emerald-400 hover:bg-emerald-500/20'
                : 'bg-amber-500/15 border-amber-500/35 text-amber-300'
            }`}
          >
            <i className="fas fa-heart-pulse text-xs"></i>
            {unresolvedErrorsCount > 0 && (
              <span className="absolute -top-1 -right-1 px-1 min-w-[16px] h-4 rounded-full bg-rose-500 text-white text-[9px] font-bold tabular-nums flex items-center justify-center">
                {unresolvedErrorsCount}
              </span>
            )}
          </button>

          <div className={`text-[8px] md:text-[9px] font-mono font-bold tabular-nums ${settings.darkMode ? 'text-gray-300' : 'text-black/70'}`}>
            {systemTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
          </div>
          
          <button 
            onClick={() => { handleSettingsClick(); setIsToolsExpanded(false); }} 
            title="Settings"
            className={`w-9 h-9 md:w-10 md:h-10 flex items-center justify-center rounded-xl transition-all ${currentView === AppView.SETTINGS ? 'sidebar-active text-white shadow-md' : `${iconColorClass} bg-white/10 border border-white/10 hover:bg-white/20`}`}
          >
            <i className="fas fa-sliders text-xs"></i>
          </button>
          
          <button 
            onClick={() => { setIsToolsExpanded(false); user ? handleSettingsClick() : onOpenAuth('signin'); }}
            title="User Account"
            className="w-9 h-9 md:w-10 md:h-10 rounded-xl overflow-hidden border border-white/20 shadow-md hover:scale-105 transition-transform"
          >
            <img src={`https://api.dicebear.com/7.x/avataaars/svg?seed=${user?.username || 'Guest'}`} alt="avatar" className="w-full h-full object-cover" />
          </button>
        </div>
      </aside>

      <div className={`fixed left-16 md:left-20 top-0 bottom-0 bg-[#0a0a0c]/95 backdrop-blur-2xl border-r border-white/10 transition-all duration-300 z-[125] ${isToolsExpanded ? 'w-56 md:w-64 opacity-100' : 'w-0 opacity-0 pointer-events-none'} ${mobileSidebarOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'}`}>
        <div className="w-56 md:w-64 p-4 pt-16 md:pt-6 flex flex-col h-full overflow-y-auto custom-scrollbar">
          <div className="relative flex flex-col items-center text-center pt-1 pb-4 mb-4 border-b border-white/10">
            <button
              onClick={() => setIsToolsExpanded(false)}
              className="absolute right-0 top-0 text-gray-400 hover:text-white p-1.5 rounded-lg hover:bg-white/10 cursor-pointer"
              title="Close Drawer"
            >
              <i className="fas fa-times text-xs"></i>
            </button>
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-pink-500/20 to-purple-500/20 border border-purple-400/30 text-purple-300 flex items-center justify-center text-xl shrink-0">
              <i className="fas fa-grip" />
            </div>
            <span className="px-2.5 py-0.5 rounded-full bg-[rgba(var(--accent-rgb),0.12)] text-[var(--accent)] border border-[rgba(var(--accent-rgb),0.35)] text-[10px] font-mono font-bold whitespace-nowrap mt-4">v3.2</span>
            <h2 className="text-2xl font-black text-primary tracking-tighter text-center mt-3">Tools &amp; Features</h2>
            <p className="text-xs text-secondary mt-2 max-w-[200px] mx-auto text-center font-medium">Every Little AI feature, in one place.</p>
            <div className="w-12 h-1 bg-[rgba(var(--accent-rgb),0.4)] rounded-full mt-4" />
          </div>
          <div className="flex-1 space-y-1.5">
            {/* In-App PWA Install Action */}
            <div className="mb-2">
              <PWAInstallButton 
                variant="full" 
                className="w-full flex items-center justify-center space-x-2 py-2 px-3 rounded-xl bg-[var(--accent)] hover:opacity-90 text-white text-xs font-bold shadow-md transition-all cursor-pointer"
              />
            </div>

            {specializedTools.map((tool, idx) => (
              <button
                key={idx}
                onClick={() => handleToolClick(tool.view)}
                className={`w-full flex items-center justify-between p-2.5 rounded-2xl transition-all text-left border ${
                  currentView === tool.view ? 'sidebar-active border-transparent shadow-md' : 'bg-white/[0.04] border-white/10 hover:bg-white/[0.08]'
                }`}
              >
                <div className="flex items-center space-x-2.5 min-w-0 flex-1">
                  <span className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${currentView === tool.view ? 'bg-white/20 text-white' : 'bg-white/[0.06] border border-white/10 text-[var(--accent)]'}`}>
                    <i className={`fas ${tool.icon} text-xs`}></i>
                  </span>
                  <span className="text-xs font-bold tracking-wide truncate">{tool.label}</span>
                </div>
                <span className="text-[8px] font-mono px-1.5 py-0.5 rounded-md shrink-0 ml-1.5 bg-white/5 text-white/70 border border-white/10">
                  {tool.version}
                </span>
              </button>
            ))}
          </div>

          <div className="pt-3 border-t border-white/10 flex flex-col space-y-1 text-[9px] text-gray-400 font-mono">
            <div className="flex items-center justify-between">
              <span>Little AI Platform</span>
              <span className="px-2 py-0.5 rounded-md bg-[rgba(var(--accent-rgb),0.12)] text-[var(--accent)] font-bold border border-[rgba(var(--accent-rgb),0.35)]">v3.2 Active</span>
            </div>
            <div className="flex items-center justify-between text-[8px] text-[var(--accent)] font-semibold">
              <span>Engine</span>
              <span className="px-1.5 py-0.5 rounded bg-[rgba(var(--accent-rgb),0.12)] text-[var(--accent)] border border-[rgba(var(--accent-rgb),0.35)]">Little AI v3.2 Agent</span>
            </div>
          </div>
        </div>
      </div>
    </>
  );
};

export default Sidebar;
