/**
 * Little Ai Centralized Error Monitoring & Diagnostics Service
 * Captures, normalizes, persists, and provides actionable telemetry for:
 * - Gemini AI rate limits (429), auth issues (403), quota cooldowns
 * - Spotify token, catalog, and playback handshake failures
 * - Firebase Firestore sync and authentication exceptions
 * - Unhandled runtime exceptions and network disconnects
 */

export type ErrorServiceCategory = 
  | 'Gemini AI' 
  | 'Spotify' 
  | 'Firebase' 
  | 'Workspace Hub' 
  | 'Runtime / UI' 
  | 'Network' 
  | 'API Proxy';

export type ErrorSeverity = 'critical' | 'warning' | 'info';

export interface ErrorEventLog {
  id: string;
  timestamp: string; // ISO 8601 string
  service: ErrorServiceCategory;
  severity: ErrorSeverity;
  title: string;
  message: string;
  code?: string | number;
  endpoint?: string;
  context?: Record<string, any>;
  resolution?: string;
  resolved: boolean;
  autoResolved?: boolean;
  expiresAt?: number; // Unix timestamp in ms when non-critical warning auto-resolves
  durationSec?: number;
}

export interface DiagnosticProbeResult {
  serverStatus: 'online' | 'degraded' | 'offline';
  latencyMs: number;
  geminiConfigured: boolean;
  storageHealthy: boolean;
  indexedDbHealthy: boolean;
  userAgent: string;
  viewport: string;
  timestamp: string;
}

export interface AutoTimeoutConfig {
  enabled: boolean;
  durationSec: number; // e.g. 15, 30, 45, 60, 90
}

const STORAGE_KEY = 'little_ai_error_logs_v1';
const CONFIG_KEY = 'little_ai_error_monitor_config_v1';
const MAX_LOGS = 120;

class ErrorMonitoringManager {
  private logs: ErrorEventLog[] = [];
  private listeners: Set<(logs: ErrorEventLog[]) => void> = new Set();
  private initialized = false;
  private autoTimeoutConfig: AutoTimeoutConfig = {
    enabled: true,
    durationSec: 45 // 45 seconds default for warnings & info
  };
  private sweepInterval: any = null;

  constructor() {
    this.loadFromStorage();
    this.startAutoTimeoutSweep();
  }

  private loadFromStorage() {
    if (typeof window === 'undefined') return;
    try {
      const savedConfig = localStorage.getItem(CONFIG_KEY);
      if (savedConfig) {
        const parsedCfg = JSON.parse(savedConfig);
        if (typeof parsedCfg?.enabled === 'boolean') {
          this.autoTimeoutConfig.enabled = parsedCfg.enabled;
        }
        if (typeof parsedCfg?.durationSec === 'number') {
          this.autoTimeoutConfig.durationSec = parsedCfg.durationSec;
        }
      }

      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          this.logs = parsed.slice(0, MAX_LOGS);
        }
      }
    } catch (e) {
      console.warn('[ErrorMonitor] Failed to load cached error logs:', e);
    }
  }

  private saveToStorage() {
    if (typeof window === 'undefined') return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.logs.slice(0, MAX_LOGS)));
      localStorage.setItem(CONFIG_KEY, JSON.stringify(this.autoTimeoutConfig));
    } catch (e) {
      console.warn('[ErrorMonitor] Failed to persist error logs:', e);
    }
  }

  /**
   * Starts periodic background sweep to auto-resolve warnings and non-critical notices
   */
  private startAutoTimeoutSweep() {
    if (typeof window === 'undefined') return;
    if (this.sweepInterval) clearInterval(this.sweepInterval);

    this.sweepInterval = setInterval(() => {
      if (!this.autoTimeoutConfig.enabled) return;

      const now = Date.now();
      let changed = false;

      this.logs = this.logs.map((log) => {
        if (!log.resolved && log.severity !== 'critical' && log.expiresAt && now >= log.expiresAt) {
          changed = true;
          return {
            ...log,
            resolved: true,
            autoResolved: true
          };
        }
        return log;
      });

      if (changed) {
        this.saveToStorage();
        this.notify();
      }
    }, 1000);
  }

  private notify() {
    const snapshot = [...this.logs];
    this.listeners.forEach((listener) => {
      try {
        listener(snapshot);
      } catch (err) {
        console.error('[ErrorMonitor] Listener dispatch error:', err);
      }
    });
  }

  public subscribe(listener: (logs: ErrorEventLog[]) => void): () => void {
    this.listeners.add(listener);
    // Dispatch immediately with current logs
    listener([...this.logs]);
    return () => {
      this.listeners.delete(listener);
    };
  }

  public getLogs(): ErrorEventLog[] {
    return [...this.logs];
  }

  public getAutoTimeoutConfig(): AutoTimeoutConfig {
    return { ...this.autoTimeoutConfig };
  }

  public setAutoTimeoutConfig(config: Partial<AutoTimeoutConfig>) {
    this.autoTimeoutConfig = {
      ...this.autoTimeoutConfig,
      ...config
    };
    this.saveToStorage();
    this.notify();
  }

  public recordError(entry: {
    service: ErrorServiceCategory;
    severity: ErrorSeverity;
    title: string;
    message: string;
    code?: string | number;
    endpoint?: string;
    context?: Record<string, any>;
    resolution?: string;
    customTimeoutSec?: number;
  }): ErrorEventLog {
    // Avoid spamming duplicate errors within 3 seconds
    const now = Date.now();
    const existingRecent = this.logs.find(
      (l) =>
        l.service === entry.service &&
        l.title === entry.title &&
        l.message === entry.message &&
        now - new Date(l.timestamp).getTime() < 3500
    );

    if (existingRecent) {
      return existingRecent;
    }

    const durationSec = entry.customTimeoutSec || this.autoTimeoutConfig.durationSec;
    const expiresAt =
      entry.severity !== 'critical' && this.autoTimeoutConfig.enabled
        ? now + durationSec * 1000
        : undefined;

    const newLog: ErrorEventLog = {
      id: `err_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`,
      timestamp: new Date().toISOString(),
      service: entry.service,
      severity: entry.severity,
      title: entry.title,
      message: entry.message,
      code: entry.code,
      endpoint: entry.endpoint,
      context: entry.context,
      resolution: entry.resolution || this.inferDefaultResolution(entry),
      resolved: false,
      autoResolved: false,
      expiresAt,
      durationSec: entry.severity !== 'critical' ? durationSec : undefined
    };

    this.logs.unshift(newLog);
    if (this.logs.length > MAX_LOGS) {
      this.logs = this.logs.slice(0, MAX_LOGS);
    }

    this.saveToStorage();
    this.notify();
    return newLog;
  }

  public recordGeminiError(error: any, endpoint: string = '/api/chat', context?: Record<string, any>): ErrorEventLog {
    const rawMsg = error?.message || String(error || '');
    const code = error?.code || error?.status || 'API_ERROR';

    let severity: ErrorSeverity = 'critical';
    let title = 'Gemini AI Request Exception';
    let resolution = 'Please wait a moment and resubmit your prompt.';

    if (
      rawMsg.includes('429') ||
      rawMsg.includes('quota') ||
      rawMsg.includes('RESOURCE_EXHAUSTED') ||
      rawMsg.includes('Rate limit') ||
      code === 429 ||
      code === 'QUOTA_EXCEEDED'
    ) {
      severity = 'warning';
      title = 'Gemini Quota Exceeded (429)';
      resolution = 'The Gemini API burst rate limit was hit. The system automatically engages fallback models; please pause for 15-20 seconds before resending.';
    } else if (
      rawMsg.includes('403') ||
      rawMsg.includes('401') ||
      rawMsg.includes('PERMISSION_DENIED') ||
      rawMsg.includes('API key not valid') ||
      code === 403 ||
      code === 'PERMISSION_DENIED'
    ) {
      severity = 'critical';
      title = 'Gemini Authentication / API Key Required';
      resolution = 'Verify that your Gemini API Key is saved in Settings or configured in server environment variables.';
    } else if (
      rawMsg.includes('Failed to fetch') ||
      rawMsg.includes('NetworkError') ||
      rawMsg.includes('network')
    ) {
      severity = 'critical';
      title = 'Server Network Handshake Failed';
      resolution = 'The browser could not communicate with the local Node.js proxy server. Check network connection or restart server.';
    }

    return this.recordError({
      service: 'Gemini AI',
      severity,
      title,
      message: rawMsg,
      code,
      endpoint,
      context,
      resolution
    });
  }

  public recordRuntimeError(event: ErrorEvent | PromiseRejectionEvent | Error, contextName: string = 'Window Runtime'): ErrorEventLog {
    let message = 'Unknown runtime error';
    let stack = '';

    if (event instanceof Error) {
      message = event.message;
      stack = event.stack || '';
    } else if ('reason' in event && event.reason) {
      message = typeof event.reason === 'string' ? event.reason : event.reason?.message || JSON.stringify(event.reason);
      stack = event.reason?.stack || '';
    } else if ('message' in event) {
      message = event.message;
    }

    // Ignore benign cross-origin, Vite HMR, WebSocket disconnections, or resize observer noise
    if (
      message.includes('ResizeObserver loop') ||
      message.includes('Script error.') ||
      message.includes('WebSocket') ||
      message.includes('[vite]') ||
      message.includes('@vite/client') ||
      (message.includes('Failed to fetch') && message.includes('hot-update'))
    ) {
      return null as any;
    }

    return this.recordError({
      service: 'Runtime / UI',
      severity: 'critical',
      title: `Component Render Exception (${contextName})`,
      message,
      context: {
        component: contextName,
        stack: stack ? stack.split('\n').slice(0, 5).join('\n') : undefined
      },
      resolution: 'Open System Health Monitor and run AI Self-Diagnose for a targeted hot-fix patch.'
    });
  }

  public recordApiFailure(entry: {
    endpoint: string;
    status?: number | string;
    message: string;
    method?: string;
    context?: Record<string, any>;
  }): ErrorEventLog {
    const code = entry.status || 'FETCH_ERROR';
    const isRateLimit = code === 429 || entry.message.includes('429');
    return this.recordError({
      service: 'API Proxy',
      severity: isRateLimit ? 'warning' : 'critical',
      title: `API Failure (${entry.method || 'REQUEST'} ${entry.endpoint})`,
      message: entry.message.slice(0, 350),
      code,
      endpoint: entry.endpoint,
      context: entry.context,
      resolution: isRateLimit
        ? 'Rate limit detected. Wait briefly or switch model profile.'
        : 'Run AI Self-Diagnose in System Health Monitor to inspect endpoint logs & generate a hot-fix.'
    });
  }

  public async runSelfDiagnosis(appContext?: Record<string, any>) {
    const probe = await this.runDiagnosticProbe();
    const recentLogs = this.logs.slice(0, 35);
    const res = await fetch('/api/system-health/self-diagnose', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        logs: recentLogs,
        probe,
        appContext: appContext || {}
      })
    });
    if (!res.ok) {
      throw new Error(`Self-diagnosis service returned HTTP ${res.status}`);
    }
    return await res.json();
  }

  public markResolved(id: string) {
    let changed = false;
    this.logs = this.logs.map((log) => {
      if (log.id === id) {
        changed = true;
        return { ...log, resolved: true };
      }
      return log;
    });

    if (changed) {
      this.saveToStorage();
      this.notify();
    }
  }

  public markAllResolved() {
    this.logs = this.logs.map((log) => ({ ...log, resolved: true }));
    this.saveToStorage();
    this.notify();
  }

  /**
   * Clears only the resolved incident entries, keeping active/unresolved issues intact
   */
  public clearResolved(): number {
    const initialCount = this.logs.length;
    this.logs = this.logs.filter((log) => !log.resolved);
    const removedCount = initialCount - this.logs.length;
    if (removedCount > 0) {
      this.saveToStorage();
      this.notify();
    }
    return removedCount;
  }

  public clearResolvedLogs(): number {
    return this.clearResolved();
  }

  /**
   * Pauses/cancels auto-timeout on a specific non-critical warning so it stays visible until manual resolution
   */
  public pauseAutoTimeout(id: string) {
    let changed = false;
    this.logs = this.logs.map((log) => {
      if (log.id === id) {
        changed = true;
        return { ...log, expiresAt: undefined };
      }
      return log;
    });

    if (changed) {
      this.saveToStorage();
      this.notify();
    }
  }

  /**
   * Restarts or extends auto-timeout countdown for a log
   */
  public extendAutoTimeout(id: string, extraSeconds: number = 45) {
    let changed = false;
    this.logs = this.logs.map((log) => {
      if (log.id === id) {
        changed = true;
        return {
          ...log,
          expiresAt: Date.now() + extraSeconds * 1000,
          durationSec: extraSeconds,
          resolved: false,
          autoResolved: false
        };
      }
      return log;
    });

    if (changed) {
      this.saveToStorage();
      this.notify();
    }
  }

  public clearLogs() {
    this.logs = [];
    this.saveToStorage();
    this.notify();
  }

  public getStats() {
    const total = this.logs.length;
    const critical = this.logs.filter((l) => l.severity === 'critical' && !l.resolved).length;
    const warning = this.logs.filter((l) => l.severity === 'warning' && !l.resolved).length;
    const resolved = this.logs.filter((l) => l.resolved).length;

    // Calculate health score (0-100)
    let score = 100;
    score -= critical * 20;
    score -= warning * 5;
    if (score < 10) score = total > 0 ? 15 : 100;

    return {
      total,
      critical,
      warning,
      resolved,
      unresolved: total - resolved,
      healthScore: Math.min(100, Math.max(0, score))
    };
  }

  public async runDiagnosticProbe(): Promise<DiagnosticProbeResult> {
    const start = performance.now();
    let serverStatus: 'online' | 'degraded' | 'offline' = 'offline';
    let geminiConfigured = false;
    let storageHealthy = true;
    let indexedDbHealthy = true;

    // 1. Ping Server Health & Config
    try {
      const res = await fetch('/api/config', { method: 'GET', headers: { 'Cache-Control': 'no-cache' } });
      if (res.ok) {
        const configData = await res.json();
        serverStatus = 'online';
        geminiConfigured = Boolean(configData.hasApiKey);
      } else {
        serverStatus = 'degraded';
      }
    } catch (e) {
      serverStatus = 'offline';
    }

    const latencyMs = Math.round(performance.now() - start);

    // 2. Storage Health Check
    try {
      const testKey = '__probe_test__' + Date.now();
      localStorage.setItem(testKey, '1');
      localStorage.removeItem(testKey);
    } catch {
      storageHealthy = false;
    }

    // 3. IndexedDB Check
    try {
      indexedDbHealthy = typeof window !== 'undefined' && 'indexedDB' in window;
    } catch {
      indexedDbHealthy = false;
    }

    return {
      serverStatus,
      latencyMs,
      geminiConfigured,
      storageHealthy,
      indexedDbHealthy,
      userAgent: typeof navigator !== 'undefined' ? navigator.userAgent : 'Unknown',
      viewport: typeof window !== 'undefined' ? `${window.innerWidth}x${window.innerHeight}` : 'N/A',
      timestamp: new Date().toISOString()
    };
  }

  public exportDiagnosticReport(appContext?: Record<string, any>): string {
    const stats = this.getStats();
    const systemInfo = {
      app: 'Little Ai Interactive Suite',
      time: new Date().toISOString(),
      healthScore: `${stats.healthScore}%`,
      totalLoggedErrors: stats.total,
      unresolvedCritical: stats.critical,
      unresolvedWarnings: stats.warning,
      userAgent: typeof navigator !== 'undefined' ? navigator.userAgent : 'Unknown',
      screen: typeof window !== 'undefined' ? `${window.innerWidth}x${window.innerHeight}` : 'Unknown',
      appContext: appContext || {}
    };

    let md = `# Little Ai System Diagnostic Report\n`;
    md += `Generated at: ${systemInfo.time}\n`;
    md += `Health Score: **${systemInfo.healthScore}**\n\n`;

    md += `## System Environment\n`;
    md += `- **User Agent:** \`${systemInfo.userAgent}\`\n`;
    md += `- **Viewport:** \`${systemInfo.screen}\`\n`;
    md += `- **Critical Issues:** ${stats.critical}\n`;
    md += `- **Active Warnings:** ${stats.warning}\n\n`;

    md += `## Recent Incidents (${this.logs.length})\n\n`;
    if (this.logs.length === 0) {
      md += `*No errors recorded. All systems healthy.*\n\n`;
    } else {
      this.logs.slice(0, 25).forEach((log, index) => {
        md += `### ${index + 1}. [${log.severity.toUpperCase()}] ${log.title} (${log.service})\n`;
        md += `- **Timestamp:** ${log.timestamp}\n`;
        if (log.endpoint) md += `- **Endpoint:** \`${log.endpoint}\`\n`;
        if (log.code) md += `- **Code:** \`${log.code}\`\n`;
        md += `- **Status:** ${log.resolved ? 'RESOLVED' : 'UNRESOLVED'}\n`;
        md += `- **Message:** \`${log.message}\`\n`;
        if (log.resolution) md += `- **Recommended Action:** ${log.resolution}\n`;
        if (log.context && Object.keys(log.context).length > 0) {
          md += `- **Context:** \`\`\`json\n${JSON.stringify(log.context, null, 2)}\n\`\`\`\n`;
        }
        md += `\n---\n\n`;
      });
    }

    return md;
  }

  public initGlobalListeners() {
    if (this.initialized || typeof window === 'undefined') return;
    this.initialized = true;

    window.addEventListener('error', (event) => {
      this.recordRuntimeError(event, 'Global Window Error');
    });

    window.addEventListener('unhandledrejection', (event) => {
      this.recordRuntimeError(event, 'Unhandled Promise Rejection');
    });

    // Intercept local /api/* fetch failures automatically without mutating response bodies
    if (typeof window !== 'undefined' && typeof window.fetch === 'function') {
      const origFetch = window.fetch.bind(window);
      window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
        const urlStr = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
        const method = init?.method || 'GET';
        try {
          const response = await origFetch(input, init);
          if (
            urlStr.includes('/api/') &&
            !urlStr.includes('/api/system-health/self-diagnose') &&
            !response.ok &&
            response.status >= 400
          ) {
            let errSnippet = `HTTP ${response.status} ${response.statusText || ''}`.trim();
            try {
              const cloned = response.clone();
              const txt = await cloned.text();
              if (txt) errSnippet = `${errSnippet}: ${txt.slice(0, 220)}`;
            } catch {}
            this.recordApiFailure({
              endpoint: urlStr.split('?')[0],
              status: response.status,
              method,
              message: errSnippet
            });
          }
          return response;
        } catch (networkErr: any) {
          if (urlStr.includes('/api/') && !urlStr.includes('/api/system-health/self-diagnose')) {
            this.recordApiFailure({
              endpoint: urlStr.split('?')[0],
              status: 'NETWORK_ERROR',
              method,
              message: networkErr?.message || 'Network request failed'
            });
          }
          throw networkErr;
        }
      };
    }

    // Capture console.error selectively to provide visibility without infinite loops
    const originalConsoleError = console.error;
    console.error = (...args: any[]) => {
      originalConsoleError.apply(console, args);
      try {
        const first = args[0];
        const msg = typeof first === 'string' ? first : first?.message || JSON.stringify(first);
        if (
          msg &&
          !msg.includes('[ErrorMonitor]') &&
          (msg.includes('Gemini') || msg.includes('Spotify') || msg.includes('Firebase') || msg.includes('Quota'))
        ) {
          this.recordError({
            service: msg.includes('Spotify') ? 'Spotify' : msg.includes('Firebase') ? 'Firebase' : 'Gemini AI',
            severity: msg.includes('Quota') ? 'warning' : 'critical',
            title: 'Subsystem Console Alert',
            message: msg.slice(0, 300),
            resolution: 'Check diagnostic details or service credentials.'
          });
        }
      } catch {}
    };
  }

  private inferDefaultResolution(entry: { service: ErrorServiceCategory; title: string; message: string }): string {
    if (entry.service === 'Spotify') {
      return 'Check Spotify account connection status or verify track URI.';
    }
    if (entry.service === 'Firebase') {
      return 'Ensure you are signed in and have valid Firestore read/write permissions.';
    }
    if (entry.service === 'Network') {
      return 'Check local internet connectivity or server proxy status.';
    }
    return 'Review error message and retry the operation.';
  }
}

export const errorMonitor = new ErrorMonitoringManager();
