/**
 * Little AI Global API Client & Error Boundary Request Layer
 * Provides centralized fetch execution, automatic token injection,
 * and comprehensive diagnostic failure logging to local memory and browser console.
 */

import { errorMonitor } from './errorMonitoringService';

export interface ApiFailureLog {
  id: string;
  timestamp: string;
  url: string;
  endpoint: string;
  method: string;
  status?: number;
  statusText?: string;
  durationMs: number;
  requestHeaders?: Record<string, string>;
  requestPayload?: any;
  responsePayload?: any;
  errorMessage: string;
  stack?: string;
  isNetworkError: boolean;
  online: boolean;
  swCacheActive: boolean;
}

const API_DEBUG_STORAGE_KEY = 'little_ai_api_debug_log';
const MAX_DEBUG_LOGS = 100;

export class ApiRequestError extends Error {
  status?: number;
  endpoint: string;
  method: string;
  details?: any;
  logId?: string;

  constructor(message: string, endpoint: string, method: string, status?: number, details?: any, logId?: string) {
    super(message);
    this.name = 'ApiRequestError';
    this.endpoint = endpoint;
    this.method = method;
    this.status = status;
    this.details = details;
    this.logId = logId;
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

class ApiClientManager {
  private inMemoryLogs: ApiFailureLog[] = [];

  constructor() {
    this.loadLogs();
  }

  private loadLogs() {
    if (typeof window === 'undefined') return;
    try {
      const raw = localStorage.getItem(API_DEBUG_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          this.inMemoryLogs = parsed.slice(0, MAX_DEBUG_LOGS);
        }
      }
    } catch (err) {
      console.warn('[ApiClient] Failed to load local API debug logs:', err);
    }
  }

  private persistLogs() {
    if (typeof window === 'undefined') return;
    try {
      localStorage.setItem(API_DEBUG_STORAGE_KEY, JSON.stringify(this.inMemoryLogs.slice(0, MAX_DEBUG_LOGS)));
    } catch (err) {
      console.warn('[ApiClient] Failed to persist API debug log to local storage:', err);
    }
  }

  /**
   * Records a detailed API failure to browser console and local memory.
   */
  public logFailure(log: ApiFailureLog) {
    this.inMemoryLogs.unshift(log);
    if (this.inMemoryLogs.length > MAX_DEBUG_LOGS) {
      this.inMemoryLogs = this.inMemoryLogs.slice(0, MAX_DEBUG_LOGS);
    }
    this.persistLogs();

    // 1. Browser Console Formatted Diagnostic Output
    const color = log.status && log.status >= 500 ? '#ef4444' : log.status === 429 ? '#f59e0b' : '#ec4899';
    console.groupCollapsed(
      `%c🚨 [API Error Boundary] ${log.method} ${log.endpoint} [Status: ${log.status ?? 'NET_FAIL'}] (${log.durationMs}ms)`,
      `color: ${color}; font-weight: 800; font-family: monospace; background: rgba(0,0,0,0.1); padding: 2px 6px; border-radius: 4px;`
    );
    console.error('Failure Message:', log.errorMessage);
    console.table({
      'Log ID': log.id,
      'Endpoint': log.endpoint,
      'HTTP Status': log.status || 'Network / Disconnected',
      'Duration': `${log.durationMs}ms`,
      'Online Status': log.online ? 'Online' : 'Offline',
      'Service Worker Active': log.swCacheActive ? 'Yes' : 'No',
      'Timestamp': log.timestamp,
    });
    if (log.requestPayload) {
      console.log('Request Payload:', log.requestPayload);
    }
    if (log.responsePayload) {
      console.log('Response Payload:', log.responsePayload);
    }
    if (log.stack) {
      console.log('Stack Trace:', log.stack);
    }
    console.log('%cℹ️ Stored in user local memory (localStorage["little_ai_api_debug_log"])', 'color: #8b5cf6;');
    console.groupEnd();

    // 2. Transmit to Error Monitoring System
    errorMonitor.recordError({
      service: 'API Proxy',
      severity: log.status && log.status >= 500 ? 'critical' : 'warning',
      title: `API Request Failed: ${log.endpoint}`,
      message: log.errorMessage,
      code: log.status || 'NETWORK_FAILURE',
      endpoint: log.endpoint,
      context: {
        method: log.method,
        durationMs: log.durationMs,
        response: log.responsePayload,
        isNetworkError: log.isNetworkError
      },
      resolution: log.status === 429 
        ? 'Rate limit exceeded. Waiting for quota cooldown.' 
        : log.status === 403 || log.status === 401 
        ? 'Session token expired or invalid. Please re-authenticate.'
        : 'Verify internet connection and review server endpoint logs.'
    });

    // 3. Dispatch global browser event for UI notifications
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('little-ai:api-error', { detail: log }));
    }
  }

  /**
   * Retrieve all recorded API failure logs
   */
  public getLogs(): ApiFailureLog[] {
    return [...this.inMemoryLogs];
  }

  /**
   * Clear recorded logs
   */
  public clearLogs() {
    this.inMemoryLogs = [];
    if (typeof window !== 'undefined') {
      localStorage.removeItem(API_DEBUG_STORAGE_KEY);
    }
  }

  /**
   * Export logs as downloadable JSON file
   */
  public exportLogsJson(): string {
    return JSON.stringify(this.inMemoryLogs, null, 2);
  }
}

export const apiDebugManager = new ApiClientManager();

/**
 * Universal API Request Wrapper with Global Error Boundary
 */
export async function apiFetch<T = any>(
  url: string,
  options: RequestInit = {}
): Promise<T> {
  const startTime = performance.now();
  const method = (options.method || 'GET').toUpperCase();
  const endpoint = url.split('?')[0];

  // Retrieve auth token if present
  let token: string | null = null;
  if (typeof window !== 'undefined') {
    token = localStorage.getItem('auth_token') || 
            localStorage.getItem('jwt_token') || 
            localStorage.getItem('little_ai_jwt');
  }

  // Build headers
  const headers = new Headers(options.headers || {});
  if (!headers.has('Content-Type') && !(options.body instanceof FormData)) {
    headers.set('Content-Type', 'application/json');
  }
  if (token && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  let requestPayload: any = null;
  if (typeof options.body === 'string') {
    try {
      requestPayload = JSON.parse(options.body);
    } catch {
      requestPayload = options.body.substring(0, 300);
    }
  }

  const isOnline = typeof navigator !== 'undefined' ? navigator.onLine : true;
  const swActive = typeof navigator !== 'undefined' && Boolean(navigator.serviceWorker?.controller);

  try {
    const res = await fetch(url, {
      ...options,
      headers
    });

    const durationMs = Math.round(performance.now() - startTime);

    if (!res.ok) {
      let responsePayload: any = null;
      let errorText = '';
      try {
        const text = await res.text();
        try {
          responsePayload = JSON.parse(text);
          errorText = responsePayload.message || responsePayload.error || text;
        } catch {
          errorText = text;
          responsePayload = text;
        }
      } catch (readErr) {
        errorText = `HTTP Error ${res.status}: ${res.statusText}`;
      }

      const logId = `err_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
      const failureLog: ApiFailureLog = {
        id: logId,
        timestamp: new Date().toISOString(),
        url,
        endpoint,
        method,
        status: res.status,
        statusText: res.statusText,
        durationMs,
        requestPayload,
        responsePayload,
        errorMessage: errorText || `API responded with HTTP status ${res.status}`,
        isNetworkError: false,
        online: isOnline,
        swCacheActive: swActive
      };

      apiDebugManager.logFailure(failureLog);

      throw new ApiRequestError(
        failureLog.errorMessage,
        endpoint,
        method,
        res.status,
        responsePayload,
        logId
      );
    }

    // Success response parsing
    const contentType = res.headers.get('content-type') || '';
    if (contentType.includes('application/json')) {
      return (await res.json()) as T;
    }
    return (await res.text()) as unknown as T;
  } catch (error: any) {
    const durationMs = Math.round(performance.now() - startTime);

    // If already logged as ApiRequestError, re-throw
    if (error instanceof ApiRequestError) {
      throw error;
    }

    // Network / Disconnect exception
    const logId = `net_err_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const failureLog: ApiFailureLog = {
      id: logId,
      timestamp: new Date().toISOString(),
      url,
      endpoint,
      method,
      status: undefined,
      durationMs,
      requestPayload,
      errorMessage: error?.message || 'Network handshake failed / connection refused',
      stack: error?.stack,
      isNetworkError: true,
      online: isOnline,
      swCacheActive: swActive
    };

    apiDebugManager.logFailure(failureLog);

    throw new ApiRequestError(
      failureLog.errorMessage,
      endpoint,
      method,
      undefined,
      { error: String(error) },
      logId
    );
  }
}

/**
 * Global Error Boundary Fetch Interceptor
 * Automatically monitors all /api/* network transactions across the entire applet,
 * injecting auth credentials and capturing failure payloads into user local memory & console.
 * In environments where window.fetch is getter-only or sealed, initialization safely degrades without throwing.
 */
export function initializeFetchInterceptor(): void {
  if (typeof window === 'undefined') return;
  if ((window as any).__little_ai_api_interceptor) return;

  try {
    const originalFetch = window.fetch;
    if (typeof originalFetch !== 'function') return;

    // Check if window.fetch has only a getter or cannot be assigned
    let canAssign = false;
    try {
      const desc = Object.getOwnPropertyDescriptor(window, 'fetch') ||
                   Object.getOwnPropertyDescriptor(Object.getPrototypeOf(window), 'fetch');
      if (!desc || desc.writable || typeof desc.set === 'function' || desc.configurable) {
        canAssign = true;
      }
    } catch {
      canAssign = false;
    }

    if (!canAssign) {
      // In restricted sandboxes where window.fetch is getter-only, do not attempt to overwrite
      (window as any).__little_ai_api_interceptor = true;
      return;
    }

    const wrappedFetch = async function (this: any, input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
      const rawUrl = typeof input === 'string' 
        ? input 
        : input instanceof Request 
        ? input.url 
        : input.toString();

      const isApi = rawUrl.startsWith('/api') || rawUrl.includes('/api/');
      if (!isApi) {
        return originalFetch.apply(this, [input, init]);
      }

      const startTime = performance.now();
      const method = (init?.method || (input instanceof Request ? input.method : 'GET')).toUpperCase();
      const endpoint = rawUrl.split('?')[0];

      // Auto-inject JWT Authorization token
      let token: string | null = null;
      try {
        token = localStorage.getItem('jwt_token') || localStorage.getItem('auth_token');
      } catch {}

      const customInit: RequestInit = { ...(init || {}) };
      const headers = new Headers(customInit.headers || (input instanceof Request ? input.headers : {}));
      if (token && !headers.has('Authorization')) {
        headers.set('Authorization', `Bearer ${token}`);
      }
      customInit.headers = headers;

      try {
        const response = await originalFetch.apply(this, [input, customInit]);

        // If HTTP error (>= 400), capture response body via clone without breaking stream
        if (!response.ok) {
          const durationMs = Math.round(performance.now() - startTime);
          let errorBody: any = null;
          let errorMsg = `HTTP ${response.status}: ${response.statusText}`;

          try {
            const cloned = response.clone();
            const text = await cloned.text();
            try {
              errorBody = JSON.parse(text);
              errorMsg = errorBody.message || errorBody.error || text;
            } catch {
              errorBody = text;
              errorMsg = text || errorMsg;
            }
          } catch {
            // ignore stream clone errors
          }

          apiDebugManager.logFailure({
            id: `api_err_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
            timestamp: new Date().toISOString(),
            url: rawUrl,
            endpoint,
            method,
            status: response.status,
            statusText: response.statusText,
            durationMs,
            responsePayload: errorBody,
            errorMessage: errorMsg,
            isNetworkError: false,
            online: typeof navigator !== 'undefined' ? navigator.onLine : true,
            swCacheActive: typeof navigator !== 'undefined' ? Boolean(navigator.serviceWorker?.controller) : false
          });
        }

        return response;
      } catch (networkError: any) {
        const durationMs = Math.round(performance.now() - startTime);
        apiDebugManager.logFailure({
          id: `net_fail_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
          timestamp: new Date().toISOString(),
          url: rawUrl,
          endpoint,
          method,
          durationMs,
          errorMessage: networkError?.message || 'Network connection failed / server unreachable',
          stack: networkError?.stack,
          isNetworkError: true,
          online: typeof navigator !== 'undefined' ? navigator.onLine : true,
          swCacheActive: typeof navigator !== 'undefined' ? Boolean(navigator.serviceWorker?.controller) : false
        });

        throw networkError;
      }
    };

    // Safely attempt assignment; if setter throws (e.g. getter-only on Window), catch without error
    try {
      window.fetch = wrappedFetch;
      (window as any).__little_ai_api_interceptor = true;
    } catch {
      // Direct assignment failed; attempt Object.defineProperty if configurable
      try {
        Object.defineProperty(window, 'fetch', {
          value: wrappedFetch,
          writable: true,
          configurable: true,
          enumerable: true
        });
        (window as any).__little_ai_api_interceptor = true;
      } catch {
        // window.fetch has only a getter or is non-configurable in this sandbox environment.
        // Silently mark as handled so nothing crashes.
        (window as any).__little_ai_api_interceptor = true;
      }
    }
  } catch (err) {
    // Top-level guard prevents any runtime crash during module loading
    console.warn('[ApiClient] Global fetch interceptor init bypassed:', err);
  }
}

// Auto-run safely on import
try {
  initializeFetchInterceptor();
} catch {}

