/**
 * Little AI Sovereign Full-App Controller
 * Executes Gemini Function Calls + Deterministic Local Command Fallbacks
 * across every view, setting, agent worker, memory vault, Spotify, Social Link, and BNA workspace.
 */

import { AppSettings } from '../App';
import { AppView, ChatSession, SovereignActionResult, User } from '../types';
import {
  triggerNewAgentMission,
  getAgentTasks,
  completeAgentTask,
  pauseOrResumeTask,
  deleteTask,
  scheduleNewSocialPost,
  getWeeklyProductivityReport
} from './agentService';
import { memoryVault } from './memoryService';
import { appStateBridge, BridgeWidgetName } from './appStateBridge';
import { orchestratorService } from './orchestratorService';
import { errorMonitor } from './errorMonitoringService';
import { downloadZipBundle } from './zipService';
import { createAndSaveSnapshot, downloadSnapshotAsJson } from './snapshotService';
import { getStoredConnectedApps, fetchServerIntegrations, executeIntegrationAction } from './integrationService';
import { GITHUB_UNLINKED_MESSAGE, sanitizeLittleAiStyle } from '../utils/responseStyle';

export interface SovereignFunctionCall {
  id?: string;
  name: string;
  args: Record<string, any>;
}

export interface SovereignExecutionContext {
  onViewChange: (view: AppView) => void;
  settings: AppSettings;
  onUpdateSettings?: (settings: AppSettings) => void;
  onSaveMemory: (content: string) => void;
  onToggleSpotify?: () => void;
  onOpenProfileModal?: () => void;
  setActiveSessionId: (id: string) => void;
  setSessions: React.Dispatch<React.SetStateAction<ChatSession[]>>;
  user: User | null;
  onPlaySound?: (type: 'click' | 'settings' | 'scroll' | 'outside') => void;
  onSetDeepResearch?: (val: boolean) => void;
}

export const SOVEREIGN_VIEW_LABELS: Record<string, { view: AppView; label: string; icon: string }> = {
  chat: { view: AppView.CHAT, label: 'Chat Studio', icon: 'fa-comments' },
  agentic_dashboard: { view: AppView.AGENTIC_DASHBOARD, label: 'Agentic Dashboard & Recharts Report', icon: 'fa-chart-line' },
  integrations: { view: AppView.INTEGRATIONS, label: 'App Connectors & Store', icon: 'fa-plug-circle-bolt' },
  social_link: { view: AppView.SOCIAL_LINK, label: 'Social Auto-Scheduler', icon: 'fa-share-nodes' },
  calendar_sync: { view: AppView.CALENDAR_SYNC, label: 'Calendar & Day Planner', icon: 'fa-calendar-check' },
  affirmations: { view: AppView.AFFIRMATIONS, label: 'Daily Affirmations', icon: 'fa-sun' },
  cursor_ide: { view: AppView.CURSOR_IDE, label: 'AI Cursor IDE Studio', icon: 'fa-terminal' },
  code: { view: AppView.CODE, label: 'Code Master IDE', icon: 'fa-code' },
  terminal: { view: AppView.TERMINAL, label: 'Python / Shell Terminal', icon: 'fa-square-terminal' },
  image: { view: AppView.IMAGE, label: 'Image Lab 4K', icon: 'fa-wand-magic-sparkles' },
  vision: { view: AppView.VISION, label: 'Vision Hub', icon: 'fa-eye' },
  video: { view: AppView.VIDEO, label: 'Video Render Studio', icon: 'fa-clapperboard' },
  search: { view: AppView.SEARCH, label: 'Web Intelligence Search', icon: 'fa-globe' },
  drawing: { view: AppView.DRAWING, label: 'Drawing Canvas', icon: 'fa-paintbrush' },
  mindmap: { view: AppView.MINDMAP, label: 'Mind Map Studio', icon: 'fa-diagram-project' },
  flowchart: { view: AppView.FLOWCHART, label: 'Flowchart Architect', icon: 'fa-sitemap' },
  file_analysis: { view: AppView.FILE_ANALYSIS, label: 'File & PDF Analyzer', icon: 'fa-file-shield' },
  history: { view: AppView.HISTORY, label: 'Chat History Archive', icon: 'fa-clock-rotate-left' },
  vault_explorer: { view: AppView.VAULT_EXPLORER, label: '100GB Vault Explorer', icon: 'fa-vault' },
  video_to_lyrics: { view: AppView.VIDEO_TO_LYRICS, label: 'Video-to-Lyrics Extractor', icon: 'fa-music' },
  app_builder: { view: AppView.APP_BUILDER, label: 'App & APK Builder', icon: 'fa-cubes' },
  app_analyst: { view: AppView.APP_ANALYST, label: 'Security & App Analyst', icon: 'fa-shield-halved' },
  api_architect: { view: AppView.API_ARCHITECT, label: 'BNA API Architect', icon: 'fa-server' },
  gmail: { view: AppView.GMAIL, label: 'Google Workspace Hub', icon: 'fa-envelope-open-text' },
  live: { view: AppView.LIVE, label: 'Live Voice Studio', icon: 'fa-microphone-lines' },
  company_insights: { view: AppView.COMPANY_INSIGHTS, label: 'Company Intelligence', icon: 'fa-building' },
  wellness: { view: AppView.WELLNESS, label: 'Wellness Monitor', icon: 'fa-heart-pulse' },
  settings: { view: AppView.SETTINGS, label: 'System Settings', icon: 'fa-gear' },
  orchestrator: { view: AppView.ORCHESTRATOR, label: 'Autonomous Orchestrator', icon: 'fa-diagram-successor' }
};

export interface OmniPreset {
  id: string;
  label: string;
  sublabel: string;
  icon: string;
  prompt: string;
}

export const OMNI_PRESETS: OmniPreset[] = [
  {
    id: 'quantum_cascade',
    label: 'Quantum Omni-Cascade',
    sublabel: 'Morph UI + Launch 3 Parallel Agents + Lock Memory + Open Dashboard',
    icon: 'fa-atom',
    prompt: 'Execute a Quantum Omni-Cascade: optimize my entire workspace for peak productivity, dispatch parallel AI workers, and open the productivity report!'
  },
  {
    id: 'open_productivity',
    label: 'Weekly Productivity Chart',
    sublabel: 'Open Recharts 7-day completion analytics',
    icon: 'fa-chart-column',
    prompt: 'Agentic Dashboard kholo aur mujhe weekly task completion productivity report dikhao.'
  },
  {
    id: 'midnight_studio',
    label: 'Midnight Cyber Mode',
    sublabel: 'Dark mode + Purple glow + Neon Cursor IDE',
    icon: 'fa-moon',
    prompt: 'Dark mode on karo, purple accent aur cyber wallpaper lagao, aur Cursor IDE studio khol do.'
  },
  {
    id: 'mindful_reset',
    label: 'Mindful Sanctuary',
    sublabel: 'Rose petals aura + Daily Positive Affirmations',
    icon: 'fa-spa',
    prompt: 'Petals aur rose theme on karo aur Daily Affirmations studio kholo.'
  }
];

function exportProductivityCsvUtility(): string {
  const report = getWeeklyProductivityReport();
  const headers = ['Date', 'Day', 'Completed', 'In Progress', 'Queued', 'Total Tasks', 'Completion Rate (%)'];
  const rows = report.map(d => [
    d.date,
    d.dayLabel,
    String(d.completed),
    String(d.inProgress),
    String(d.queued),
    String(d.total),
    String(d.completionRate)
  ]);
  const csv = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
  if (typeof window !== 'undefined') {
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `little_ai_productivity_report_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }
  return `Exported ${report.length}-day Recharts productivity report CSV.`;
}

function resolveAppView(rawView?: string): { view: AppView; label: string; icon: string } | null {
  if (!rawView) return null;
  const key = String(rawView).trim().toLowerCase().replace(/[\s-]+/g, '_');
  if (SOVEREIGN_VIEW_LABELS[key]) return SOVEREIGN_VIEW_LABELS[key];

  // Fuzzy alias matching
  const aliases: Record<string, string> = {
    dashboard: 'agentic_dashboard',
    analytics: 'agentic_dashboard',
    productivity: 'agentic_dashboard',
    report: 'agentic_dashboard',
    recharts: 'agentic_dashboard',
    agents: 'agentic_dashboard',
    connector: 'integrations',
    connectors: 'integrations',
    apps: 'integrations',
    plugins: 'integrations',
    social: 'social_link',
    whatsapp: 'social_link',
    instagram: 'social_link',
    calendar: 'calendar_sync',
    schedule: 'calendar_sync',
    affirmation: 'affirmations',
    affirmations: 'affirmations',
    cursor: 'cursor_ide',
    ide: 'cursor_ide',
    coding: 'code',
    python: 'terminal',
    shell: 'terminal',
    images: 'image',
    photo: 'image',
    picture: 'image',
    videos: 'video',
    lyrics: 'video_to_lyrics',
    workspace: 'gmail',
    google: 'gmail',
    voice: 'live',
    call: 'live',
    files: 'file_analysis',
    vault: 'vault_explorer',
    api: 'api_architect',
    bna: 'api_architect',
    apk: 'app_builder',
    builder: 'app_builder',
    security: 'app_analyst',
    config: 'settings',
    preferences: 'settings',
    orchestrator: 'orchestrator',
    workflow: 'orchestrator',
    workflows: 'orchestrator',
    queue: 'orchestrator',
    pipeline: 'orchestrator'
  };
  const resolvedKey = aliases[key];
  return resolvedKey ? SOVEREIGN_VIEW_LABELS[resolvedKey] : null;
}

export async function executeSovereignToolCall(
  call: SovereignFunctionCall,
  ctx: SovereignExecutionContext
): Promise<SovereignActionResult> {
  const id = `sov_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const args = call.args || {};

  try {
    switch (call.name) {
      case 'open_app_view': {
        const target = resolveAppView(args.view);
        if (!target) {
          return {
            id,
            toolName: call.name,
            title: `Unknown module "${args.view}"`,
            detail: 'Module identifier was not recognized.',
            status: 'error',
            icon: 'fa-triangle-exclamation'
          };
        }

        // Handle cursorIdeMode conflict if navigating away from CURSOR_IDE while cursorIdeMode is true
        if (ctx.settings.cursorIdeMode && target.view !== AppView.CURSOR_IDE && target.view !== AppView.SETTINGS && ctx.onUpdateSettings) {
          ctx.onUpdateSettings({ ...ctx.settings, cursorIdeMode: false });
        }

        ctx.onPlaySound?.('settings');
        ctx.onViewChange(target.view);

        return {
          id,
          toolName: call.name,
          title: `Opened ${target.label}`,
          detail: args.reason || `Live switched workspace to ${target.label}`,
          status: 'executed',
          targetView: target.view,
          icon: target.icon
        };
      }

      case 'fetch_website_content': {
        const rawUrl = String(args.url || '').trim();
        if (!rawUrl) {
          return {
            id,
            toolName: call.name,
            title: 'Missing website URL',
            detail: 'Please provide a public http or https website address so I can read it.',
            status: 'error',
            icon: 'fa-globe'
          };
        }
        const normalizedUrl = /^https?:\/\//i.test(rawUrl) ? rawUrl : `https://${rawUrl}`;
        const res = await fetch('/api/sovereign/fetch-url', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ url: normalizedUrl, focus: args.focus || '' })
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data.success) {
          return {
            id,
            toolName: call.name,
            title: 'Could not read website',
            detail: data.error || 'That webpage could not be accessed right now.',
            status: 'error',
            icon: 'fa-globe'
          };
        }
        const previewSnippet = sanitizeLittleAiStyle(String(data.text || '').slice(0, 260));
        return {
          id,
          toolName: call.name,
          title: data.title ? `Read website: ${data.title}` : `Read ${normalizedUrl}`,
          detail: previewSnippet || data.description || `Fetched live content from ${normalizedUrl}.`,
          status: 'executed',
          icon: 'fa-globe'
        };
      }

      case 'inspect_zip_archive': {
        ctx.onPlaySound?.('settings');
        ctx.onViewChange(AppView.FILE_ANALYSIS);
        return {
          id,
          toolName: call.name,
          title: args.archiveName ? `Opened File & ZIP Analyzer for ${args.archiveName}` : 'Opened File & ZIP Analyzer',
          detail: 'Drop or select any .zip package to inspect its file tree, source code, and configuration files.',
          status: 'executed',
          targetView: AppView.FILE_ANALYSIS,
          icon: 'fa-file-zipper'
        };
      }

      case 'export_zip_bundle': {
        const archiveName = String(args.archiveName || `little-ai-bundle-${Date.now()}`).trim();
        const summary = String(args.projectSummary || 'Exported from Little AI Workspace').trim();
        await downloadZipBundle(archiveName, [
          {
            path: 'README.md',
            content: `${summary}\n\nGenerated on ${new Date().toISOString()}\n`
          },
          {
            path: 'workspace-state.json',
            content: JSON.stringify(
              {
                exportedAt: new Date().toISOString(),
                activeView: appStateBridge.getSnapshot().currentView,
                memoriesCount: memoryVault.getMemories().length
              },
              null,
              2
            )
          }
        ]);
        return {
          id,
          toolName: call.name,
          title: `Exported ${archiveName.endsWith('.zip') ? archiveName : `${archiveName}.zip`}`,
          detail: 'Created and downloaded a compressed ZIP bundle with workspace artifacts.',
          status: 'executed',
          icon: 'fa-file-zipper'
        };
      }

      case 'execute_connected_app_action': {
        const pluginId = String(args.pluginId || '').trim().toLowerCase();
        const actionId = String(args.actionId || '').trim();
        const localApps = getStoredConnectedApps();
        const serverApps = await fetchServerIntegrations().catch(() => localApps);
        const mergedApps = serverApps.length > 0 ? serverApps : localApps;
        const connected = mergedApps.find(a => a.pluginId === pluginId && a.status === 'connected');

        if (!connected) {
          if (pluginId === 'github') {
            return {
              id,
              toolName: call.name,
              title: 'GitHub Connection Needed',
              detail: GITHUB_UNLINKED_MESSAGE,
              status: 'error',
              targetView: AppView.INTEGRATIONS,
              icon: 'fa-code-branch'
            };
          }
          return {
            id,
            toolName: call.name,
            title: `${pluginId || 'App'} Not Connected`,
            detail: `Please open Settings and visit Apps & Integrations to connect ${pluginId || 'this app'} first.`,
            status: 'error',
            targetView: AppView.INTEGRATIONS,
            icon: 'fa-plug-circle-exclamation'
          };
        }

        if (!actionId || actionId === 'check_status') {
          return {
            id,
            toolName: call.name,
            title: `${connected.name} is connected`,
            detail: `Connected account: ${connected.accountName || connected.name}. Ready to run live actions.`,
            status: 'executed',
            targetView: AppView.INTEGRATIONS,
            icon: 'fa-plug-circle-check'
          };
        }

        const execRes = await executeIntegrationAction(
          pluginId,
          actionId,
          args.query ? { query: args.query } : {},
          true
        );
        return {
          id,
          toolName: call.name,
          title: execRes.success ? `Ran ${actionId} on ${connected.name}` : `Could not run ${actionId}`,
          detail: execRes.message || execRes.error || 'Integration action processed.',
          status: execRes.success ? 'executed' : 'error',
          targetView: AppView.INTEGRATIONS,
          icon: 'fa-plug-circle-bolt'
        };
      }

      case 'access_code_and_app_studio': {
        const requestedStudio = String(args.studio || 'code').toLowerCase();
        const target = resolveAppView(requestedStudio) || SOVEREIGN_VIEW_LABELS.code;
        ctx.onPlaySound?.('settings');
        ctx.onViewChange(target.view);
        return {
          id,
          toolName: call.name,
          title: `Opened ${target.label}`,
          detail: args.taskDescription
            ? `Prepared studio for: ${String(args.taskDescription).slice(0, 140)}`
            : `Ready inside ${target.label}.`,
          status: 'executed',
          targetView: target.view,
          icon: target.icon
        };
      }

      case 'create_session_snapshot': {
        const snapRes = await createAndSaveSnapshot({
          title: args.title ? String(args.title) : undefined,
          activeView: (appStateBridge.getSnapshot().currentView as AppView) || AppView.CHAT,
          activeSessionId: null,
          settings: {
            theme: ctx.settings.accentColor || 'rose',
            voiceOutputEnabled: Boolean(ctx.settings.voiceGreetingOnOpen),
            voiceGender: 'female',
            girlfriendPersona: ctx.settings.girlfriendPersona || 'loving_girlfriend',
            affectionLevel: ctx.settings.affectionLevel || 'sweet',
            moodMode: ctx.settings.darkMode ? 'calm' : 'happy',
            soundEffectsEnabled: Boolean(ctx.settings.soundEffects),
            fontSize: 'medium',
            autoOpenSidebar: false,
            girlfriendMode: Boolean(ctx.settings.girlfriendMode),
          },
          sessions: [],
          memories: memoryVault.getMemories().map((m) => ({
            id: m.id,
            content: m.content,
            timestamp: m.timestamp
          })),
          ownerDisplayName: ctx.user?.fullName || ctx.user?.name
        });
        if (args.downloadJson) {
          downloadSnapshotAsJson(snapRes.snapshot);
        }
        return {
          id,
          toolName: call.name,
          title: `Saved Snapshot: ${snapRes.snapshot.title}`,
          detail: snapRes.savedToCloud
            ? `Synced to Firebase and ready to share.`
            : `Saved locally and ready to export as JSON.`,
          status: 'executed',
          targetView: AppView.SETTINGS,
          icon: 'fa-camera-retro'
        };
      }

      case 'control_app_widget': {
        const widget = String(args.widget || 'health_monitor') as BridgeWidgetName;
        const action = (['open', 'close', 'toggle'].includes(args.action) ? args.action : 'toggle') as
          | 'open'
          | 'close'
          | 'toggle';
        const outcome = appStateBridge.controlWidget(widget, action);
        ctx.onPlaySound?.('settings');
        return {
          id,
          toolName: call.name,
          title: outcome.summary,
          detail: `App State Bridge updated "${widget}" state live (open: ${outcome.isOpen}).`,
          status: 'executed',
          icon: widget === 'health_monitor' ? 'fa-heart-pulse' : widget === 'spotify' ? 'fa-brands fa-spotify' : 'fa-sliders'
        };
      }

      case 'trigger_autonomous_workflow': {
        const goal = String(args.goal || '').trim();
        const autoStart = args.autoStart !== false;
        const wf = await orchestratorService.planAndEnqueueWorkflow(goal, autoStart);
        if (args.openOrchestrator !== false) {
          ctx.onViewChange(AppView.ORCHESTRATOR);
        }
        ctx.onPlaySound?.('settings');
        return {
          id,
          toolName: call.name,
          title: `Queued ${wf.steps.length}-Step Autonomous Workflow`,
          detail: wf.steps.map(s => `${s.order}. ${s.title}`).join(' → '),
          status: 'executed',
          targetView: AppView.ORCHESTRATOR,
          icon: 'fa-diagram-successor'
        };
      }

      case 'run_system_self_diagnose': {
        if (args.openMonitor !== false) {
          appStateBridge.controlWidget('health_monitor', 'open');
        }
        const report = await errorMonitor.runSelfDiagnosis({
          currentView: appStateBridge.getSnapshot().currentView
        });
        ctx.onPlaySound?.('settings');
        return {
          id,
          toolName: call.name,
          title: `AI Self-Diagnosis Complete (${String(report.overallStatus || 'healthy').toUpperCase()})`,
          detail: `${report.summary || 'Scanned system logs.'} (${report.proposals?.length || 0} patch proposals ready).`,
          status: 'executed',
          icon: 'fa-stethoscope'
        };
      }

      case 'update_app_settings': {
        const updates: Partial<AppSettings> = {};
        const appliedLabels: string[] = [];

        if (typeof args.darkMode === 'boolean') {
          updates.darkMode = args.darkMode;
          appliedLabels.push(args.darkMode ? 'Dark Mode' : 'Light Mode');
        }
        if (args.accentColor && ['rose', 'sky', 'emerald', 'amber', 'purple'].includes(args.accentColor)) {
          updates.accentColor = args.accentColor;
          appliedLabels.push(`Accent: ${args.accentColor}`);
        }
        if (args.wallpaper && ['none', 'cyber', 'galaxy', 'aurora', 'petals'].includes(args.wallpaper)) {
          updates.wallpaper = args.wallpaper;
          appliedLabels.push(`Wallpaper: ${args.wallpaper}`);
        }
        if (args.buttonStyle && ['rounded', 'square', 'pill', 'neon', 'glass'].includes(args.buttonStyle)) {
          updates.buttonStyle = args.buttonStyle;
          appliedLabels.push(`Buttons: ${args.buttonStyle}`);
        }
        if (args.cursorStyle && ['default', 'glow', 'crosshair', 'minimal', 'cyber', 'sparkle'].includes(args.cursorStyle)) {
          updates.cursorStyle = args.cursorStyle;
          appliedLabels.push(`Cursor: ${args.cursorStyle}`);
        }
        if (args.borderStyle && ['subtle', 'glow', 'invisible', 'sharp', 'aura'].includes(args.borderStyle)) {
          updates.borderStyle = args.borderStyle;
          appliedLabels.push(`Border: ${args.borderStyle}`);
        }
        if (typeof args.soundEffects === 'boolean') {
          updates.soundEffects = args.soundEffects;
          appliedLabels.push(`Sounds: ${args.soundEffects ? 'ON' : 'OFF'}`);
        }
        if (typeof args.showPetals === 'boolean') {
          updates.showPetals = args.showPetals;
          appliedLabels.push(`Petals: ${args.showPetals ? 'ON' : 'OFF'}`);
        }
        if (typeof args.sweetheartMode === 'boolean') {
          updates.sweetheartMode = args.sweetheartMode;
          appliedLabels.push(`Sweetheart: ${args.sweetheartMode ? 'ON' : 'OFF'}`);
        }
        if (typeof args.girlfriendMode === 'boolean') {
          updates.girlfriendMode = args.girlfriendMode;
          appliedLabels.push(`Companion Mode: ${args.girlfriendMode ? 'ON' : 'OFF'}`);
        }
        if (typeof args.preferredLanguage === 'string') {
          const langCode = args.preferredLanguage.trim() as NonNullable<AppSettings['preferredLanguage']>;
          const allowedLangs = ['auto', 'ur', 'en', 'hi', 'es', 'ar', 'tr', 'de', 'fr', 'zh', 'ja'];
          if (allowedLangs.includes(langCode)) {
            updates.preferredLanguage = langCode;
            appliedLabels.push(`Language: ${langCode.toUpperCase()}`);
          }
        }
        if (typeof args.cursorIdeMode === 'boolean') {
          updates.cursorIdeMode = args.cursorIdeMode;
          appliedLabels.push(`Cursor IDE Mode: ${args.cursorIdeMode ? 'ON' : 'OFF'}`);
        }
        if (typeof args.showSpotifyWidget === 'boolean') {
          updates.showSpotifyWidget = args.showSpotifyWidget;
          appliedLabels.push(`Spotify Widget: ${args.showSpotifyWidget ? 'Visible' : 'Hidden'}`);
        }
        if (typeof args.highPerformance === 'boolean') {
          updates.highPerformance = args.highPerformance;
          appliedLabels.push(`High Perf: ${args.highPerformance ? 'ON' : 'OFF'}`);
        }

        if (ctx.onUpdateSettings) {
          ctx.onUpdateSettings({ ...ctx.settings, ...updates });
          ctx.onPlaySound?.('settings');
        }

        return {
          id,
          toolName: call.name,
          title: 'Reconfigured System Theme & Settings',
          detail: appliedLabels.length > 0 ? appliedLabels.join(' • ') : 'Applied requested workspace settings.',
          status: 'executed',
          targetView: AppView.SETTINGS,
          icon: 'fa-sliders'
        };
      }

      case 'launch_autonomous_mission': {
        const allowedTypes = ['web_search', 'code_audit', 'calendar_sync', 'social_schedule', 'media_management', 'file_analysis', 'general'];
        const missionType = allowedTypes.includes(args.type) ? args.type : 'general';
        const title = String(args.title || 'Sovereign Autonomous Mission').trim();
        const step = String(args.initialStep || `Executing autonomous mission: ${title}`).trim();

        const created = triggerNewAgentMission(title, missionType as any, step);
        ctx.onPlaySound?.('settings');

        return {
          id,
          toolName: call.name,
          title: `Launched Agent: ${created.title}`,
          detail: `Mission ID ${created.id.slice(-6)} active [${missionType}] — live synced to Agentic Dashboard & Weekly Recharts.`,
          status: 'executed',
          targetView: AppView.AGENTIC_DASHBOARD,
          icon: 'fa-robot'
        };
      }

      case 'manage_agent_task': {
        const action = String(args.action || 'list').toLowerCase();
        const query = String(args.taskQuery || '').trim().toLowerCase();
        const tasks = getAgentTasks();

        if (action === 'list') {
          const completedCount = tasks.filter(t => t.status === 'completed').length;
          const activeCount = tasks.filter(t => t.status === 'running' || t.status === 'queued').length;
          return {
            id,
            toolName: call.name,
            title: `Inspected ${tasks.length} Agent Tasks`,
            detail: `${completedCount} completed • ${activeCount} active/queued. Top: ${tasks.slice(0, 3).map(t => t.title).join(' | ')}`,
            status: 'executed',
            targetView: AppView.AGENTIC_DASHBOARD,
            icon: 'fa-list-check'
          };
        }

        const matched = query
          ? tasks.find(t => t.id.toLowerCase() === query || t.title.toLowerCase().includes(query))
          : tasks.find(t => t.status !== 'completed');

        if (!matched) {
          return {
            id,
            toolName: call.name,
            title: 'No matching active task found',
            detail: query ? `No task matched "${args.taskQuery}".` : 'All agent tasks are already completed!',
            status: 'executed',
            targetView: AppView.AGENTIC_DASHBOARD,
            icon: 'fa-check-double'
          };
        }

        if (action === 'complete') {
          completeAgentTask(matched.id);
          return {
            id,
            toolName: call.name,
            title: `Completed Task: ${matched.title}`,
            detail: 'Marked 100% done — Recharts Weekly Completion Rate updated live!',
            status: 'executed',
            targetView: AppView.AGENTIC_DASHBOARD,
            icon: 'fa-circle-check'
          };
        }

        if (action === 'pause' || action === 'resume') {
          pauseOrResumeTask(matched.id);
          return {
            id,
            toolName: call.name,
            title: `${action === 'pause' ? 'Paused' : 'Resumed'} Task: ${matched.title}`,
            detail: 'Task execution state toggled on Agentic Dashboard.',
            status: 'executed',
            targetView: AppView.AGENTIC_DASHBOARD,
            icon: action === 'pause' ? 'fa-pause' : 'fa-play'
          };
        }

        if (action === 'delete') {
          deleteTask(matched.id);
          return {
            id,
            toolName: call.name,
            title: `Removed Task: ${matched.title}`,
            detail: 'Task cleared from Agentic Dashboard queue.',
            status: 'executed',
            targetView: AppView.AGENTIC_DASHBOARD,
            icon: 'fa-trash'
          };
        }

        return {
          id,
          toolName: call.name,
          title: 'Task Manager Ready',
          detail: `${tasks.length} tasks tracked.`,
          status: 'executed',
          targetView: AppView.AGENTIC_DASHBOARD,
          icon: 'fa-list-check'
        };
      }

      case 'toggle_workspace_utility': {
        const utility = String(args.utility || '').toLowerCase();
        if (utility === 'spotify') {
          if (ctx.onUpdateSettings && !ctx.settings.showSpotifyWidget) {
            ctx.onUpdateSettings({ ...ctx.settings, showSpotifyWidget: true });
          }
          ctx.onToggleSpotify?.();
          return {
            id,
            toolName: call.name,
            title: 'Toggled Spotify Music Player',
            detail: 'Opened Little AI floating Spotify search & playback console.',
            status: 'executed',
            icon: 'fa-brands fa-spotify'
          };
        }
        if (utility === 'profile') {
          ctx.onOpenProfileModal?.();
          return {
            id,
            toolName: call.name,
            title: 'Opened Profile Editor',
            detail: 'Profile settings modal is now active on screen.',
            status: 'executed',
            icon: 'fa-user-gear'
          };
        }
        if (utility === 'new_chat') {
          const newId = Date.now().toString();
          ctx.setSessions(prev => [
            { id: newId, title: 'Sovereign Session', messages: [], updatedAt: Date.now(), startTime: Date.now() },
            ...prev
          ]);
          ctx.setActiveSessionId(newId);
          return {
            id,
            toolName: call.name,
            title: 'Started Fresh Chat Session',
            detail: 'New clean workspace thread initialized with Memory Vault linked.',
            status: 'executed',
            icon: 'fa-plus'
          };
        }
        if (utility === 'export_productivity_csv') {
          const msg = exportProductivityCsvUtility();
          return {
            id,
            toolName: call.name,
            title: 'Exported Weekly Productivity CSV',
            detail: msg,
            status: 'executed',
            targetView: AppView.AGENTIC_DASHBOARD,
            icon: 'fa-file-csv'
          };
        }
        return {
          id,
          toolName: call.name,
          title: `Utility "${utility}" triggered`,
          detail: 'Workspace utility action processed.',
          status: 'executed',
          icon: 'fa-bolt'
        };
      }

      case 'manage_memory_vault': {
        const action = String(args.action || 'list').toLowerCase();
        if (action === 'save' && args.fact) {
          const fact = String(args.fact).trim();
          memoryVault.addMemory(fact, ctx.user?.username);
          ctx.onSaveMemory(fact);
          return {
            id,
            toolName: call.name,
            title: 'Committed to Memory Vault',
            detail: `"${fact}" — persisted across all sessions & devices.`,
            status: 'executed',
            icon: 'fa-brain'
          };
        }
        const saved = memoryVault.getMemories();
        return {
          id,
          toolName: call.name,
          title: `Memory Vault Sync (${saved.length} entries)`,
          detail: saved.length > 0 ? saved.slice(0, 3).map(m => m.content).join(' • ') : 'Vault ready to store permanent preferences.',
          status: 'executed',
          icon: 'fa-brain'
        };
      }

      case 'schedule_social_post': {
        const platform = ['whatsapp', 'instagram', 'both'].includes(args.platform) ? args.platform : 'both';
        const caption = String(args.caption || '✨ Powered by Little AI Sovereign Controller!').trim();
        const publishNow = Boolean(args.publishNow);

        const post = scheduleNewSocialPost({
          platform: platform as any,
          caption,
          mediaType: 'text',
          scheduledTime: new Date(Date.now() + (publishNow ? 0 : 3600000)).toISOString(),
          status: publishNow ? 'published' : 'scheduled',
          autoAiEnhanced: true
        });

        return {
          id,
          toolName: call.name,
          title: publishNow ? `Published to ${platform.toUpperCase()}` : `Scheduled on ${platform.toUpperCase()}`,
          detail: `"${post.caption.slice(0, 75)}${post.caption.length > 75 ? '…' : ''}" synced to Social Link.`,
          status: 'executed',
          targetView: AppView.SOCIAL_LINK,
          icon: 'fa-paper-plane'
        };
      }

      case 'manage_bna_workspace': {
        const res = await fetch('/api/sovereign/bna-action', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(args)
        });
        const data = await res.json().catch(() => ({}));
        return {
          id,
          toolName: call.name,
          title: `BNA Engine: ${String(args.action || 'stats').replace(/_/g, ' ').toUpperCase()}`,
          detail: data.summary || 'BNA enterprise operation completed.',
          status: res.ok ? 'executed' : 'error',
          targetView: AppView.API_ARCHITECT,
          icon: 'fa-diagram-next'
        };
      }

      case 'execute_omni_cascade': {
        const goal = String(args.goal || 'Full Workspace Sovereign Optimization').trim();
        const preset = String(args.preset || 'full_autopilot').toLowerCase();

        const presetAtmospheres: Record<string, Partial<AppSettings>> = {
          creator_flow: { darkMode: true, accentColor: 'rose', wallpaper: 'aurora', buttonStyle: 'glass', cursorStyle: 'glow', showPetals: true },
          executive_command: { darkMode: true, accentColor: 'sky', wallpaper: 'cyber', buttonStyle: 'square', borderStyle: 'subtle', highPerformance: true },
          midnight_hacker: { darkMode: true, accentColor: 'purple', wallpaper: 'cyber', buttonStyle: 'neon', cursorStyle: 'cyber', borderStyle: 'glow' },
          mindful_sanctuary: { darkMode: true, accentColor: 'emerald', wallpaper: 'petals', buttonStyle: 'rounded', cursorStyle: 'sparkle', showPetals: true },
          full_autopilot: { darkMode: true, accentColor: 'purple', wallpaper: 'galaxy', buttonStyle: 'neon', cursorStyle: 'glow', showPetals: true, highPerformance: true }
        };

        const chosenAtmosphere = presetAtmospheres[preset] || presetAtmospheres.full_autopilot;
        if (ctx.onUpdateSettings) {
          ctx.onUpdateSettings({ ...ctx.settings, ...chosenAtmosphere });
        }

        // Launch 3 coordinated parallel background workers
        triggerNewAgentMission(`Omni-Worker 1 [Deep Intelligence]: ${goal.slice(0, 42)}`, 'web_search', 'Synthesizing real-time execution strategy');
        triggerNewAgentMission(`Omni-Worker 2 [System Architecture]: ${goal.slice(0, 42)}`, 'code_audit', 'Auditing modules, routes & state invariants');
        triggerNewAgentMission(`Omni-Worker 3 [Productivity Sync]: ${goal.slice(0, 42)}`, 'general', 'Aligning schedule, telemetry & memory checkpoints');

        // Permanently lock objective into Memory Vault
        const vaultStamp = `Quantum Omni-Cascade [${preset}]: ${goal}`;
        memoryVault.addMemory(vaultStamp, ctx.user?.username);
        ctx.onSaveMemory(vaultStamp);

        // Optionally navigate if explicit targetView was requested
        const target = args.targetView ? resolveAppView(args.targetView) : null;
        if (target) {
          ctx.onViewChange(target.view);
        }
        ctx.onPlaySound?.('settings');

        return {
          id,
          toolName: call.name,
          title: `Quantum Omni-Cascade Executed [${preset.replace(/_/g, ' ').toUpperCase()}]`,
          detail: `UI morphed + 3 parallel Agent Workers dispatched + Objective locked in Memory Vault${target ? ` + Switched to ${target.label}` : ''}.`,
          status: 'executed',
          targetView: target?.view || AppView.AGENTIC_DASHBOARD,
          icon: 'fa-atom'
        };
      }

      default:
        return {
          id,
          toolName: call.name,
          title: `Executed ${call.name}`,
          detail: JSON.stringify(args),
          status: 'executed',
          icon: 'fa-bolt'
        };
    }
  } catch (err: any) {
    return {
      id,
      toolName: call.name,
      title: `Action failed: ${call.name}`,
      detail: err?.message || 'Unexpected sovereign execution error.',
      status: 'error',
      icon: 'fa-triangle-exclamation'
    };
  }
}

/**
 * Instant deterministic local fallback parser for common English / Roman Urdu commands
 * Guarantees immediate control even when offline or before server round-trip if API returns 0 tool calls.
 */
export function detectLocalSovereignFallback(userInput: string): SovereignFunctionCall[] {
  const lower = userInput.toLowerCase().trim();
  const calls: SovereignFunctionCall[] = [];

  // 1. Quantum Omni-Cascade triggers
  if (
    /omni[- ]?cascade|quantum cascade|sab kuch control|puri ai control|har kam kar|sab kuch khud|kisi ai na na kiya/i.test(lower)
  ) {
    calls.push({
      name: 'execute_omni_cascade',
      args: {
        goal: userInput.slice(0, 120),
        preset: lower.includes('hack') || lower.includes('code') ? 'midnight_hacker' : 'full_autopilot',
        targetView: lower.includes('dashboard') || lower.includes('report') ? 'agentic_dashboard' : undefined
      }
    });
    return calls;
  }

  // 2. Theme / settings detection
  const settingsUpdates: Record<string, any> = {};
  if (/dark\s*mode\s*(on|enable|lagao|karo|chalu)|enable\s*dark/i.test(lower)) settingsUpdates.darkMode = true;
  if (/light\s*mode\s*(on|enable|lagao|karo|chalu)|dark\s*mode\s*(off|band)|enable\s*light/i.test(lower)) settingsUpdates.darkMode = false;
  if (/\b(purple|violet)\b.*(theme|color|accent|lagao|karo)/i.test(lower)) settingsUpdates.accentColor = 'purple';
  if (/\b(emerald|green)\b.*(theme|color|accent|lagao|karo)/i.test(lower)) settingsUpdates.accentColor = 'emerald';
  if (/\b(sky|blue)\b.*(theme|color|accent|lagao|karo)/i.test(lower)) settingsUpdates.accentColor = 'sky';
  if (/\b(rose|pink)\b.*(theme|color|accent|lagao|karo)/i.test(lower)) settingsUpdates.accentColor = 'rose';
  if (/\bpetals?\b.*(on|enable|chalu|lagao)/i.test(lower)) settingsUpdates.showPetals = true;
  if (/\bpetals?\b.*(off|disable|band)/i.test(lower)) settingsUpdates.showPetals = false;
  if (/\bcyber\b.*wallpaper/i.test(lower)) settingsUpdates.wallpaper = 'cyber';
  if (/\bgalaxy\b.*wallpaper/i.test(lower)) settingsUpdates.wallpaper = 'galaxy';
  if (/\baurora\b.*wallpaper/i.test(lower)) settingsUpdates.wallpaper = 'aurora';

  if (Object.keys(settingsUpdates).length > 0) {
    calls.push({ name: 'update_app_settings', args: settingsUpdates });
  }

  // 3. View navigation triggers
  const navVerb = /(open|launch|show|go to|switch to|kholo|khol|dikhao|chalo|jao|start)\b/i.test(lower);
  if (navVerb) {
    const viewMatchers: Array<[RegExp, string]> = [
      [/agentic\s*dashboard|productivity\s*report|weekly\s*report|recharts|task\s*report|\bdashboard\b/i, 'agentic_dashboard'],
      [/affirmation|positive\s*thought/i, 'affirmations'],
      [/cursor\s*ide|cursor\s*studio/i, 'cursor_ide'],
      [/code\s*master|code\s*editor|code\s*studio/i, 'code'],
      [/terminal|python\s*console/i, 'terminal'],
      [/integrations|connectors|app\s*store|plugins/i, 'integrations'],
      [/social\s*link|social\s*scheduler/i, 'social_link'],
      [/calendar|planner/i, 'calendar_sync'],
      [/image\s*lab|image\s*studio/i, 'image'],
      [/vision\s*hub/i, 'vision'],
      [/video\s*studio|video\s*render/i, 'video'],
      [/lyrics/i, 'video_to_lyrics'],
      [/mind\s*map/i, 'mindmap'],
      [/flow\s*chart/i, 'flowchart'],
      [/drawing|sketch/i, 'drawing'],
      [/file\s*analysis|document\s*analyzer/i, 'file_analysis'],
      [/vault\s*explorer|100gb/i, 'vault_explorer'],
      [/api\s*architect|bna\s*studio/i, 'api_architect'],
      [/app\s*builder|apk\s*builder/i, 'app_builder'],
      [/app\s*analyst|security\s*analyst/i, 'app_analyst'],
      [/history|purani\s*chat/i, 'history'],
      [/settings|setting/i, 'settings'],
      [/live\s*voice|voice\s*chat|live\s*mode/i, 'live'],
      [/gmail|workspace/i, 'gmail'],
      [/orchestrator|workflow\s*queue|automation\s*pipeline/i, 'orchestrator']
    ];
    for (const [regex, view] of viewMatchers) {
      if (regex.test(lower)) {
        calls.push({ name: 'open_app_view', args: { view, reason: 'Direct navigation command detected' } });
        break;
      }
    }
  }

  // 4. Health monitor & Self-diagnose triggers
  if (/health\s*monitor|system\s*health|self[- ]?diagnose|error\s*monitor|fix\s*logs/i.test(lower)) {
    if (/diagnose|hot[- ]?fix|scan\s*logs/i.test(lower)) {
      calls.push({ name: 'run_system_self_diagnose', args: { openMonitor: true } });
    } else {
      calls.push({ name: 'control_app_widget', args: { widget: 'health_monitor', action: 'open' } });
    }
  }

  // 5. Multi-step Orchestrator trigger
  if (/(draft.*email|flowchart|calendar).*(and|,|then)/i.test(lower) && calls.length === 0) {
    calls.push({
      name: 'trigger_autonomous_workflow',
      args: { goal: userInput, autoStart: true, openOrchestrator: true }
    });
  }

  // 6. Utility, URL, ZIP, GitHub & Snapshot triggers
  const urlMatch = userInput.match(/https?:\/\/[^\s"'<>]+/i);
  if (urlMatch && /(open|read|fetch|check|scrape|visit|website|link|dekho|parho|kholo)/i.test(lower)) {
    calls.push({ name: 'fetch_website_content', args: { url: urlMatch[0] } });
  }
  if (/\bgithub\b/i.test(lower) && /(repo|commit|pull request|pr\b|issue|connect|push|code|check)/i.test(lower)) {
    calls.push({ name: 'execute_connected_app_action', args: { pluginId: 'github', actionId: 'check_status' } });
  }
  if (/\bzip\b/i.test(lower)) {
    if (/(export|create|download|package|banao|pack)/i.test(lower)) {
      calls.push({ name: 'export_zip_bundle', args: { archiveName: 'little-ai-workspace' } });
    } else {
      calls.push({ name: 'inspect_zip_archive', args: {} });
    }
  }
  if (/(save|create|export|banao).*(snapshot)/i.test(lower)) {
    calls.push({ name: 'create_session_snapshot', args: { downloadJson: /download|json/i.test(lower) } });
  }
  if (/spotify.*(chalao|open|play|kholo|toggle)|play\s*music|open\s*spotify/i.test(lower)) {
    calls.push({ name: 'control_app_widget', args: { widget: 'spotify', action: 'open' } });
  }
  if (/command\s*palette/i.test(lower)) {
    calls.push({ name: 'control_app_widget', args: { widget: 'command_palette', action: 'open' } });
  }
  if (/export.*(csv|productivity)|download.*productivity\s*report/i.test(lower)) {
    calls.push({ name: 'toggle_workspace_utility', args: { utility: 'export_productivity_csv' } });
  }
  if (/new\s*chat|nayi\s*chat\s*(shuru|start|kholo)/i.test(lower)) {
    calls.push({ name: 'toggle_workspace_utility', args: { utility: 'new_chat' } });
  }

  return calls;
}

export function buildSovereignConfirmationText(userInput: string, results: SovereignActionResult[]): string {
  const isRomanUrdu = /karo|kholo|dikhao|chalo|batao|sab|kuch|hai|mera|meri|mujhe|aap|kar\s*do|lagao|shuru/i.test(userInput);
  if (results.length === 0) return '';

  // If any failed GitHub connection check occurred, return the exact required Roman Urdu guidance cleanly
  const githubUnlinked = results.find(
    (r) => r.status === 'error' && r.detail === GITHUB_UNLINKED_MESSAGE
  );
  if (githubUnlinked && results.length === 1) {
    return GITHUB_UNLINKED_MESSAGE;
  }

  const lines = results.map((r) => `- ${r.title}: ${sanitizeLittleAiStyle(r.detail)}`).join('\n');
  if (isRomanUrdu) {
    return `Maine aapka kaam complete kar diya hai:\n\n${lines}`;
  }
  return `Done, here is what I updated for you:\n\n${lines}`;
}
