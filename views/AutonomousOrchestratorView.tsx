import React, { useState, useEffect } from 'react';
import { AppView, OrchestratorActionType, OrchestratorWorkflow } from '../types';
import { orchestratorService } from '../services/orchestratorService';
import { ViewHeader } from '../components/ViewShell';

interface AutonomousOrchestratorViewProps {
  onViewChange: (view: AppView) => void;
  onPlaySound?: (type: 'click' | 'settings' | 'scroll' | 'outside') => void;
}

const EXAMPLE_GOALS = [
  'Draft an email, create a flowchart for it, and set a calendar event',
  'Research launch strategy with an agent, save key insights to memory, and schedule a social broadcast',
  'Generate a webhook handler code snippet, draw the architecture flowchart, and book a team code review'
];

function getActionMeta(action: OrchestratorActionType): { label: string; icon: string; viewLabel: string } {
  switch (action) {
    case 'draft_email':
      return { label: 'Gmail Draft', icon: 'fa-envelope-open-text', viewLabel: 'Open Workspace Gmail' };
    case 'create_flowchart':
      return { label: 'Flowchart Lab', icon: 'fa-sitemap', viewLabel: 'Open Flowchart Studio' };
    case 'schedule_calendar':
      return { label: 'Calendar Sync', icon: 'fa-calendar-check', viewLabel: 'Open Calendar Sync' };
    case 'schedule_social':
      return { label: 'Social Link', icon: 'fa-share-nodes', viewLabel: 'Open Social Hub' };
    case 'launch_agent':
      return { label: 'Agent Mission', icon: 'fa-robot', viewLabel: 'Open Agent Dashboard' };
    case 'generate_code':
      return { label: 'Code Studio', icon: 'fa-code', viewLabel: 'Open Code Master' };
    case 'save_memory':
      return { label: 'Memory Vault', icon: 'fa-brain', viewLabel: 'Open Archive' };
  }
}

export const AutonomousOrchestratorView: React.FC<AutonomousOrchestratorViewProps> = ({
  onViewChange,
  onPlaySound
}) => {
  const [goalInput, setGoalInput] = useState('');
  const [workflows, setWorkflows] = useState<OrchestratorWorkflow[]>(() => orchestratorService.getWorkflows());
  const [isPlanning, setIsPlanning] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    const unsub = orchestratorService.subscribe((next) => {
      setWorkflows(next);
    });
    return () => unsub();
  }, []);

  const handlePlanAndQueue = async (goalText?: string) => {
    const targetGoal = (goalText ?? goalInput).trim();
    if (!targetGoal || isPlanning) return;

    onPlaySound?.('click');
    setIsPlanning(true);
    setErrorMsg(null);
    try {
      await orchestratorService.planAndEnqueueWorkflow(targetGoal, true);
      if (!goalText) setGoalInput('');
    } catch (err: any) {
      setErrorMsg(err?.message || 'Could not queue autonomous workflow.');
    } finally {
      setIsPlanning(false);
    }
  };

  const totalCompletedSteps = workflows.reduce(
    (sum, wf) => sum + wf.steps.filter(s => s.status === 'completed').length,
    0
  );
  const totalQueuedOrRunning = workflows.reduce(
    (sum, wf) => sum + wf.steps.filter(s => s.status === 'queued' || s.status === 'running').length,
    0
  );
  const isLive = workflows.some(wf => wf.status === 'running' || wf.status === 'queued');

  return (
    <div className="view-container flex flex-col h-full w-full min-w-0 text-white overflow-y-auto custom-scrollbar p-4 sm:p-6 lg:p-8 animate-in fade-in duration-300">
      <div className="max-w-5xl mx-auto w-full space-y-6 pb-20">
        <ViewHeader
          icon="fa-diagram-successor"
          title="Autonomous Orchestrator"
          subtitle="Multi-step Gemini reasoning pipeline linking Email Drafts, Flowcharts, Calendar Events, Code, and Agents. Steps run live, one after another."
          badge="v3.2"
          actions={
            <>
              {isLive && (
                <span className="px-2.5 py-1.5 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs font-bold flex items-center gap-1.5 whitespace-nowrap">
                  <span className="relative flex h-2 w-2">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-400"></span>
                  </span>
                  Live
                </span>
              )}
              <button
                type="button"
                onClick={() => {
                  onPlaySound?.('click');
                  orchestratorService.clearCompleted();
                }}
                className="px-3.5 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-slate-200 whitespace-nowrap cursor-pointer"
              >
                Clear Completed
              </button>
              <button
                type="button"
                onClick={() => {
                  onPlaySound?.('click');
                  onViewChange(AppView.CHAT);
                }}
                className="px-3.5 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-slate-200 whitespace-nowrap cursor-pointer"
              >
                <i className="fas fa-arrow-left mr-1.5 text-[11px]"></i>
                Back to Chat
              </button>
            </>
          }
        />

        {/* Metrics Strip */}
        <div className="grid grid-cols-3 gap-2 sm:gap-3">
          <div className="p-2.5 sm:p-3.5 rounded-xl glass-panel border border-white/10 min-w-0">
            <div className="text-[9px] sm:text-[10px] font-semibold uppercase tracking-wider text-slate-400 leading-tight">Queued Workflows</div>
            <div className="text-lg sm:text-xl font-bold tabular-nums text-white mt-0.5">{workflows.length}</div>
          </div>
          <div className="p-2.5 sm:p-3.5 rounded-xl glass-panel border border-white/10 min-w-0">
            <div className="text-[9px] sm:text-[10px] font-semibold uppercase tracking-wider text-slate-400 leading-tight">Active Steps</div>
            <div className="text-lg sm:text-xl font-bold tabular-nums text-amber-300 mt-0.5">{totalQueuedOrRunning}</div>
          </div>
          <div className="p-2.5 sm:p-3.5 rounded-xl glass-panel border border-white/10 min-w-0">
            <div className="text-[9px] sm:text-[10px] font-semibold uppercase tracking-wider text-slate-400 leading-tight">Steps Completed</div>
            <div className="text-lg sm:text-xl font-bold tabular-nums text-emerald-400 mt-0.5">{totalCompletedSteps}</div>
          </div>
        </div>

        {/* Workflow Composer */}
        <div className="p-5 rounded-2xl glass-panel border border-white/10 space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-violet-300">
              Compose Linked Multi-Feature Sequence
            </span>
            <span className="text-[11px] text-slate-400">Sequential Queue Execution</span>
          </div>

          <textarea
            value={goalInput}
            onChange={(e) => setGoalInput(e.target.value)}
            placeholder="Describe a multi-step sequence, e.g. 'Draft an email to the product team, create a flowchart for it, and set a calendar event for tomorrow'..."
            className="w-full min-h-[88px] rounded-xl bg-black/40 border border-white/10 focus:border-violet-500/60 p-3.5 text-sm text-white placeholder-slate-500 focus:outline-none resize-none"
          />

          {errorMsg && (
            <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-300">
              {errorMsg}
            </div>
          )}

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2 flex-wrap">
              {EXAMPLE_GOALS.map((ex, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => setGoalInput(ex)}
                  className="px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-[11px] text-slate-300 text-left truncate max-w-[calc(100vw-4.5rem)] sm:max-w-[260px] cursor-pointer"
                  title={ex}
                >
                  {ex}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => handlePlanAndQueue()}
              disabled={isPlanning || !goalInput.trim()}
              className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 hover:from-violet-500 hover:to-fuchsia-500 disabled:opacity-50 text-white text-xs font-bold shadow-lg flex items-center justify-center space-x-2 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <i className={`fas ${isPlanning ? 'fa-circle-notch fa-spin' : 'fa-play'} text-xs`}></i>
              <span>{isPlanning ? 'Decomposing Steps...' : 'Plan & Run Workflow'}</span>
            </button>
          </div>
        </div>

        {/* Execution Queue */}
        <div className="space-y-4">
          <h2 className="text-sm font-bold uppercase tracking-wider text-slate-300">
            Execution Queue ({workflows.length})
          </h2>

          {workflows.length === 0 ? (
            <div className="p-10 rounded-2xl glass-panel border border-white/10 text-center space-y-3">
              <div className="w-12 h-12 rounded-xl bg-violet-500/15 border border-violet-500/30 text-violet-300 flex items-center justify-center mx-auto">
                <i className="fas fa-layer-group text-lg"></i>
              </div>
              <h3 className="text-sm font-bold text-white">Execution Queue Is Empty</h3>
              <p className="text-xs text-gray-400 max-w-md mx-auto">
                Enter any compound goal above—or try the quick preset—to decompose it into sequential automated steps across Little AI’s studios.
              </p>
              <button
                type="button"
                onClick={() => handlePlanAndQueue(EXAMPLE_GOALS[0])}
                disabled={isPlanning}
                className="px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-bold cursor-pointer"
              >
                Run Sample: Email + Flowchart + Calendar
              </button>
            </div>
          ) : (
            workflows.map((wf) => (
              <div
                key={wf.id}
                className="p-5 rounded-2xl glass-panel border border-white/10 space-y-4"
              >
                {/* Workflow Header */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-white/10">
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center space-x-2 flex-wrap gap-y-1">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                        wf.status === 'completed'
                          ? 'bg-emerald-500/20 text-emerald-300'
                          : wf.status === 'running'
                          ? 'bg-sky-500/20 text-sky-300'
                          : wf.status === 'failed'
                          ? 'bg-rose-500/20 text-rose-300'
                          : wf.status === 'paused'
                          ? 'bg-amber-500/20 text-amber-300'
                          : 'bg-slate-500/20 text-slate-300'
                      }`}>
                        {wf.status}
                      </span>
                      <span className="text-[11px] font-mono tabular-nums text-slate-400">
                        {new Date(wf.createdAt).toLocaleTimeString()} • {wf.steps.length} linked steps
                      </span>
                    </div>
                    <h3 className="text-sm sm:text-base font-bold text-white break-words">{wf.goal}</h3>
                    <p className="text-xs text-gray-400">{wf.summary}</p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {(wf.status === 'running' || wf.status === 'queued') && (
                      <button
                        type="button"
                        onClick={() => orchestratorService.pauseWorkflow(wf.id)}
                        className="px-3 py-1.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 text-amber-300 text-xs font-semibold whitespace-nowrap cursor-pointer"
                      >
                        <i className="fas fa-pause mr-1"></i>
                        Pause
                      </button>
                    )}
                    {(wf.status === 'paused' || wf.status === 'failed') && (
                      <button
                        type="button"
                        onClick={() => orchestratorService.resumeWorkflow(wf.id)}
                        className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold whitespace-nowrap cursor-pointer"
                      >
                        <i className="fas fa-play mr-1"></i>
                        Resume Queue
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => orchestratorService.removeWorkflow(wf.id)}
                      className="px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-rose-500/20 border border-white/10 text-slate-400 hover:text-rose-300 text-xs cursor-pointer"
                      title="Delete Workflow"
                    >
                      <i className="fas fa-trash"></i>
                    </button>
                  </div>
                </div>

                {/* Linked Sequential Steps */}
                <div className="space-y-2.5">
                  {wf.steps.map((step) => {
                    const meta = getActionMeta(step.actionType);
                    return (
                      <div
                        key={step.id}
                        className={`p-3.5 rounded-xl border transition-all ${
                          step.status === 'running'
                            ? 'bg-sky-500/10 border-sky-400/40'
                            : step.status === 'completed'
                            ? 'bg-emerald-500/5 border-emerald-500/25'
                            : step.status === 'failed'
                            ? 'bg-rose-500/10 border-rose-500/35'
                            : 'bg-white/[0.02] border-white/10'
                        }`}
                      >
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                          <div className="flex items-start space-x-3 min-w-0">
                            <div className={`w-7 h-7 rounded-lg flex items-center justify-center text-xs font-bold shrink-0 mt-0.5 ${
                              step.status === 'completed'
                                ? 'bg-emerald-500/20 text-emerald-300'
                                : step.status === 'running'
                                ? 'bg-sky-500/20 text-sky-300'
                                : step.status === 'failed'
                                ? 'bg-rose-500/20 text-rose-300'
                                : 'bg-white/10 text-slate-300'
                            }`}>
                              {step.status === 'running' ? (
                                <i className="fas fa-circle-notch fa-spin"></i>
                              ) : step.status === 'completed' ? (
                                <i className="fas fa-check"></i>
                              ) : step.status === 'failed' ? (
                                <i className="fas fa-exclamation"></i>
                              ) : (
                                <span className="tabular-nums">{step.order}</span>
                              )}
                            </div>

                            <div className="min-w-0 flex-1">
                              <div className="flex items-center space-x-2 flex-wrap">
                                <span className="text-xs sm:text-sm font-bold text-white">{step.title}</span>
                                <span className="px-2 py-0.5 rounded bg-white/5 border border-white/10 text-[10px] font-medium text-slate-300">
                                  <i className={`fas ${meta.icon} mr-1 text-violet-300`}></i>
                                  {meta.label}
                                </span>
                              </div>
                              <p className="text-xs text-gray-400 mt-0.5">{step.description}</p>
                              {step.outputSummary && (
                                <p className="text-xs text-emerald-300 mt-1.5 font-medium">
                                  {step.outputSummary}
                                </p>
                              )}
                              {step.error && (
                                <p className="text-xs text-rose-300 mt-1.5 font-mono">Error: {step.error}</p>
                              )}
                            </div>
                          </div>

                          <div className="flex items-center space-x-2 shrink-0 pl-10 sm:pl-0">
                            {step.status === 'failed' && (
                              <button
                                type="button"
                                onClick={() => orchestratorService.retryStep(wf.id, step.id)}
                                className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold whitespace-nowrap cursor-pointer"
                              >
                                Retry Step
                              </button>
                            )}
                            {step.status === 'completed' && (
                              <button
                                type="button"
                                onClick={() => {
                                  onPlaySound?.('click');
                                  onViewChange(step.targetView);
                                }}
                                className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 text-xs font-semibold text-white whitespace-nowrap cursor-pointer"
                              >
                                <span>{meta.viewLabel}</span>
                                <i className="fas fa-arrow-up-right-from-square ml-1.5 text-[10px]"></i>
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};

export default AutonomousOrchestratorView;
