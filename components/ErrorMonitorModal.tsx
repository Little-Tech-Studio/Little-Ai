import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  errorMonitor,
  ErrorEventLog,
  ErrorSeverity,
  ErrorServiceCategory,
  DiagnosticProbeResult,
  AutoTimeoutConfig
} from '../services/errorMonitoringService';
import { TestErrorTrigger } from './ErrorBoundary';

interface ErrorMonitorModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenSettings?: () => void;
  onPlaySound?: (type: 'click' | 'settings' | 'outside') => void;
}

const AUTOSCROLL_KEY = 'little_ai_monitor_autoscroll_v1';
const SORT_ORDER_KEY = 'little_ai_monitor_sort_order_v1';

export const ErrorMonitorModal: React.FC<ErrorMonitorModalProps> = ({
  isOpen,
  onClose,
  onOpenSettings,
  onPlaySound
}) => {
  const [logs, setLogs] = useState<ErrorEventLog[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedService, setSelectedService] = useState<string>('all');
  const [selectedSeverity, setSelectedSeverity] = useState<string>('all');
  const [hideResolved, setHideResolved] = useState(false);
  const [expandedLogId, setExpandedLogId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'incidents' | 'diagnostics' | 'quickfix'>('incidents');
  const [autoTimeoutConfig, setAutoTimeoutConfig] = useState<AutoTimeoutConfig>(() =>
    errorMonitor.getAutoTimeoutConfig()
  );
  const [currentTime, setCurrentTime] = useState<number>(Date.now());
  
  // Auto-scroll & ordering state
  const [autoScroll, setAutoScroll] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(AUTOSCROLL_KEY);
      return saved !== null ? JSON.parse(saved) : true;
    } catch {
      return true;
    }
  });

  const [sortOrder, setSortOrder] = useState<'newest-top' | 'newest-bottom'>(() => {
    try {
      const saved = localStorage.getItem(SORT_ORDER_KEY);
      return saved === 'newest-bottom' ? 'newest-bottom' : 'newest-top';
    } catch {
      return 'newest-top';
    }
  });

  const [isScrolledAway, setIsScrolledAway] = useState(false);
  const [unseenCount, setUnseenCount] = useState(0);
  const [recentLogIds, setRecentLogIds] = useState<Set<string>>(new Set());

  // Refs for scrolling
  const feedContainerRef = useRef<HTMLDivElement>(null);
  const feedTopRef = useRef<HTMLDivElement>(null);
  const feedBottomRef = useRef<HTMLDivElement>(null);
  const prevLogsLengthRef = useRef<number>(0);
  const prevTopLogIdRef = useRef<string | null>(null);
  
  // Diagnostic Probe State
  const [isProbing, setIsProbing] = useState(false);
  const [probeResult, setProbeResult] = useState<DiagnosticProbeResult | null>(null);
  const [copiedNotification, setCopiedNotification] = useState<string | null>(null);

  // Subscribe to real-time error log changes
  useEffect(() => {
    const unsubscribe = errorMonitor.subscribe((newLogs) => {
      setLogs(newLogs);
      setAutoTimeoutConfig(errorMonitor.getAutoTimeoutConfig());
    });
    return () => unsubscribe();
  }, []);

  // Real-time tick for smooth countdown updates when modal is open
  useEffect(() => {
    if (!isOpen) return;
    const interval = setInterval(() => {
      setCurrentTime(Date.now());
    }, 1000);
    return () => clearInterval(interval);
  }, [isOpen]);

  // Handle escape key
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  // Run initial diagnostic probe on open
  useEffect(() => {
    if (isOpen && !probeResult) {
      handleRunProbe();
    }
  }, [isOpen]);

  const handleRunProbe = async () => {
    setIsProbing(true);
    try {
      const result = await errorMonitor.runDiagnosticProbe();
      setProbeResult(result);
    } catch (e) {
      console.warn('Probe failed:', e);
    } finally {
      setIsProbing(false);
    }
  };

  const stats = useMemo(() => {
    return errorMonitor.getStats();
  }, [logs]);

  const filteredLogs = useMemo(() => {
    return logs.filter((log) => {
      if (hideResolved && log.resolved) return false;
      if (selectedService !== 'all' && log.service !== selectedService) return false;
      if (selectedSeverity !== 'all' && log.severity !== selectedSeverity) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchesTitle = log.title.toLowerCase().includes(q);
        const matchesMsg = log.message.toLowerCase().includes(q);
        const matchesEndpoint = log.endpoint ? log.endpoint.toLowerCase().includes(q) : false;
        const matchesCode = log.code ? String(log.code).toLowerCase().includes(q) : false;
        const matchesService = log.service.toLowerCase().includes(q);
        return matchesTitle || matchesMsg || matchesEndpoint || matchesCode || matchesService;
      }
      return true;
    });
  }, [logs, searchQuery, selectedService, selectedSeverity, hideResolved]);

  // Display logs according to configured sort direction
  const displayLogs = useMemo(() => {
    if (sortOrder === 'newest-bottom') {
      return [...filteredLogs].reverse();
    }
    return filteredLogs;
  }, [filteredLogs, sortOrder]);

  // Scroll to current anchor (top or bottom depending on sortOrder)
  const scrollToAnchor = (behavior: ScrollBehavior = 'smooth') => {
    if (!feedContainerRef.current) return;
    if (sortOrder === 'newest-top') {
      feedContainerRef.current.scrollTo({ top: 0, behavior });
    } else {
      feedContainerRef.current.scrollTo({
        top: feedContainerRef.current.scrollHeight,
        behavior
      });
    }
    setIsScrolledAway(false);
    setUnseenCount(0);
  };

  // Scroll container scroll listener to detect if user has scrolled away from the stream head/tail
  const handleFeedScroll = () => {
    const el = feedContainerRef.current;
    if (!el) return;

    if (sortOrder === 'newest-top') {
      // Near top?
      const isAtTop = el.scrollTop <= 60;
      setIsScrolledAway(!isAtTop);
      if (isAtTop) {
        setUnseenCount(0);
      }
    } else {
      // Near bottom?
      const isAtBottom = el.scrollHeight - el.scrollTop - el.clientHeight <= 60;
      setIsScrolledAway(!isAtBottom);
      if (isAtBottom) {
        setUnseenCount(0);
      }
    }
  };

  // Trigger auto-scroll on new log arrival or when tab is opened
  useEffect(() => {
    if (!isOpen || activeTab !== 'incidents') return;

    const currentTopId = logs[0]?.id || null;
    const isNewLogAdded =
      currentTopId &&
      currentTopId !== prevTopLogIdRef.current &&
      logs.length > prevLogsLengthRef.current;

    if (isNewLogAdded && currentTopId) {
      // Highlight the new log item for 4 seconds
      setRecentLogIds((prev) => new Set([...prev, currentTopId]));
      setTimeout(() => {
        setRecentLogIds((prev) => {
          const next = new Set(prev);
          next.delete(currentTopId);
          return next;
        });
      }, 4000);

      if (autoScroll) {
        // Auto-scroll to target immediately
        requestAnimationFrame(() => {
          scrollToAnchor('smooth');
        });
      } else {
        setUnseenCount((prev) => prev + 1);
      }
    }

    prevLogsLengthRef.current = logs.length;
    prevTopLogIdRef.current = currentTopId;
  }, [logs, autoScroll, sortOrder, isOpen, activeTab]);

  // Handle toggling auto-scroll
  const handleToggleAutoScroll = () => {
    onPlaySound?.('click');
    const updated = !autoScroll;
    setAutoScroll(updated);
    try {
      localStorage.setItem(AUTOSCROLL_KEY, JSON.stringify(updated));
    } catch {}

    if (updated) {
      scrollToAnchor('smooth');
      setCopiedNotification('Auto-scroll enabled (following newest errors)');
    } else {
      setCopiedNotification('Auto-scroll paused');
    }
    setTimeout(() => setCopiedNotification(null), 3000);
  };

  // Handle toggling sort order
  const handleToggleSortOrder = () => {
    onPlaySound?.('click');
    const newOrder = sortOrder === 'newest-top' ? 'newest-bottom' : 'newest-top';
    setSortOrder(newOrder);
    try {
      localStorage.setItem(SORT_ORDER_KEY, newOrder);
    } catch {}

    setCopiedNotification(
      newOrder === 'newest-top'
        ? 'Sort: Newest at top (Reverse chronological)'
        : 'Sort: Newest at bottom (Terminal log stream)'
    );
    setTimeout(() => setCopiedNotification(null), 3000);

    // After reordering, scroll smoothly to the new stream head/tail
    setTimeout(() => {
      scrollToAnchor('smooth');
    }, 50);
  };

  const handleCopyReport = () => {
    onPlaySound?.('click');
    const report = errorMonitor.exportDiagnosticReport({
      activeTab,
      logsCount: logs.length,
      probe: probeResult
    });

    navigator.clipboard.writeText(report).then(() => {
      setCopiedNotification('Full diagnostic report copied to clipboard');
      setTimeout(() => setCopiedNotification(null), 3000);
    });
  };

  const handleCopySingleLog = (log: ErrorEventLog) => {
    onPlaySound?.('click');
    const logDetails = `[${log.severity.toUpperCase()}] ${log.title} (${log.service})
Time: ${log.timestamp}
Endpoint: ${log.endpoint || 'N/A'}
Code: ${log.code || 'N/A'}
Status: ${log.resolved ? (log.autoResolved ? 'AUTO-RESOLVED (TIMED OUT)' : 'RESOLVED') : 'UNRESOLVED'}
Message: ${log.message}
Resolution: ${log.resolution || 'N/A'}
Context: ${log.context ? JSON.stringify(log.context, null, 2) : 'None'}`;

    navigator.clipboard.writeText(logDetails).then(() => {
      setCopiedNotification(`Details for "${log.title}" copied`);
      setTimeout(() => setCopiedNotification(null), 3000);
    });
  };

  const handleClearResolved = () => {
    onPlaySound?.('click');
    const count = errorMonitor.clearResolved();
    if (count > 0) {
      setCopiedNotification(`Cleaned up ${count} resolved incident${count === 1 ? '' : 's'}`);
    } else {
      setCopiedNotification('No resolved incidents to clear');
    }
    setTimeout(() => setCopiedNotification(null), 3000);
  };

  const handleToggleAutoTimeout = () => {
    onPlaySound?.('click');
    const updated = !autoTimeoutConfig.enabled;
    errorMonitor.setAutoTimeoutConfig({ enabled: updated });
    setAutoTimeoutConfig((prev) => ({ ...prev, enabled: updated }));
    setCopiedNotification(
      updated
        ? `Auto-timeout enabled (${autoTimeoutConfig.durationSec}s for warnings)`
        : 'Auto-timeout disabled (warnings persist indefinitely)'
    );
    setTimeout(() => setCopiedNotification(null), 3000);
  };

  const handleDurationChange = (newDurationSec: number) => {
    onPlaySound?.('click');
    errorMonitor.setAutoTimeoutConfig({ durationSec: newDurationSec });
    setAutoTimeoutConfig((prev) => ({ ...prev, durationSec: newDurationSec }));
    setCopiedNotification(`Auto-timeout duration set to ${newDurationSec} seconds`);
    setTimeout(() => setCopiedNotification(null), 3000);
  };

  const handleSimulateTestError = () => {
    onPlaySound?.('settings');
    errorMonitor.recordError({
      service: 'Gemini AI',
      severity: 'warning',
      title: 'Diagnostic Test: Simulated 429 Rate Limit',
      message: 'This is a verified test warning event generated by the Diagnostic Monitor to inspect alert pipelines and retry routines.',
      code: 429,
      endpoint: '/api/chat',
      context: { testMode: true, clientTimestamp: Date.now() },
      resolution: 'No action needed. This is a simulated telemetry incident with an automatic countdown timeout.'
    });
    setCopiedNotification('Test warning emitted with automatic timeout countdown');
    setTimeout(() => setCopiedNotification(null), 3000);
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center p-3 sm:p-6 bg-black/75 backdrop-blur-2xl transition-all duration-300 animate-fadeIn">
      <div 
        className="w-full max-w-5xl h-[92vh] max-h-[900px] flex flex-col rounded-3xl bg-[#0a0d14]/95 border border-white/15 shadow-2xl overflow-hidden backdrop-blur-3xl text-gray-100"
        role="dialog"
        aria-modal="true"
        aria-labelledby="error-monitor-title"
      >
        {/* Top Header Bar */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/10 bg-white/[0.02]">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-pink-500/20 via-purple-500/20 to-indigo-500/20 border border-pink-500/30 flex items-center justify-center shadow-inner">
              <i className="fas fa-heartbeat text-pink-400 text-base"></i>
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <h1 id="error-monitor-title" className="text-base sm:text-lg font-bold tracking-tight text-white">
                  Diagnostic & Error Monitor
                </h1>
                <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                  stats.critical > 0 
                    ? 'bg-rose-500/20 text-rose-300 border border-rose-500/30' 
                    : stats.warning > 0 
                    ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                    : 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                }`}>
                  {stats.critical > 0 
                    ? `${stats.critical} Critical` 
                    : stats.warning > 0 
                    ? `${stats.warning} Warnings` 
                    : 'System Normal'}
                </span>
              </div>
              <p className="text-xs text-gray-400">
                Live inspection of Little AI endpoints, Spotify audio, Firebase sync, and runtime health
              </p>
            </div>
          </div>

          <div className="flex items-center space-x-2">
            <button
              onClick={handleCopyReport}
              title="Copy Full Diagnostic Report to Clipboard"
              className="hidden sm:flex items-center space-x-1.5 px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 hover:border-white/20 text-xs font-semibold text-gray-200 transition-all active:scale-95 cursor-pointer"
            >
              <i className="fas fa-copy text-pink-400 text-[11px]"></i>
              <span className="whitespace-nowrap">Export Report</span>
            </button>

            <button
              onClick={() => {
                onPlaySound?.('outside');
                onClose();
              }}
              title="Close Monitor (Esc)"
              className="w-9 h-9 flex items-center justify-center rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 hover:border-white/20 text-gray-400 hover:text-white transition-all active:scale-95 cursor-pointer"
            >
              <i className="fas fa-times text-sm"></i>
            </button>
          </div>
        </div>

        {/* Notification Toast */}
        {copiedNotification && (
          <div className="px-4 py-2 bg-emerald-500/15 border-b border-emerald-500/30 text-emerald-300 text-xs font-semibold flex items-center justify-between animate-fadeIn">
            <div className="flex items-center space-x-2">
              <i className="fas fa-check-circle text-emerald-400"></i>
              <span>{copiedNotification}</span>
            </div>
            <button onClick={() => setCopiedNotification(null)} className="text-emerald-400 hover:text-white">
              <i className="fas fa-times text-[10px]"></i>
            </button>
          </div>
        )}

        {/* System Overview Metrics Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-4 border-b border-white/10 bg-black/20">
          {/* Health Score */}
          <div className="flex items-center space-x-3 p-3 rounded-2xl bg-white/[0.03] border border-white/10">
            <div className={`w-10 h-10 rounded-xl flex items-center justify-center font-black text-sm ${
              stats.healthScore >= 90 
                ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30' 
                : stats.healthScore >= 60 
                ? 'bg-amber-500/20 text-amber-400 border border-amber-500/30' 
                : 'bg-rose-500/20 text-rose-400 border border-rose-500/30'
            }`}>
              {stats.healthScore}%
            </div>
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-gray-400">Health Index</div>
              <div className="text-xs font-semibold text-gray-200">
                {stats.healthScore >= 90 ? 'Stable Operation' : stats.healthScore >= 60 ? 'Degraded Quota' : 'Action Required'}
              </div>
            </div>
          </div>

          {/* Active Incidents */}
          <div className="flex items-center space-x-3 p-3 rounded-2xl bg-white/[0.03] border border-white/10">
            <div className="w-10 h-10 rounded-xl bg-pink-500/20 text-pink-400 border border-pink-500/30 flex items-center justify-center font-bold text-sm">
              {stats.unresolved}
            </div>
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-gray-400">Active Incidents</div>
              <div className="text-xs font-semibold text-gray-200">
                {stats.critical} Critical • {stats.warning} Warn
              </div>
            </div>
          </div>

          {/* Server Latency & Status */}
          <div className="flex items-center space-x-3 p-3 rounded-2xl bg-white/[0.03] border border-white/10">
            <div className="w-10 h-10 rounded-xl bg-indigo-500/20 text-indigo-400 border border-indigo-500/30 flex items-center justify-center text-sm">
              <i className="fas fa-server"></i>
            </div>
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-gray-400">Node API Proxy</div>
              <div className="text-xs font-semibold text-gray-200 flex items-center space-x-1.5">
                <span className={`w-2 h-2 rounded-full ${probeResult?.serverStatus === 'online' ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400'}`}></span>
                <span>{probeResult ? `${probeResult.latencyMs}ms` : 'Probing...'}</span>
              </div>
            </div>
          </div>

          {/* Gemini AI Readiness */}
          <div className="flex items-center space-x-3 p-3 rounded-2xl bg-white/[0.03] border border-white/10">
            <div className="w-10 h-10 rounded-xl bg-purple-500/20 text-purple-400 border border-purple-500/30 flex items-center justify-center text-sm">
              <i className="fas fa-sparkles"></i>
            </div>
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-gray-400">AI Server Engine</div>
              <div className="text-xs font-semibold text-gray-200">
                {probeResult?.geminiConfigured ? (
                  <span className="text-emerald-400">Key Ready & Active</span>
                ) : (
                  <span className="text-amber-400">Proxy Ready</span>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Tab Navigation & Global Actions */}
        <div className="flex flex-wrap items-center justify-between px-5 pt-3 pb-2 border-b border-white/10 bg-white/[0.01] gap-2">
          <div className="flex items-center space-x-2">
            <button
              onClick={() => {
                onPlaySound?.('click');
                setActiveTab('incidents');
              }}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                activeTab === 'incidents'
                  ? 'bg-pink-600 text-white shadow-md'
                  : 'text-gray-400 hover:text-white hover:bg-white/5'
              }`}
            >
              <i className="fas fa-list-check mr-1.5"></i>
              Incident Stream ({filteredLogs.length})
            </button>

            <button
              onClick={() => {
                onPlaySound?.('click');
                setActiveTab('diagnostics');
              }}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                activeTab === 'diagnostics'
                  ? 'bg-pink-600 text-white shadow-md'
                  : 'text-gray-400 hover:text-white hover:bg-white/5'
              }`}
            >
              <i className="fas fa-microchip mr-1.5"></i>
              System Probe
            </button>

            <button
              onClick={() => {
                onPlaySound?.('click');
                setActiveTab('quickfix');
              }}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                activeTab === 'quickfix'
                  ? 'bg-pink-600 text-white shadow-md'
                  : 'text-gray-400 hover:text-white hover:bg-white/5'
              }`}
            >
              <i className="fas fa-wrench mr-1.5"></i>
              Quick Fixes & Auto-Prune
            </button>
          </div>

          {/* Action Buttons: Clear Resolved, Resolve All, Clear Logs */}
          <div className="flex items-center space-x-2">
            {logs.length > 0 && (
              <>
                {/* Clear Resolved Button */}
                <button
                  onClick={handleClearResolved}
                  disabled={stats.resolved === 0}
                  title={
                    stats.resolved > 0
                      ? `Remove ${stats.resolved} resolved incident log(s)`
                      : 'No resolved incidents to clear'
                  }
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-all cursor-pointer flex items-center space-x-1 ${
                    stats.resolved > 0
                      ? 'bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border-emerald-500/30 hover:border-emerald-500/50 shadow-xs'
                      : 'bg-white/5 text-gray-500 border-white/5 opacity-50 cursor-not-allowed'
                  }`}
                >
                  <i className="fas fa-broom mr-1 text-emerald-400"></i>
                  <span>Clear Resolved ({stats.resolved})</span>
                </button>

                {/* Resolve All Button */}
                <button
                  onClick={() => {
                    onPlaySound?.('click');
                    errorMonitor.markAllResolved();
                    setCopiedNotification('Marked all active incidents as resolved');
                    setTimeout(() => setCopiedNotification(null), 3000);
                  }}
                  disabled={stats.unresolved === 0}
                  title="Mark all events as resolved"
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-all cursor-pointer flex items-center space-x-1 ${
                    stats.unresolved > 0
                      ? 'bg-white/5 hover:bg-white/10 text-gray-300 hover:text-white border-white/10'
                      : 'bg-white/5 text-gray-500 border-white/5 opacity-50 cursor-not-allowed'
                  }`}
                >
                  <i className="fas fa-check-double mr-1 text-emerald-400"></i>
                  <span>Resolve All</span>
                </button>

                {/* Clear All Logs Button */}
                <button
                  onClick={() => {
                    onPlaySound?.('outside');
                    errorMonitor.clearLogs();
                    setCopiedNotification('All error logs cleared');
                    setTimeout(() => setCopiedNotification(null), 3000);
                  }}
                  title="Clear all recorded error logs"
                  className="px-2.5 py-1 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-[11px] font-semibold text-rose-300 border border-rose-500/20 transition-all cursor-pointer flex items-center space-x-1"
                >
                  <i className="fas fa-trash-alt mr-1"></i>
                  <span>Clear All</span>
                </button>
              </>
            )}
          </div>
        </div>

        {/* Tab 1: Incidents Stream */}
        {activeTab === 'incidents' && (
          <div className="flex-1 flex flex-col min-h-0 relative">
            {/* Filter, Search, Sort & Auto-Scroll Controls */}
            <div className="p-3.5 border-b border-white/10 bg-black/20 flex flex-wrap gap-2.5 items-center justify-between">
              {/* Search Box */}
              <div className="relative flex-1 min-w-[200px] max-w-md">
                <i className="fas fa-search absolute left-3 top-1/2 -translate-y-1/2 text-gray-500 text-xs"></i>
                <input
                  type="text"
                  placeholder="Filter by error name, endpoint, code..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-9 pr-3 py-1.5 text-xs bg-white/5 border border-white/10 rounded-xl text-white placeholder-gray-500 focus:outline-none focus:border-pink-500/50"
                />
                {searchQuery && (
                  <button
                    onClick={() => setSearchQuery('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-white text-xs"
                  >
                    <i className="fas fa-times"></i>
                  </button>
                )}
              </div>

              {/* Subsystem & Severity Selectors */}
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={selectedService}
                  onChange={(e) => setSelectedService(e.target.value)}
                  className="px-2.5 py-1.5 bg-white/5 border border-white/10 rounded-xl text-xs text-gray-200 focus:outline-none cursor-pointer"
                >
                  <option value="all" className="bg-gray-900 text-white">All Subsystems</option>
                  <option value="Gemini AI" className="bg-gray-900 text-white">Little AI Engine</option>
                  <option value="Spotify" className="bg-gray-900 text-white">Spotify</option>
                  <option value="Firebase" className="bg-gray-900 text-white">Firebase</option>
                  <option value="Workspace Hub" className="bg-gray-900 text-white">Workspace Hub</option>
                  <option value="Runtime / UI" className="bg-gray-900 text-white">Runtime / UI</option>
                  <option value="Network" className="bg-gray-900 text-white">Network</option>
                </select>

                <select
                  value={selectedSeverity}
                  onChange={(e) => setSelectedSeverity(e.target.value)}
                  className="px-2.5 py-1.5 bg-white/5 border border-white/10 rounded-xl text-xs text-gray-200 focus:outline-none cursor-pointer"
                >
                  <option value="all" className="bg-gray-900 text-white">All Severities</option>
                  <option value="critical" className="bg-gray-900 text-white">Critical (Red)</option>
                  <option value="warning" className="bg-gray-900 text-white">Warning (Yellow)</option>
                  <option value="info" className="bg-gray-900 text-white">Info (Blue)</option>
                </select>

                <label className="flex items-center space-x-1.5 text-xs text-gray-300 ml-1 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={hideResolved}
                    onChange={(e) => setHideResolved(e.target.checked)}
                    className="rounded bg-white/10 border-white/20 text-pink-600 focus:ring-0"
                  />
                  <span className="whitespace-nowrap">Hide Resolved</span>
                </label>

                {/* Auto-Scroll Toggle Button */}
                <div className="flex items-center space-x-1.5 pl-2 border-l border-white/10">
                  <button
                    onClick={handleToggleAutoScroll}
                    title={
                      autoScroll
                        ? 'Auto-scroll is enabled. The stream will automatically scroll to show new errors immediately. Click to pause.'
                        : 'Auto-scroll is paused. Click to enable auto-scrolling to newest errors.'
                    }
                    className={`px-2 py-1 rounded-lg text-[11px] font-semibold border flex items-center space-x-1.5 transition-all cursor-pointer ${
                      autoScroll
                        ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30 hover:bg-emerald-500/25'
                        : 'bg-white/5 text-gray-400 border-white/10 hover:text-gray-200'
                    }`}
                  >
                    <span className={`w-1.5 h-1.5 rounded-full ${autoScroll ? 'bg-emerald-400 animate-pulse' : 'bg-gray-500'}`}></span>
                    <i className="fas fa-arrows-up-down text-[10px]"></i>
                    <span>Auto-Scroll {autoScroll ? 'ON' : 'OFF'}</span>
                  </button>

                  {/* Stream Sort Direction Button */}
                  <button
                    onClick={handleToggleSortOrder}
                    title={
                      sortOrder === 'newest-top'
                        ? 'Ordering: Newest at top. Click to switch to Terminal mode (newest at bottom).'
                        : 'Ordering: Terminal mode (newest at bottom). Click to switch to reverse-chronological (newest at top).'
                    }
                    className="px-2 py-1 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-[11px] font-semibold text-gray-300 hover:text-white flex items-center space-x-1.5 transition-all cursor-pointer"
                  >
                    <i className={`fas ${sortOrder === 'newest-top' ? 'fa-arrow-down-short-wide text-pink-400' : 'fa-arrow-up-short-wide text-indigo-400'} text-[10px]`}></i>
                    <span>{sortOrder === 'newest-top' ? 'Newest Top' : 'Newest Bottom'}</span>
                  </button>
                </div>

                {/* Auto-Timeout Configuration Control */}
                <div className="flex items-center space-x-1.5 pl-2 border-l border-white/10">
                  <button
                    onClick={handleToggleAutoTimeout}
                    title={
                      autoTimeoutConfig.enabled
                        ? 'Auto-timeout for warnings is active. Click to disable.'
                        : 'Auto-timeout is disabled. Click to enable automatic expiration for non-critical warnings.'
                    }
                    className={`px-2 py-1 rounded-lg text-[11px] font-semibold border flex items-center space-x-1.5 transition-all cursor-pointer ${
                      autoTimeoutConfig.enabled
                        ? 'bg-amber-500/15 text-amber-300 border-amber-500/30 hover:bg-amber-500/25'
                        : 'bg-white/5 text-gray-400 border-white/10 hover:text-gray-200'
                    }`}
                  >
                    <i className={`fas fa-stopwatch text-[10px] ${autoTimeoutConfig.enabled ? 'animate-pulse text-amber-400' : ''}`}></i>
                    <span>Auto-Timeout {autoTimeoutConfig.enabled ? 'ON' : 'OFF'}</span>
                  </button>

                  {autoTimeoutConfig.enabled && (
                    <select
                      value={autoTimeoutConfig.durationSec}
                      onChange={(e) => handleDurationChange(Number(e.target.value))}
                      className="px-2 py-1 bg-white/5 border border-white/10 rounded-lg text-[11px] text-amber-200 focus:outline-none cursor-pointer"
                      title="Timeout duration for non-critical warnings"
                    >
                      <option value="15" className="bg-gray-900 text-white">15s</option>
                      <option value="30" className="bg-gray-900 text-white">30s</option>
                      <option value="45" className="bg-gray-900 text-white">45s</option>
                      <option value="60" className="bg-gray-900 text-white">60s</option>
                      <option value="90" className="bg-gray-900 text-white">90s</option>
                    </select>
                  )}
                </div>
              </div>
            </div>

            {/* Error Feed */}
            <div
              ref={feedContainerRef}
              onScroll={handleFeedScroll}
              className="flex-1 overflow-y-auto custom-scrollbar p-4 space-y-3 relative"
            >
              <div ref={feedTopRef} />

              {displayLogs.length === 0 ? (
                <div className="h-full min-h-[250px] flex flex-col items-center justify-center text-center p-8 rounded-2xl bg-white/[0.02] border border-white/5">
                  <div className="w-16 h-16 rounded-full bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center mb-3">
                    <i className="fas fa-shield-check text-2xl text-emerald-400"></i>
                  </div>
                  <h3 className="text-sm font-bold text-white mb-1">
                    {logs.length === 0 ? 'Zero Errors Detected' : 'No Matching Incidents'}
                  </h3>
                  <p className="text-xs text-gray-400 max-w-sm">
                    {logs.length === 0
                      ? 'Little AI runtime, Little AI server proxies, and Spotify pipelines are operating smoothly.'
                      : 'Try broadening your search query or reset active filters.'}
                  </p>
                  {logs.length === 0 && (
                    <button
                      onClick={handleSimulateTestError}
                      className="mt-4 px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-gray-300 hover:text-white transition-all cursor-pointer"
                    >
                      <i className="fas fa-vial mr-1.5 text-pink-400"></i>
                      Simulate Test Warning (with Auto-Scroll & Timeout)
                    </button>
                  )}
                </div>
              ) : (
                displayLogs.map((log) => {
                  const isExpanded = expandedLogId === log.id;
                  const isRecentlyAdded = recentLogIds.has(log.id);

                  const severityBadge =
                    log.severity === 'critical'
                      ? 'bg-rose-500/20 text-rose-300 border-rose-500/30'
                      : log.severity === 'warning'
                      ? 'bg-amber-500/20 text-amber-300 border-amber-500/30'
                      : 'bg-indigo-500/20 text-indigo-300 border-indigo-500/30';

                  // Compute active countdown for warning/info logs
                  const isCountdownActive =
                    !log.resolved &&
                    log.severity !== 'critical' &&
                    Boolean(log.expiresAt) &&
                    (log.expiresAt || 0) > currentTime;

                  const remainingSec = isCountdownActive
                    ? Math.max(0, Math.ceil(((log.expiresAt || 0) - currentTime) / 1000))
                    : 0;

                  const totalDurationSec = log.durationSec || autoTimeoutConfig.durationSec;
                  const progressPct = isCountdownActive
                    ? Math.min(100, Math.max(0, ((totalDurationSec - remainingSec) / totalDurationSec) * 100))
                    : 0;

                  return (
                    <div
                      key={log.id}
                      className={`relative rounded-2xl border transition-all duration-300 overflow-hidden ${
                        isRecentlyAdded
                          ? 'ring-2 ring-pink-500/80 shadow-lg shadow-pink-500/20 bg-pink-950/20 border-pink-500/50'
                          : log.resolved
                          ? 'bg-white/[0.01] border-white/5 opacity-65'
                          : log.severity === 'critical'
                          ? 'bg-rose-950/20 border-rose-500/20 hover:border-rose-500/40'
                          : 'bg-white/[0.02] border-white/10 hover:border-white/20'
                      }`}
                    >
                      {/* Card Summary Header */}
                      <div className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                        <div className="flex items-start space-x-3 min-w-0">
                          <div className={`mt-0.5 px-2 py-0.5 rounded-lg text-[10px] font-black uppercase tracking-wider border shrink-0 ${severityBadge}`}>
                            {log.severity}
                          </div>

                          <div className="min-w-0">
                            <div className="flex items-center space-x-2 flex-wrap gap-y-1">
                              {/* Newly arrived badge */}
                              {isRecentlyAdded && (
                                <span className="px-1.5 py-0.2 rounded-md bg-pink-500 text-white text-[9px] font-black tracking-wider uppercase animate-pulse">
                                  NEW
                                </span>
                              )}

                              <span className="text-xs font-bold text-white truncate">{log.title}</span>
                              <span className="px-2 py-0.2 rounded-md bg-white/10 text-[10px] font-mono text-gray-300">
                                {log.service}
                              </span>
                              {log.code && (
                                <span className="px-1.5 py-0.2 rounded-md bg-purple-500/20 border border-purple-500/30 text-[10px] font-mono text-purple-300">
                                  {log.code}
                                </span>
                              )}
                              
                              {/* Resolved / Auto-Resolved Badge */}
                              {log.resolved && (
                                <span className={`px-1.5 py-0.2 rounded-md text-[10px] font-bold flex items-center space-x-1 ${
                                  log.autoResolved
                                    ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                                    : 'bg-emerald-500/20 text-emerald-400'
                                }`}>
                                  {log.autoResolved && <i className="fas fa-clock text-[9px] mr-1"></i>}
                                  <span>{log.autoResolved ? 'TIMED OUT' : 'RESOLVED'}</span>
                                </span>
                              )}

                              {/* Live Countdown Badge for Active Warnings */}
                              {isCountdownActive && (
                                <span className="px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30 text-[10px] font-bold flex items-center space-x-1 animate-pulse">
                                  <i className="fas fa-hourglass-half text-[9px]"></i>
                                  <span>Auto-clears in {remainingSec}s</span>
                                </span>
                              )}
                            </div>

                            <p className="text-xs text-gray-300 line-clamp-1 mt-0.5 font-mono">
                              {log.message}
                            </p>

                            <div className="flex items-center space-x-3 text-[10px] text-gray-500 mt-1">
                              <span>
                                <i className="fas fa-clock mr-1"></i>
                                {new Date(log.timestamp).toLocaleTimeString()} ({new Date(log.timestamp).toLocaleDateString()})
                              </span>
                              {log.endpoint && (
                                <span>
                                  <i className="fas fa-route mr-1"></i>
                                  {log.endpoint}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        {/* Action Controls */}
                        <div className="flex items-center space-x-2 self-end sm:self-center shrink-0">
                          {/* Pause countdown button for active warnings */}
                          {isCountdownActive && (
                            <button
                              onClick={() => {
                                onPlaySound?.('click');
                                errorMonitor.pauseAutoTimeout(log.id);
                                setCopiedNotification(`Paused timeout for "${log.title}"`);
                                setTimeout(() => setCopiedNotification(null), 3000);
                              }}
                              title="Keep this warning active (pause auto-resolve)"
                              className="px-2 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-gray-300 hover:text-white border border-white/10 text-[11px] font-semibold transition-all cursor-pointer flex items-center space-x-1"
                            >
                              <i className="fas fa-pause text-[9px]"></i>
                              <span>Keep</span>
                            </button>
                          )}

                          {/* Copy event button */}
                          <button
                            onClick={() => handleCopySingleLog(log)}
                            title="Copy event payload"
                            className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-gray-400 hover:text-white transition-all text-xs cursor-pointer"
                          >
                            <i className="fas fa-copy"></i>
                          </button>

                          {/* Resolve / Reopen Button */}
                          <button
                            onClick={() => {
                              onPlaySound?.('click');
                              if (log.resolved) {
                                errorMonitor.extendAutoTimeout(log.id, 45);
                              } else {
                                errorMonitor.markResolved(log.id);
                              }
                            }}
                            title={log.resolved ? 'Re-open this incident' : 'Mark as resolved'}
                            className={`px-2 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                              log.resolved
                                ? 'bg-white/5 hover:bg-white/10 text-gray-400 hover:text-gray-200'
                                : 'bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                            }`}
                          >
                            <i className={`fas ${log.resolved ? 'fa-redo text-[10px]' : 'fa-check'} mr-1`}></i>
                            {log.resolved ? 'Reopen' : 'Resolve'}
                          </button>

                          {/* Expand details button */}
                          <button
                            onClick={() => {
                              onPlaySound?.('click');
                              setExpandedLogId(isExpanded ? null : log.id);
                            }}
                            className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-gray-400 hover:text-white transition-all text-xs cursor-pointer"
                          >
                            <i className={`fas ${isExpanded ? 'fa-chevron-up' : 'fa-chevron-down'}`}></i>
                          </button>
                        </div>
                      </div>

                      {/* Subtle Timeout Progress Bar */}
                      {isCountdownActive && (
                        <div className="w-full bg-white/5 h-0.5">
                          <div
                            className="bg-amber-400/80 h-full transition-all duration-1000 ease-linear"
                            style={{ width: `${progressPct}%` }}
                          ></div>
                        </div>
                      )}

                      {/* Expanded Technical Details & Recovery Plan */}
                      {isExpanded && (
                        <div className="px-4 pb-4 pt-2 border-t border-white/5 bg-black/30 space-y-3 animate-fadeIn">
                          {/* Recommended Action Box */}
                          {log.resolution && (
                            <div className="p-3 rounded-xl bg-pink-500/10 border border-pink-500/20 text-xs">
                              <div className="flex items-center space-x-2 text-pink-400 font-bold mb-1">
                                <i className="fas fa-lightbulb"></i>
                                <span>Recommended Recovery Action</span>
                              </div>
                              <p className="text-gray-200 leading-relaxed">{log.resolution}</p>
                              
                              {log.service === 'Gemini AI' && (log.code === 403 || log.code === 'PERMISSION_DENIED') && (
                                <button
                                  onClick={() => {
                                    onClose();
                                    onOpenSettings?.();
                                  }}
                                  className="mt-2 px-3 py-1 rounded-lg bg-pink-600 hover:bg-pink-500 text-white font-bold text-xs transition-all cursor-pointer"
                                >
                                  <i className="fas fa-key mr-1.5"></i>
                                  Open API Key Settings
                                </button>
                              )}
                            </div>
                          )}

                          {/* Raw Details / Stack / Context */}
                          <div className="space-y-1">
                            <span className="text-[10px] font-bold uppercase tracking-wider text-gray-400">
                              Technical Payload
                            </span>
                            <pre className="p-3 rounded-xl bg-black/60 border border-white/5 text-[11px] font-mono text-gray-300 overflow-x-auto whitespace-pre-wrap">
                              {JSON.stringify(
                                {
                                  id: log.id,
                                  title: log.title,
                                  service: log.service,
                                  severity: log.severity,
                                  code: log.code,
                                  endpoint: log.endpoint,
                                  message: log.message,
                                  autoResolved: log.autoResolved,
                                  expiresAt: log.expiresAt ? new Date(log.expiresAt).toISOString() : undefined,
                                  context: log.context
                                },
                                null,
                                2
                              )}
                            </pre>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })
              )}

              <div ref={feedBottomRef} />
            </div>

            {/* Floating "Jump to Latest Incident" indicator when scrolled away or when new errors arrive */}
            {isScrolledAway && displayLogs.length > 0 && (
              <div className="absolute bottom-4 right-6 z-20 animate-fadeIn">
                <button
                  onClick={() => {
                    onPlaySound?.('click');
                    scrollToAnchor('smooth');
                  }}
                  className="px-3.5 py-1.5 rounded-full bg-pink-600 hover:bg-pink-500 text-white font-bold text-xs shadow-xl shadow-black/60 border border-pink-400/40 flex items-center space-x-2 transition-all transform hover:scale-105 active:scale-95 cursor-pointer"
                >
                  <i className={`fas ${sortOrder === 'newest-top' ? 'fa-arrow-up' : 'fa-arrow-down'} text-[11px]`}></i>
                  <span>
                    Jump to Latest {unseenCount > 0 ? `(${unseenCount} new)` : ''}
                  </span>
                </button>
              </div>
            )}
          </div>
        )}

        {/* Tab 2: System Probe & Diagnostics */}
        {activeTab === 'diagnostics' && (
          <div className="flex-1 overflow-y-auto custom-scrollbar p-5 space-y-5">
            <div className="flex items-center justify-between p-4 rounded-2xl bg-white/[0.02] border border-white/10">
              <div>
                <h3 className="text-sm font-bold text-white">Interactive Subsystem Probe</h3>
                <p className="text-xs text-gray-400">Pings server proxies, inspects browser storage, and verifies API readiness.</p>
              </div>
              <button
                onClick={handleRunProbe}
                disabled={isProbing}
                className="px-4 py-2 rounded-xl bg-pink-600 hover:bg-pink-500 disabled:opacity-50 text-white font-bold text-xs flex items-center space-x-2 transition-all cursor-pointer"
              >
                <i className={`fas fa-sync-alt ${isProbing ? 'animate-spin' : ''}`}></i>
                <span>{isProbing ? 'Probing...' : 'Re-Run Diagnostics'}</span>
              </button>
            </div>

            {probeResult && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Node Server Proxy */}
                <div className="p-4 rounded-2xl bg-white/[0.02] border border-white/10 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-gray-200">Local Express / Node Server</span>
                    <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${
                      probeResult.serverStatus === 'online' ? 'bg-emerald-500/20 text-emerald-400' : 'bg-rose-500/20 text-rose-400'
                    }`}>
                      {probeResult.serverStatus.toUpperCase()}
                    </span>
                  </div>
                  <div className="text-xs text-gray-400 space-y-1">
                    <div className="flex justify-between">
                      <span>Response Roundtrip Latency:</span>
                      <span className="font-mono text-white">{probeResult.latencyMs} ms</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Active Port:</span>
                      <span className="font-mono text-white">3000</span>
                    </div>
                  </div>
                </div>

                {/* Gemini Server Gateway */}
                <div className="p-4 rounded-2xl bg-white/[0.02] border border-white/10 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-gray-200">Little AI Server Proxy</span>
                    <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${
                      probeResult.geminiConfigured ? 'bg-emerald-500/20 text-emerald-400' : 'bg-amber-500/20 text-amber-400'
                    }`}>
                      {probeResult.geminiConfigured ? 'KEY ACTIVE' : 'PROXY READY'}
                    </span>
                  </div>
                  <div className="text-xs text-gray-400 space-y-1">
                    <div className="flex justify-between">
                      <span>Server Key Injection:</span>
                      <span className="text-white">{probeResult.geminiConfigured ? 'Configured' : 'Fallback / User Override'}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Primary Model:</span>
                      <span className="font-mono text-white">Little AI 3.2 Flagship Engine</span>
                    </div>
                  </div>
                </div>

                {/* Local Client Storage */}
                <div className="p-4 rounded-2xl bg-white/[0.02] border border-white/10 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-gray-200">LocalStorage & Cache Integrity</span>
                    <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${
                      probeResult.storageHealthy ? 'bg-emerald-500/20 text-emerald-400' : 'bg-rose-500/20 text-rose-400'
                    }`}>
                      {probeResult.storageHealthy ? 'HEALTHY' : 'QUOTA EXCEEDED'}
                    </span>
                  </div>
                  <div className="text-xs text-gray-400 space-y-1">
                    <div className="flex justify-between">
                      <span>IndexedDB Support:</span>
                      <span className="text-white">{probeResult.indexedDbHealthy ? 'Available' : 'Unavailable'}</span>
                    </div>
                  </div>
                </div>

                {/* Client Environment */}
                <div className="p-4 rounded-2xl bg-white/[0.02] border border-white/10 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-gray-200">Client Runtime Metadata</span>
                    <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-indigo-500/20 text-indigo-400">
                      BROWSER
                    </span>
                  </div>
                  <div className="text-xs text-gray-400 space-y-1">
                    <div className="flex justify-between">
                      <span>Viewport Resolution:</span>
                      <span className="font-mono text-white">{probeResult.viewport}</span>
                    </div>
                    <div className="truncate">
                      <span>User Agent: </span>
                      <span className="font-mono text-gray-300 text-[11px]">{probeResult.userAgent}</span>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Tab 3: Troubleshooting & Quick Fixes */}
        {activeTab === 'quickfix' && (
          <div className="flex-1 overflow-y-auto custom-scrollbar p-5 space-y-4">
            <h3 className="text-sm font-bold text-white">Common Troubleshooting Guides & Policies</h3>

            {/* Auto Timeout Policy Explanation */}
            <div className="p-4 rounded-2xl bg-white/[0.02] border border-white/10 space-y-2">
              <div className="flex items-center space-x-2 text-amber-400 font-bold text-xs">
                <i className="fas fa-stopwatch"></i>
                <span>Automatic Warning Expiration & Maintenance</span>
              </div>
              <p className="text-xs text-gray-300 leading-relaxed">
                Non-critical warnings (such as temporary rate limits, audio buffer pauses, or transient sync retries) are automatically resolved after a configurable timer (default: 45 seconds). This keeps your incident feed clean without manual intervention. You can toggle auto-timeout or adjust the interval at any time using the control bar in the Incident Stream.
              </p>
            </div>

            {/* Quick fix item 1: Rate Limit 429 */}
            <div className="p-4 rounded-2xl bg-white/[0.02] border border-white/10 space-y-2">
              <div className="flex items-center space-x-2 text-amber-400 font-bold text-xs">
                <i className="fas fa-hourglass-half"></i>
                <span>Encountering "Little AI Quota Exceeded (429)" notices?</span>
              </div>
              <p className="text-xs text-gray-300 leading-relaxed">
                Little AI API rate limits occur when multiple rapid requests exceed RPM quotas. Little AI automatically tries resilient fallback models. Please pause for 15-20 seconds before resending your query.
              </p>
            </div>

            {/* Quick fix item 2: 403 Missing Key */}
            <div className="p-4 rounded-2xl bg-white/[0.02] border border-white/10 space-y-2">
              <div className="flex items-center space-x-2 text-rose-400 font-bold text-xs">
                <i className="fas fa-key"></i>
                <span>Authentication Failure (401/403)</span>
              </div>
              <p className="text-xs text-gray-300 leading-relaxed">
                If the server lacks a default API key, you can provide your own personal Little AI Engine Key in the Settings page. All requests route securely through local server proxies without exposing the key in Vite bundle assets.
              </p>
              {onOpenSettings && (
                <button
                  onClick={() => {
                    onClose();
                    onOpenSettings();
                  }}
                  className="mt-1 px-3 py-1.5 rounded-xl bg-pink-600 hover:bg-pink-500 text-white font-bold text-xs transition-all cursor-pointer inline-flex items-center space-x-1.5"
                >
                  <i className="fas fa-sliders text-[11px]"></i>
                  <span>Go to Settings</span>
                </button>
              )}
            </div>

            {/* Quick fix item 3: Clear Local Cache */}
            <div className="p-4 rounded-2xl bg-white/[0.02] border border-white/10 space-y-2">
              <div className="flex items-center space-x-2 text-indigo-400 font-bold text-xs">
                <i className="fas fa-broom"></i>
                <span>Session Refresh & LocalStorage Maintenance</span>
              </div>
              <p className="text-xs text-gray-300 leading-relaxed">
                If views fail to render or Spotify tokens are stale, clearing stored error logs using the <code className="text-emerald-400">Clear Resolved</code> or <code className="text-rose-400">Clear All</code> buttons will reset diagnostic counters.
              </p>
            </div>

            {/* Quick fix item 4: Test Self-Healing Error Boundary */}
            <div className="p-4 rounded-2xl bg-pink-500/5 border border-pink-500/20 space-y-2.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-2 text-pink-400 font-bold text-xs">
                  <i className="fas fa-shield-heart"></i>
                  <span>Self-Healing React ErrorBoundary & Little AI Fix Engine</span>
                </div>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-emerald-500/15 text-emerald-400 border border-emerald-500/20">
                  ACTIVE
                </span>
              </div>
              <p className="text-xs text-gray-300 leading-relaxed">
                All React view components are safeguarded by the intelligent ErrorBoundary. If an unhandled exception or render crash occurs, it presents a full stack-trace inspector and an automated Little AI repair button that writes code patches and restores the UI without crashing the whole application.
              </p>
              <div className="pt-1 flex items-center gap-2">
                <TestErrorTrigger buttonLabel="Test ErrorBoundary with Simulated Error" />
              </div>
            </div>
          </div>
        )}

        {/* Footer Bar */}
        <div className="flex items-center justify-between px-5 py-3 border-t border-white/10 bg-white/[0.02] text-xs text-gray-400">
          <div className="flex items-center space-x-2">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
            <span>Error Monitoring Active</span>
            {autoTimeoutConfig.enabled && (
              <span className="text-[10px] text-amber-300/80 bg-amber-500/10 px-2 py-0.5 rounded-md border border-amber-500/20">
                Auto-timeout {autoTimeoutConfig.durationSec}s
              </span>
            )}
          </div>
          <div className="flex items-center space-x-3">
            <span className="font-mono text-[11px] text-gray-500">Little Ai Diagnostics v2.5</span>
            <button
              onClick={() => {
                onPlaySound?.('outside');
                onClose();
              }}
              className="px-4 py-1.5 rounded-xl bg-white/10 hover:bg-white/15 text-white font-bold text-xs transition-all active:scale-95 cursor-pointer"
            >
              Done
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
