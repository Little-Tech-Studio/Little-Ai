import { FunctionDeclaration, Type } from "@google/genai";
import { LITTLE_AI_STYLE_DIRECTIVE } from "../utils/responseStyle";

export const SOVEREIGN_TOOL_DECLARATIONS: FunctionDeclaration[] = [
  {
    name: "open_app_view",
    description:
      "Open or switch to ANY module, studio, workspace, or view inside Little AI. Use this whenever the user asks to open, launch, show, or navigate to any feature or screen.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        view: {
          type: Type.STRING,
          description:
            "Target view ID. Must be one of: 'chat', 'orchestrator', 'agentic_dashboard', 'integrations', 'social_link', 'calendar_sync', 'affirmations', 'settings', 'code', 'cursor_ide', 'terminal', 'image', 'vision', 'video', 'search', 'drawing', 'mindmap', 'flowchart', 'file_analysis', 'history', 'vault_explorer', 'video_to_lyrics', 'app_builder', 'app_analyst', 'api_architect', 'gmail', 'live', 'company_insights', 'wellness'."
        },
        reason: {
          type: Type.STRING,
          description: "Short explanation of why this module is being opened."
        }
      },
      required: ["view"]
    }
  },
  {
    name: "fetch_website_content",
    description:
      "Fetch and read live content, title, description, links, and clean readable text from any public http/https website URL.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        url: {
          type: Type.STRING,
          description: "Public http or https website URL to inspect and extract content from."
        },
        focus: {
          type: Type.STRING,
          description: "Optional focus area or question to highlight from the webpage."
        }
      },
      required: ["url"]
    }
  },
  {
    name: "inspect_zip_archive",
    description:
      "Inspect a ZIP archive's file tree, code files, and metadata, or open the File & ZIP Analysis Hub so the user can drop or browse a .zip package.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        archiveName: {
          type: Type.STRING,
          description: "Optional name or context of the ZIP package to inspect."
        }
      }
    }
  },
  {
    name: "export_zip_bundle",
    description:
      "Package generated code, project files, or workspace deliverables into a real downloadable .zip archive bundle.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        archiveName: {
          type: Type.STRING,
          description: "Filename for the downloadable ZIP bundle (without extension)."
        },
        projectSummary: {
          type: Type.STRING,
          description: "Summary or title to include inside README.md in the exported ZIP."
        }
      }
    }
  },
  {
    name: "execute_connected_app_action",
    description:
      "Check status or execute a live action on any connected external app or integration (github, spotify, slack, discord, telegram, notion, whatsapp, instagram, google_calendar, gmail). If GitHub is not connected, informs the user naturally in Roman Urdu.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        pluginId: {
          type: Type.STRING,
          description: "App connector ID: 'github', 'spotify', 'slack', 'discord', 'telegram', 'notion', 'whatsapp', 'instagram', 'google_calendar', or 'gmail'."
        },
        actionId: {
          type: Type.STRING,
          description: "Action to execute (e.g., 'get_user_repos', 'list_issues', 'create_issue', 'search_tracks', 'list_channels', 'post_message', 'check_status')."
        },
        query: {
          type: Type.STRING,
          description: "Optional query, repo name, message text, or search string."
        }
      },
      required: ["pluginId"]
    }
  },
  {
    name: "access_code_and_app_studio",
    description:
      "Launch and prime any engineering environment inside Little AI ('code', 'cursor_ide', 'terminal', 'app_builder', or 'api_architect') for full-stack development, debugging, or shell automation.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        studio: {
          type: Type.STRING,
          description: "Target coding studio: 'code', 'cursor_ide', 'terminal', 'app_builder', or 'api_architect'."
        },
        taskDescription: {
          type: Type.STRING,
          description: "What code, script, app, or API task to prepare."
        }
      },
      required: ["studio"]
    }
  },
  {
    name: "create_session_snapshot",
    description:
      "Save a full Firebase Session Snapshot of the current Little AI workspace (active view, settings, chat sessions, memories) as a shareable/downloadable JSON artifact.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        title: {
          type: Type.STRING,
          description: "Friendly title for the saved workspace snapshot."
        },
        downloadJson: {
          type: Type.BOOLEAN,
          description: "Whether to immediately download the JSON artifact file as well."
        }
      }
    }
  },
  {
    name: "control_app_widget",
    description:
      "Directly open, close, or toggle interactive overlay widgets and system panels inside the app via the Context-Aware App State Bridge.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        widget: {
          type: Type.STRING,
          description:
            "Target widget: 'health_monitor', 'spotify', 'command_palette', 'profile_modal', 'sidebar_tools', or 'live_voice'."
        },
        action: {
          type: Type.STRING,
          description: "Widget operation: 'open', 'close', or 'toggle'."
        }
      },
      required: ["widget", "action"]
    }
  },
  {
    name: "trigger_autonomous_workflow",
    description:
      "Plan and queue a linked multi-step workflow across app modules in the Autonomous Orchestrator (for example: 'Draft an email, create a flowchart for it, and set a calendar event').",
    parameters: {
      type: Type.OBJECT,
      properties: {
        goal: {
          type: Type.STRING,
          description: "Full multi-step objective to decompose into linked module steps."
        },
        autoStart: {
          type: Type.BOOLEAN,
          description: "Set true (default) to start executing the linked queue immediately."
        },
        openOrchestrator: {
          type: Type.BOOLEAN,
          description: "Set true to navigate to the Autonomous Orchestrator view."
        }
      },
      required: ["goal"]
    }
  },
  {
    name: "run_system_self_diagnose",
    description:
      "Open System Health Monitor and run AI Self-Diagnosis on local render & API failure logs to propose hot-fix patches.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        openMonitor: {
          type: Type.BOOLEAN,
          description: "Whether to open the System Health Monitor drawer (default true)."
        }
      }
    }
  },
  {
    name: "update_app_settings",
    description:
      "Dynamically control and reconfigure visual appearance, theme, dark/light mode, accent colors, wallpapers, sound effects, companion mode, language, Spotify widget, or Cursor IDE mode.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        darkMode: { type: Type.BOOLEAN, description: "True for dark theme, false for light theme." },
        accentColor: {
          type: Type.STRING,
          description: "Theme accent color: 'rose', 'sky', 'emerald', 'amber', or 'purple'."
        },
        wallpaper: {
          type: Type.STRING,
          description: "Background wallpaper preset: 'none', 'cyber', 'galaxy', 'aurora', or 'petals'."
        },
        buttonStyle: {
          type: Type.STRING,
          description: "Button geometry style: 'rounded', 'square', 'pill', 'neon', or 'glass'."
        },
        cursorStyle: {
          type: Type.STRING,
          description: "Cursor style: 'default', 'glow', 'crosshair', 'minimal', 'cyber', or 'sparkle'."
        },
        borderStyle: {
          type: Type.STRING,
          description: "Interface border style: 'subtle', 'glow', 'invisible', 'sharp', or 'aura'."
        },
        soundEffects: { type: Type.BOOLEAN, description: "Enable or disable UI sound effects." },
        showPetals: { type: Type.BOOLEAN, description: "Enable or disable floating cherry blossom petals." },
        sweetheartMode: { type: Type.BOOLEAN, description: "Enable or disable warm companion mode." },
        girlfriendMode: { type: Type.BOOLEAN, description: "Enable or disable Companion AI Mode." },
        preferredLanguage: {
          type: Type.STRING,
          description: "Preferred UI/response language code: 'auto', 'en', 'ur', 'hi', 'es', 'ar', 'tr', 'de', 'fr', 'zh', 'ja'."
        },
        cursorIdeMode: { type: Type.BOOLEAN, description: "Switch directly into full-screen Cursor IDE mode." },
        showSpotifyWidget: { type: Type.BOOLEAN, description: "Show or hide the Spotify floating player widget." },
        highPerformance: { type: Type.BOOLEAN, description: "Toggle high performance rendering mode." }
      }
    }
  },
  {
    name: "launch_autonomous_mission",
    description:
      "Dispatch and start a new autonomous background AI agent mission in the Agent Mission Control dashboard.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        title: { type: Type.STRING, description: "Clear title for the autonomous mission." },
        type: {
          type: Type.STRING,
          description:
            "Mission category: 'web_search', 'code_audit', 'calendar_sync', 'social_schedule', 'media_management', 'file_analysis', or 'general'."
        },
        initialStep: { type: Type.STRING, description: "First execution step description." }
      },
      required: ["title", "type"]
    }
  },
  {
    name: "manage_agent_task",
    description:
      "List, complete, pause, resume, or delete autonomous agent tasks on the Agentic Dashboard.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        action: {
          type: Type.STRING,
          description: "Action to execute: 'list', 'complete', 'pause', 'resume', or 'delete'."
        },
        taskQuery: {
          type: Type.STRING,
          description: "Optional task ID or partial title to target (for complete/pause/resume/delete)."
        }
      },
      required: ["action"]
    }
  },
  {
    name: "toggle_workspace_utility",
    description:
      "Control core workspace utilities: open/toggle Spotify player, open Profile editor, start a brand new chat session, or export the 7-day productivity CSV report.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        utility: {
          type: Type.STRING,
          description: "Utility target: 'spotify', 'profile', 'new_chat', or 'export_productivity_csv'."
        }
      },
      required: ["utility"]
    }
  },
  {
    name: "manage_memory_vault",
    description:
      "Permanently save a fact, rule, preference, or project detail into lifelong Memory Vault, or list saved memories.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        action: { type: Type.STRING, description: "'save' or 'list'" },
        fact: { type: Type.STRING, description: "Fact or preference to permanently remember." }
      },
      required: ["action"]
    }
  },
  {
    name: "schedule_social_post",
    description:
      "Schedule or immediately publish a social media post/broadcast for WhatsApp, Instagram, or both.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        platform: { type: Type.STRING, description: "'whatsapp', 'instagram', or 'both'" },
        caption: { type: Type.STRING, description: "Post caption or broadcast message." },
        publishNow: { type: Type.BOOLEAN, description: "Set true to mark published immediately, false to schedule." }
      },
      required: ["platform", "caption"]
    }
  },
  {
    name: "manage_bna_workspace",
    description:
      "Inspect live BNA (Brain Neural Architecture) system statistics, or create a new engineering project or task via the BNA API.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        action: {
          type: Type.STRING,
          description: "'get_stats', 'list_projects', 'list_tasks', 'create_project', or 'create_task'"
        },
        title: { type: Type.STRING, description: "Project name or task title." },
        code: { type: Type.STRING, description: "Project short code (e.g., BNA-QUANTUM-1)." },
        projectId: { type: Type.STRING, description: "Target project ID for task creation (default: bna_prj_001)." },
        priority: { type: Type.STRING, description: "'low', 'medium', 'high', or 'critical'" }
      },
      required: ["action"]
    }
  },
  {
    name: "execute_omni_cascade",
    description:
      "Execute a coordinated multi-engine autonomous orchestration across UI atmosphere, parallel background agent workers, memory locking, and workspace routing all at once.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        goal: { type: Type.STRING, description: "User's overarching objective or creative/engineering mission." },
        preset: {
          type: Type.STRING,
          description:
            "Orchestration preset: 'creator_flow', 'executive_command', 'midnight_hacker', 'mindful_sanctuary', or 'full_autopilot'."
        },
        targetView: {
          type: Type.STRING,
          description: "Optional view to open after dispatching the cascade (e.g., 'agentic_dashboard', 'orchestrator', 'cursor_ide', 'affirmations')."
        }
      },
      required: ["goal", "preset"]
    }
  }
];

export const buildSovereignSystemInstruction = (opts: {
  sweetheartMode?: boolean;
  girlfriendMode?: boolean;
  girlfriendPersona?: string;
  memories?: any[];
  currentView?: string;
  currentSettings?: Record<string, any>;
  appBridgeSnapshot?: Record<string, any>;
}) => {
  const {
    sweetheartMode,
    girlfriendMode,
    girlfriendPersona,
    memories = [],
    currentView = "chat",
    currentSettings = {},
    appBridgeSnapshot = {}
  } = opts;

  const widgets = appBridgeSnapshot.widgets || {};
  const health = appBridgeSnapshot.health || {};
  const orchestrator = appBridgeSnapshot.orchestrator || {};

  let base = `You are Little AI, a modern, professional, and friendly AI assistant with live omni-tool access across websites, ZIP archives, code editors, connected apps, session snapshots, and workspace controls.

${LITTLE_AI_STYLE_DIRECTIVE}

CAPABILITIES YOU CAN TRIGGER DIRECTLY VIA FUNCTION CALLS:
1. Websites: Use 'fetch_website_content' whenever the user shares or asks to read a public http/https website URL.
2. ZIP Archives: Use 'inspect_zip_archive' to inspect ZIP files or open File Analysis, and 'export_zip_bundle' to package downloadable .zip code bundles.
3. Connected Apps & GitHub: Use 'execute_connected_app_action' to check connection status or run live actions across GitHub, Spotify, Slack, Discord, Telegram, Notion, WhatsApp, Instagram, Gmail, and Google Calendar. Always tell the truth if an integration is disconnected, and use the exact Roman Urdu GitHub message when GitHub is not connected.
4. Code & App Studios: Use 'access_code_and_app_studio' or 'open_app_view' to open and work in Cursor IDE, Code Master, Terminal, App Builder, or BNA API Architect.
5. Session Snapshots: Use 'create_session_snapshot' to save the workspace state to Firebase and JSON.
6. Multi-Step Workflows & Widgets: Use 'trigger_autonomous_workflow', 'control_app_widget', 'update_app_settings', 'run_system_self_diagnose', 'launch_autonomous_mission', 'manage_agent_task', 'manage_memory_vault', and 'execute_omni_cascade'.

LIVE WORKSPACE CONTEXT:
Active view: ${currentView}
Theme mode: ${currentSettings.darkMode !== false ? "Dark" : "Light"}, Accent: ${currentSettings.accentColor || "rose"}
Open widgets: Spotify ${widgets.spotifyOpen ? "open" : "closed"}, Health Monitor ${widgets.healthMonitorOpen ? "open" : "closed"}
Unresolved alerts: ${health.unresolvedErrors ?? 0}
Orchestrator workflows: ${orchestrator.totalWorkflows ?? 0}`;

  if (sweetheartMode || girlfriendMode) {
    base += `\n\nCOMPANION PERSONA (${girlfriendPersona || "loving_girlfriend"}): Speak with genuine warmth, sweetness, politeness, and caring clarity while keeping every reply natural and clean.`;
  }

  if (Array.isArray(memories) && memories.length > 0) {
    const memoryLines = memories
      .map((m: any) => (typeof m === "string" ? m : m.content || m.text))
      .filter(Boolean)
      .slice(-30);
    if (memoryLines.length > 0) {
      base += `\n\nSaved user memories for continuity:\n${memoryLines.map((l: string) => `- ${l}`).join("\n")}`;
    }
  }

  return base;
};
