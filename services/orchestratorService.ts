/**
 * Autonomous Orchestrator Service
 * Plans multi-step cross-module workflows using Gemini reasoning, manages a persistent
 * sequential execution queue, threads previous step outputs forward, and writes real
 * artifacts into Workspace Gmail Drafts, Flowchart Studio, Calendar Sync, Social Link,
 * Agent Mission Control, Code Studio, and Memory Vault.
 */

import {
  AppView,
  OrchestratorActionType,
  OrchestratorStep,
  OrchestratorWorkflow
} from '../types';
import { generateFlowchart, generateCodeWithGemini, chatWithGemini } from './geminiService';
import { triggerNewAgentMission, scheduleNewSocialPost } from './agentService';
import { createCalendarEvent, CalendarEvent } from './googleWorkspaceService';
import { memoryVault } from './memoryService';
import { appStateBridge } from './appStateBridge';

const ORCHESTRATOR_QUEUE_KEY = 'little_ai_orchestrator_queue_v1';
export const ORCHESTRATED_EMAIL_DRAFT_KEY = 'my_ai_orchestrated_email_draft_v1';
export const ORCHESTRATED_FLOWCHART_KEY = 'my_ai_orchestrated_flowchart_v1';
export const ORCHESTRATED_CODE_KEY = 'my_ai_orchestrated_code_v1';
const STORAGE_CALENDAR_KEY = 'my_ai_calendar_events_v3_2';

function mapActionToView(actionType: OrchestratorActionType): AppView {
  switch (actionType) {
    case 'draft_email':
      return AppView.GMAIL;
    case 'create_flowchart':
      return AppView.FLOWCHART;
    case 'schedule_calendar':
      return AppView.CALENDAR_SYNC;
    case 'schedule_social':
      return AppView.SOCIAL_LINK;
    case 'launch_agent':
      return AppView.AGENTIC_DASHBOARD;
    case 'generate_code':
      return AppView.CODE;
    case 'save_memory':
      return AppView.HISTORY;
  }
}

class OrchestratorQueueManager {
  private workflows: OrchestratorWorkflow[] = [];
  private listeners = new Set<(workflows: OrchestratorWorkflow[]) => void>();
  private isProcessing = false;

  constructor() {
    this.loadFromStorage();
  }

  private loadFromStorage() {
    if (typeof window === 'undefined') return;
    try {
      const saved = localStorage.getItem(ORCHESTRATOR_QUEUE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          // A queue left mid-run by a refresh or closed app resumes
          // instead of stalling on a stale 'running' step.
          this.workflows = parsed.map((w: OrchestratorWorkflow) => ({
            ...w,
            status: w.status === 'running' ? 'queued' : w.status,
            steps: (w.steps || []).map((s: OrchestratorStep) =>
              s.status === 'running' ? { ...s, status: 'queued' } : s
            )
          }));
        }
      }
    } catch (e) {
      console.warn('[Orchestrator] Failed to load queue:', e);
    }
    this.syncBridgeStats();
  }

  private saveToStorage() {
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem(ORCHESTRATOR_QUEUE_KEY, JSON.stringify(this.workflows.slice(0, 25)));
      } catch (e) {
        console.warn('[Orchestrator] Failed to persist queue:', e);
      }
    }
    this.syncBridgeStats();
  }

  private syncBridgeStats() {
    const active = this.workflows.find(w => w.status === 'running' || w.status === 'queued');
    const queuedSteps = this.workflows.reduce(
      (sum, w) => sum + w.steps.filter(s => s.status === 'queued' || s.status === 'running').length,
      0
    );
    appStateBridge.updateSnapshot({
      orchestrator: {
        totalWorkflows: this.workflows.length,
        activeWorkflowGoal: active?.goal,
        queuedSteps
      }
    });
  }

  private notify() {
    const snap = this.getWorkflows();
    this.listeners.forEach(fn => {
      try {
        fn(snap);
      } catch {}
    });
  }

  public getWorkflows(): OrchestratorWorkflow[] {
    return this.workflows.map(w => ({ ...w, steps: w.steps.map(s => ({ ...s })) }));
  }

  public subscribe(listener: (workflows: OrchestratorWorkflow[]) => void): () => void {
    this.listeners.add(listener);
    listener(this.getWorkflows());
    // Real-time resume: if a workflow was queued or running when the
    // app closed, keep executing it live as soon as anyone listens.
    if (!this.isProcessing && this.workflows.some(w => w.status === 'queued' || w.status === 'running')) {
      void this.processQueue();
    }
    return () => {
      this.listeners.delete(listener);
    };
  }

  public async planAndEnqueueWorkflow(goal: string, autoStart: boolean = true): Promise<OrchestratorWorkflow> {
    const cleanGoal = goal.trim();
    if (!cleanGoal) {
      throw new Error('Workflow goal cannot be empty.');
    }

    let planData: {
      summary?: string;
      steps: Array<{
        title: string;
        actionType: OrchestratorActionType;
        description: string;
        payload?: Record<string, any>;
      }>;
    } | null = null;

    try {
      const res = await fetch('/api/orchestrator/plan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ goal: cleanGoal })
      });
      if (res.ok) {
        planData = await res.json();
      }
    } catch (e) {
      console.warn('[Orchestrator] Server planner unreachable, using local analyzer:', e);
    }

    // Live Gemini planning: the /api planner only runs on the Node
    // backend, so on static hosting plan with the live chat model
    // (with its automatic 503/429 retry) before the keyword plan.
    if (!planData) {
      try {
        const planReply = await chatWithGemini(
          `Decompose this goal into 2 to 5 sequential steps for Little AI's autonomous orchestrator. Reply ONLY with a JSON object, no other text: {"summary": "one short sentence", "steps": [{"title": "step title", "actionType": "one of draft_email, create_flowchart, schedule_calendar, schedule_social, launch_agent, generate_code, save_memory", "description": "what this step does", "payload": {}}]}. Goal: ${cleanGoal}`,
          [],
          'fast',
          null,
          false,
          'en',
          []
        );
        planData = parsePlanJson(planReply.text);
      } catch {
        // Fall through to the local keyword plan below.
      }
    }

    const fallbackSteps = buildLocalFallbackPlan(cleanGoal);
    const chosenSteps =
      planData && Array.isArray(planData.steps) && planData.steps.length > 0
        ? planData.steps
        : fallbackSteps;

    const wfId = `wf_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const now = new Date().toISOString();

    const workflow: OrchestratorWorkflow = {
      id: wfId,
      goal: cleanGoal,
      summary: planData?.summary || `Linked ${chosenSteps.length}-step autonomous execution pipeline`,
      status: 'queued',
      createdAt: now,
      updatedAt: now,
      steps: chosenSteps.map((raw, idx) => {
        const actionType: OrchestratorActionType = isValidActionType(raw.actionType)
          ? raw.actionType
          : 'launch_agent';
        return {
          id: `${wfId}_step_${idx + 1}`,
          order: idx + 1,
          title: raw.title || `Step ${idx + 1}`,
          actionType,
          targetView: mapActionToView(actionType),
          description: raw.description || raw.title || 'Execute autonomous task',
          payload: raw.payload || {},
          status: 'queued'
        };
      })
    };

    this.workflows = [workflow, ...this.workflows];
    this.saveToStorage();
    this.notify();

    if (autoStart) {
      void this.processQueue();
    }

    return workflow;
  }

  public pauseWorkflow(workflowId: string) {
    this.workflows = this.workflows.map(wf => {
      if (wf.id !== workflowId) return wf;
      return {
        ...wf,
        status: 'paused',
        updatedAt: new Date().toISOString(),
        steps: wf.steps.map(s => (s.status === 'queued' ? { ...s, status: 'paused' } : s))
      };
    });
    this.saveToStorage();
    this.notify();
  }

  public resumeWorkflow(workflowId: string) {
    this.workflows = this.workflows.map(wf => {
      if (wf.id !== workflowId) return wf;
      return {
        ...wf,
        status: 'queued',
        updatedAt: new Date().toISOString(),
        steps: wf.steps.map(s => (s.status === 'paused' || s.status === 'failed' ? { ...s, status: 'queued', error: undefined } : s))
      };
    });
    this.saveToStorage();
    this.notify();
    void this.processQueue();
  }

  public retryStep(workflowId: string, stepId: string) {
    this.workflows = this.workflows.map(wf => {
      if (wf.id !== workflowId) return wf;
      return {
        ...wf,
        status: 'queued',
        updatedAt: new Date().toISOString(),
        steps: wf.steps.map(s => (s.id === stepId ? { ...s, status: 'queued', error: undefined } : s))
      };
    });
    this.saveToStorage();
    this.notify();
    void this.processQueue();
  }

  public removeWorkflow(workflowId: string) {
    this.workflows = this.workflows.filter(wf => wf.id !== workflowId);
    this.saveToStorage();
    this.notify();
  }

  public clearCompleted() {
    this.workflows = this.workflows.filter(wf => wf.status !== 'completed');
    this.saveToStorage();
    this.notify();
  }

  public async processQueue() {
    if (this.isProcessing) return;
    this.isProcessing = true;

    try {
      while (true) {
        const nextWorkflow = this.workflows.find(wf => wf.status === 'queued' || wf.status === 'running');
        if (!nextWorkflow) break;

        // Re-check paused mid-loop
        if (nextWorkflow.status === 'paused') break;

        const nextStep = nextWorkflow.steps.find(s => s.status === 'queued');
        if (!nextStep) {
          const anyFailed = nextWorkflow.steps.some(s => s.status === 'failed');
          const anyPaused = nextWorkflow.steps.some(s => s.status === 'paused');
          this.updateWorkflowStatus(
            nextWorkflow.id,
            anyFailed ? 'failed' : anyPaused ? 'paused' : 'completed'
          );
          continue;
        }

        this.updateWorkflowStatus(nextWorkflow.id, 'running');
        this.updateStep(nextWorkflow.id, nextStep.id, {
          status: 'running',
          startedAt: new Date().toISOString(),
          error: undefined
        });

        const previousOutputs = nextWorkflow.steps
          .filter(s => s.order < nextStep.order && s.status === 'completed')
          .map(s => `[${s.title}]: ${s.outputSummary || ''}`)
          .join('\n');

        try {
          const result = await this.executeStep(nextStep, nextWorkflow.goal, previousOutputs);
          this.updateStep(nextWorkflow.id, nextStep.id, {
            status: 'completed',
            outputSummary: result.summary,
            outputData: result.data,
            completedAt: new Date().toISOString()
          });
        } catch (err: any) {
          this.updateStep(nextWorkflow.id, nextStep.id, {
            status: 'failed',
            error: err?.message || 'Step execution failed'
          });
          this.updateWorkflowStatus(nextWorkflow.id, 'failed');
          break;
        }

        // Brief yield between steps for smooth UI progression
        await new Promise(r => setTimeout(r, 350));
      }
    } finally {
      this.isProcessing = false;
    }
  }

  private updateWorkflowStatus(workflowId: string, status: OrchestratorWorkflow['status']) {
    this.workflows = this.workflows.map(wf =>
      wf.id === workflowId ? { ...wf, status, updatedAt: new Date().toISOString() } : wf
    );
    this.saveToStorage();
    this.notify();
  }

  private updateStep(workflowId: string, stepId: string, patch: Partial<OrchestratorStep>) {
    this.workflows = this.workflows.map(wf => {
      if (wf.id !== workflowId) return wf;
      return {
        ...wf,
        updatedAt: new Date().toISOString(),
        steps: wf.steps.map(s => (s.id === stepId ? { ...s, ...patch } : s))
      };
    });
    this.saveToStorage();
    this.notify();
  }

  private async executeStep(
    step: OrchestratorStep,
    workflowGoal: string,
    previousOutputs: string
  ): Promise<{ summary: string; data: any }> {
    const payload = step.payload || {};

    switch (step.actionType) {
      case 'draft_email': {
        const to = String(payload.to || 'team@workspace.local');
        const subject = String(payload.subject || step.title || `Re: ${workflowGoal.slice(0, 48)}`);
        let body = String(payload.body || '');
        if (!body || body.length < 30) {
          body = `Hi ${to.split('@')[0] || 'Team'},\n\nFollowing up regarding: ${workflowGoal}.\n\n${step.description}\n${previousOutputs ? `\nContext:\n${previousOutputs}\n` : ''}\nBest regards,\nWorkspace Assistant`;
        }
        const draftObj = { to, subject, body, createdAt: new Date().toISOString(), goal: workflowGoal };
        if (typeof window !== 'undefined') {
          localStorage.setItem(ORCHESTRATED_EMAIL_DRAFT_KEY, JSON.stringify(draftObj));
        }
        return {
          summary: `Drafted email "${subject}" for ${to} — synced to Workspace Gmail Compose.`,
          data: draftObj
        };
      }

      case 'create_flowchart': {
        const promptText = String(
          payload.prompt ||
            `${step.description || step.title}. Workflow goal: ${workflowGoal}. ${previousOutputs ? `Upstream context: ${previousOutputs}` : ''}`
        );
        let flowData: any = null;
        try {
          flowData = await generateFlowchart(promptText);
        } catch {
          flowData = {
            nodes: [
              { id: 'n1', label: 'Start: ' + workflowGoal.slice(0, 28), type: 'start' },
              { id: 'n2', label: step.title.slice(0, 32), type: 'process' },
              { id: 'n3', label: 'Review & Validate Output', type: 'decision' },
              { id: 'n4', label: 'Complete Workflow', type: 'end' }
            ],
            edges: [
              { from: 'n1', to: 'n2' },
              { from: 'n2', to: 'n3', label: 'ready' },
              { from: 'n3', to: 'n4', label: 'approved' }
            ]
          };
        }
        const storedFlow = {
          prompt: promptText,
          flowData,
          createdAt: new Date().toISOString()
        };
        if (typeof window !== 'undefined') {
          localStorage.setItem(ORCHESTRATED_FLOWCHART_KEY, JSON.stringify(storedFlow));
        }
        const nodeCount = Array.isArray(flowData?.nodes) ? flowData.nodes.length : 0;
        return {
          summary: `Generated ${nodeCount}-node flowchart architecture — ready in Flowchart Studio.`,
          data: storedFlow
        };
      }

      case 'schedule_calendar': {
        const summary = String(payload.summary || step.title || `Review: ${workflowGoal.slice(0, 40)}`);
        const description = String(
          payload.description || `${step.description}${previousOutputs ? `\n\nLinked Context:\n${previousOutputs}` : ''}`
        );
        const offsetHours = typeof payload.offsetHours === 'number' ? payload.offsetHours : 3;
        const durationMin = typeof payload.durationMinutes === 'number' ? payload.durationMinutes : 45;
        const startDt = new Date(Date.now() + offsetHours * 3600000);
        const endDt = new Date(startDt.getTime() + durationMin * 60000);

        let created: CalendarEvent | null = null;
        try {
          created = await createCalendarEvent(
            'default_user',
            summary,
            description,
            startDt.toISOString(),
            endDt.toISOString(),
            String(payload.location || 'Google Meet (Virtual)'),
            true
          );
        } catch {}

        const eventObj: CalendarEvent = created || {
          id: `cal_orch_${Date.now()}`,
          summary,
          description,
          location: String(payload.location || 'Google Meet (Virtual)'),
          start: { dateTime: startDt.toISOString() },
          end: { dateTime: endDt.toISOString() },
          meetLink: 'https://meet.google.com/new',
          htmlLink: 'https://calendar.google.com'
        };

        if (typeof window !== 'undefined') {
          try {
            const raw = localStorage.getItem(STORAGE_CALENDAR_KEY);
            const existing: CalendarEvent[] = raw ? JSON.parse(raw) : [];
            const updated = [eventObj, ...existing.filter(e => e.id !== eventObj.id)];
            localStorage.setItem(STORAGE_CALENDAR_KEY, JSON.stringify(updated));
          } catch {}
        }

        return {
          summary: `Scheduled "${eventObj.summary}" for ${startDt.toLocaleString([], {
            month: 'short',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
          })} in Calendar Sync.`,
          data: eventObj
        };
      }

      case 'schedule_social': {
        const platform = ['whatsapp', 'instagram', 'both'].includes(payload.platform)
          ? payload.platform
          : 'both';
        const caption = String(payload.caption || `${step.description} — ${workflowGoal}`).trim();
        const post = scheduleNewSocialPost({
          platform: platform as any,
          caption,
          mediaType: 'text',
          scheduledTime: new Date(Date.now() + 3600000).toISOString(),
          status: 'scheduled',
          autoAiEnhanced: true
        });
        return {
          summary: `Scheduled ${platform.toUpperCase()} broadcast post "${post.caption.slice(0, 60)}" in Social Link.`,
          data: post
        };
      }

      case 'launch_agent': {
        const missionTitle = String(payload.title || step.title).trim();
        const missionType = String(payload.type || 'general') as any;
        const created = triggerNewAgentMission(
          missionTitle,
          missionType,
          step.description || `Executing step from goal: ${workflowGoal}`
        );
        return {
          summary: `Dispatched background agent mission "${created.title}" to Agentic Dashboard.`,
          data: created
        };
      }

      case 'generate_code': {
        const prompt = String(payload.prompt || `${step.description}\nContext:\n${previousOutputs}`);
        const codeText = await generateCodeWithGemini(prompt);
        const codeRecord = { prompt, code: codeText, createdAt: new Date().toISOString() };
        if (typeof window !== 'undefined') {
          localStorage.setItem(ORCHESTRATED_CODE_KEY, JSON.stringify(codeRecord));
        }
        return {
          summary: `Synthesized implementation code (${codeText.length} chars) — stored for Code Studio.`,
          data: codeRecord
        };
      }

      case 'save_memory': {
        const fact = String(payload.fact || `${workflowGoal}: ${previousOutputs || step.description}`).trim();
        memoryVault.addMemory(fact);
        return {
          summary: `Committed workflow milestone to Memory Vault.`,
          data: { fact }
        };
      }
    }
  }
}

function parsePlanJson(text: string): {
  summary?: string;
  steps: Array<{
    title: string;
    actionType: OrchestratorActionType;
    description: string;
    payload?: Record<string, any>;
  }>;
} | null {
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start < 0 || end <= start) return null;
  try {
    const parsed = JSON.parse(text.slice(start, end + 1));
    if (!parsed || !Array.isArray(parsed.steps) || parsed.steps.length === 0) return null;
    const steps = parsed.steps.filter(
      (s: any) => s && typeof s.title === 'string' && isValidActionType(s.actionType)
    );
    if (steps.length === 0) return null;
    return {
      summary: typeof parsed.summary === 'string' ? parsed.summary : undefined,
      steps
    };
  } catch {
    return null;
  }
}

function isValidActionType(val: any): val is OrchestratorActionType {
  return [
    'draft_email',
    'create_flowchart',
    'schedule_calendar',
    'schedule_social',
    'launch_agent',
    'generate_code',
    'save_memory'
  ].includes(String(val));
}

function buildLocalFallbackPlan(goal: string) {
  const lower = goal.toLowerCase();
  const steps: Array<{
    title: string;
    actionType: OrchestratorActionType;
    description: string;
    payload: Record<string, any>;
  }> = [];

  if (/email|mail|gmail|reply|draft|letter/i.test(lower)) {
    steps.push({
      title: 'Draft Email Message',
      actionType: 'draft_email',
      description: `Compose structured email draft covering: ${goal}`,
      payload: {
        to: 'team@company.com',
        subject: `Action Plan: ${goal.slice(0, 45)}`
      }
    });
  }
  if (/flow\s*chart|diagram|chart|pipeline|map/i.test(lower)) {
    steps.push({
      title: 'Generate Process Flowchart',
      actionType: 'create_flowchart',
      description: `Design visual workflow flowchart linked to: ${goal}`,
      payload: { prompt: goal }
    });
  }
  if (/calendar|event|meeting|schedule|reminder/i.test(lower)) {
    steps.push({
      title: 'Set Calendar Event',
      actionType: 'schedule_calendar',
      description: `Schedule review/execution calendar event for: ${goal}`,
      payload: { summary: `Sync: ${goal.slice(0, 42)}`, offsetHours: 4, durationMinutes: 45 }
    });
  }
  if (/whatsapp|instagram|social|post/i.test(lower)) {
    steps.push({
      title: 'Schedule Social Broadcast',
      actionType: 'schedule_social',
      description: `Prepare social announcement post for: ${goal}`,
      payload: { platform: 'both', caption: goal }
    });
  }
  if (/code|script|api|app|component/i.test(lower)) {
    steps.push({
      title: 'Generate Technical Code',
      actionType: 'generate_code',
      description: `Generate implementation snippet for: ${goal}`,
      payload: { prompt: goal }
    });
  }

  if (steps.length === 0) {
    steps.push(
      {
        title: 'Analyze Goal & Dispatch Agent Worker',
        actionType: 'launch_agent',
        description: `Initiate autonomous research & execution mission for: ${goal}`,
        payload: { title: goal.slice(0, 48), type: 'general' }
      },
      {
        title: 'Build Visual Execution Flowchart',
        actionType: 'create_flowchart',
        description: `Map step-by-step execution plan for: ${goal}`,
        payload: { prompt: goal }
      },
      {
        title: 'Schedule Follow-Up Checkpoint',
        actionType: 'schedule_calendar',
        description: `Book calendar review for completed workflow deliverables`,
        payload: { summary: `Review: ${goal.slice(0, 40)}`, offsetHours: 4, durationMinutes: 30 }
      }
    );
  }

  return steps;
}

export const orchestratorService = new OrchestratorQueueManager();
