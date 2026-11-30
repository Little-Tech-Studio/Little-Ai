import React, { useState, useEffect, useRef } from 'react';
import { AppView } from '../types';
import { AppSettings } from '../App';
import { appStateBridge } from '../services/appStateBridge';

interface CommandItem {
  id: string;
  title: string;
  subtitle: string;
  icon: string;
  category: 'Modes' | 'Views' | 'Settings';
  action: () => void;
  shortcut?: string;
}

interface CommandPaletteProps {
  isOpen: boolean;
  onClose: () => void;
  onViewChange: (view: AppView) => void;
  settings: AppSettings;
  onUpdateSettings: (settings: AppSettings) => void;
  onPlaySound?: (type: 'click' | 'settings' | 'scroll') => void;
}

export const CommandPalette: React.FC<CommandPaletteProps> = ({
  isOpen,
  onClose,
  onViewChange,
  settings,
  onUpdateSettings,
  onPlaySound
}) => {
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      setQuery('');
      setSelectedIndex(0);
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const commands: CommandItem[] = [
    {
      id: 'cmd_orchestrator',
      title: 'Autonomous Orchestrator [Queue Engine]',
      subtitle: 'Decompose multi-step goals into linked workflows across Email, Flowchart, Calendar & Agents',
      icon: 'fa-diagram-successor text-violet-400',
      category: 'Modes',
      action: () => {
        onUpdateSettings({ ...settings, cursorIdeMode: false });
        onViewChange(AppView.ORCHESTRATOR);
      },
      shortcut: 'Cmd+O'
    },
    {
      id: 'cmd_health_monitor',
      title: 'System Health Monitor & AI Self-Diagnose',
      subtitle: 'Inspect component render crashes, API failures, and generate hot-fix code patches',
      icon: 'fa-heart-pulse text-emerald-400',
      category: 'Modes',
      action: () => {
        appStateBridge.controlWidget('health_monitor', 'open');
      },
      shortcut: 'Cmd+H'
    },
    {
      id: 'cmd_affirmations',
      title: 'Daily Positive Affirmations [Gemini AI]',
      subtitle: 'Personalized mindful affirmations, micro-mantras, and guided breath pacer based on your active session',
      icon: 'fa-sun text-amber-400',
      category: 'Views',
      action: () => {
        onUpdateSettings({ ...settings, cursorIdeMode: false });
        onViewChange(AppView.AFFIRMATIONS);
      },
      shortcut: 'Cmd+M'
    },
    {
      id: 'cmd_integrations',
      title: 'Apps & Integrations Store [Universal Ecosystem]',
      subtitle: 'Browse 20+ official integrations, connect OAuth services, and add custom connectors',
      icon: 'fa-puzzle-piece text-pink-400',
      category: 'Views',
      action: () => {
        onUpdateSettings({ ...settings, cursorIdeMode: false });
        onViewChange(AppView.INTEGRATIONS);
      },
      shortcut: 'Cmd+I'
    },
    {
      id: 'cmd_agentic_dashboard',
      title: 'Agent Mission Control [Little AI v3.2]',
      subtitle: 'Monitor autonomous tasks, real-time telemetry, logs, and worker status',
      icon: 'fa-robot text-purple-400',
      category: 'Modes',
      action: () => {
        onUpdateSettings({ ...settings, cursorIdeMode: false });
        onViewChange(AppView.AGENTIC_DASHBOARD);
      },
      shortcut: 'Cmd+A'
    },
    {
      id: 'cmd_social_link',
      title: 'WhatsApp & Instagram Hub [Little AI v3.2]',
      subtitle: 'Manage linked accounts, schedule automated posts & AI media management',
      icon: 'fa-share-nodes text-pink-400',
      category: 'Views',
      action: () => {
        onUpdateSettings({ ...settings, cursorIdeMode: false });
        onViewChange(AppView.SOCIAL_LINK);
      },
      shortcut: 'Cmd+S'
    },
    {
      id: 'cmd_calendar_sync',
      title: 'Calendar & Day Planner [Little AI v3.2]',
      subtitle: 'Google Calendar sync, schedule meetings, AI day optimizer and reminders',
      icon: 'fa-calendar-days text-blue-400',
      category: 'Views',
      action: () => {
        onUpdateSettings({ ...settings, cursorIdeMode: false });
        onViewChange(AppView.CALENDAR_SYNC);
      },
      shortcut: 'Cmd+C'
    },
    {
      id: 'cmd_terminal',
      title: 'Python Terminal & Code Runner [v3.2 Live]',
      subtitle: 'Run Python scripts with real-time stdout console output and prebuilt presets',
      icon: 'fa-terminal text-yellow-400',
      category: 'Modes',
      action: () => {
        onUpdateSettings({ ...settings, cursorIdeMode: false });
        onViewChange(AppView.TERMINAL);
      },
      shortcut: 'Cmd+P'
    },
    {
      id: 'cmd_coder',
      title: 'Little AI Coder Mode [v3.2 Live]',
      subtitle: 'Switch to 3-panel Coder Studio, APK Builder & Micro-Bug Fixer',
      icon: 'fa-terminal text-pink-400',
      category: 'Modes',
      action: () => {
        onUpdateSettings({ ...settings, cursorIdeMode: true });
        onViewChange(AppView.CURSOR_IDE);
      },
      shortcut: 'Cmd+1'
    },
    {
      id: 'cmd_chat',
      title: 'Little AI Main Chat [v3.2 Live]',
      subtitle: 'Switch to primary Little AI conversational neural engine',
      icon: 'fa-comment-dots text-pink-400',
      category: 'Modes',
      action: () => {
        onUpdateSettings({ ...settings, cursorIdeMode: false });
        onViewChange(AppView.CHAT);
      },
      shortcut: 'Cmd+2'
    },
    {
      id: 'cmd_app_builder',
      title: 'App Builder Studio [3.2 Live]',
      subtitle: 'Interactive live web application and mobile APK generator',
      icon: 'fa-cubes text-purple-400',
      category: 'Views',
      action: () => {
        onUpdateSettings({ ...settings, cursorIdeMode: false });
        onViewChange(AppView.APP_BUILDER);
      }
    },
    {
      id: 'cmd_workspace',
      title: 'Workspace Hub [3.2 Live]',
      subtitle: 'Manage workspace integrations, files & notes',
      icon: 'fa-box-archive text-amber-400',
      category: 'Views',
      action: () => {
        onUpdateSettings({ ...settings, cursorIdeMode: false });
        onViewChange(AppView.GMAIL);
      }
    },
    {
      id: 'cmd_api',
      title: 'API Architect [3.2 Live]',
      subtitle: 'Design, test, and document backend REST & OpenAPI endpoints',
      icon: 'fa-server text-emerald-400',
      category: 'Views',
      action: () => {
        onUpdateSettings({ ...settings, cursorIdeMode: false });
        onViewChange(AppView.API_ARCHITECT);
      }
    },
    {
      id: 'cmd_mindmap',
      title: 'Mind Map Studio [3.2 Live]',
      subtitle: 'Visual node graph & flowchart brainstormer',
      icon: 'fa-sitemap text-indigo-400',
      category: 'Views',
      action: () => {
        onUpdateSettings({ ...settings, cursorIdeMode: false });
        onViewChange(AppView.MINDMAP);
      }
    },
    {
      id: 'cmd_history',
      title: 'Chat Conversation Archive',
      subtitle: 'Browse, resume, or manage your saved conversation threads',
      icon: 'fa-clock-rotate-left text-pink-400',
      category: 'Views',
      action: () => {
        onUpdateSettings({ ...settings, cursorIdeMode: false });
        onViewChange(AppView.HISTORY);
      }
    },
    {
      id: 'cmd_settings',
      title: 'Settings & Preferences',
      subtitle: 'Customize themes, switch mode, profiles, and audio',
      icon: 'fa-cog text-pink-400',
      category: 'Settings',
      action: () => {
        onViewChange(AppView.SETTINGS);
      },
      shortcut: 'Cmd+,'
    },
    {
      id: 'cmd_theme_toggle',
      title: settings.darkMode ? 'Switch to Light Mode' : 'Switch to Dark Mode',
      subtitle: `Currently in ${settings.darkMode ? 'Dark' : 'Light'} theme`,
      icon: settings.darkMode ? 'fa-sun text-amber-300' : 'fa-moon text-indigo-300',
      category: 'Settings',
      action: () => {
        onUpdateSettings({ ...settings, darkMode: !settings.darkMode });
      }
    },
    {
      id: 'cmd_account_toggle',
      title: settings.accountType === 'team' ? 'Switch to Personal Account' : 'Switch to Team Account Mode',
      subtitle: `Currently in ${settings.accountType === 'team' ? 'Team' : 'Personal'} Account Mode`,
      icon: settings.accountType === 'team' ? 'fa-user text-pink-400' : 'fa-users text-purple-400',
      category: 'Settings',
      action: () => {
        onUpdateSettings({ ...settings, accountType: settings.accountType === 'team' ? 'personal' : 'team' });
      }
    }
  ];

  const filteredCommands = commands.filter(c =>
    c.title.toLowerCase().includes(query.toLowerCase()) ||
    c.subtitle.toLowerCase().includes(query.toLowerCase()) ||
    c.category.toLowerCase().includes(query.toLowerCase())
  );

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      onPlaySound?.('scroll');
      setSelectedIndex((prev) => (prev + 1) % Math.max(1, filteredCommands.length));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      onPlaySound?.('scroll');
      setSelectedIndex((prev) => (prev - 1 + filteredCommands.length) % Math.max(1, filteredCommands.length));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (filteredCommands[selectedIndex]) {
        onPlaySound?.('click');
        filteredCommands[selectedIndex].action();
        onClose();
      }
    } else if (e.key === 'Escape') {
      onClose();
    }
  };

  return (
    <div
      className="fixed inset-0 z-[200] bg-black/75 backdrop-blur-md flex items-start justify-center pt-16 sm:pt-24 px-4 font-sans animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl bg-[#0d1117] border border-white/15 rounded-3xl shadow-2xl overflow-hidden flex flex-col z-[210] relative text-white"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={handleKeyDown}
      >
        {/* Input Bar */}
        <div className="p-4 border-b border-white/10 flex items-center space-x-3 bg-[#161b22]">
          <i className="fas fa-search text-pink-400 text-lg"></i>
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSelectedIndex(0);
            }}
            placeholder="Type a command or search view (e.g. Coder, Chat, Settings)..."
            className="w-full bg-transparent border-none text-sm sm:text-base text-white placeholder-gray-500 focus:outline-none"
          />
          <kbd className="hidden sm:inline-block px-2 py-1 text-[10px] font-mono font-bold bg-white/10 border border-white/15 text-gray-300 rounded-lg">
            ESC
          </kbd>
        </div>

        {/* Results List */}
        <div className="max-h-96 overflow-y-auto p-2 space-y-1 custom-scrollbar">
          {filteredCommands.length === 0 ? (
            <div className="p-8 text-center text-gray-400 text-sm">
              <i className="fas fa-ghost text-2xl text-gray-600 mb-2 block"></i>
              No matching commands found.
            </div>
          ) : (
            filteredCommands.map((cmd, idx) => {
              const isSelected = idx === selectedIndex;
              return (
                <button
                  key={cmd.id}
                  onClick={() => {
                    onPlaySound?.('click');
                    cmd.action();
                    onClose();
                  }}
                  onMouseEnter={() => setSelectedIndex(idx)}
                  className={`w-full text-left p-3 rounded-2xl flex items-center justify-between transition-all ${
                    isSelected
                      ? 'bg-gradient-to-r from-pink-600/30 to-purple-600/30 border border-pink-500/40 text-white shadow-md'
                      : 'hover:bg-white/5 text-gray-300'
                  }`}
                >
                  <div className="flex items-center space-x-3.5">
                    <div className={`w-9 h-9 rounded-xl flex items-center justify-center text-base shrink-0 ${
                      isSelected ? 'bg-pink-600 text-white' : 'bg-white/10'
                    }`}>
                      <i className={`fas ${cmd.icon}`}></i>
                    </div>
                    <div>
                      <div className="text-xs sm:text-sm font-bold flex items-center space-x-2">
                        <span>{cmd.title}</span>
                        <span className="text-[9px] px-2 py-0.5 rounded-full bg-white/10 text-gray-400 uppercase tracking-wider font-extrabold">
                          {cmd.category}
                        </span>
                      </div>
                      <p className="text-[11px] text-gray-400">{cmd.subtitle}</p>
                    </div>
                  </div>

                  {cmd.shortcut && (
                    <kbd className="hidden sm:inline-block px-2 py-0.5 text-[9px] font-mono font-bold bg-white/10 border border-white/15 text-gray-300 rounded-md">
                      {cmd.shortcut}
                    </kbd>
                  )}
                </button>
              );
            })
          )}
        </div>

        {/* Footer info */}
        <div className="p-3 border-t border-white/10 bg-[#161b22] flex items-center justify-between text-[10px] text-gray-400 px-4">
          <div className="flex items-center space-x-3">
            <span><kbd className="px-1.5 py-0.5 bg-white/10 rounded">↑↓</kbd> Navigate</span>
            <span><kbd className="px-1.5 py-0.5 bg-white/10 rounded">↵</kbd> Select</span>
          </div>
          <div className="flex items-center space-x-1">
            <span className="font-bold text-pink-400">Ctrl + K</span>
            <span>Command Palette</span>
          </div>
        </div>
      </div>
    </div>
  );
};
