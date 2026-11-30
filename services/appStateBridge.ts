/**
 * Context-Aware App State Bridge
 * Provides real-time situational awareness of the active view, settings, open widgets,
 * system health alerts, and orchestrator queue, and exposes imperative widget controls
 * directly to the AI chat Sovereign controller.
 */

import { AppView } from '../types';
import type { AppSettings } from '../App';

export type BridgeWidgetName =
  | 'spotify'
  | 'health_monitor'
  | 'command_palette'
  | 'profile_modal'
  | 'sidebar_tools'
  | 'live_voice';

export interface AppWidgetStates {
  spotifyOpen: boolean;
  healthMonitorOpen: boolean;
  commandPaletteOpen: boolean;
  profileModalOpen: boolean;
  sidebarToolsExpanded: boolean;
  liveVoiceActive: boolean;
}

export interface AppBridgeSnapshot {
  currentView: AppView;
  activeSessionId: string | null;
  settings: Partial<AppSettings>;
  widgets: AppWidgetStates;
  health: {
    unresolvedErrors: number;
    renderErrors: number;
    apiFailures: number;
  };
  orchestrator: {
    totalWorkflows: number;
    activeWorkflowGoal?: string;
    queuedSteps: number;
  };
  updatedAt: string;
}

export interface AppBridgeHandlers {
  setCurrentView?: (view: AppView) => void;
  updateSettings?: (patch: Partial<AppSettings>) => void;
  setSpotifyOpen?: (open: boolean) => void;
  setHealthMonitorOpen?: (open: boolean) => void;
  setCommandPaletteOpen?: (open: boolean) => void;
  setProfileModalOpen?: (open: boolean) => void;
  setSidebarToolsExpanded?: (open: boolean) => void;
}

class AppStateBridgeManager {
  private snapshot: AppBridgeSnapshot = {
    currentView: AppView.CHAT,
    activeSessionId: null,
    settings: {},
    widgets: {
      spotifyOpen: false,
      healthMonitorOpen: false,
      commandPaletteOpen: false,
      profileModalOpen: false,
      sidebarToolsExpanded: false,
      liveVoiceActive: false
    },
    health: {
      unresolvedErrors: 0,
      renderErrors: 0,
      apiFailures: 0
    },
    orchestrator: {
      totalWorkflows: 0,
      queuedSteps: 0
    },
    updatedAt: new Date().toISOString()
  };

  private handlers: AppBridgeHandlers = {};
  private listeners = new Set<(snap: AppBridgeSnapshot) => void>();

  public registerHandlers(handlers: AppBridgeHandlers) {
    this.handlers = { ...this.handlers, ...handlers };
  }

  public updateSnapshot(partial: {
    currentView?: AppView;
    activeSessionId?: string | null;
    settings?: Partial<AppSettings>;
    widgets?: Partial<AppWidgetStates>;
    health?: Partial<AppBridgeSnapshot['health']>;
    orchestrator?: Partial<AppBridgeSnapshot['orchestrator']>;
  }) {
    this.snapshot = {
      ...this.snapshot,
      ...(partial.currentView !== undefined ? { currentView: partial.currentView } : {}),
      ...(partial.activeSessionId !== undefined ? { activeSessionId: partial.activeSessionId } : {}),
      ...(partial.settings ? { settings: partial.settings } : {}),
      widgets: partial.widgets
        ? { ...this.snapshot.widgets, ...partial.widgets }
        : this.snapshot.widgets,
      health: partial.health
        ? { ...this.snapshot.health, ...partial.health }
        : this.snapshot.health,
      orchestrator: partial.orchestrator
        ? { ...this.snapshot.orchestrator, ...partial.orchestrator }
        : this.snapshot.orchestrator,
      updatedAt: new Date().toISOString()
    };
    this.emit();
  }

  public getSnapshot(): AppBridgeSnapshot {
    return {
      ...this.snapshot,
      widgets: { ...this.snapshot.widgets },
      health: { ...this.snapshot.health },
      orchestrator: { ...this.snapshot.orchestrator }
    };
  }

  public subscribe(listener: (snap: AppBridgeSnapshot) => void): () => void {
    this.listeners.add(listener);
    listener(this.getSnapshot());
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit() {
    const snap = this.getSnapshot();
    this.listeners.forEach(fn => {
      try {
        fn(snap);
      } catch (e) {
        console.warn('[AppStateBridge] listener error:', e);
      }
    });
  }

  public controlWidget(
    widget: BridgeWidgetName,
    action: 'open' | 'close' | 'toggle' = 'toggle'
  ): { widget: BridgeWidgetName; isOpen: boolean; summary: string } {
    const w = this.snapshot.widgets;

    const resolveTarget = (current: boolean) =>
      action === 'open' ? true : action === 'close' ? false : !current;

    switch (widget) {
      case 'spotify': {
        const next = resolveTarget(w.spotifyOpen);
        this.handlers.setSpotifyOpen?.(next);
        this.updateSnapshot({ widgets: { spotifyOpen: next } });
        return { widget, isOpen: next, summary: `Spotify Player ${next ? 'opened' : 'closed'}` };
      }
      case 'health_monitor': {
        const next = resolveTarget(w.healthMonitorOpen);
        this.handlers.setHealthMonitorOpen?.(next);
        this.updateSnapshot({ widgets: { healthMonitorOpen: next } });
        return { widget, isOpen: next, summary: `System Health Monitor ${next ? 'opened' : 'closed'}` };
      }
      case 'command_palette': {
        const next = resolveTarget(w.commandPaletteOpen);
        this.handlers.setCommandPaletteOpen?.(next);
        this.updateSnapshot({ widgets: { commandPaletteOpen: next } });
        return { widget, isOpen: next, summary: `Command Palette ${next ? 'opened' : 'closed'}` };
      }
      case 'profile_modal': {
        const next = resolveTarget(w.profileModalOpen);
        this.handlers.setProfileModalOpen?.(next);
        this.updateSnapshot({ widgets: { profileModalOpen: next } });
        return { widget, isOpen: next, summary: `Profile Editor ${next ? 'opened' : 'closed'}` };
      }
      case 'sidebar_tools': {
        const next = resolveTarget(w.sidebarToolsExpanded);
        this.handlers.setSidebarToolsExpanded?.(next);
        this.updateSnapshot({ widgets: { sidebarToolsExpanded: next } });
        return { widget, isOpen: next, summary: `Sidebar Tools Drawer ${next ? 'expanded' : 'collapsed'}` };
      }
      case 'live_voice': {
        const next = action !== 'close';
        if (next) {
          this.handlers.setCurrentView?.(AppView.LIVE);
        } else {
          this.handlers.setCurrentView?.(AppView.CHAT);
        }
        return { widget, isOpen: next, summary: `Live Voice Studio ${next ? 'activated' : 'minimized'}` };
      }
    }
  }
}

export const appStateBridge = new AppStateBridgeManager();
