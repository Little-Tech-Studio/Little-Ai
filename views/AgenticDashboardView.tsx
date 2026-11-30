import React, { useState, useEffect, useMemo } from 'react';
import * as d3 from 'd3';
import { AgentTask, AppView, ChatSession, DailyProductivityPoint, SentimentPoint } from '../types';
import { 
  subscribeToAgentTasks, 
  subscribeToProductivityReport,
  triggerNewAgentMission, 
  pauseOrResumeTask,
  completeAgentTask,
  deleteTask 
} from '../services/agentService';
import { analyzeSessionSentimentHistory, summarizeSentimentTrend } from '../services/sentimentService';
import {
  ResponsiveContainer,
  ComposedChart,
  AreaChart,
  Bar,
  Line,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Cell
} from 'recharts';

interface AgenticDashboardViewProps {
  onViewChange: (view: AppView) => void;
  onPlaySound?: (type: 'click' | 'settings' | 'scroll' | 'outside') => void;
  sessions?: ChatSession[];
}

export const AgenticDashboardView: React.FC<AgenticDashboardViewProps> = ({
  onViewChange,
  onPlaySound,
  sessions = []
}) => {
  const [tasks, setTasks] = useState<AgentTask[]>([]);
  const [weeklyStats, setWeeklyStats] = useState<DailyProductivityPoint[]>([]);
  const [chartMode, setChartMode] = useState<'rate' | 'volume'>('rate');
  const [filter, setFilter] = useState<'all' | 'running' | 'completed' | 'queued'>('all');
  const [selectedTask, setSelectedTask] = useState<AgentTask | null>(null);
  const [hoveredSentiment, setHoveredSentiment] = useState<SentimentPoint | null>(null);
  const [customMissionTitle, setCustomMissionTitle] = useState('');
  const [customMissionType, setCustomMissionType] = useState<AgentTask['type']>('web_search');
  const [showLaunchModal, setShowLaunchModal] = useState(false);

  const effectiveSessions = useMemo<ChatSession[]>(() => {
    if (sessions && sessions.length > 0) return sessions;
    if (typeof window === 'undefined') return [];
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key && key.startsWith('little_ai_sessions_')) {
          const parsed = JSON.parse(localStorage.getItem(key) || '[]');
          if (Array.isArray(parsed) && parsed.length > 0) return parsed;
        }
      }
    } catch {}
    return [];
  }, [sessions]);

  const sentimentPoints = useMemo(
    () => analyzeSessionSentimentHistory(effectiveSessions),
    [effectiveSessions]
  );

  const sentimentSummary = useMemo(
    () => summarizeSentimentTrend(sentimentPoints),
    [sentimentPoints]
  );

  const d3Sparkline = useMemo(() => {
    const width = 760;
    const height = 148;
    const padX = 18;
    const padY = 16;

    if (sentimentPoints.length === 0) {
      return { width, height, linePath: '', areaPath: '', coords: [] as Array<{ x: number; y: number; point: SentimentPoint }>, midY: height / 2 };
    }

    const xMaxIndex = Math.max(1, sentimentPoints.length - 1);
    const xScale = d3.scaleLinear().domain([0, xMaxIndex]).range([padX, width - padX]);
    const yScale = d3.scaleLinear().domain([0, 100]).range([height - padY, padY]);

    const lineGen = d3
      .line<SentimentPoint>()
      .x((_d, i) => (sentimentPoints.length === 1 ? width / 2 : xScale(i)))
      .y((d) => yScale(d.positivity))
      .curve(d3.curveMonotoneX);

    const areaGen = d3
      .area<SentimentPoint>()
      .x((_d, i) => (sentimentPoints.length === 1 ? width / 2 : xScale(i)))
      .y0(height - padY)
      .y1((d) => yScale(d.positivity))
      .curve(d3.curveMonotoneX);

    const coords = sentimentPoints.map((point, i) => ({
      x: sentimentPoints.length === 1 ? width / 2 : xScale(i),
      y: yScale(point.positivity),
      point,
    }));

    return {
      width,
      height,
      linePath: lineGen(sentimentPoints) || '',
      areaPath: areaGen(sentimentPoints) || '',
      coords,
      midY: yScale(50),
    };
  }, [sentimentPoints]);

  useEffect(() => {
    const unsubscribe = subscribeToAgentTasks((updated) => {
      setTasks(updated);
      setSelectedTask(prev => {
        if (!prev) return null;
        return updated.find(t => t.id === prev.id) || prev;
      });
    });
    const unsubscribeStats = subscribeToProductivityReport((report) => {
      setWeeklyStats(report);
    });
    return () => {
      unsubscribe();
      unsubscribeStats();
    };
  }, []);

  const productivitySummary = useMemo(() => {
    if (weeklyStats.length === 0) {
      return { avgRate: 0, totalCompleted: 0, todayRate: 0, peakDay: 'N/A', peakRate: 0, deltaFromYesterday: 0 };
    }
    const totalCompleted = weeklyStats.reduce((sum, d) => sum + d.completed, 0);
    const avgRate = Math.round(weeklyStats.reduce((sum, d) => sum + d.completionRate, 0) / weeklyStats.length);
    const today = weeklyStats[weeklyStats.length - 1];
    const yesterday = weeklyStats.length > 1 ? weeklyStats[weeklyStats.length - 2] : today;
    const peak = weeklyStats.reduce((best, curr) => curr.completionRate > best.completionRate ? curr : best, weeklyStats[0]);
    return {
      avgRate,
      totalCompleted,
      todayRate: today.completionRate,
      peakDay: peak.dayLabel,
      peakRate: peak.completionRate,
      deltaFromYesterday: today.completionRate - yesterday.completionRate
    };
  }, [weeklyStats]);

  const handleExportCsv = () => {
    onPlaySound?.('click');
    const headers = ['Date', 'Day', 'Completed', 'In Progress', 'Queued', 'Total', 'Completion Rate (%)'];
    const rows = weeklyStats.map(d => [
      d.date,
      d.dayLabel,
      d.completed,
      d.inProgress,
      d.queued,
      d.total,
      d.completionRate
    ]);
    const csvContent = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `little-ai-weekly-productivity-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleQuickLaunch = (type: AgentTask['type'], title: string, step: string) => {
    onPlaySound?.('click');
    const created = triggerNewAgentMission(title, type, step);
    setSelectedTask(created);
  };

  const handleLaunchCustom = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customMissionTitle.trim()) return;
    onPlaySound?.('click');
    const created = triggerNewAgentMission(
      customMissionTitle.trim(),
      customMissionType,
      'Initializing autonomous agent worker parameters...'
    );
    setCustomMissionTitle('');
    setShowLaunchModal(false);
    setSelectedTask(created);
  };

  const filteredTasks = tasks.filter(t => {
    if (filter === 'all') return true;
    return t.status === filter;
  });

  const runningCount = tasks.filter(t => t.status === 'running').length;
  const completedCount = tasks.filter(t => t.status === 'completed').length;
  const queuedCount = tasks.filter(t => t.status === 'queued').length;

  return (
    <div className="min-h-full p-4 sm:p-6 lg:p-8 text-white relative custom-scrollbar pb-24">
      {/* Top Banner Navigation */}
      <div className="flex flex-wrap items-center justify-between gap-4 mb-8 border-b border-white/10 pb-5">
        <div className="flex items-center space-x-3.5">
          <div className="w-12 h-12 rounded-2xl flex items-center justify-center text-xl shrink-0 border bg-[rgba(var(--accent-rgb),0.15)] border-[rgba(var(--accent-rgb),0.35)] text-[var(--accent)]">
            <i className="fas fa-robot animate-pulse"></i>
          </div>
          <div>
            <div className="flex items-center space-x-2.5">
              <h1 className="text-xl sm:text-2xl font-black tracking-tight text-white">
                My AI v3.2 Agentic Dashboard
              </h1>
              <span className="px-2.5 py-0.5 rounded-full bg-[rgba(var(--accent-rgb),0.12)] text-[var(--accent)] border border-[rgba(var(--accent-rgb),0.35)] text-[10px] font-mono font-bold whitespace-nowrap">
                Autonomous Core Active
              </span>
            </div>
            <p className="text-xs text-gray-400 mt-0.5">
              Real-time multi-agent execution, task timeline tracking & autonomous mission control
            </p>
          </div>
        </div>

        <div className="flex items-center space-x-2.5">
          <button
            onClick={() => { onPlaySound?.('click'); onViewChange(AppView.SOCIAL_LINK); }}
            className="px-3.5 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-bold text-gray-200 flex items-center space-x-2 transition-all cursor-pointer"
          >
            <i className="fab fa-whatsapp text-emerald-400"></i>
            <span>Social Link & Posts</span>
          </button>

          <button
            onClick={() => { onPlaySound?.('click'); onViewChange(AppView.CALENDAR_SYNC); }}
            className="px-3.5 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-bold text-gray-200 flex items-center space-x-2 transition-all cursor-pointer"
          >
            <i className="fas fa-calendar-alt text-sky-400"></i>
            <span>Calendar Sync</span>
          </button>

          <button
            onClick={() => { onPlaySound?.('click'); setShowLaunchModal(true); }}
            className="px-4 py-2 rounded-xl bg-gradient-to-r from-pink-600 to-purple-600 hover:from-pink-500 hover:to-purple-500 text-white text-xs font-bold shadow-lg flex items-center space-x-2 transition-all active:scale-95 cursor-pointer"
          >
            <i className="fas fa-plus text-xs"></i>
            <span>New Autonomous Mission</span>
          </button>
        </div>
      </div>

      {/* Metric Cards Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        <div className="p-4 rounded-2xl bg-white/[0.03] border border-white/10 backdrop-blur-xl relative overflow-hidden">
          <div className="flex items-center justify-between text-gray-400 text-xs mb-2">
            <span className="font-bold uppercase tracking-wider text-[10px]">Active Workers</span>
            <i className="fas fa-bolt text-pink-400"></i>
          </div>
          <div className="text-2xl sm:text-3xl font-black text-white tabular-nums">{runningCount}</div>
          <div className="text-[10px] text-pink-300/80 mt-1 flex items-center space-x-1">
            <span>Realtime Autonomous Threads</span>
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-white/[0.03] border border-white/10 backdrop-blur-xl relative overflow-hidden">
          <div className="flex items-center justify-between text-gray-400 text-xs mb-2">
            <span className="font-bold uppercase tracking-wider text-[10px]">Missions Completed</span>
            <i className="fas fa-check-double text-emerald-400"></i>
          </div>
          <div className="text-2xl sm:text-3xl font-black text-white tabular-nums">{completedCount}</div>
          <div className="text-[10px] text-emerald-300/80 mt-1">Verified execution</div>
        </div>

        <div className="p-4 rounded-2xl bg-white/[0.03] border border-white/10 backdrop-blur-xl relative overflow-hidden">
          <div className="flex items-center justify-between text-gray-400 text-xs mb-2">
            <span className="font-bold uppercase tracking-wider text-[10px]">7-Day Completion Rate</span>
            <i className="fas fa-chart-line text-purple-400"></i>
          </div>
          <div className="text-2xl sm:text-3xl font-black text-white tabular-nums">{productivitySummary.avgRate}%</div>
          <div className="text-[10px] text-purple-300/80 mt-1 tabular-nums">
            {productivitySummary.totalCompleted} tasks completed this week
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-white/[0.03] border border-white/10 backdrop-blur-xl relative overflow-hidden">
          <div className="flex items-center justify-between text-gray-400 text-xs mb-2">
            <span className="font-bold uppercase tracking-wider text-[10px]">Queued Missions</span>
            <i className="fas fa-clock text-amber-400"></i>
          </div>
          <div className="text-2xl sm:text-3xl font-black text-white tabular-nums">{queuedCount}</div>
          <div className="text-[10px] text-amber-300/80 mt-1">Ready for priority dispatch</div>
        </div>
      </div>

      {/* Visual Productivity Report (Recharts 7-Day Task Completion Tracker) */}
      <section
        aria-label="Weekly Task Completion Productivity Report"
        className="mb-8 p-5 sm:p-6 rounded-2xl bg-[#0d101a]/95 border border-white/10"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-white/10">
          <div>
            <h2 className="text-base sm:text-lg font-bold tracking-tight text-white">
              Weekly Task Completion &amp; Productivity Report
            </h2>
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400 mt-1 tabular-nums">
              <span>Last 7 Days</span>
              <span aria-hidden="true">·</span>
              <span>Live Task Telemetry</span>
              <span aria-hidden="true">·</span>
              <span className="text-emerald-400 font-medium">{productivitySummary.avgRate}% Avg Completion</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center p-1 rounded-lg bg-white/[0.04] border border-white/10">
              <button
                type="button"
                onClick={() => { onPlaySound?.('click'); setChartMode('rate'); }}
                className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  chartMode === 'rate'
                    ? 'bg-pink-600 text-white shadow-sm'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Completion Rate %
              </button>
              <button
                type="button"
                onClick={() => { onPlaySound?.('click'); setChartMode('volume'); }}
                className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  chartMode === 'volume'
                    ? 'bg-pink-600 text-white shadow-sm'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Task Volume
              </button>
            </div>

            <button
              type="button"
              onClick={handleExportCsv}
              className="px-3.5 py-2 rounded-lg bg-white/[0.05] hover:bg-white/10 border border-white/10 text-xs font-medium text-slate-200 whitespace-nowrap shrink-0 transition-colors cursor-pointer flex items-center gap-1.5"
            >
              <i className="fas fa-download text-[11px] text-slate-400"></i>
              <span>Export CSV</span>
            </button>
          </div>
        </div>

        {/* Tabular KPI Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 py-4 border-b border-white/10 mb-5">
          <div>
            <div className="text-xs text-slate-400">Today&apos;s Rate</div>
            <div className="flex items-baseline gap-2 mt-0.5 tabular-nums">
              <span className="text-xl font-bold text-white">{productivitySummary.todayRate}%</span>
              <span className={`text-xs font-medium ${productivitySummary.deltaFromYesterday >= 0 ? 'text-emerald-400' : 'text-amber-400'}`}>
                {productivitySummary.deltaFromYesterday >= 0 ? '+' : ''}{productivitySummary.deltaFromYesterday}% vs yesterday
              </span>
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-400">7-Day Average</div>
            <div className="text-xl font-bold text-white mt-0.5 tabular-nums">{productivitySummary.avgRate}%</div>
          </div>
          <div>
            <div className="text-xs text-slate-400">Completed Tasks (7d)</div>
            <div className="text-xl font-bold text-emerald-400 mt-0.5 tabular-nums">{productivitySummary.totalCompleted}</div>
          </div>
          <div>
            <div className="text-xs text-slate-400">Peak Day</div>
            <div className="text-xl font-bold text-pink-400 mt-0.5 tabular-nums">
              {productivitySummary.peakDay} ({productivitySummary.peakRate}%)
            </div>
          </div>
        </div>

        {/* Recharts Chart Viewport */}
        <div className="w-full h-[290px]">
          <ResponsiveContainer width="100%" height="100%">
            {chartMode === 'rate' ? (
              <ComposedChart data={weeklyStats} margin={{ top: 10, right: 12, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.07)" vertical={false} />
                <XAxis
                  dataKey="dayLabel"
                  stroke="#94a3b8"
                  fontSize={12}
                  tickLine={false}
                  axisLine={{ stroke: 'rgba(255,255,255,0.1)' }}
                />
                <YAxis
                  yAxisId="left"
                  stroke="#94a3b8"
                  fontSize={11}
                  tickLine={false}
                  axisLine={false}
                  allowDecimals={false}
                />
                <YAxis
                  yAxisId="right"
                  orientation="right"
                  domain={[0, 100]}
                  tickFormatter={(v) => `${v}%`}
                  stroke="#f472b6"
                  fontSize={11}
                  tickLine={false}
                  axisLine={false}
                />
                <Tooltip
                  cursor={{ fill: 'rgba(255,255,255,0.03)' }}
                  content={({ active, payload }) => {
                    if (!active || !payload || !payload.length) return null;
                    const item = payload[0].payload as DailyProductivityPoint;
                    return (
                      <div className="rounded-xl bg-[#090b12] border border-white/15 px-3.5 py-2.5 text-xs shadow-xl tabular-nums">
                        <div className="font-bold text-white mb-1.5">
                          {item.dayLabel} · {item.date}
                        </div>
                        <div className="space-y-1 text-slate-300">
                          <div className="flex items-center justify-between gap-6">
                            <span>Completion Rate:</span>
                            <span className="font-bold text-pink-400">{item.completionRate}%</span>
                          </div>
                          <div className="flex items-center justify-between gap-6">
                            <span>Completed:</span>
                            <span className="font-semibold text-emerald-400">{item.completed}</span>
                          </div>
                          <div className="flex items-center justify-between gap-6">
                            <span>In Progress / Queued:</span>
                            <span className="font-semibold text-amber-300">{item.inProgress + item.queued}</span>
                          </div>
                          <div className="flex items-center justify-between gap-6 pt-1 border-t border-white/10">
                            <span>Total Tasks:</span>
                            <span className="font-bold text-white">{item.total}</span>
                          </div>
                        </div>
                      </div>
                    );
                  }}
                />
                <Bar yAxisId="left" dataKey="completed" name="Completed" barSize={24} radius={[6, 6, 0, 0]}>
                  {weeklyStats.map((entry, idx) => (
                    <Cell
                      key={`bar-${entry.date}-${idx}`}
                      fill={entry.isToday ? '#10b981' : 'rgba(16, 185, 129, 0.72)'}
                    />
                  ))}
                </Bar>
                <Bar yAxisId="left" dataKey="queued" name="Remaining" barSize={24} fill="rgba(148, 163, 184, 0.25)" radius={[6, 6, 0, 0]} />
                <Line
                  yAxisId="right"
                  type="monotone"
                  dataKey="completionRate"
                  name="Completion Rate (%)"
                  stroke="#ec4899"
                  strokeWidth={2.5}
                  dot={{ r: 4, fill: '#ec4899', stroke: '#0d101a', strokeWidth: 2 }}
                  activeDot={{ r: 6, fill: '#f472b6', stroke: '#ffffff', strokeWidth: 2 }}
                />
              </ComposedChart>
            ) : (
              <AreaChart data={weeklyStats} margin={{ top: 10, right: 12, left: -12, bottom: 0 }}>
                <defs>
                  <linearGradient id="completedVolumeFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.4} />
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0.02} />
                  </linearGradient>
                  <linearGradient id="totalVolumeFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#8b5cf6" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#8b5cf6" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.07)" vertical={false} />
                <XAxis
                  dataKey="dayLabel"
                  stroke="#94a3b8"
                  fontSize={12}
                  tickLine={false}
                  axisLine={{ stroke: 'rgba(255,255,255,0.1)' }}
                />
                <YAxis
                  stroke="#94a3b8"
                  fontSize={11}
                  tickLine={false}
                  axisLine={false}
                  allowDecimals={false}
                />
                <Tooltip
                  content={({ active, payload }) => {
                    if (!active || !payload || !payload.length) return null;
                    const item = payload[0].payload as DailyProductivityPoint;
                    return (
                      <div className="rounded-xl bg-[#090b12] border border-white/15 px-3.5 py-2.5 text-xs shadow-xl tabular-nums">
                        <div className="font-bold text-white mb-1.5">
                          {item.dayLabel} · {item.date}
                        </div>
                        <div className="space-y-1 text-slate-300">
                          <div className="flex items-center justify-between gap-6">
                            <span>Total Dispatched:</span>
                            <span className="font-bold text-violet-400">{item.total}</span>
                          </div>
                          <div className="flex items-center justify-between gap-6">
                            <span>Completed:</span>
                            <span className="font-bold text-emerald-400">{item.completed}</span>
                          </div>
                          <div className="flex items-center justify-between gap-6">
                            <span>Completion Rate:</span>
                            <span className="font-bold text-pink-400">{item.completionRate}%</span>
                          </div>
                        </div>
                      </div>
                    );
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="total"
                  name="Total Tasks"
                  stroke="#8b5cf6"
                  strokeWidth={2}
                  fillOpacity={1}
                  fill="url(#totalVolumeFill)"
                />
                <Area
                  type="monotone"
                  dataKey="completed"
                  name="Completed Tasks"
                  stroke="#10b981"
                  strokeWidth={2.5}
                  fillOpacity={1}
                  fill="url(#completedVolumeFill)"
                />
              </AreaChart>
            )}
          </ResponsiveContainer>
        </div>

        {/* Clean Chart Legend */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-4 mt-3 border-t border-white/10 text-xs text-slate-400">
          <div className="flex flex-wrap items-center gap-5">
            {chartMode === 'rate' ? (
              <>
                <span className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-xs bg-emerald-500 inline-block"></span>
                  <span>Completed Tasks</span>
                </span>
                <span className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-xs bg-slate-400/30 inline-block"></span>
                  <span>Queued Tasks</span>
                </span>
                <span className="flex items-center gap-2">
                  <span className="w-3 h-0.5 bg-pink-500 inline-block"></span>
                  <span>Completion Rate (%)</span>
                </span>
              </>
            ) : (
              <>
                <span className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-xs bg-emerald-500 inline-block"></span>
                  <span>Completed Tasks</span>
                </span>
                <span className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-xs bg-violet-500 inline-block"></span>
                  <span>Total Dispatched</span>
                </span>
              </>
            )}
          </div>
          <span className="tabular-nums text-[11px] text-slate-500">
            Completing or dispatching missions updates Today&apos;s chart bar in real time.
          </span>
        </div>
      </section>

      {/* Sentiment Analysis Widget (D3.js Emotional Trend Sparkline) */}
      <section
        aria-label="Session Sentiment Analysis Sparkline"
        className="mb-8 p-5 sm:p-6 rounded-2xl bg-[#0d101a]/95 border border-white/10"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-white/10">
          <div>
            <h2 className="text-base sm:text-lg font-bold tracking-tight text-white">
              Sentiment Analysis
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Emotional valence trajectory across your conversation history (d3.js sparkline)
            </p>
          </div>

          {sentimentPoints.length > 0 && (
            <div className="flex flex-wrap items-center gap-4 text-xs tabular-nums">
              <div>
                <span className="text-slate-400 mr-1.5">Dominant Mood:</span>
                <span className="font-semibold text-sky-300">{sentimentSummary.dominantMood}</span>
              </div>
              <div>
                <span className="text-slate-400 mr-1.5">Avg Positivity:</span>
                <span className="font-bold text-white">{sentimentSummary.averagePositivity}%</span>
              </div>
              <div>
                <span className="text-slate-400 mr-1.5">Trend:</span>
                <span className={`font-semibold ${sentimentSummary.delta >= 0 ? 'text-emerald-400' : 'text-amber-400'}`}>
                  {sentimentSummary.delta >= 0 ? '+' : ''}{sentimentSummary.delta}%
                </span>
              </div>
            </div>
          )}
        </div>

        {sentimentPoints.length === 0 ? (
          <div className="py-10 text-center space-y-2">
            <p className="text-sm font-medium text-slate-300">No session history analyzed yet</p>
            <p className="text-xs text-slate-500">
              Start chatting with Little AI to track your emotional sentiment trend over time.
            </p>
          </div>
        ) : (
          <div className="pt-4 space-y-3">
            <div className="relative w-full overflow-hidden rounded-xl bg-black/35 border border-white/5 p-3">
              <svg
                viewBox={`0 0 ${d3Sparkline.width} ${d3Sparkline.height}`}
                className="w-full h-36 overflow-visible"
                role="img"
                aria-label="Session sentiment sparkline chart"
              >
                <defs>
                  <linearGradient id="sentimentSparkArea" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.38" />
                    <stop offset="65%" stopColor="#ec4899" stopOpacity="0.14" />
                    <stop offset="100%" stopColor="#ec4899" stopOpacity="0.01" />
                  </linearGradient>
                  <linearGradient id="sentimentSparkStroke" x1="0" y1="0" x2="1" y2="0">
                    <stop offset="0%" stopColor="#38bdf8" />
                    <stop offset="50%" stopColor="#a855f7" />
                    <stop offset="100%" stopColor="#ec4899" />
                  </linearGradient>
                </defs>

                {/* Neutral 50% baseline */}
                <line
                  x1={12}
                  y1={d3Sparkline.midY}
                  x2={d3Sparkline.width - 12}
                  y2={d3Sparkline.midY}
                  stroke="rgba(255,255,255,0.1)"
                  strokeDasharray="4 4"
                  strokeWidth={1}
                />

                {d3Sparkline.areaPath && (
                  <path d={d3Sparkline.areaPath} fill="url(#sentimentSparkArea)" />
                )}

                {d3Sparkline.linePath && (
                  <path
                    d={d3Sparkline.linePath}
                    fill="none"
                    stroke="url(#sentimentSparkStroke)"
                    strokeWidth={2.75}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                )}

                {d3Sparkline.coords.map(({ x, y, point }) => {
                  const isActive = hoveredSentiment?.index === point.index;
                  const pointColor =
                    point.positivity >= 65 ? '#34d399' : point.positivity >= 45 ? '#38bdf8' : '#fbbf24';
                  return (
                    <g key={`${point.sessionId}-${point.index}`}>
                      <circle
                        cx={x}
                        cy={y}
                        r={isActive ? 6 : 3.75}
                        fill={pointColor}
                        stroke="#0d101a"
                        strokeWidth={2}
                        className="cursor-pointer transition-all"
                        onMouseEnter={() => setHoveredSentiment(point)}
                        onMouseLeave={() => setHoveredSentiment(null)}
                      />
                    </g>
                  );
                })}
              </svg>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400 tabular-nums">
              {hoveredSentiment ? (
                <div className="flex flex-wrap items-center gap-3 text-slate-200">
                  <span className="font-semibold text-white">{hoveredSentiment.sessionTitle}</span>
                  <span className="text-slate-500">·</span>
                  <span>{hoveredSentiment.dateLabel}</span>
                  <span className="text-slate-500">·</span>
                  <span className="font-bold text-sky-300">{hoveredSentiment.positivity}% {hoveredSentiment.mood}</span>
                  <span className="text-slate-500">({hoveredSentiment.messageCount} msgs)</span>
                </div>
              ) : (
                <span>
                  Analyzed {sentimentSummary.totalMessagesAnalyzed} messages across {sentimentPoints.length} points · Latest mood: <strong className="text-white font-semibold">{sentimentPoints[sentimentPoints.length - 1]?.mood}</strong> ({sentimentSummary.latestPositivity}%)
                </span>
              )}
              <span className="text-[11px] text-slate-500">Hover points to inspect session tone</span>
            </div>
          </div>
        )}
      </section>

      {/* Quick Mission Trigger Bar */}
      <div className="mb-8 p-4 rounded-2xl bg-gradient-to-r from-pink-950/40 via-purple-950/30 to-black/60 border border-pink-500/20 backdrop-blur-xl">
        <div className="flex items-center justify-between mb-3">
          <span className="text-xs font-bold uppercase tracking-wider text-pink-300 flex items-center space-x-2">
            <i className="fas fa-wand-magic-sparkles"></i>
            <span>One-Click Autonomous Agent Actions</span>
          </span>
          <span className="text-[10px] font-mono text-gray-400">Auto-dispatched by My AI v3.2</span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          <button
            onClick={() => handleQuickLaunch('web_search', 'Autonomous Web Deep Intelligence', 'Scanning web for trending topics and API updates')}
            className="p-3 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-left transition-all group cursor-pointer"
          >
            <div className="text-pink-400 text-xs mb-1 group-hover:translate-x-1 transition-transform">
              <i className="fas fa-globe mr-1.5"></i>Web Research
            </div>
            <div className="text-[11px] font-bold text-gray-200">Deep Trend Scan</div>
          </button>

          <button
            onClick={() => handleQuickLaunch('code_audit', 'Runtime & Module Code Audit', 'Inspecting AST tree and strict typing guards')}
            className="p-3 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-left transition-all group cursor-pointer"
          >
            <div className="text-purple-400 text-xs mb-1 group-hover:translate-x-1 transition-transform">
              <i className="fas fa-code-compare mr-1.5"></i>Code Audit
            </div>
            <div className="text-[11px] font-bold text-gray-200">Full System Check</div>
          </button>

          <button
            onClick={() => handleQuickLaunch('media_management', 'Video & Media Library Organizer', 'Generating AI tags, descriptions and social crops')}
            className="p-3 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-left transition-all group cursor-pointer"
          >
            <div className="text-rose-400 text-xs mb-1 group-hover:translate-x-1 transition-transform">
              <i className="fas fa-video mr-1.5"></i>Media Organizer
            </div>
            <div className="text-[11px] font-bold text-gray-200">Vault Video Tagging</div>
          </button>

          <button
            onClick={() => handleQuickLaunch('calendar_sync', 'Schedule & Daily Calendar Optimizer', 'Analyzing schedule for conflicts and setting proactive reminders')}
            className="p-3 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-left transition-all group cursor-pointer"
          >
            <div className="text-sky-400 text-xs mb-1 group-hover:translate-x-1 transition-transform">
              <i className="fas fa-calendar-check mr-1.5"></i>Calendar Sync
            </div>
            <div className="text-[11px] font-bold text-gray-200">Optimize My Day</div>
          </button>
        </div>
      </div>

      {/* Main Content Area: Split View (Task Cards List & Timeline Detail) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* Left Column: Tasks List & Filters */}
        <div className="lg:col-span-7 space-y-4">
          <div className="flex items-center justify-between border-b border-white/10 pb-3">
            <div className="flex items-center space-x-1.5 text-xs font-bold text-gray-400">
              <button
                onClick={() => { onPlaySound?.('click'); setFilter('all'); }}
                className={`px-3 py-1.5 rounded-xl transition-all cursor-pointer ${filter === 'all' ? 'bg-pink-600 text-white font-bold' : 'hover:bg-white/5'}`}
              >
                All ({tasks.length})
              </button>
              <button
                onClick={() => { onPlaySound?.('click'); setFilter('running'); }}
                className={`px-3 py-1.5 rounded-xl transition-all cursor-pointer ${filter === 'running' ? 'bg-emerald-600 text-white font-bold' : 'hover:bg-white/5'}`}
              >
                Running ({runningCount})
              </button>
              <button
                onClick={() => { onPlaySound?.('click'); setFilter('completed'); }}
                className={`px-3 py-1.5 rounded-xl transition-all cursor-pointer ${filter === 'completed' ? 'bg-purple-600 text-white font-bold' : 'hover:bg-white/5'}`}
              >
                Completed ({completedCount})
              </button>
              <button
                onClick={() => { onPlaySound?.('click'); setFilter('queued'); }}
                className={`px-3 py-1.5 rounded-xl transition-all cursor-pointer ${filter === 'queued' ? 'bg-amber-600 text-white font-bold' : 'hover:bg-white/5'}`}
              >
                Queued ({queuedCount})
              </button>
            </div>
          </div>

          <div className="space-y-3">
            {filteredTasks.length === 0 ? (
              <div className="p-8 text-center rounded-2xl bg-white/[0.02] border border-white/10 text-gray-400 text-xs">
                No missions found in this filter category.
              </div>
            ) : (
              filteredTasks.map((task) => {
                const isSelected = selectedTask?.id === task.id;
                const isRunning = task.status === 'running';

                return (
                  <div
                    key={task.id}
                    onClick={() => { onPlaySound?.('click'); setSelectedTask(task); }}
                    className={`p-4.5 rounded-2xl border transition-all cursor-pointer relative overflow-hidden ${
                      isSelected 
                        ? 'bg-pink-950/40 border-pink-500/60 shadow-[0_0_25px_rgba(236,72,153,0.2)]' 
                        : 'bg-white/[0.02] hover:bg-white/[0.04] border-white/10'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center space-x-2 min-w-0">
                        <span className={`w-2 h-2 rounded-full ${
                          task.status === 'running' ? 'bg-emerald-400 animate-pulse' :
                          task.status === 'completed' ? 'bg-purple-400' : 'bg-amber-400'
                        }`} />
                        <h3 className="text-xs sm:text-sm font-bold text-white truncate">{task.title}</h3>
                      </div>

                      <div className="flex items-center space-x-2 shrink-0">
                        <span className={`text-[10px] font-mono px-2 py-0.5 rounded-md font-bold ${
                          task.status === 'running' ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30' :
                          task.status === 'completed' ? 'bg-purple-500/20 text-purple-300 border border-purple-500/30' :
                          'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                        }`}>
                          {task.status.toUpperCase()}
                        </span>
                        <span className="text-xs font-mono font-bold text-gray-300">{task.progress}%</span>
                      </div>
                    </div>

                    {/* Progress Bar */}
                    <div className="w-full h-1.5 bg-white/10 rounded-full overflow-hidden mb-3">
                      <div 
                        className={`h-full transition-all duration-700 ${
                          task.status === 'running' ? 'bg-gradient-to-r from-emerald-500 to-pink-500' :
                          task.status === 'completed' ? 'bg-gradient-to-r from-purple-500 to-emerald-400' :
                          'bg-amber-500'
                        }`}
                        style={{ width: `${task.progress}%` }}
                      />
                    </div>

                    <div className="flex items-center justify-between text-[11px] text-gray-400">
                      <span className="truncate max-w-[80%] flex items-center space-x-1.5">
                        {isRunning && <i className="fas fa-spinner fa-spin text-emerald-400 text-[10px]"></i>}
                        <span>{task.currentStep}</span>
                      </span>
                      <span className="font-mono text-[10px] text-gray-500">
                        {task.steps.length} Steps
                      </span>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Right Column: Interactive Mission Timeline & Logs */}
        <div className="lg:col-span-5">
          {selectedTask ? (
            <div className="p-5 rounded-3xl bg-[#0e0e14] border border-pink-500/30 shadow-2xl space-y-5 sticky top-6">
              <div className="flex items-center justify-between border-b border-white/10 pb-3">
                <div className="min-w-0">
                  <span className="text-[10px] font-mono uppercase text-pink-400 font-bold tracking-wider">
                    Mission Timeline & Telemetry
                  </span>
                  <h3 className="text-base font-black text-white truncate">{selectedTask.title}</h3>
                </div>

                <div className="flex items-center space-x-1.5 shrink-0">
                  {selectedTask.status !== 'completed' && (
                    <button
                      onClick={() => { onPlaySound?.('click'); completeAgentTask(selectedTask.id); }}
                      className="px-2.5 py-2 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 transition-all text-xs font-semibold cursor-pointer"
                      title="Mark Completed Now"
                    >
                      <i className="fas fa-check mr-1"></i>Complete
                    </button>
                  )}
                  <button
                    onClick={() => { onPlaySound?.('click'); pauseOrResumeTask(selectedTask.id); }}
                    className="p-2 rounded-xl bg-white/5 hover:bg-white/10 text-gray-300 hover:text-white transition-all text-xs cursor-pointer"
                    title={selectedTask.status === 'running' ? 'Pause' : 'Resume'}
                  >
                    <i className={`fas ${selectedTask.status === 'running' ? 'fa-pause' : 'fa-play'}`}></i>
                  </button>
                  <button
                    onClick={() => { onPlaySound?.('click'); deleteTask(selectedTask.id); setSelectedTask(null); }}
                    className="p-2 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 transition-all text-xs cursor-pointer"
                    title="Delete Task"
                  >
                    <i className="fas fa-trash-alt"></i>
                  </button>
                </div>
              </div>

              {/* Progress Detail */}
              <div className="p-3.5 rounded-2xl bg-white/[0.02] border border-white/5 space-y-2">
                <div className="flex items-center justify-between text-xs font-mono">
                  <span className="text-gray-400">Execution Velocity:</span>
                  <span className="text-emerald-400 font-bold">{selectedTask.progress}% Complete</span>
                </div>
                <div className="w-full h-2 bg-white/10 rounded-full overflow-hidden">
                  <div 
                    className="h-full bg-gradient-to-r from-pink-500 via-rose-500 to-purple-500 transition-all duration-500" 
                    style={{ width: `${selectedTask.progress}%` }}
                  />
                </div>
                <p className="text-[11px] text-gray-300 leading-relaxed pt-1">
                  {selectedTask.outputSummary || selectedTask.currentStep}
                </p>
              </div>

              {/* Step-by-Step Interactive Timeline */}
              <div className="space-y-3">
                <span className="text-[11px] font-bold uppercase tracking-wider text-gray-400 block">
                  Autonomous Execution Timeline
                </span>
                
                <div className="relative pl-5 border-l-2 border-white/10 space-y-4">
                  {selectedTask.steps.map((st, i) => (
                    <div key={st.id || i} className="relative group">
                      {/* Timeline dot */}
                      <span className={`absolute -left-[27px] top-1 w-4 h-4 rounded-full flex items-center justify-center text-[8px] ${
                        st.status === 'completed' ? 'bg-emerald-500 text-black' :
                        st.status === 'running' ? 'bg-pink-500 text-white animate-pulse' :
                        'bg-zinc-800 text-gray-500'
                      }`}>
                        {st.status === 'completed' ? <i className="fas fa-check"></i> :
                         st.status === 'running' ? <i className="fas fa-spinner fa-spin"></i> :
                         <span>{i + 1}</span>}
                      </span>

                      <div>
                        <div className="flex items-center justify-between text-xs">
                          <span className={`font-bold ${
                            st.status === 'completed' ? 'text-gray-200' :
                            st.status === 'running' ? 'text-pink-300' : 'text-gray-500'
                          }`}>
                            {st.title}
                          </span>
                          <span className="text-[10px] font-mono text-gray-500 ml-2">{st.timestamp}</span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Real-time Agent Logs */}
              {selectedTask.logs && selectedTask.logs.length > 0 && (
                <div className="space-y-1.5 pt-2 border-t border-white/10">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-gray-400 block">
                    Telemetry Stream
                  </span>
                  <div className="p-3 rounded-xl bg-black/60 border border-white/10 font-mono text-[10px] text-emerald-400/90 max-h-36 overflow-y-auto space-y-1">
                    {selectedTask.logs.map((log, li) => (
                      <div key={li} className="flex items-start space-x-1.5">
                        <span className="text-gray-600">›</span>
                        <span>{log}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="p-8 rounded-3xl bg-white/[0.02] border border-white/10 text-center space-y-3">
              <i className="fas fa-microchip text-3xl text-pink-400/50"></i>
              <h4 className="text-sm font-bold text-white">Select a Mission</h4>
              <p className="text-xs text-gray-400">
                Click on any autonomous agent task from the left list to inspect its live timeline, logs, and execution parameters.
              </p>
            </div>
          )}
        </div>
      </div>

      {/* New Mission Modal */}
      {showLaunchModal && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-black/80 backdrop-blur-xl animate-in fade-in">
          <div className="w-full max-w-md p-6 rounded-3xl bg-[#0e0e14] border border-pink-500/40 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div className="flex items-center space-x-2.5">
                <i className="fas fa-rocket text-pink-400 text-sm"></i>
                <h3 className="text-sm font-black text-white uppercase tracking-wider">
                  Dispatch Autonomous Mission
                </h3>
              </div>
              <button
                onClick={() => setShowLaunchModal(false)}
                className="w-7 h-7 rounded-lg bg-white/5 hover:bg-white/10 text-gray-400 text-xs flex items-center justify-center cursor-pointer"
              >
                <i className="fas fa-times"></i>
              </button>
            </div>

            <form onSubmit={handleLaunchCustom} className="space-y-4">
              <div>
                <label className="text-[10px] font-bold uppercase text-gray-300 block mb-1">
                  Mission Title / Directive
                </label>
                <input
                  type="text"
                  value={customMissionTitle}
                  onChange={(e) => setCustomMissionTitle(e.target.value)}
                  placeholder="e.g. Schedule Instagram Video Post for Tomorrow"
                  className="w-full px-3.5 py-2.5 bg-white/5 border border-white/10 rounded-xl text-xs text-white focus:outline-none focus:border-pink-500"
                  required
                />
              </div>

              <div>
                <label className="text-[10px] font-bold uppercase text-gray-300 block mb-1">
                  Worker Specialization
                </label>
                <select
                  value={customMissionType}
                  onChange={(e) => setCustomMissionType(e.target.value as any)}
                  className="w-full px-3.5 py-2.5 bg-zinc-900 border border-white/10 rounded-xl text-xs text-white focus:outline-none focus:border-pink-500"
                >
                  <option value="web_search">Web Search & Intelligence</option>
                  <option value="social_schedule">Social Media Auto-Scheduler (WhatsApp/IG)</option>
                  <option value="calendar_sync">Google Calendar & Day Reschedule</option>
                  <option value="file_analysis">Deep Document & Code Analysis</option>
                  <option value="media_management">Media Vault & Video Processing</option>
                  <option value="code_audit">System Health & Code Audit</option>
                </select>
              </div>

              <div className="flex items-center justify-end space-x-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowLaunchModal(false)}
                  className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-xs text-white cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-gradient-to-r from-pink-600 to-purple-600 hover:from-pink-500 hover:to-purple-500 text-white text-xs font-bold shadow-lg cursor-pointer"
                >
                  Launch Agent Worker
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default AgenticDashboardView;
