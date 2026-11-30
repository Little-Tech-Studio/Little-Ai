import React, { useState, useEffect, useMemo } from 'react';
import {
  AppView,
  IntegrationCategory,
  IntegrationPlugin,
  ConnectedAppRecord,
  IntegrationAuditLog,
  CustomAppConnectorConfig
} from '../types';
import {
  getAllPlugins,
  getPluginById,
  searchPlugins
} from '../services/pluginRegistry';
import {
  getStoredConnectedApps,
  subscribeToIntegrations,
  fetchServerIntegrations,
  connectIntegration,
  disconnectIntegration,
  syncIntegration,
  executeIntegrationAction,
  getStoredAuditLogs,
  subscribeToAuditLogs,
  registerCustomApp,
  removeCustomApp
} from '../services/integrationService';
import { IntegrationsHub } from '../components/IntegrationsHub';

interface IntegrationsViewProps {
  onViewChange: (view: AppView) => void;
  onPlaySound?: (type: 'click' | 'settings' | 'scroll' | 'outside') => void;
}

const CATEGORY_TABS: Array<{ id: IntegrationCategory | 'all'; label: string; icon: string }> = [
  { id: 'all', label: 'All Integrations', icon: 'fa-grid-2' },
  { id: 'social', label: 'Social Media', icon: 'fa-share-nodes' },
  { id: 'messaging', label: 'Messaging', icon: 'fa-comments' },
  { id: 'music', label: 'Music & Audio', icon: 'fa-music' },
  { id: 'productivity', label: 'Productivity', icon: 'fa-briefcase' },
  { id: 'email', label: 'Email', icon: 'fa-envelope' },
  { id: 'storage', label: 'Cloud Storage', icon: 'fa-hard-drive' },
  { id: 'developer', label: 'Developer Tools', icon: 'fa-code-branch' },
  { id: 'business', label: 'Business & Finance', icon: 'fa-credit-card' },
  { id: 'other', label: 'Custom & Other', icon: 'fa-puzzle-piece' }
];

export const IntegrationsView: React.FC<IntegrationsViewProps> = ({
  onViewChange,
  onPlaySound
}) => {
  const [plugins, setPlugins] = useState<IntegrationPlugin[]>([]);
  const [connectedApps, setConnectedApps] = useState<ConnectedAppRecord[]>([]);
  const [auditLogs, setAuditLogs] = useState<IntegrationAuditLog[]>([]);
  const [activeTab, setActiveTab] = useState<'hub' | 'store' | 'dashboard' | 'logs'>('hub');
  const [selectedCategory, setSelectedCategory] = useState<IntegrationCategory | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'connected' | 'disconnected'>('all');

  // Modals
  const [connectingPlugin, setConnectingPlugin] = useState<IntegrationPlugin | null>(null);
  const [managingApp, setManagingApp] = useState<{ plugin: IntegrationPlugin; record: ConnectedAppRecord } | null>(null);
  const [viewingPermissionsPlugin, setViewingPermissionsPlugin] = useState<IntegrationPlugin | null>(null);
  const [showCustomAppModal, setShowCustomAppModal] = useState(false);

  // Form states for connection
  const [credentialValues, setCredentialValues] = useState<Record<string, string>>({});
  const [selectedScopes, setSelectedScopes] = useState<string[]>([]);
  const [accountNameInput, setAccountNameInput] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [connectError, setConnectError] = useState<string | null>(null);
  const [syncingPluginId, setSyncingPluginId] = useState<string | null>(null);

  // Action test state
  const [actionTestResult, setActionTestResult] = useState<{ actionId: string; data?: any; error?: string } | null>(null);
  const [actionLoading, setActionLoading] = useState(false);

  // Custom App Form
  const [customAppName, setCustomAppName] = useState('');
  const [customAppCategory, setCustomAppCategory] = useState<IntegrationCategory>('other');
  const [customAppBaseUrl, setCustomAppBaseUrl] = useState('');
  const [customAppAuthType, setCustomAppAuthType] = useState<CustomAppConnectorConfig['authType']>('token');
  const [customAppHeaderName, setCustomAppHeaderName] = useState('Authorization');
  const [customAppDocsUrl, setCustomAppDocsUrl] = useState('');
  const [customAppScopes, setCustomAppScopes] = useState('read,write');
  const [customAppWebhookUrl, setCustomAppWebhookUrl] = useState('');

  // Notifications
  const [toastMessage, setToastMessage] = useState<{ text: string; type: 'success' | 'error' | 'info' } | null>(null);

  const showToast = (text: string, type: 'success' | 'error' | 'info' = 'info') => {
    setToastMessage({ text, type });
    setTimeout(() => setToastMessage(null), 4000);
  };

  useEffect(() => {
    setPlugins(getAllPlugins());
    const unsubApps = subscribeToIntegrations(apps => setConnectedApps(apps));
    const unsubLogs = subscribeToAuditLogs(logs => setAuditLogs(logs));
    fetchServerIntegrations().catch(() => {});
    return () => {
      unsubApps();
      unsubLogs();
    };
  }, []);

  // Filtered plugins
  const filteredPlugins = useMemo(() => {
    let list = searchPlugins(searchQuery, selectedCategory);
    if (statusFilter === 'connected') {
      const connectedIds = new Set(connectedApps.filter(a => a.status === 'connected').map(a => a.pluginId));
      list = list.filter(p => connectedIds.has(p.id));
    } else if (statusFilter === 'disconnected') {
      const connectedIds = new Set(connectedApps.filter(a => a.status === 'connected').map(a => a.pluginId));
      list = list.filter(p => !connectedIds.has(p.id));
    }
    return list;
  }, [plugins, searchQuery, selectedCategory, statusFilter, connectedApps]);

  // Connected apps lookup map
  const connectedMap = useMemo(() => {
    const map = new Map<string, ConnectedAppRecord>();
    connectedApps.forEach(a => map.set(a.pluginId, a));
    return map;
  }, [connectedApps]);

  // Overall statistics
  const stats = useMemo(() => {
    const total = plugins.length;
    const connectedCount = connectedApps.filter(a => a.status === 'connected').length;
    const healthyCount = connectedApps.filter(a => a.status === 'connected' && a.health === 'healthy').length;
    const healthPercent = connectedCount > 0 ? Math.round((healthyCount / connectedCount) * 100) : 100;
    return {
      total,
      connected: connectedCount,
      disconnected: Math.max(0, total - connectedCount),
      healthPercent
    };
  }, [plugins, connectedApps]);

  // Open Connect Modal
  const handleOpenConnect = (plugin: IntegrationPlugin) => {
    onPlaySound?.('click');
    setConnectingPlugin(plugin);
    setCredentialValues({});
    setSelectedScopes(plugin.recommendedScopes || plugin.availableScopes || []);
    setAccountNameInput('');
    setConnectError(null);
  };

  // Submit Connect
  const handleSubmitConnect = async () => {
    if (!connectingPlugin) return;
    onPlaySound?.('click');
    setIsSubmitting(true);
    setConnectError(null);

    const res = await connectIntegration(
      connectingPlugin.id,
      credentialValues,
      selectedScopes,
      accountNameInput.trim() || undefined
    );

    setIsSubmitting(false);

    if (res.success) {
      onPlaySound?.('settings');
      showToast(res.message, 'success');
      setConnectingPlugin(null);
    } else {
      onPlaySound?.('outside');
      setConnectError(res.message);
    }
  };

  // Disconnect handler
  const handleDisconnect = async (pluginId: string) => {
    if (!window.confirm('Are you sure you want to disconnect this application? Active AI actions and sync webhooks will be stopped.')) {
      return;
    }
    onPlaySound?.('click');
    const res = await disconnectIntegration(pluginId);
    showToast(res.message, 'info');
    if (managingApp?.plugin.id === pluginId) {
      setManagingApp(null);
    }
  };

  // Live Sync / Health Check
  const handleSyncApp = async (pluginId: string) => {
    onPlaySound?.('click');
    setSyncingPluginId(pluginId);
    const res = await syncIntegration(pluginId);
    setSyncingPluginId(null);
    showToast(res.message, res.success ? 'success' : 'error');
  };

  // Test an action
  const handleRunActionTest = async (pluginId: string, actionId: string) => {
    onPlaySound?.('click');
    setActionLoading(true);
    setActionTestResult(null);

    const res = await executeIntegrationAction(pluginId, actionId, {}, true);
    setActionLoading(false);

    if (res.success) {
      setActionTestResult({ actionId, data: res.result || res.message });
      showToast(`Action "${actionId}" executed successfully!`, 'success');
    } else {
      setActionTestResult({ actionId, error: res.error || 'Execution failed' });
      showToast(res.error || 'Execution failed', 'error');
    }
  };

  // Submit Custom App
  const handleCreateCustomApp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customAppName.trim() || !customAppBaseUrl.trim()) {
      alert('Application Name and Base API URL are required.');
      return;
    }

    onPlaySound?.('click');
    const scopesList = customAppScopes.split(',').map(s => s.trim()).filter(Boolean);

    await registerCustomApp({
      name: customAppName.trim(),
      category: customAppCategory,
      baseUrl: customAppBaseUrl.trim(),
      authType: customAppAuthType,
      apiKeyHeaderName: customAppHeaderName.trim(),
      scopes: scopesList,
      docsUrl: customAppDocsUrl.trim() || undefined,
      webhookUrl: customAppWebhookUrl.trim() || undefined
    });

    setPlugins(getAllPlugins());
    setShowCustomAppModal(false);
    showToast(`Custom connector "${customAppName}" added to ecosystem!`, 'success');

    // Reset form
    setCustomAppName('');
    setCustomAppBaseUrl('');
    setCustomAppDocsUrl('');
    setCustomAppWebhookUrl('');
  };

  return (
    <div className="view-container flex flex-col h-full w-full min-w-0 text-white overflow-hidden p-3 sm:p-6 lg:p-8 animate-in fade-in duration-300">
      
      {/* Toast Notification */}
      {toastMessage && (
        <div className={`fixed top-4 right-4 z-[9999] px-4 py-2.5 rounded-2xl shadow-2xl backdrop-blur-2xl border text-xs font-bold flex items-center space-x-2 animate-in fade-in slide-in-from-top-3 ${
          toastMessage.type === 'success' ? 'bg-emerald-950/90 border-emerald-500/40 text-emerald-200' :
          toastMessage.type === 'error' ? 'bg-red-950/90 border-red-500/40 text-red-200' :
          'bg-slate-900/90 border-pink-500/40 text-pink-200'
        }`}>
          <i className={`fas ${
            toastMessage.type === 'success' ? 'fa-circle-check text-emerald-400' :
            toastMessage.type === 'error' ? 'fa-triangle-exclamation text-red-400' :
            'fa-circle-info text-pink-400'
          }`}></i>
          <span>{toastMessage.text}</span>
        </div>
      )}

      {/* Top Header Banner */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 border-b border-white/10 shrink-0">
        <div className="space-y-1">
          <div className="flex items-center space-x-2.5">
            <div className="w-12 h-12 rounded-2xl flex items-center justify-center text-xl shrink-0 border bg-[rgba(var(--accent-rgb),0.15)] border-[rgba(var(--accent-rgb),0.35)] text-[var(--accent)]">
              <i className="fas fa-puzzle-piece"></i>
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <h1 className="text-xl sm:text-2xl font-black tracking-tight">
                  Apps &amp; Integrations
                </h1>
                <span className="px-2.5 py-0.5 rounded-full bg-[rgba(var(--accent-rgb),0.12)] text-[var(--accent)] border border-[rgba(var(--accent-rgb),0.35)] text-[10px] font-mono font-bold whitespace-nowrap">
                  Universal Plugin Store
                </span>
              </div>
              <p className="text-xs text-gray-400">
                Connect Little AI with official external APIs, OAuth services, and custom developer microservices.
              </p>
            </div>
          </div>
        </div>

        {/* Header Actions */}
        <div className="flex items-center space-x-2 flex-wrap gap-y-2">
          <button
            type="button"
            onClick={() => {
              onPlaySound?.('click');
              setShowCustomAppModal(true);
            }}
            className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-500 hover:to-pink-500 text-white text-xs font-bold shadow-md transition-all flex items-center space-x-1.5 active:scale-95 cursor-pointer"
          >
            <i className="fas fa-plus text-[11px]"></i>
            <span>Add Custom App</span>
          </button>

          <button
            type="button"
            onClick={() => {
              onPlaySound?.('click');
              connectedApps.forEach(a => handleSyncApp(a.pluginId));
            }}
            title="Ping and refresh all connected apps"
            className="px-3 py-2 rounded-xl btn-cute-glass text-xs font-bold text-gray-200 hover:text-white flex items-center space-x-1.5 cursor-pointer"
          >
            <i className="fas fa-arrows-rotate text-[11px] text-pink-400"></i>
            <span>Test All</span>
          </button>
        </div>
      </div>

      {/* Metric Stat Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-4 pb-4 shrink-0">
        <div className="p-3.5 rounded-2xl glass-panel border border-white/10 flex items-center justify-between">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-gray-400">Ecosystem Apps</div>
            <div className="text-lg font-black text-white mt-0.5">{stats.total}</div>
          </div>
          <div className="w-8 h-8 rounded-xl bg-pink-500/10 text-pink-400 flex items-center justify-center border border-pink-500/20">
            <i className="fas fa-cubes text-xs"></i>
          </div>
        </div>

        <div className="p-3.5 rounded-2xl glass-panel border border-white/10 flex items-center justify-between">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-gray-400">Active Connected</div>
            <div className="text-lg font-black text-emerald-400 mt-0.5">{stats.connected}</div>
          </div>
          <div className="w-8 h-8 rounded-xl bg-emerald-500/10 text-emerald-400 flex items-center justify-center border border-emerald-500/20">
            <i className="fas fa-link text-xs"></i>
          </div>
        </div>

        <div className="p-3.5 rounded-2xl glass-panel border border-white/10 flex items-center justify-between">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-gray-400">Available to Add</div>
            <div className="text-lg font-black text-gray-300 mt-0.5">{stats.disconnected}</div>
          </div>
          <div className="w-8 h-8 rounded-xl bg-purple-500/10 text-purple-400 flex items-center justify-center border border-purple-500/20">
            <i className="fas fa-plug text-xs"></i>
          </div>
        </div>

        <div className="p-3.5 rounded-2xl glass-panel border border-white/10 flex items-center justify-between">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-gray-400">Health Score</div>
            <div className="text-lg font-black text-cyan-400 mt-0.5">{stats.healthPercent}%</div>
          </div>
          <div className="w-8 h-8 rounded-xl bg-cyan-500/10 text-cyan-400 flex items-center justify-center border border-cyan-500/20">
            <i className="fas fa-heart-pulse text-xs"></i>
          </div>
        </div>
      </div>

      {/* Main View Mode Selector */}
      <div className="flex items-center justify-between border-b border-white/10 pb-3 gap-3 flex-wrap shrink-0">
        <div className="flex items-center space-x-1.5 p-1 rounded-2xl bg-black/40 border border-white/10 backdrop-blur-xl">
          <button
            type="button"
            onClick={() => { onPlaySound?.('click'); setActiveTab('hub'); }}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center space-x-1.5 ${
              activeTab === 'hub'
                ? 'bg-pink-600 text-white shadow-md'
                : 'text-gray-400 hover:text-white'
            }`}
          >
            <i className="fas fa-plug-circle-check text-xs"></i>
            <span>Integrations Hub</span>
          </button>

          <button
            type="button"
            onClick={() => { onPlaySound?.('click'); setActiveTab('store'); }}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center space-x-1.5 ${
              activeTab === 'store'
                ? 'bg-pink-600 text-white shadow-md'
                : 'text-gray-400 hover:text-white'
            }`}
          >
            <i className="fas fa-store text-xs"></i>
            <span>Browse Store</span>
          </button>

          <button
            type="button"
            onClick={() => { onPlaySound?.('click'); setActiveTab('dashboard'); }}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center space-x-1.5 ${
              activeTab === 'dashboard'
                ? 'bg-pink-600 text-white shadow-md'
                : 'text-gray-400 hover:text-white'
            }`}
          >
            <i className="fas fa-layer-group text-xs"></i>
            <span>Active Dashboard ({stats.connected})</span>
          </button>

          <button
            type="button"
            onClick={() => { onPlaySound?.('click'); setActiveTab('logs'); }}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center space-x-1.5 ${
              activeTab === 'logs'
                ? 'bg-pink-600 text-white shadow-md'
                : 'text-gray-400 hover:text-white'
            }`}
          >
            <i className="fas fa-clock-rotate-left text-xs"></i>
            <span>Activity Logs ({auditLogs.length})</span>
          </button>
        </div>

        {/* Search & Status Filter */}
        {activeTab !== 'logs' && activeTab !== 'hub' && (
          <div className="flex items-center space-x-2 flex-1 max-w-md justify-end">
            <div className="relative flex-1">
              <i className="fas fa-search absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-xs"></i>
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search app name, scopes, features..."
                className="w-full bg-black/40 border border-white/15 focus:border-pink-500 rounded-xl pl-8 pr-3 py-1.5 text-xs text-white placeholder-gray-500 focus:outline-none transition-all"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-white text-xs"
                >
                  <i className="fas fa-times"></i>
                </button>
              )}
            </div>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as any)}
              className="bg-black/50 border border-white/15 rounded-xl px-2.5 py-1.5 text-xs text-gray-300 focus:outline-none focus:border-pink-500"
            >
              <option value="all">All Statuses</option>
              <option value="connected">Connected Only</option>
              <option value="disconnected">Disconnected Only</option>
            </select>
          </div>
        )}
      </div>

      {/* Category Tabs (Store & Dashboard) */}
      {activeTab !== 'logs' && activeTab !== 'hub' && (
        <div className="flex items-center space-x-2 py-3 overflow-x-auto custom-scrollbar shrink-0">
          {CATEGORY_TABS.map(tab => (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                onPlaySound?.('click');
                setSelectedCategory(tab.id);
              }}
              className={`px-3 py-1 rounded-xl text-xs font-semibold whitespace-nowrap transition-all flex items-center space-x-1.5 cursor-pointer ${
                selectedCategory === tab.id
                  ? 'bg-pink-500/20 text-pink-300 border border-pink-500/40 shadow-sm'
                  : 'btn-cute-glass text-gray-300 hover:text-white'
              }`}
            >
              <i className={`fas ${tab.icon} text-[10px]`}></i>
              <span>{tab.label}</span>
            </button>
          ))}
        </div>
      )}

      {/* Content Area */}
      <div className="flex-1 overflow-y-auto custom-scrollbar pr-1 pt-1 space-y-4">

        {/* TAB 0: INTEGRATIONS HUB */}
        {activeTab === 'hub' && (
          <IntegrationsHub onPlaySound={onPlaySound} onNavigateToView={onViewChange} />
        )}

        {/* TAB 1: STORE / ALL INTEGRATIONS */}
        {activeTab === 'store' && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5 pb-12">
            {filteredPlugins.map(plugin => {
              const connectedRecord = connectedMap.get(plugin.id);
              const isConnected = connectedRecord?.status === 'connected';

              return (
                <div
                  key={plugin.id}
                  className={`p-4 rounded-2xl glass-panel border transition-all duration-300 flex flex-col justify-between group hover:border-pink-500/40 ${
                    isConnected ? 'border-emerald-500/30 shadow-[0_4px_20px_rgba(16,185,129,0.08)]' : 'border-white/10'
                  }`}
                >
                  {/* Top Bar */}
                  <div>
                    <div className="flex items-start justify-between">
                      <div className="flex items-center space-x-3">
                        <div
                          className="w-11 h-11 rounded-2xl flex items-center justify-center text-lg text-white shadow-md relative"
                          style={{ backgroundColor: `${plugin.brandColor || '#333'}25`, border: `1px solid ${plugin.brandColor || '#fff'}40` }}
                        >
                          <i className={`fab ${plugin.icon} text-base`} style={{ color: plugin.brandColor || '#fff' }}></i>
                        </div>

                        <div>
                          <div className="flex items-center space-x-1.5">
                            <h3 className="text-sm font-bold text-white group-hover:text-pink-300 transition-colors">
                              {plugin.name}
                            </h3>
                            {plugin.isCustom && (
                              <span className="px-1.5 py-0.2 rounded text-[8px] font-mono bg-purple-500/20 text-purple-300 border border-purple-500/30">
                                Custom
                              </span>
                            )}
                          </div>
                          <span className="text-[10px] uppercase font-bold text-gray-400 tracking-wider">
                            {plugin.category}
                          </span>
                        </div>
                      </div>

                      {/* Status Indicator */}
                      <div>
                        {isConnected ? (
                          <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 text-[9px] font-bold flex items-center space-x-1">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
                            <span>Connected</span>
                          </span>
                        ) : plugin.apiSupportLevel === 'limited' ? (
                          <span className="px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30 text-[9px] font-bold">
                            Limited API
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-full bg-white/5 text-gray-400 border border-white/10 text-[9px] font-bold">
                            Disconnected
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Description */}
                    <p className="text-xs text-gray-300 mt-2.5 line-clamp-2 leading-relaxed">
                      {plugin.description}
                    </p>

                    {/* Limitations or Details */}
                    {plugin.limitationsNote && (
                      <div className="mt-2 p-2 rounded-xl bg-amber-500/10 border border-amber-500/20 text-[10px] text-amber-300 flex items-start space-x-1.5">
                        <i className="fas fa-triangle-exclamation text-[10px] mt-0.5 shrink-0"></i>
                        <span className="leading-tight">{plugin.limitationsNote}</span>
                      </div>
                    )}

                    {/* Scopes Badge */}
                    <div className="mt-3 flex items-center space-x-1 text-[10px] text-gray-400">
                      <i className="fas fa-shield-halved text-[9px] text-pink-400"></i>
                      <span>{plugin.availableScopes.length} Scopes:</span>
                      <span className="text-gray-300 truncate font-mono">
                        {plugin.availableScopes.slice(0, 2).join(', ')}
                        {plugin.availableScopes.length > 2 ? ` +${plugin.availableScopes.length - 2}` : ''}
                      </span>
                    </div>

                    {/* Connected Account Details */}
                    {isConnected && connectedRecord && (
                      <div className="mt-2.5 p-2 rounded-xl bg-emerald-950/30 border border-emerald-500/20 flex items-center justify-between text-[10px]">
                        <span className="text-emerald-300 font-semibold truncate max-w-[170px]">
                          {connectedRecord.accountName}
                        </span>
                        <span className="text-gray-400 font-mono text-[9px]">
                          {connectedRecord.lastSyncedAt ? new Date(connectedRecord.lastSyncedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'Live'}
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Actions Bar */}
                  <div className="mt-4 pt-3 border-t border-white/10 flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        onPlaySound?.('click');
                        setViewingPermissionsPlugin(plugin);
                      }}
                      className="px-2.5 py-1.5 rounded-lg btn-cute-glass text-[11px] font-semibold text-gray-300 hover:text-white flex items-center space-x-1 cursor-pointer"
                      title="Inspect API actions and permissions"
                    >
                      <i className="fas fa-key text-[10px] text-pink-400"></i>
                      <span>Permissions</span>
                    </button>

                    <div className="flex items-center space-x-1.5">
                      {isConnected ? (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              onPlaySound?.('click');
                              setManagingApp({ plugin, record: connectedRecord! });
                            }}
                            className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-[11px] font-bold transition-all cursor-pointer flex items-center space-x-1"
                          >
                            <i className="fas fa-sliders text-[10px]"></i>
                            <span>Manage</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDisconnect(plugin.id)}
                            className="w-7 h-7 rounded-xl bg-red-500/10 hover:bg-red-500/25 border border-red-500/30 text-red-400 flex items-center justify-center transition-all cursor-pointer"
                            title="Disconnect application"
                          >
                            <i className="fas fa-unlink text-[10px]"></i>
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleOpenConnect(plugin)}
                          className="px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-pink-600 to-purple-600 hover:from-pink-500 hover:to-purple-500 text-white text-xs font-bold shadow-sm transition-all flex items-center space-x-1 cursor-pointer active:scale-95"
                        >
                          <i className="fas fa-plug text-[10px]"></i>
                          <span>Connect</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* TAB 2: ACTIVE DASHBOARD */}
        {activeTab === 'dashboard' && (
          <div className="space-y-4 pb-12">
            {connectedApps.filter(a => a.status === 'connected').length === 0 ? (
              <div className="p-12 text-center rounded-3xl glass-panel border border-white/10 space-y-3">
                <div className="w-12 h-12 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center mx-auto text-gray-400">
                  <i className="fas fa-plug text-xl"></i>
                </div>
                <h3 className="text-base font-bold text-white">No Connected Applications</h3>
                <p className="text-xs text-gray-400 max-w-sm mx-auto">
                  Browse the Universal Plugin Store to link Spotify, GitHub, Google Calendar, Telegram, Slack, or add your own custom API connectors.
                </p>
                <button
                  type="button"
                  onClick={() => setActiveTab('store')}
                  className="px-4 py-2 rounded-xl bg-gradient-to-r from-pink-600 to-purple-600 text-white text-xs font-bold shadow-md cursor-pointer mt-2"
                >
                  Browse Available Apps
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {connectedApps.filter(a => a.status === 'connected').map(app => {
                  const plugin = getPluginById(app.pluginId);
                  const isSyncing = syncingPluginId === app.pluginId;

                  return (
                    <div
                      key={app.id}
                      className="p-5 rounded-3xl glass-panel border border-emerald-500/30 flex flex-col justify-between shadow-lg space-y-4"
                    >
                      <div className="flex items-start justify-between">
                        <div className="flex items-center space-x-3.5">
                          <div
                            className="w-12 h-12 rounded-2xl flex items-center justify-center text-xl text-white shadow"
                            style={{ backgroundColor: `${plugin?.brandColor || '#10b981'}30`, border: `1px solid ${plugin?.brandColor || '#10b981'}50` }}
                          >
                            <i className={`fab ${plugin?.icon || 'fa-cubes'}`} style={{ color: plugin?.brandColor || '#fff' }}></i>
                          </div>
                          <div>
                            <div className="flex items-center space-x-2">
                              <h3 className="text-base font-extrabold text-white">{app.name}</h3>
                              <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 text-[9px] font-bold">
                                Live Active
                              </span>
                            </div>
                            <p className="text-xs text-emerald-400 font-semibold mt-0.5">
                              {app.accountName || 'Authorized User'}
                            </p>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleSyncApp(app.pluginId)}
                          disabled={isSyncing}
                          className="w-8 h-8 rounded-xl btn-cute-glass flex items-center justify-center text-gray-300 hover:text-white cursor-pointer"
                          title="Run live health ping"
                        >
                          <i className={`fas fa-rotate text-xs ${isSyncing ? 'fa-spin text-pink-400' : ''}`}></i>
                        </button>
                      </div>

                      {/* Health & Sync stats */}
                      <div className="grid grid-cols-2 gap-2 text-[11px] bg-black/30 p-3 rounded-2xl border border-white/5">
                        <div>
                          <span className="text-gray-400 block text-[9px] uppercase font-bold">Health Status</span>
                          <span className="text-emerald-400 font-bold flex items-center space-x-1 mt-0.5">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>
                            <span>{app.health === 'healthy' ? 'Operational' : 'Needs Attention'}</span>
                          </span>
                        </div>
                        <div>
                          <span className="text-gray-400 block text-[9px] uppercase font-bold">Last Synchronized</span>
                          <span className="text-gray-200 font-mono mt-0.5 block">
                            {app.lastSyncedAt ? new Date(app.lastSyncedAt).toLocaleTimeString() : 'Recent'}
                          </span>
                        </div>
                      </div>

                      {/* Scopes tag list */}
                      <div className="space-y-1">
                        <span className="text-[10px] text-gray-400 uppercase font-bold tracking-wider">Authorized Scopes:</span>
                        <div className="flex flex-wrap gap-1">
                          {app.scopes.map((s, idx) => (
                            <span key={idx} className="px-2 py-0.5 rounded-md bg-white/5 border border-white/10 text-[9px] font-mono text-gray-300">
                              {s}
                            </span>
                          ))}
                        </div>
                      </div>

                      {/* Actions */}
                      <div className="flex items-center justify-between pt-2 border-t border-white/10">
                        {plugin && (
                          <button
                            type="button"
                            onClick={() => setManagingApp({ plugin, record: app })}
                            className="px-3.5 py-1.5 rounded-xl bg-pink-600 hover:bg-pink-500 text-white text-xs font-bold transition-all cursor-pointer flex items-center space-x-1.5"
                          >
                            <i className="fas fa-play text-[10px]"></i>
                            <span>Test API Action</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleDisconnect(app.pluginId)}
                          className="px-3 py-1.5 rounded-xl bg-red-500/10 hover:bg-red-500/20 text-red-300 border border-red-500/30 text-xs font-bold transition-all cursor-pointer"
                        >
                          Disconnect
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* TAB 3: AUDIT & INTEGRATION LOGS */}
        {activeTab === 'logs' && (
          <div className="space-y-3 pb-12">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-gray-400 uppercase tracking-wider">
                Real-Time Integration Event Logs
              </span>
              <span className="text-[10px] font-mono text-gray-400">
                {auditLogs.length} total events captured
              </span>
            </div>

            {auditLogs.length === 0 ? (
              <div className="p-8 text-center glass-panel border border-white/10 rounded-2xl text-gray-400 text-xs">
                No integration logs recorded yet.
              </div>
            ) : (
              <div className="space-y-2">
                {auditLogs.map(log => (
                  <div
                    key={log.id}
                    className="p-3.5 rounded-2xl glass-panel border border-white/10 flex items-start justify-between text-xs transition-all hover:border-white/20"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center space-x-2">
                        <span className={`px-2 py-0.5 rounded-md text-[9px] font-bold uppercase tracking-wider ${
                          log.status === 'success' ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30' :
                          log.status === 'failed' ? 'bg-red-500/20 text-red-300 border border-red-500/30' :
                          'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                        }`}>
                          {log.status}
                        </span>
                        <span className="font-extrabold text-white">{log.appName}</span>
                        <span className="text-gray-400 font-mono text-[10px]">({log.action})</span>
                      </div>
                      <p className="text-gray-300 leading-relaxed text-[11px]">
                        {log.details}
                      </p>
                      {log.latencyMs && (
                        <span className="text-[9px] font-mono text-pink-400">
                          Latency: {log.latencyMs}ms
                        </span>
                      )}
                    </div>
                    <span className="text-[9px] font-mono text-gray-400 shrink-0 ml-3">
                      {new Date(log.timestamp).toLocaleTimeString()}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* ==================================================== */}
      {/* MODAL 1: CONNECT APPLICATION                          */}
      {/* ==================================================== */}
      {connectingPlugin && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-black/75 backdrop-blur-md">
          <div className="w-full max-w-lg p-6 rounded-3xl glass-panel border border-pink-500/40 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto custom-scrollbar">
            <div className="flex items-start justify-between border-b border-white/10 pb-3">
              <div className="flex items-center space-x-3">
                <div
                  className="w-10 h-10 rounded-2xl flex items-center justify-center text-lg text-white"
                  style={{ backgroundColor: `${connectingPlugin.brandColor}30`, border: `1px solid ${connectingPlugin.brandColor}60` }}
                >
                  <i className={`fab ${connectingPlugin.icon}`} style={{ color: connectingPlugin.brandColor }}></i>
                </div>
                <div>
                  <h3 className="text-base font-black text-white">Connect {connectingPlugin.name}</h3>
                  <span className="text-[10px] uppercase font-bold text-gray-400">{connectingPlugin.category} Integration</span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setConnectingPlugin(null)}
                className="text-gray-400 hover:text-white p-1"
              >
                <i className="fas fa-times text-sm"></i>
              </button>
            </div>

            {connectError && (
              <div className="p-3 rounded-xl bg-red-950/60 border border-red-500/40 text-red-300 text-xs flex items-start space-x-2">
                <i className="fas fa-circle-exclamation mt-0.5 shrink-0 text-red-400"></i>
                <span>{connectError}</span>
              </div>
            )}

            {connectingPlugin.limitationsNote && (
              <div className="p-3 rounded-xl bg-amber-950/40 border border-amber-500/30 text-amber-300 text-xs">
                <strong>Platform Notice:</strong> {connectingPlugin.limitationsNote}
              </div>
            )}

            {/* Account Display Name Input */}
            <div className="space-y-1">
              <label className="text-xs font-bold text-gray-300">Account Nickname (Optional)</label>
              <input
                type="text"
                value={accountNameInput}
                onChange={(e) => setAccountNameInput(e.target.value)}
                placeholder={`e.g. My ${connectingPlugin.name}`}
                className="w-full bg-black/50 border border-white/15 focus:border-pink-500 rounded-xl px-3 py-2 text-xs text-white focus:outline-none"
              />
            </div>

            {/* Required Credentials Form */}
            {connectingPlugin.requiredCredentials && connectingPlugin.requiredCredentials.length > 0 && (
              <div className="space-y-3 pt-1">
                <span className="text-xs font-black uppercase tracking-wider text-pink-400">Authentication Credentials</span>
                {connectingPlugin.requiredCredentials.map(field => (
                  <div key={field.key} className="space-y-1">
                    <label className="text-xs font-semibold text-gray-200">{field.label}</label>
                    <input
                      type={field.type}
                      value={credentialValues[field.key] || ''}
                      onChange={(e) => setCredentialValues({ ...credentialValues, [field.key]: e.target.value })}
                      placeholder={field.placeholder}
                      className="w-full bg-black/60 border border-white/20 focus:border-pink-500 rounded-xl px-3 py-2 text-xs text-white focus:outline-none font-mono"
                    />
                    {field.hint && (
                      <span className="text-[10px] text-gray-400 block">{field.hint}</span>
                    )}
                  </div>
                ))}
              </div>
            )}

            {/* Scopes Selection */}
            {connectingPlugin.availableScopes.length > 0 && (
              <div className="space-y-2 pt-1">
                <span className="text-xs font-black uppercase tracking-wider text-purple-400">Requested Permissions (Scopes)</span>
                <div className="space-y-1.5 max-h-36 overflow-y-auto custom-scrollbar p-2 bg-black/40 rounded-xl border border-white/10">
                  {connectingPlugin.availableScopes.map(scope => {
                    const isChecked = selectedScopes.includes(scope);
                    return (
                      <label key={scope} className="flex items-center space-x-2 text-[11px] text-gray-300 cursor-pointer hover:text-white">
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={(e) => {
                            if (e.target.checked) setSelectedScopes([...selectedScopes, scope]);
                            else setSelectedScopes(selectedScopes.filter(s => s !== scope));
                          }}
                          className="rounded border-white/20 text-pink-600 focus:ring-0"
                        />
                        <span className="font-mono text-[10px] truncate">{scope}</span>
                      </label>
                    );
                  })}
                </div>
              </div>
            )}

            {connectingPlugin.documentationUrl && (
              <div className="text-[11px] text-gray-400 flex items-center space-x-1.5">
                <i className="fas fa-book text-[10px] text-pink-400"></i>
                <span>Need setup instructions?</span>
                <a
                  href={connectingPlugin.documentationUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-pink-400 hover:underline font-semibold"
                >
                  View Official API Docs
                </a>
              </div>
            )}

            {/* Submit / Cancel Buttons */}
            <div className="flex items-center justify-end space-x-2 pt-3 border-t border-white/10">
              <button
                type="button"
                onClick={() => setConnectingPlugin(null)}
                className="px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-gray-300 text-xs font-medium cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSubmitConnect}
                disabled={isSubmitting}
                className="px-5 py-2 rounded-xl bg-gradient-to-r from-pink-600 to-purple-600 hover:from-pink-500 hover:to-purple-500 text-white text-xs font-bold shadow-md transition-all active:scale-95 disabled:opacity-50 cursor-pointer flex items-center space-x-1.5"
              >
                {isSubmitting ? (
                  <>
                    <i className="fas fa-spinner fa-spin text-xs"></i>
                    <span>Verifying Credentials...</span>
                  </>
                ) : (
                  <>
                    <i className="fas fa-shield-check text-xs"></i>
                    <span>Verify &amp; Connect</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================================================== */}
      {/* MODAL 2: MANAGE & TEST INTEGRATION ACTIONS            */}
      {/* ==================================================== */}
      {managingApp && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-black/75 backdrop-blur-md">
          <div className="w-full max-w-xl p-6 rounded-3xl glass-panel border border-emerald-500/40 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto custom-scrollbar">
            <div className="flex items-start justify-between border-b border-white/10 pb-3">
              <div className="flex items-center space-x-3">
                <div
                  className="w-10 h-10 rounded-2xl flex items-center justify-center text-lg text-white"
                  style={{ backgroundColor: `${managingApp.plugin.brandColor}30`, border: `1px solid ${managingApp.plugin.brandColor}60` }}
                >
                  <i className={`fab ${managingApp.plugin.icon}`} style={{ color: managingApp.plugin.brandColor }}></i>
                </div>
                <div>
                  <h3 className="text-base font-black text-white">{managingApp.plugin.name} Manager</h3>
                  <span className="text-[10px] text-emerald-400 font-semibold">{managingApp.record.accountName}</span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setManagingApp(null)}
                className="text-gray-400 hover:text-white p-1"
              >
                <i className="fas fa-times text-sm"></i>
              </button>
            </div>

            {/* Test Action Launcher */}
            <div className="space-y-2">
              <span className="text-xs font-black uppercase tracking-wider text-pink-400">Supported AI Actions &amp; Live Tests</span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {managingApp.plugin.actions.map(action => (
                  <button
                    key={action.id}
                    type="button"
                    disabled={actionLoading}
                    onClick={() => handleRunActionTest(managingApp.plugin.id, action.id)}
                    className="p-3 rounded-2xl bg-black/40 hover:bg-black/60 border border-white/10 hover:border-pink-500/40 text-left transition-all cursor-pointer group"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-white group-hover:text-pink-300">{action.name}</span>
                      <i className="fas fa-bolt text-[10px] text-pink-400"></i>
                    </div>
                    <p className="text-[10px] text-gray-400 mt-1 line-clamp-2">{action.description}</p>
                  </button>
                ))}
              </div>
            </div>

            {/* Test Result Inspector */}
            {actionLoading && (
              <div className="p-4 rounded-2xl bg-black/40 border border-white/10 text-center text-xs text-pink-300 animate-pulse">
                <i className="fas fa-circle-notch fa-spin mr-2"></i>
                Executing official API action...
              </div>
            )}

            {actionTestResult && (
              <div className="space-y-1.5 pt-2">
                <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-400">Execution Output:</span>
                <div className="p-3 rounded-2xl bg-black/70 border border-white/15 overflow-x-auto max-h-48 custom-scrollbar">
                  <pre className="text-[10px] font-mono text-emerald-300 whitespace-pre-wrap">
                    {JSON.stringify(actionTestResult.data || actionTestResult.error, null, 2)}
                  </pre>
                </div>
              </div>
            )}

            {/* Masked Credentials info */}
            {managingApp.record.credentialsMasked && (
              <div className="space-y-1 pt-2">
                <span className="text-[10px] font-bold uppercase tracking-wider text-gray-400">Stored Credentials (Encrypted):</span>
                <div className="grid grid-cols-2 gap-2">
                  {Object.entries(managingApp.record.credentialsMasked).map(([k, v]) => (
                    <div key={k} className="p-2 rounded-xl bg-black/40 border border-white/5 text-[10px] font-mono truncate">
                      <span className="text-gray-400">{k}: </span>
                      <span className="text-pink-300">{v}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Disconnect & Close */}
            <div className="flex items-center justify-between pt-3 border-t border-white/10">
              <button
                type="button"
                onClick={() => handleDisconnect(managingApp.plugin.id)}
                className="px-3.5 py-1.5 rounded-xl bg-red-500/10 hover:bg-red-500/20 text-red-300 border border-red-500/30 text-xs font-bold cursor-pointer"
              >
                Disconnect App
              </button>
              <button
                type="button"
                onClick={() => setManagingApp(null)}
                className="px-4 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================================================== */}
      {/* MODAL 3: PERMISSIONS & AVAILABLE SCOPES INSPECTOR     */}
      {/* ==================================================== */}
      {viewingPermissionsPlugin && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-black/75 backdrop-blur-md">
          <div className="w-full max-w-md p-6 rounded-3xl glass-panel border border-white/20 shadow-2xl space-y-4">
            <div className="flex items-start justify-between border-b border-white/10 pb-3">
              <div className="flex items-center space-x-2.5">
                <i className={`fab ${viewingPermissionsPlugin.icon} text-lg`} style={{ color: viewingPermissionsPlugin.brandColor }}></i>
                <div>
                  <h3 className="text-sm font-black text-white">{viewingPermissionsPlugin.name} Permissions</h3>
                  <span className="text-[10px] text-gray-400">API Capabilities &amp; Access Controls</span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setViewingPermissionsPlugin(null)}
                className="text-gray-400 hover:text-white p-1"
              >
                <i className="fas fa-times text-sm"></i>
              </button>
            </div>

            <div className="space-y-3">
              <div className="space-y-1">
                <span className="text-xs font-bold text-gray-300">Available Scopes:</span>
                <div className="space-y-1 p-2 rounded-xl bg-black/50 border border-white/10 max-h-40 overflow-y-auto custom-scrollbar">
                  {viewingPermissionsPlugin.availableScopes.map((scope, idx) => (
                    <div key={idx} className="flex items-center space-x-2 text-[10px] font-mono text-gray-300">
                      <span className="w-1.5 h-1.5 rounded-full bg-pink-400"></span>
                      <span>{scope}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="space-y-1">
                <span className="text-xs font-bold text-gray-300">Supported AI Actions:</span>
                <div className="space-y-1.5">
                  {viewingPermissionsPlugin.actions.map(action => (
                    <div key={action.id} className="p-2 rounded-xl bg-black/30 border border-white/5 text-[11px]">
                      <div className="flex items-center space-x-1.5 font-bold text-white">
                        <span>{action.name}</span>
                        {action.dangerous && (
                          <span className="px-1.5 py-0.2 rounded text-[8px] bg-amber-500/20 text-amber-300 border border-amber-500/30">
                            Requires User Confirmation
                          </span>
                        )}
                      </div>
                      <p className="text-[10px] text-gray-400 mt-0.5">{action.description}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="pt-2 text-right">
              <button
                type="button"
                onClick={() => setViewingPermissionsPlugin(null)}
                className="px-4 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================================================== */}
      {/* MODAL 4: ADD CUSTOM APP CONNECTOR                     */}
      {/* ==================================================== */}
      {showCustomAppModal && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-black/75 backdrop-blur-md">
          <form
            onSubmit={handleCreateCustomApp}
            className="w-full max-w-lg p-6 rounded-3xl glass-panel border border-purple-500/40 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto custom-scrollbar"
          >
            <div className="flex items-start justify-between border-b border-white/10 pb-3">
              <div className="flex items-center space-x-2.5">
                <div className="w-10 h-10 rounded-2xl bg-purple-500/20 border border-purple-500/40 flex items-center justify-center text-purple-400">
                  <i className="fas fa-plus text-base"></i>
                </div>
                <div>
                  <h3 className="text-base font-black text-white">Add Custom App Connector</h3>
                  <p className="text-[10px] text-gray-400">Connect private microservices, webhooks, or enterprise REST APIs.</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowCustomAppModal(false)}
                className="text-gray-400 hover:text-white p-1"
              >
                <i className="fas fa-times text-sm"></i>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-bold text-gray-200">Application Name *</label>
                <input
                  type="text"
                  required
                  value={customAppName}
                  onChange={(e) => setCustomAppName(e.target.value)}
                  placeholder="e.g. My Company CRM"
                  className="w-full bg-black/50 border border-white/15 focus:border-purple-500 rounded-xl px-3 py-2 text-xs text-white focus:outline-none"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-gray-200">Category</label>
                <select
                  value={customAppCategory}
                  onChange={(e) => setCustomAppCategory(e.target.value as any)}
                  className="w-full bg-black/50 border border-white/15 focus:border-purple-500 rounded-xl px-3 py-2 text-xs text-white focus:outline-none"
                >
                  <option value="business">Business Tools</option>
                  <option value="developer">Developer Tools</option>
                  <option value="messaging">Messaging</option>
                  <option value="productivity">Productivity</option>
                  <option value="other">Other Services</option>
                </select>
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-gray-200">Base API URL *</label>
              <input
                type="url"
                required
                value={customAppBaseUrl}
                onChange={(e) => setCustomAppBaseUrl(e.target.value)}
                placeholder="https://api.mycompany.com/v1"
                className="w-full bg-black/50 border border-white/15 focus:border-purple-500 rounded-xl px-3 py-2 text-xs text-white font-mono focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-bold text-gray-200">Auth Method</label>
                <select
                  value={customAppAuthType}
                  onChange={(e) => setCustomAppAuthType(e.target.value as any)}
                  className="w-full bg-black/50 border border-white/15 focus:border-purple-500 rounded-xl px-3 py-2 text-xs text-white focus:outline-none"
                >
                  <option value="token">Bearer Token (Authorization Header)</option>
                  <option value="api_key">Custom Header API Key</option>
                  <option value="webhook">Incoming Webhook URL</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-gray-200">Auth Header Name</label>
                <input
                  type="text"
                  value={customAppHeaderName}
                  onChange={(e) => setCustomAppHeaderName(e.target.value)}
                  placeholder="Authorization or X-API-Key"
                  className="w-full bg-black/50 border border-white/15 focus:border-purple-500 rounded-xl px-3 py-2 text-xs text-white font-mono focus:outline-none"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-gray-200">Required Permissions (Comma-separated)</label>
              <input
                type="text"
                value={customAppScopes}
                onChange={(e) => setCustomAppScopes(e.target.value)}
                placeholder="read, write, admin"
                className="w-full bg-black/50 border border-white/15 focus:border-purple-500 rounded-xl px-3 py-2 text-xs text-white font-mono focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-bold text-gray-200">Documentation URL</label>
                <input
                  type="url"
                  value={customAppDocsUrl}
                  onChange={(e) => setCustomAppDocsUrl(e.target.value)}
                  placeholder="https://docs.mycompany.com"
                  className="w-full bg-black/50 border border-white/15 focus:border-purple-500 rounded-xl px-3 py-2 text-xs text-white font-mono focus:outline-none"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-gray-200">Webhook URL (Optional)</label>
                <input
                  type="url"
                  value={customAppWebhookUrl}
                  onChange={(e) => setCustomAppWebhookUrl(e.target.value)}
                  placeholder="https://mycompany.com/webhook"
                  className="w-full bg-black/50 border border-white/15 focus:border-purple-500 rounded-xl px-3 py-2 text-xs text-white font-mono focus:outline-none"
                />
              </div>
            </div>

            <div className="flex items-center justify-end space-x-2 pt-3 border-t border-white/10">
              <button
                type="button"
                onClick={() => setShowCustomAppModal(false)}
                className="px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-gray-300 text-xs font-medium cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-xl bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-500 hover:to-pink-500 text-white text-xs font-bold shadow-md cursor-pointer"
              >
                Register Custom Connector
              </button>
            </div>
          </form>
        </div>
      )}

    </div>
  );
};
