import React, { useState, useEffect, useMemo } from 'react';
import {
  errorMonitor,
  ErrorEventLog,
  DiagnosticProbeResult
} from '../services/errorMonitoringService';
import { SelfDiagnosisReport } from '../types';
import { TestErrorTrigger } from './ErrorBoundary';
import { appStateBridge } from '../services/appStateBridge';

interface SystemHealthMonitorProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenSettings?: () => void;
  onPlaySound?: (type: 'click' | 'settings' | 'scroll' | 'outside') => void;
}

type LogCategoryFilter = 'all' | 'render' | 'api' | 'unresolved';

export const SystemHealthMonitor: React.FC<SystemHealthMonitorProps> = ({
  isOpen,
  onClose,
  onOpenSettings,
  onPlaySound
}) => {
  const [logs, setLogs] = useState<ErrorEventLog[]>(() => errorMonitor.getLogs());
  const [filter, setFilter] = useState<LogCategoryFilter>('all');
  const [probe, setProbe] = useState<DiagnosticProbeResult | null>(null);
  const [isProbing, setIsProbing] = useState(false);

  const [isDiagnosing, setIsDiagnosing] = useState(false);
  const [diagnosisReport, setDiagnosisReport] = useState<SelfDiagnosisReport | null>(null);
  const [diagnosisError, setDiagnosisError] = useState<string | null>(null);
  const [copiedPatchId, setCopiedPatchId] = useState<string | null>(null);
  const [appliedPatchIds, setAppliedPatchIds] = useState<Record<string, boolean>>({});
  const [activeTab, setActiveTab] = useState<'overview' | 'patches' | 'logs'>('overview');

  useEffect(() => {
    const unsub = errorMonitor.subscribe((updatedLogs) => {
      setLogs(updatedLogs);
      const unresolved = updatedLogs.filter(l => !l.resolved);
      const renderErrors = unresolved.filter(l => l.service === 'Runtime / UI').length;
      const apiFailures = unresolved.filter(l => l.service === 'API Proxy' || l.service === 'Gemini AI' || l.service === 'Network').length;
      appStateBridge.updateSnapshot({
        health: {
          unresolvedErrors: unresolved.length,
          renderErrors,
          apiFailures
        }
      });
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    if (isOpen) {
      void handleRunProbe();
    }
  }, [isOpen]);

  const stats = useMemo(() => {
    const unresolved = logs.filter(l => !l.resolved);
    const renderErrors = unresolved.filter(l => l.service === 'Runtime / UI').length;
    const apiFailures = unresolved.filter(l => l.service === 'API Proxy' || l.service === 'Gemini AI' || l.service === 'Network').length;
    return {
      total: logs.length,
      unresolved: unresolved.length,
      renderErrors,
      apiFailures,
      resolved: logs.filter(l => l.resolved).length
    };
  }, [logs]);

  const filteredLogs = useMemo(() => {
    return logs.filter(l => {
      if (filter === 'render') return l.service === 'Runtime / UI';
      if (filter === 'api') return l.service === 'API Proxy' || l.service === 'Gemini AI' || l.service === 'Network';
      if (filter === 'unresolved') return !l.resolved;
      return true;
    });
  }, [logs, filter]);

  if (!isOpen) return null;

  const handleRunProbe = async () => {
    setIsProbing(true);
    try {
      const res = await errorMonitor.runDiagnosticProbe();
      setProbe(res);
    } finally {
      setIsProbing(false);
    }
  };

  const handleSelfDiagnose = async () => {
    onPlaySound?.('click');
    setIsDiagnosing(true);
    setDiagnosisError(null);
    setActiveTab('patches');
    try {
      const snap = appStateBridge.getSnapshot();
      const report = await errorMonitor.runSelfDiagnosis({
        currentView: snap.currentView,
        widgets: snap.widgets
      });
      setDiagnosisReport(report);
    } catch (err: any) {
      setDiagnosisError(err?.message || 'Unable to run AI Self-Diagnosis.');
    } finally {
      setIsDiagnosing(false);
    }
  };

  const handleCopyPatch = (id: string, code: string) => {
    onPlaySound?.('click');
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(code).catch(() => {});
    }
    setCopiedPatchId(id);
    setTimeout(() => setCopiedPatchId(null), 1800);
  };

  const handleApplySafeRecovery = (patchId: string, targetModule: string) => {
    onPlaySound?.('settings');
    // Resolve matching logs and mark safe recovery applied
    logs.forEach(l => {
      if (!l.resolved && (l.service === targetModule || l.endpoint === targetModule || l.context?.component === targetModule)) {
        errorMonitor.markResolved(l.id);
      }
    });
    if (logs.some(l => !l.resolved)) {
      errorMonitor.markAllResolved();
    }
    setAppliedPatchIds(prev => ({ ...prev, [patchId]: true }));
    void handleRunProbe();
  };

  const handleTriggerSampleApiFailure = () => {
    onPlaySound?.('click');
    errorMonitor.recordApiFailure({
      endpoint: '/api/probe/sample-timeout',
      status: 503,
      method: 'POST',
      message: 'Simulated upstream gateway timeout (503 Service Unavailable) during health stress test.'
    });
  };

  return (
    <div
      className="fixed inset-0 z-[240] bg-black/70 backdrop-blur-md flex items-center justify-center p-3 sm:p-6 animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div
        className="w-full max-w-5xl max-h-[90vh] bg-[#0b0e14]/95 border border-white/15 rounded-2xl shadow-2xl overflow-hidden flex flex-col text-white"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header Bar */}
        <div className="px-5 py-4 border-b border-white/10 flex flex-wrap items-center justify-between gap-3 bg-white/[0.02]">
          <div className="flex items-center space-x-3">
            <div className={`w-10 h-10 rounded-xl flex items-center justify-center border shrink-0 ${
              stats.unresolved > 0
                ? 'bg-rose-500/15 border-rose-500/35 text-rose-400'
                : 'bg-emerald-500/15 border-emerald-500/35 text-emerald-400'
            }`}>
              <i className="fas fa-heart-pulse text-base"></i>
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <h2 className="text-base sm:text-lg font-bold tracking-tight text-white">
                  System Health Monitor
                </h2>
                <span className={`px-2 py-0.5 rounded-md text-[10px] font-semibold uppercase tracking-wider border ${
                  stats.unresolved > 0
                    ? 'bg-rose-500/15 text-rose-300 border-rose-500/30'
                    : 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                }`}>
                  {stats.unresolved > 0 ? `${stats.unresolved} Active Alerts` : 'All Systems Nominal'}
                </span>
              </div>
              <p className="text-xs text-slate-400 mt-0.5">
                Live tracker for React render crashes & API proxy failures with AI self-diagnosis hot-fixes
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={handleSelfDiagnose}
              disabled={isDiagnosing}
              className="px-4 py-2 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 hover:from-violet-500 hover:to-fuchsia-500 disabled:opacity-60 text-white text-xs font-bold shadow-lg flex items-center space-x-2 transition-all active:scale-95 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <i className={`fas ${isDiagnosing ? 'fa-circle-notch fa-spin' : 'fa-stethoscope'} text-xs`}></i>
              <span>{isDiagnosing ? 'Scanning Logs...' : 'AI Self-Diagnose'}</span>
            </button>

            <button
              type="button"
              onClick={handleRunProbe}
              disabled={isProbing}
              className="px-3 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-slate-200 flex items-center space-x-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <i className={`fas fa-arrows-rotate text-[11px] ${isProbing ? 'animate-spin' : ''}`}></i>
              <span>Probe</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              title="Close System Health Monitor"
              className="w-8 h-8 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-slate-400 hover:text-white flex items-center justify-center cursor-pointer"
            >
              <i className="fas fa-times text-xs"></i>
            </button>
          </div>
        </div>

        {/* KPI Summary Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 px-5 py-3.5 border-b border-white/10 bg-black/25 shrink-0">
          <div className="p-3 rounded-xl bg-white/[0.03] border border-white/10">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Render Errors</div>
            <div className={`text-xl font-bold tabular-nums mt-0.5 ${stats.renderErrors > 0 ? 'text-rose-400' : 'text-emerald-400'}`}>
              {stats.renderErrors}
            </div>
          </div>

          <div className="p-3 rounded-xl bg-white/[0.03] border border-white/10">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">API Failures</div>
            <div className={`text-xl font-bold tabular-nums mt-0.5 ${stats.apiFailures > 0 ? 'text-amber-400' : 'text-emerald-400'}`}>
              {stats.apiFailures}
            </div>
          </div>

          <div className="p-3 rounded-xl bg-white/[0.03] border border-white/10">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Resolved Logs</div>
            <div className="text-xl font-bold tabular-nums text-slate-200 mt-0.5">
              {stats.resolved}
            </div>
          </div>

          <div className="p-3 rounded-xl bg-white/[0.03] border border-white/10">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Server Latency</div>
            <div className="text-xl font-bold tabular-nums text-sky-400 mt-0.5">
              {probe ? `${probe.latencyMs} ms` : '—'}
            </div>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="px-5 border-b border-white/10 flex items-center justify-between gap-3 bg-white/[0.015] shrink-0">
          <div className="flex items-center space-x-1">
            {[
              { id: 'overview', label: 'Subsystem Probe', icon: 'fa-microchip' },
              {
                id: 'patches',
                label: `AI Self-Diagnosis & Hot-Fixes${diagnosisReport ? ` (${diagnosisReport.proposals.length})` : ''}`,
                icon: 'fa-wrench'
              },
              { id: 'logs', label: `Error Telemetry (${logs.length})`, icon: 'fa-list-ul' }
            ].map(tab => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id as any)}
                className={`py-3 px-3.5 text-xs font-semibold border-b-2 transition-colors flex items-center space-x-1.5 whitespace-nowrap cursor-pointer ${
                  activeTab === tab.id
                    ? 'border-fuchsia-500 text-white'
                    : 'border-transparent text-slate-400 hover:text-slate-200'
                }`}
              >
                <i className={`fas ${tab.icon} text-[11px]`}></i>
                <span>{tab.label}</span>
              </button>
            ))}
          </div>

          <div className="hidden sm:flex items-center space-x-2 py-1.5">
            <button
              type="button"
              onClick={handleTriggerSampleApiFailure}
              className="px-2.5 py-1 rounded-lg bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/25 text-amber-300 text-[11px] font-medium whitespace-nowrap cursor-pointer"
            >
              Simulate API 503
            </button>
            <TestErrorTrigger
              buttonLabel="Test Render Crash"
              className="px-2.5 py-1 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/25 text-rose-300 text-[11px] font-medium flex items-center space-x-1 whitespace-nowrap cursor-pointer"
            />
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto custom-scrollbar p-5 space-y-4">
          {/* Tab 1: Overview & Subsystem Probe */}
          {activeTab === 'overview' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                <div className="p-4 rounded-xl bg-white/[0.03] border border-white/10 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-white">Express Proxy & Gemini Gateway</span>
                    <span className={`px-2 py-0.5 rounded text-[10px] font-semibold uppercase ${
                      probe?.serverStatus === 'online'
                        ? 'bg-emerald-500/15 text-emerald-300'
                        : 'bg-rose-500/15 text-rose-300'
                    }`}>
                      {probe?.serverStatus || 'Checking'}
                    </span>
                  </div>
                  <div className="text-xs text-slate-400 space-y-1.5">
                    <div className="flex justify-between">
                      <span>API Key Ready</span>
                      <span className="text-slate-200 font-mono">
                        {probe?.geminiConfigured ? 'Configured' : 'Fallback Mode'}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span>Roundtrip Probe</span>
                      <span className="text-slate-200 font-mono tabular-nums">{probe?.latencyMs ?? 0} ms</span>
                    </div>
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-white/[0.03] border border-white/10 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-white">Client Storage & Render Guards</span>
                    <span className={`px-2 py-0.5 rounded text-[10px] font-semibold uppercase ${
                      probe?.storageHealthy ? 'bg-emerald-500/15 text-emerald-300' : 'bg-rose-500/15 text-rose-300'
                    }`}>
                      {probe?.storageHealthy ? 'Healthy' : 'Degraded'}
                    </span>
                  </div>
                  <div className="text-xs text-slate-400 space-y-1.5">
                    <div className="flex justify-between">
                      <span>ErrorBoundary Guard</span>
                      <span className="text-emerald-300 font-mono">Active on All Views</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Viewport</span>
                      <span className="text-slate-200 font-mono tabular-nums">{probe?.viewport || 'Responsive'}</span>
                    </div>
                  </div>
                </div>
              </div>

              <div className="p-4 rounded-xl bg-violet-500/10 border border-violet-500/25 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1">
                  <h3 className="text-sm font-bold text-white flex items-center space-x-2">
                    <i className="fas fa-wand-magic-sparkles text-fuchsia-400"></i>
                    <span>Autonomous Log Scan & Hot-Fix Generator</span>
                  </h3>
                  <p className="text-xs text-slate-300">
                    Scan recent render exceptions and failed API requests to diagnose broken modules and generate copyable TypeScript hot-fix code patches.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleSelfDiagnose}
                  disabled={isDiagnosing}
                  className="px-4 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {isDiagnosing ? 'Running Self-Diagnosis...' : 'Run AI Self-Diagnose'}
                </button>
              </div>
            </div>
          )}

          {/* Tab 2: AI Self-Diagnosis & Hot-Fix Patches */}
          {activeTab === 'patches' && (
            <div className="space-y-4">
              {isDiagnosing ? (
                <div className="p-10 rounded-xl bg-white/[0.02] border border-white/10 text-center space-y-3">
                  <i className="fas fa-circle-notch fa-spin text-2xl text-fuchsia-400"></i>
                  <p className="text-sm font-semibold text-white">Scanning local telemetry logs & synthesizing hot-fix patches...</p>
                  <p className="text-xs text-slate-400">Inspecting component render errors and failed API endpoints</p>
                </div>
              ) : diagnosisError ? (
                <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-200">
                  {diagnosisError}
                </div>
              ) : !diagnosisReport ? (
                <div className="p-8 rounded-xl bg-white/[0.02] border border-white/10 text-center space-y-3">
                  <p className="text-sm font-semibold text-white">Ready to Self-Diagnose</p>
                  <p className="text-xs text-slate-400 max-w-md mx-auto">
                    Click <strong>AI Self-Diagnose</strong> in the header to scan logged render and API failures and propose targeted code patches.
                  </p>
                </div>
              ) : (
                <>
                  <div className="p-4 rounded-xl bg-white/[0.03] border border-white/10 space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                        diagnosisReport.overallStatus === 'healthy'
                          ? 'bg-emerald-500/15 text-emerald-300'
                          : diagnosisReport.overallStatus === 'critical'
                          ? 'bg-rose-500/15 text-rose-300'
                          : 'bg-amber-500/15 text-amber-300'
                      }`}>
                        Diagnosis Status: {diagnosisReport.overallStatus}
                      </span>
                      <span className="text-[11px] font-mono text-slate-400">
                        Engine: {diagnosisReport.modelUsed} • Scanned {diagnosisReport.scannedCount} logs
                      </span>
                    </div>
                    <p className="text-xs sm:text-sm text-slate-200 leading-relaxed">{diagnosisReport.summary}</p>
                  </div>

                  <div className="space-y-3">
                    {diagnosisReport.proposals.map((patch) => {
                      const applied = Boolean(appliedPatchIds[patch.id]);
                      return (
                        <div
                          key={patch.id}
                          className="p-4 rounded-xl bg-white/[0.03] border border-white/10 space-y-3"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div>
                              <div className="flex items-center space-x-2">
                                <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                                  patch.severity === 'critical'
                                    ? 'bg-rose-500/20 text-rose-300'
                                    : patch.severity === 'warning'
                                    ? 'bg-amber-500/20 text-amber-300'
                                    : 'bg-sky-500/20 text-sky-300'
                                }`}>
                                  {patch.severity}
                                </span>
                                <span className="text-sm font-bold text-white">{patch.targetModule}</span>
                                <span className="text-[11px] font-mono text-slate-400">{patch.filePath}</span>
                              </div>
                              <p className="text-xs text-slate-300 mt-1">{patch.rootCause}</p>
                            </div>

                            <div className="flex items-center space-x-2">
                              <button
                                type="button"
                                onClick={() => handleCopyPatch(patch.id, patch.hotFixPatch)}
                                className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-xs font-semibold text-white whitespace-nowrap cursor-pointer"
                              >
                                <i className={`fas ${copiedPatchId === patch.id ? 'fa-check text-emerald-400' : 'fa-copy'} mr-1.5`}></i>
                                {copiedPatchId === patch.id ? 'Copied Patch' : 'Copy Hot-Fix'}
                              </button>
                              <button
                                type="button"
                                onClick={() => handleApplySafeRecovery(patch.id, patch.targetModule)}
                                disabled={applied}
                                className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer ${
                                  applied
                                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                                    : 'bg-emerald-600 hover:bg-emerald-500 text-white'
                                }`}
                              >
                                <i className="fas fa-check-circle mr-1.5"></i>
                                {applied ? 'Recovery Applied' : 'Mark Fixed & Recover'}
                              </button>
                            </div>
                          </div>

                          <pre className="p-3 rounded-xl bg-black/70 border border-white/10 text-xs font-mono text-emerald-300 overflow-x-auto whitespace-pre-wrap leading-relaxed">
                            <code>{patch.hotFixPatch}</code>
                          </pre>

                          <div className="text-[11px] text-slate-400 flex items-center space-x-2">
                            <i className="fas fa-clipboard-check text-sky-400"></i>
                            <span>Verification: {patch.verificationStep}</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </>
              )}
            </div>
          )}

          {/* Tab 3: Filtered Error Telemetry */}
          {activeTab === 'logs' && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 flex-wrap">
                  {[
                    { id: 'all', label: 'All Events' },
                    { id: 'render', label: 'Render Errors' },
                    { id: 'api', label: 'API Failures' },
                    { id: 'unresolved', label: 'Unresolved' }
                  ].map(f => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setFilter(f.id as LogCategoryFilter)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                        filter === f.id
                          ? 'bg-fuchsia-600 text-white'
                          : 'bg-white/5 hover:bg-white/10 text-slate-300'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-2">
                  {stats.unresolved > 0 && (
                    <button
                      type="button"
                      onClick={() => errorMonitor.markAllResolved()}
                      className="px-3 py-1.5 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/30 text-emerald-300 text-xs font-semibold cursor-pointer"
                    >
                      Resolve All
                    </button>
                  )}
                  {logs.length > 0 && (
                    <button
                      type="button"
                      onClick={() => errorMonitor.clearLogs()}
                      className="px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-slate-300 text-xs font-semibold cursor-pointer"
                    >
                      Clear History
                    </button>
                  )}
                </div>
              </div>

              {filteredLogs.length === 0 ? (
                <div className="p-8 rounded-xl bg-white/[0.02] border border-white/10 text-center text-xs text-slate-400">
                  No matching errors logged in this filter view.
                </div>
              ) : (
                <div className="space-y-2">
                  {filteredLogs.slice(0, 30).map((log) => (
                    <div
                      key={log.id}
                      className={`p-3.5 rounded-xl border ${
                        log.resolved
                          ? 'bg-white/[0.015] border-white/5 opacity-70'
                          : log.severity === 'critical'
                          ? 'bg-rose-500/5 border-rose-500/25'
                          : 'bg-amber-500/5 border-amber-500/25'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center space-x-2 min-w-0">
                          <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                            log.resolved
                              ? 'bg-emerald-500/15 text-emerald-300'
                              : log.severity === 'critical'
                              ? 'bg-rose-500/20 text-rose-300'
                              : 'bg-amber-500/20 text-amber-300'
                          }`}>
                            {log.resolved ? 'Resolved' : log.severity}
                          </span>
                          <span className="text-xs font-bold text-white truncate">{log.title}</span>
                          <span className="text-[10px] font-mono text-slate-400">{log.service}</span>
                        </div>
                        <div className="flex items-center space-x-2 shrink-0">
                          <span className="text-[10px] font-mono tabular-nums text-slate-400">
                            {new Date(log.timestamp).toLocaleTimeString()}
                          </span>
                          {!log.resolved && (
                            <button
                              type="button"
                              onClick={() => errorMonitor.markResolved(log.id)}
                              className="px-2 py-0.5 rounded bg-white/10 hover:bg-white/20 text-[10px] font-semibold text-white cursor-pointer"
                            >
                              Resolve
                            </button>
                          )}
                        </div>
                      </div>
                      <p className="text-xs font-mono text-slate-300 mt-1.5 break-words">{log.message}</p>
                      {log.endpoint && (
                        <div className="text-[10px] font-mono text-sky-300 mt-1">
                          Endpoint: {log.endpoint} {log.code ? `(Code ${log.code})` : ''}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-white/10 bg-black/30 flex items-center justify-between text-xs text-slate-400 shrink-0">
          <div className="flex items-center space-x-3">
            <span>Telemetry Active</span>
            {onOpenSettings && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenSettings();
                }}
                className="text-sky-400 hover:text-sky-300 font-semibold cursor-pointer"
              >
                API Key Settings
              </button>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-white font-semibold cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
export default SystemHealthMonitor;
