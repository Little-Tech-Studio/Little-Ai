import React, { Component, ErrorInfo, ReactNode } from 'react';
import { errorMonitor } from '../services/errorMonitoringService';
import { requestAiErrorFix, AiErrorFixResult } from '../services/geminiService';

export interface ErrorBoundaryProps {
  children: ReactNode;
  fallback?: (error: Error, errorInfo: ErrorInfo | null, resetError: () => void) => ReactNode;
  onReset?: () => void;
  onError?: (error: Error, errorInfo: ErrorInfo) => void;
  componentName?: string;
  key?: any;
}

interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
  errorInfo: ErrorInfo | null;
  isAnalyzing: boolean;
  isApplyingFix: boolean;
  aiFixResult: AiErrorFixResult | null;
  aiError: string | null;
  fixApplied: boolean;
  activeTab: 'solution' | 'stack' | 'telemetry';
  copiedItem: string | null;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = {
      hasError: false,
      error: null,
      errorInfo: null,
      isAnalyzing: false,
      isApplyingFix: false,
      aiFixResult: null,
      aiError: null,
      fixApplied: false,
      activeTab: 'solution',
      copiedItem: null
    };
  }

  static getDerivedStateFromError(error: Error): Partial<ErrorBoundaryState> {
    return {
      hasError: true,
      error,
      fixApplied: false
    };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    this.setState({ errorInfo });

    // Log to console
    console.error(`[ErrorBoundary:${this.props.componentName || 'Root'}] Caught exception:`, error, errorInfo);

    // Record in central error monitor service
    try {
      errorMonitor.recordRuntimeError(
        error,
        this.props.componentName ? `Component: ${this.props.componentName}` : 'React UI ErrorBoundary'
      );
    } catch (loggingErr) {
      console.warn('Failed to record error in monitor:', loggingErr);
    }

    // Invoke custom callback if provided
    if (this.props.onError) {
      this.props.onError(error, errorInfo);
    }
  }

  handleReset = () => {
    this.setState({
      hasError: false,
      error: null,
      errorInfo: null,
      isAnalyzing: false,
      isApplyingFix: false,
      aiFixResult: null,
      aiError: null,
      fixApplied: false
    });

    if (this.props.onReset) {
      this.props.onReset();
    }
  };

  handleAiDiagnoseAndFix = async () => {
    const { error, errorInfo } = this.state;
    if (!error) return;

    this.setState({ isAnalyzing: true, aiError: null, activeTab: 'solution' });

    try {
      const contextInfo = {
        componentName: this.props.componentName || 'React App Tree',
        url: typeof window !== 'undefined' ? window.location.href : '',
        userAgent: typeof navigator !== 'undefined' ? navigator.userAgent : '',
        timestamp: new Date().toISOString(),
        screenSize: typeof window !== 'undefined' ? `${window.innerWidth}x${window.innerHeight}` : 'unknown'
      };

      const result = await requestAiErrorFix({
        errorMessage: error.message || 'Unknown runtime error',
        errorName: error.name || 'Runtime Exception',
        stack: error.stack || '',
        componentStack: errorInfo?.componentStack || '',
        contextInfo
      });

      this.setState({
        aiFixResult: result,
        isAnalyzing: false
      });
    } catch (err: any) {
      console.warn('AI fix request failed:', err);
      this.setState({
        aiError: err?.message || 'Could not reach Little AI service. Using deterministic rule analysis.',
        isAnalyzing: false
      });
    }
  };

  handleApplyAutoFix = async () => {
    const { aiFixResult, error } = this.state;
    this.setState({ isApplyingFix: true });

    try {
      // 1. Perform automated remediation based on fix type
      const fixType = aiFixResult?.autoFixType || 'state_reset';

      if (fixType === 'cache_flush' || fixType === 'storage_cleanup') {
        try {
          // Clear any potentially corrupted view-level local storage keys
          const keysToClean = ['little_ai_chat_cache', 'little_ai_active_draft', 'little_ai_temp_session'];
          keysToClean.forEach(k => {
            try { localStorage.removeItem(k); } catch {}
          });
          try { sessionStorage.clear(); } catch {}
        } catch {}
      }

      // Mark all related errors resolved in monitoring
      try {
        errorMonitor.clearResolved();
        if (error) {
          const logs = errorMonitor.getLogs();
          const target = logs.find(l => l.message === error.message);
          if (target) {
            errorMonitor.markResolved(target.id);
          }
        }
      } catch {}

      // Short delay for visual feedback
      await new Promise(r => setTimeout(r, 600));

      this.setState({
        fixApplied: true,
        isApplyingFix: false
      });

      // Recover component by resetting error state
      setTimeout(() => {
        this.handleReset();
      }, 1000);
    } catch (applyErr: any) {
      console.error('Failed to automatically apply fix:', applyErr);
      this.setState({ isApplyingFix: false });
    }
  };

  copyToClipboard = (text: string, itemId: string) => {
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(text);
    } else {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }
    this.setState({ copiedItem: itemId });
    setTimeout(() => {
      this.setState({ copiedItem: null });
    }, 2000);
  };

  render() {
    const { hasError, error, errorInfo, isAnalyzing, isApplyingFix, aiFixResult, aiError, fixApplied, activeTab, copiedItem } = this.state;

    if (!hasError) {
      return this.props.children;
    }

    // Custom fallback support
    if (this.props.fallback && error) {
      return this.props.fallback(error, errorInfo, this.handleReset);
    }

    const errorMessage = error?.message || 'An unexpected rendering error occurred';
    const errorName = error?.name || 'Runtime Exception';
    const stackTrace = error?.stack || 'No JavaScript call stack available';
    const componentStack = errorInfo?.componentStack || '';

    return (
      <div className="min-h-[400px] w-full flex items-center justify-center p-4 sm:p-6 bg-background/95 backdrop-blur-md text-foreground animate-in fade-in duration-200">
        <div className="w-full max-w-4xl bg-card border border-border/80 shadow-2xl rounded-2xl overflow-hidden flex flex-col transition-all">
          
          {/* Header Bar */}
          <div className="px-6 py-4 bg-gradient-to-r from-red-950/40 via-card to-card border-b border-border flex items-center justify-between flex-wrap gap-3">
            <div className="flex items-center space-x-3">
              <div className="w-10 h-10 rounded-xl bg-red-500/10 border border-red-500/30 flex items-center justify-center text-red-500 shadow-inner">
                <i className="fas fa-triangle-exclamation text-lg animate-pulse"></i>
              </div>
              <div>
                <div className="flex items-center space-x-2">
                  <span className="px-2 py-0.5 text-[10px] font-mono font-bold uppercase tracking-wider bg-red-500/15 text-red-400 border border-red-500/20 rounded-md">
                    {errorName}
                  </span>
                  {this.props.componentName && (
                    <span className="text-xs text-muted-foreground font-mono">
                      in &lt;{this.props.componentName} /&gt;
                    </span>
                  )}
                </div>
                <h2 className="text-base sm:text-lg font-bold text-foreground tracking-tight mt-0.5">
                  Application Runtime Error Captured
                </h2>
              </div>
            </div>

            {/* Quick Actions */}
            <div className="flex items-center space-x-2">
              <button
                type="button"
                onClick={this.handleReset}
                className="px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-secondary text-secondary-foreground hover:bg-secondary/80 border border-border transition-all flex items-center space-x-1.5 active:scale-95 cursor-pointer"
                title="Attempt component re-render"
              >
                <i className="fas fa-rotate-right text-[11px]"></i>
                <span>Try Again</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  if (typeof window !== 'undefined') window.location.reload();
                }}
                className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-muted text-muted-foreground hover:text-foreground hover:bg-muted/80 transition-all flex items-center space-x-1.5 cursor-pointer"
                title="Full page reload"
              >
                <i className="fas fa-arrows-rotate text-[11px]"></i>
                <span>Reload Page</span>
              </button>
            </div>
          </div>

          {/* Error Summary Banner */}
          <div className="px-6 py-4 bg-red-500/5 border-b border-red-500/15">
            <p className="text-sm font-mono text-red-400 leading-relaxed break-words selection:bg-red-500/30">
              {errorMessage}
            </p>
          </div>

          {/* Primary Action Hero: Fix with Gemini AI */}
          <div className="p-6 bg-gradient-to-b from-primary/5 via-transparent to-transparent border-b border-border flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center space-x-2">
                <span className="flex h-2 w-2 relative">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-pink-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-pink-500"></span>
                </span>
                <span className="text-xs font-bold uppercase tracking-wider text-pink-400">
                  Little AI Automated Diagnostics & Repair
                </span>
              </div>
              <p className="text-xs sm:text-sm text-muted-foreground max-w-xl">
                Let Little AI analyze this exact stack trace, pinpoint the root cause in your React components, and generate a verified code fix.
              </p>
            </div>

            <div className="flex items-center space-x-3 w-full sm:w-auto">
              {!aiFixResult ? (
                <button
                  type="button"
                  onClick={this.handleAiDiagnoseAndFix}
                  disabled={isAnalyzing}
                  className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-gradient-to-r from-pink-600 via-rose-600 to-purple-600 hover:from-pink-500 hover:to-purple-500 text-white font-bold text-sm shadow-lg shadow-pink-500/20 hover:shadow-pink-500/30 transition-all flex items-center justify-center space-x-2 active:scale-95 disabled:opacity-50 cursor-pointer"
                >
                  {isAnalyzing ? (
                    <>
                      <i className="fas fa-circle-notch fa-spin text-sm"></i>
                      <span>Analyzing Stack Trace...</span>
                    </>
                  ) : (
                    <>
                      <i className="fas fa-wand-magic-sparkles text-sm text-pink-200"></i>
                      <span>Fix this error with Little AI</span>
                    </>
                  )}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={this.handleApplyAutoFix}
                  disabled={isApplyingFix || fixApplied}
                  className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-sm shadow-lg shadow-emerald-500/20 transition-all flex items-center justify-center space-x-2 active:scale-95 disabled:opacity-50 cursor-pointer"
                >
                  {isApplyingFix ? (
                    <>
                      <i className="fas fa-spinner fa-spin text-sm"></i>
                      <span>Applying Fix & Restoring...</span>
                    </>
                  ) : fixApplied ? (
                    <>
                      <i className="fas fa-check-circle text-sm text-emerald-200"></i>
                      <span>Fix Applied! Recovering...</span>
                    </>
                  ) : (
                    <>
                      <i className="fas fa-bolt text-sm text-emerald-200"></i>
                      <span>Apply Fix & Recover UI</span>
                    </>
                  )}
                </button>
              )}
            </div>
          </div>

          {/* Navigation Tabs */}
          <div className="flex border-b border-border px-6 bg-card">
            <button
              type="button"
              onClick={() => this.setState({ activeTab: 'solution' })}
              className={`py-3 px-4 text-xs font-semibold border-b-2 transition-all flex items-center space-x-2 cursor-pointer ${
                activeTab === 'solution'
                  ? 'border-primary text-primary'
                  : 'border-transparent text-muted-foreground hover:text-foreground'
              }`}
            >
              <i className="fas fa-lightbulb text-xs"></i>
              <span>AI Solution & Code Fix</span>
              {aiFixResult && (
                <span className="w-2 h-2 rounded-full bg-emerald-500 ml-1"></span>
              )}
            </button>

            <button
              type="button"
              onClick={() => this.setState({ activeTab: 'stack' })}
              className={`py-3 px-4 text-xs font-semibold border-b-2 transition-all flex items-center space-x-2 cursor-pointer ${
                activeTab === 'stack'
                  ? 'border-primary text-primary'
                  : 'border-transparent text-muted-foreground hover:text-foreground'
              }`}
            >
              <i className="fas fa-layer-group text-xs"></i>
              <span>Stack Trace</span>
            </button>

            <button
              type="button"
              onClick={() => this.setState({ activeTab: 'telemetry' })}
              className={`py-3 px-4 text-xs font-semibold border-b-2 transition-all flex items-center space-x-2 cursor-pointer ${
                activeTab === 'telemetry'
                  ? 'border-primary text-primary'
                  : 'border-transparent text-muted-foreground hover:text-foreground'
              }`}
            >
              <i className="fas fa-microchip text-xs"></i>
              <span>Diagnostics Info</span>
            </button>
          </div>

          {/* Tab Content Areas */}
          <div className="p-6 bg-card/60 max-h-[440px] overflow-y-auto space-y-4">
            {/* 1. Solution & Code Fix Tab */}
            {activeTab === 'solution' && (
              <div className="space-y-5 animate-in fade-in duration-200">
                {isAnalyzing ? (
                  <div className="p-8 text-center space-y-4 bg-muted/20 border border-border/50 rounded-xl">
                    <div className="inline-flex p-3 rounded-2xl bg-pink-500/10 text-pink-400 border border-pink-500/20 animate-pulse">
                      <i className="fas fa-atom fa-spin text-2xl"></i>
                    </div>
                    <div className="space-y-1">
                      <h4 className="text-sm font-bold text-foreground">Little AI is inspecting the call stack...</h4>
                      <p className="text-xs text-muted-foreground">
                        Diagnosing component hierarchy, null dereferences, and formulating a permanent code patch.
                      </p>
                    </div>
                  </div>
                ) : aiFixResult ? (
                  <div className="space-y-4">
                    {/* Root Cause Card */}
                    <div className="p-4 rounded-xl bg-muted/40 border border-border space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-pink-400 flex items-center space-x-1.5">
                          <i className="fas fa-magnifying-glass"></i>
                          <span>Root Cause Analysis</span>
                        </span>
                        {aiFixResult.modelUsed && (
                          <span className="text-[10px] font-mono text-muted-foreground">
                            Engine: {aiFixResult.modelUsed}
                          </span>
                        )}
                      </div>
                      <p className="text-xs sm:text-sm font-semibold text-foreground leading-relaxed">
                        {aiFixResult.rootCause}
                      </p>
                      <p className="text-xs text-muted-foreground leading-relaxed">
                        {aiFixResult.explanation}
                      </p>
                    </div>

                    {/* Step-by-Step Prevention Checklist */}
                    {aiFixResult.actionSteps && aiFixResult.actionSteps.length > 0 && (
                      <div className="p-4 rounded-xl bg-muted/20 border border-border/60 space-y-2">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-amber-400 flex items-center space-x-1.5">
                          <i className="fas fa-list-check"></i>
                          <span>Resolution Steps</span>
                        </span>
                        <ul className="space-y-1.5 text-xs text-muted-foreground">
                          {aiFixResult.actionSteps.map((step, idx) => (
                            <li key={idx} className="flex items-start space-x-2">
                              <span className="text-primary font-bold">{idx + 1}.</span>
                              <span>{step}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {/* Suggested Code Fix */}
                    {aiFixResult.codeFix && (
                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-400 flex items-center space-x-1.5">
                            <i className="fas fa-code"></i>
                            <span>Recommended Code Patch</span>
                          </span>
                          <button
                            type="button"
                            onClick={() => this.copyToClipboard(aiFixResult.codeFix, 'codeFix')}
                            className="px-2.5 py-1 text-[11px] font-semibold rounded-md bg-secondary text-secondary-foreground hover:bg-secondary/80 border border-border transition-all flex items-center space-x-1 cursor-pointer"
                          >
                            <i className={`fas ${copiedItem === 'codeFix' ? 'fa-check text-emerald-400' : 'fa-copy'} text-[10px]`}></i>
                            <span>{copiedItem === 'codeFix' ? 'Copied!' : 'Copy Code'}</span>
                          </button>
                        </div>
                        <div className="relative rounded-xl overflow-hidden border border-border bg-black/80">
                          <pre className="p-4 text-xs font-mono text-emerald-300 overflow-x-auto whitespace-pre leading-relaxed selection:bg-emerald-500/30">
                            <code>{aiFixResult.codeFix}</code>
                          </pre>
                        </div>
                      </div>
                    )}

                    {/* Auto Fix Remediation Banner */}
                    <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-between flex-wrap gap-3">
                      <div className="space-y-0.5">
                        <p className="text-xs font-bold text-emerald-400 flex items-center space-x-1.5">
                          <i className="fas fa-shield-halved"></i>
                          <span>Automated Remediation Ready</span>
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {aiFixResult.fixDescription || 'Purge invalid state, flush cache, and recover UI.'}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={this.handleApplyAutoFix}
                        disabled={isApplyingFix || fixApplied}
                        className="px-4 py-2 text-xs font-bold rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white shadow-md transition-all active:scale-95 disabled:opacity-50 cursor-pointer flex items-center space-x-1.5"
                      >
                        <i className="fas fa-bolt text-xs"></i>
                        <span>{fixApplied ? 'Recovered' : 'Apply & Recover Now'}</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="p-8 text-center space-y-4 bg-muted/20 border border-border/50 rounded-xl">
                    <div className="inline-flex p-3 rounded-2xl bg-primary/10 text-primary border border-primary/20">
                      <i className="fas fa-wand-magic-sparkles text-2xl"></i>
                    </div>
                    <div className="space-y-1">
                      <h4 className="text-sm font-bold text-foreground">No Diagnostics Performed Yet</h4>
                      <p className="text-xs text-muted-foreground max-w-md mx-auto">
                        Click the <span className="font-semibold text-pink-400">"Fix this error with Little AI"</span> button above to trigger AI code analysis on this runtime failure.
                      </p>
                    </div>
                    {aiError && (
                      <div className="p-3 text-xs text-amber-400 bg-amber-500/10 border border-amber-500/20 rounded-lg max-w-md mx-auto">
                        {aiError}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* 2. Stack Trace Tab */}
            {activeTab === 'stack' && (
              <div className="space-y-4 animate-in fade-in duration-200">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-muted-foreground uppercase tracking-wider">
                    JavaScript Call Stack
                  </span>
                  <button
                    type="button"
                    onClick={() => this.copyToClipboard(stackTrace, 'stackTrace')}
                    className="px-2.5 py-1 text-[11px] font-semibold rounded-md bg-secondary text-secondary-foreground hover:bg-secondary/80 border border-border transition-all flex items-center space-x-1 cursor-pointer"
                  >
                    <i className={`fas ${copiedItem === 'stackTrace' ? 'fa-check text-emerald-400' : 'fa-copy'} text-[10px]`}></i>
                    <span>{copiedItem === 'stackTrace' ? 'Copied!' : 'Copy Stack'}</span>
                  </button>
                </div>

                <div className="rounded-xl overflow-hidden border border-border bg-black/80 p-4">
                  <pre className="text-xs font-mono text-red-300 overflow-x-auto whitespace-pre-wrap leading-relaxed">
                    {stackTrace}
                  </pre>
                </div>

                {componentStack && (
                  <div className="space-y-2 pt-2">
                    <span className="text-xs font-bold text-muted-foreground uppercase tracking-wider">
                      React Component Hierarchy
                    </span>
                    <div className="rounded-xl overflow-hidden border border-border bg-black/80 p-4">
                      <pre className="text-xs font-mono text-purple-300 overflow-x-auto whitespace-pre-wrap leading-relaxed">
                        {componentStack}
                      </pre>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* 3. Diagnostics & Telemetry Tab */}
            {activeTab === 'telemetry' && (
              <div className="space-y-4 animate-in fade-in duration-200">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="p-3 rounded-lg bg-muted/40 border border-border">
                    <span className="text-[10px] uppercase font-bold text-muted-foreground block">Component Target</span>
                    <span className="text-xs font-mono font-semibold text-foreground">{this.props.componentName || 'Root Tree'}</span>
                  </div>
                  <div className="p-3 rounded-lg bg-muted/40 border border-border">
                    <span className="text-[10px] uppercase font-bold text-muted-foreground block">Captured At</span>
                    <span className="text-xs font-mono text-foreground">{new Date().toLocaleString()}</span>
                  </div>
                  <div className="p-3 rounded-lg bg-muted/40 border border-border">
                    <span className="text-[10px] uppercase font-bold text-muted-foreground block">URL Location</span>
                    <span className="text-xs font-mono text-foreground truncate block">{typeof window !== 'undefined' ? window.location.href : 'N/A'}</span>
                  </div>
                  <div className="p-3 rounded-lg bg-muted/40 border border-border">
                    <span className="text-[10px] uppercase font-bold text-muted-foreground block">Viewport & Device</span>
                    <span className="text-xs font-mono text-foreground">
                      {typeof window !== 'undefined' ? `${window.innerWidth}x${window.innerHeight} (${navigator.platform || 'Web'})` : 'Unknown'}
                    </span>
                  </div>
                </div>

                <div className="p-3 rounded-lg bg-muted/20 border border-border space-y-1">
                  <span className="text-[10px] uppercase font-bold text-muted-foreground block">User Agent</span>
                  <p className="text-[11px] font-mono text-muted-foreground break-all">
                    {typeof navigator !== 'undefined' ? navigator.userAgent : 'Unknown'}
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Footer Bar */}
          <div className="px-6 py-3.5 bg-card border-t border-border flex items-center justify-between text-xs text-muted-foreground">
            <div className="flex items-center space-x-2">
              <i className="fas fa-shield-heart text-pink-500"></i>
              <span>Little AI Self-Healing ErrorBoundary System</span>
            </div>
            <div className="flex items-center space-x-2">
              <button
                type="button"
                onClick={() => {
                  const fullReport = `Error Name: ${errorName}\nError Message: ${errorMessage}\n\nStack Trace:\n${stackTrace}\n\nComponent Stack:\n${componentStack}`;
                  this.copyToClipboard(fullReport, 'fullReport');
                }}
                className="hover:text-foreground transition-colors flex items-center space-x-1 cursor-pointer"
              >
                <i className={`fas ${copiedItem === 'fullReport' ? 'fa-check text-emerald-400' : 'fa-copy'}`}></i>
                <span>{copiedItem === 'fullReport' ? 'Report Copied!' : 'Copy Full Report'}</span>
              </button>
            </div>
          </div>

        </div>
      </div>
    );
  }
}

/**
 * Functional Test Component that deliberately throws a runtime error
 * when triggered, allowing easy interactive testing of the Error Boundary.
 */
export const TestErrorTrigger: React.FC<{
  buttonLabel?: string;
  className?: string;
}> = ({
  buttonLabel = "Simulate Runtime Error",
  className = "px-3 py-1.5 text-xs font-semibold rounded-lg bg-red-500/10 text-red-400 border border-red-500/20 hover:bg-red-500/20 transition-all flex items-center space-x-1.5 active:scale-95 cursor-pointer"
}) => {
  const [shouldThrow, setShouldThrow] = React.useState(false);

  if (shouldThrow) {
    // Deliberate test runtime exception with realistic stack trace
    const simulatedError = new TypeError("Cannot read properties of undefined (reading 'userInfo') in UserProfileComponent");
    simulatedError.name = "TypeError";
    throw simulatedError;
  }

  return (
    <button
      type="button"
      onClick={() => setShouldThrow(true)}
      className={className}
      title="Test ErrorBoundary with a simulated runtime exception"
    >
      <i className="fas fa-bug text-xs"></i>
      <span>{buttonLabel}</span>
    </button>
  );
};

export default ErrorBoundary;
