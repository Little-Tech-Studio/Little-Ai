import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  IntegrationCategory,
  IntegrationPlugin,
  ConnectedAppRecord,
  IntegrationAuditLog
} from '../types';
import {
  getAllPlugins,
  getPluginById,
  searchPlugins
} from '../services/pluginRegistry';
import {
  getStoredConnectedApps,
  subscribeToIntegrations,
  connectIntegration,
  disconnectIntegration,
  syncIntegration,
  executeIntegrationAction,
  subscribeToAuditLogs
} from '../services/integrationService';

interface IntegrationsHubProps {
  onPlaySound?: (type: 'click' | 'settings' | 'scroll' | 'outside') => void;
  onNavigateToView?: (view: any) => void;
}

const CATEGORIES: Array<{ id: IntegrationCategory | 'all'; label: string; icon: string }> = [
  { id: 'all', label: 'All Integrations', icon: 'fa-cubes' },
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

export const IntegrationsHub: React.FC<IntegrationsHubProps> = ({
  onPlaySound
}) => {
  const [plugins, setPlugins] = useState<IntegrationPlugin[]>([]);
  const [connectedApps, setConnectedApps] = useState<ConnectedAppRecord[]>([]);
  const [auditLogs, setAuditLogs] = useState<IntegrationAuditLog[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<IntegrationCategory | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'disconnected'>('all');

  // Modals state
  const [selectedPlugin, setSelectedPlugin] = useState<IntegrationPlugin | null>(null);
  const [modalMode, setModalMode] = useState<'connect' | 'manage' | null>(null);
  const [connectTab, setConnectTab] = useState<'oauth' | 'manual'>('oauth');

  // OAuth Handshake State
  const [pendingHandshakePlatform, setPendingHandshakePlatform] = useState<string | null>(null);
  const [handshakeStatus, setHandshakeStatus] = useState<string | null>(null);

  // Manual Credentials State
  const [credentialInputs, setCredentialInputs] = useState<Record<string, string>>({});
  const [selectedScopes, setSelectedScopes] = useState<string[]>([]);
  const [accountNickname, setAccountNickname] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Manage Action Test State
  const [testingActionId, setTestingActionId] = useState<string | null>(null);
  const [actionTestOutput, setActionTestOutput] = useState<{ actionId: string; result?: any; error?: string } | null>(null);
  const [isRefreshingToken, setIsRefreshingToken] = useState(false);

  // Load plugins and subscribe to integration state
  useEffect(() => {
    setPlugins(getAllPlugins());
    const unsubApps = subscribeToIntegrations(apps => setConnectedApps(apps));
    const unsubLogs = subscribeToAuditLogs(logs => setAuditLogs(logs));

    // Also check server-side verified OAuth status on mount
    fetchServerOAuthStatuses();

    return () => {
      unsubApps();
      unsubLogs();
    };
  }, []);

  // Fetch verified active status from backend OAuth router
  const fetchServerOAuthStatuses = async () => {
    try {
      const res = await fetch('/api/oauth/accounts');
      if (res.ok) {
        const data = await res.json();
        if (data.statuses && Array.isArray(data.statuses)) {
          // If any status returned isConnected === true, make sure it reflects
          console.log('[IntegrationsHub] Verified OAuth accounts:', data.statuses);
        }
      }
    } catch (e) {
      // Ignore network errors
    }
  };

  // Listen for OAuth Popup PostMessages (e.g. from /auth/callback)
  useEffect(() => {
    const handleAuthMessage = async (event: MessageEvent) => {
      if (event.data && event.data.type === 'OAUTH_AUTH_SUCCESS') {
        const { code, state } = event.data;
        console.log('[IntegrationsHub] Received OAuth handshake callback:', { code: code ? '***' : '', state });
        if (pendingHandshakePlatform) {
          setHandshakeStatus('Completing encrypted token exchange...');
          try {
            const exchangeRes = await fetch(`/api/oauth/exchange/${pendingHandshakePlatform}`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                code,
                state,
                accountName: accountNickname.trim() || undefined
              })
            });

            const exchangeData = await exchangeRes.json();
            if (exchangeRes.ok && exchangeData.success) {
              onPlaySound?.('settings');
              setSuccessMessage(exchangeData.message || 'OAuth 2.0 handshake verified successfully! Active state enabled.');
              setPendingHandshakePlatform(null);
              setHandshakeStatus(null);
              // Refresh connected apps list
              setTimeout(() => {
                setModalMode(null);
                setSelectedPlugin(null);
              }, 1200);
            } else {
              onPlaySound?.('outside');
              setErrorMessage(exchangeData.error || 'OAuth token exchange failed.');
              setPendingHandshakePlatform(null);
              setHandshakeStatus(null);
            }
          } catch (err: any) {
            onPlaySound?.('outside');
            setErrorMessage(`Failed to complete exchange: ${err.message}`);
            setPendingHandshakePlatform(null);
            setHandshakeStatus(null);
          }
        }
      }
    };

    window.addEventListener('message', handleAuthMessage);
    return () => window.removeEventListener('message', handleAuthMessage);
  }, [pendingHandshakePlatform, accountNickname, onPlaySound]);

  // Lookup map of active connected apps
  const connectedMap = useMemo(() => {
    const map = new Map<string, ConnectedAppRecord>();
    connectedApps.forEach(a => {
      if (a.status === 'connected') {
        map.set(a.pluginId, a);
      }
    });
    return map;
  }, [connectedApps]);

  // Filtered plugins based on search, category, and connection status
  const filteredPlugins = useMemo(() => {
    let list = searchPlugins(searchQuery, selectedCategory);
    if (statusFilter === 'active') {
      list = list.filter(p => connectedMap.has(p.id));
    } else if (statusFilter === 'disconnected') {
      list = list.filter(p => !connectedMap.has(p.id));
    }
    return list;
  }, [searchQuery, selectedCategory, statusFilter, connectedMap]);

  // Statistics
  const stats = useMemo(() => {
    const total = plugins.length;
    const activeCount = connectedMap.size;
    const disconnectedCount = Math.max(0, total - activeCount);
    return { total, activeCount, disconnectedCount };
  }, [plugins, connectedMap]);

  // Open Connect Modal
  const openConnectModal = (plugin: IntegrationPlugin) => {
    onPlaySound?.('click');
    setSelectedPlugin(plugin);
    setModalMode('connect');
    setConnectTab(plugin.authType === 'oauth2' ? 'oauth' : 'manual');
    setCredentialInputs({});
    setSelectedScopes(plugin.recommendedScopes || plugin.availableScopes || []);
    setAccountNickname('');
    setErrorMessage(null);
    setSuccessMessage(null);
    setPendingHandshakePlatform(null);
  };

  // Open Manage Modal
  const openManageModal = (plugin: IntegrationPlugin) => {
    onPlaySound?.('click');
    setSelectedPlugin(plugin);
    setModalMode('manage');
    setErrorMessage(null);
    setSuccessMessage(null);
    setActionTestOutput(null);
  };

  // Launch OAuth 2.0 Popup Flow
  const launchOAuthPopup = async () => {
    if (!selectedPlugin) return;
    onPlaySound?.('click');
    setErrorMessage(null);
    setSuccessMessage(null);
    setPendingHandshakePlatform(selectedPlugin.id);
    setHandshakeStatus('Requesting OAuth authorization URL...');

    try {
      const res = await fetch(`/api/oauth/auth-url/${selectedPlugin.id}`);
      if (!res.ok) {
        throw new Error(`OAuth provider ${selectedPlugin.id} configuration error.`);
      }
      const data = await res.json();
      if (!data.authUrl) {
        throw new Error('No authorization URL returned from OAuth router.');
      }

      setHandshakeStatus('Awaiting provider authorization in popup...');
      const width = 600;
      const height = 750;
      const left = window.screen.width / 2 - width / 2;
      const top = window.screen.height / 2 - height / 2;

      const popup = window.open(
        data.authUrl,
        `oauth_${selectedPlugin.id}`,
        `width=${width},height=${height},top=${top},left=${left},toolbar=no,menubar=no`
      );

      if (!popup) {
        setErrorMessage('Popup blocked by browser. Please allow popups for this site and try again.');
        setPendingHandshakePlatform(null);
        setHandshakeStatus(null);
      }
    } catch (err: any) {
      onPlaySound?.('outside');
      setErrorMessage(err.message || 'Could not initiate OAuth handshake.');
      setPendingHandshakePlatform(null);
      setHandshakeStatus(null);
    }
  };

  // Submit Manual Credentials
  const handleManualConnect = async () => {
    if (!selectedPlugin) return;
    onPlaySound?.('click');
    setIsSubmitting(true);
    setErrorMessage(null);
    setSuccessMessage(null);

    const res = await connectIntegration(
      selectedPlugin.id,
      credentialInputs,
      selectedScopes,
      accountNickname.trim() || undefined
    );

    setIsSubmitting(false);

    if (res.success) {
      onPlaySound?.('settings');
      setSuccessMessage(res.message);
      setTimeout(() => {
        setModalMode(null);
        setSelectedPlugin(null);
      }, 1000);
    } else {
      onPlaySound?.('outside');
      setErrorMessage(res.message || 'Connection failed.');
    }
  };

  // Disconnect / Revoke handler
  const handleRevokeConnection = async (pluginId: string) => {
    if (!window.confirm(`Are you sure you want to revoke authorization and disconnect ${pluginId}? Stored encrypted tokens will be permanently deleted.`)) {
      return;
    }
    onPlaySound?.('click');

    // 1. Revoke on OAuth router
    try {
      await fetch(`/api/oauth/revoke/${pluginId}`, { method: 'POST' });
    } catch (e) {
      // Continue with local disconnect
    }

    // 2. Disconnect in integrations store
    const res = await disconnectIntegration(pluginId);
    setModalMode(null);
    setSelectedPlugin(null);
    console.log(res.message);
  };

  // Refresh Token manually in Manage Modal
  const handleRefreshToken = async (pluginId: string) => {
    onPlaySound?.('click');
    setIsRefreshingToken(true);
    setErrorMessage(null);
    setSuccessMessage(null);

    try {
      const res = await fetch(`/api/oauth/refresh/${pluginId}`, { method: 'POST' });
      const data = await res.json();
      setIsRefreshingToken(false);

      if (res.ok && data.success) {
        onPlaySound?.('settings');
        setSuccessMessage(data.message || 'Access token refreshed successfully.');
      } else {
        onPlaySound?.('outside');
        setErrorMessage(data.error || 'Token refresh failed.');
      }
    } catch (err: any) {
      setIsRefreshingToken(false);
      onPlaySound?.('outside');
      setErrorMessage(err.message || 'Failed to communicate with token service.');
    }
  };

  // Test API Action in Manage Modal
  const handleRunActionTest = async (pluginId: string, actionId: string) => {
    onPlaySound?.('click');
    setTestingActionId(actionId);
    setActionTestOutput(null);

    const res = await executeIntegrationAction(pluginId, actionId, {}, true);
    setTestingActionId(null);

    if (res.success) {
      setActionTestOutput({ actionId, result: res.result || res.message });
    } else {
      setActionTestOutput({ actionId, error: res.error || 'Action execution failed.' });
    }
  };

  return (
    <div className="w-full flex flex-col space-y-4 animate-in fade-in duration-300">
      
      {/* Top Banner & Statistics */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-white/10">
        <div>
          <div className="flex items-center space-x-2.5">
            <div className="w-8 h-8 bg-transparent flex items-center justify-center shrink-0">
              <img src="/assets/aistudio/file_000000001d648208b41597b0b973c41d_46c5f3da.png" alt="Brand Icon" className="w-full h-full object-contain" />
            </div>
            <h2 className="text-lg font-black tracking-tight text-white uppercase">
              Integrations Hub
            </h2>
            <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 text-[10px] font-bold border border-emerald-500/30">
              Verified OAuth 2.0
            </span>
          </div>
          <p className="text-xs text-gray-400 mt-0.5">
            Connect Little AI with official external services. Active state requires a successful OAuth handshake.
          </p>
        </div>

        {/* Quick Stats Pills */}
        <div className="flex items-center space-x-2">
          <div className="px-3 py-1.5 rounded-xl glass-panel border border-emerald-500/30 flex items-center space-x-2">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
            <span className="text-xs font-bold text-emerald-300">{stats.activeCount} Active</span>
          </div>
          <div className="px-3 py-1.5 rounded-xl glass-panel border border-white/10 flex items-center space-x-2">
            <span className="w-2 h-2 rounded-full bg-gray-500"></span>
            <span className="text-xs font-bold text-gray-400">{stats.disconnectedCount} Disconnected</span>
          </div>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        {/* Category Pills */}
        <div className="flex items-center space-x-1.5 overflow-x-auto custom-scrollbar py-1">
          {CATEGORIES.map(cat => (
            <button
              key={cat.id}
              type="button"
              onClick={() => {
                onPlaySound?.('click');
                setSelectedCategory(cat.id);
              }}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all flex items-center space-x-1.5 cursor-pointer ${
                selectedCategory === cat.id
                  ? 'bg-pink-600 text-white shadow-md shadow-pink-600/30'
                  : 'btn-cute-glass text-gray-300 hover:text-white'
              }`}
            >
              <i className={`fas ${cat.icon} text-[10px]`}></i>
              <span>{cat.label}</span>
            </button>
          ))}
        </div>

        {/* Search & Status Filter */}
        <div className="flex items-center space-x-2 shrink-0">
          <div className="relative">
            <i className="fas fa-search absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-xs"></i>
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search apps..."
              className="w-44 sm:w-56 bg-black/40 border border-white/15 focus:border-pink-500 rounded-xl pl-8 pr-3 py-1.5 text-xs text-white placeholder-gray-500 focus:outline-none"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as any)}
            className="bg-black/50 border border-white/15 rounded-xl px-2.5 py-1.5 text-xs text-gray-300 focus:outline-none focus:border-pink-500"
          >
            <option value="all">All Statuses</option>
            <option value="active">Active Only</option>
            <option value="disconnected">Disconnected</option>
          </select>
        </div>
      </div>

      {/* Grid of All Available Apps */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5 pt-1">
        {filteredPlugins.map(plugin => {
          const connectedRecord = connectedMap.get(plugin.id);
          const isActive = Boolean(connectedRecord && connectedRecord.status === 'connected');
          const isPending = pendingHandshakePlatform === plugin.id;

          return (
            <div
              key={plugin.id}
              className={`p-4 rounded-2xl glass-panel border transition-all duration-300 flex flex-col justify-between group hover:border-pink-500/40 ${
                isActive
                  ? 'border-emerald-500/40 shadow-[0_4px_24px_rgba(16,185,129,0.12)] bg-emerald-950/10'
                  : 'border-white/10 hover:bg-white/[0.02]'
              }`}
            >
              <div>
                {/* Header: Icon, Name & Status Badge */}
                <div className="flex items-start justify-between">
                  <div className="flex items-center space-x-3">
                    <div
                      className="w-11 h-11 rounded-2xl flex items-center justify-center text-lg text-white shadow relative"
                      style={{
                        backgroundColor: `${plugin.brandColor || '#888'}25`,
                        border: `1px solid ${plugin.brandColor || '#fff'}45`
                      }}
                    >
                      <i className={`fab ${plugin.icon} text-base`} style={{ color: plugin.brandColor || '#fff' }}></i>
                    </div>

                    <div>
                      <div className="flex items-center space-x-1.5">
                        <h3 className="text-sm font-extrabold text-white group-hover:text-pink-300 transition-colors">
                          {plugin.name}
                        </h3>
                        {plugin.authType === 'oauth2' && (
                          <span className="px-1.5 py-0.2 rounded text-[8px] font-mono bg-blue-500/20 text-blue-300 border border-blue-500/30" title="OAuth 2.0 Provider">
                            OAuth
                          </span>
                        )}
                      </div>
                      <span className="text-[10px] uppercase font-bold text-gray-400 tracking-wider">
                        {plugin.category}
                      </span>
                    </div>
                  </div>

                  {/* Distinct Connection Status */}
                  <div>
                    {isPending ? (
                      <span className="px-2.5 py-0.5 rounded-full bg-blue-500/20 text-blue-300 border border-blue-500/40 text-[9px] font-bold flex items-center space-x-1">
                        <i className="fas fa-spinner fa-spin text-[8px]"></i>
                        <span>Handshake</span>
                      </span>
                    ) : isActive ? (
                      <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/25 text-emerald-300 border border-emerald-500/40 text-[9px] font-extrabold flex items-center space-x-1.5 shadow-sm">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
                        <span>Active</span>
                      </span>
                    ) : plugin.apiSupportLevel === 'limited' ? (
                      <span className="px-2.5 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30 text-[9px] font-bold">
                        Limited API
                      </span>
                    ) : (
                      <span className="px-2.5 py-0.5 rounded-full bg-white/5 text-gray-400 border border-white/10 text-[9px] font-bold">
                        Disconnected
                      </span>
                    )}
                  </div>
                </div>

                {/* Description */}
                <p className="text-xs text-gray-300 mt-2.5 line-clamp-2 leading-relaxed">
                  {plugin.description}
                </p>

                {/* Active Account Info Card */}
                {isActive && connectedRecord && (
                  <div className="mt-2.5 p-2 rounded-xl bg-emerald-950/40 border border-emerald-500/25 flex items-center justify-between text-[10px]">
                    <div className="flex items-center space-x-1.5 truncate">
                      <i className="fas fa-circle-check text-emerald-400 text-[9px]"></i>
                      <span className="text-emerald-300 font-bold truncate max-w-[160px]">
                        {connectedRecord.accountName}
                      </span>
                    </div>
                    <span className="text-gray-400 font-mono text-[9px] shrink-0">
                      {connectedRecord.lastSyncedAt ? new Date(connectedRecord.lastSyncedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'Verified'}
                    </span>
                  </div>
                )}

                {/* Scopes & Permissions Summary */}
                <div className="mt-2.5 flex items-center space-x-1 text-[10px] text-gray-400">
                  <i className="fas fa-shield-halved text-[9px] text-pink-400"></i>
                  <span>{plugin.availableScopes.length} Scopes</span>
                  <span className="text-gray-500">•</span>
                  <span className="text-gray-300 font-mono text-[9px] truncate">
                    {plugin.recommendedScopes.slice(0, 2).join(', ')}
                  </span>
                </div>
              </div>

              {/* Bottom Actions Bar */}
              <div className="mt-3.5 pt-3 border-t border-white/10 flex items-center justify-between">
                <span className="text-[10px] text-gray-400 font-medium">
                  {plugin.actions.length} AI Actions
                </span>

                <div className="flex items-center space-x-1.5">
                  {isActive ? (
                    <>
                      <button
                        type="button"
                        onClick={() => openManageModal(plugin)}
                        className="px-3 py-1.5 rounded-xl bg-emerald-600/30 hover:bg-emerald-600/50 border border-emerald-500/40 text-emerald-200 text-xs font-bold transition-all cursor-pointer flex items-center space-x-1"
                      >
                        <i className="fas fa-sliders text-[10px]"></i>
                        <span>Manage</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRevokeConnection(plugin.id)}
                        className="w-7 h-7 rounded-xl bg-red-500/10 hover:bg-red-500/25 border border-red-500/30 text-red-400 flex items-center justify-center transition-all cursor-pointer"
                        title="Revoke and Disconnect"
                      >
                        <i className="fas fa-unlink text-[10px]"></i>
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => openConnectModal(plugin)}
                      className="px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-pink-600 to-purple-600 hover:from-pink-500 hover:to-purple-500 text-white text-xs font-bold shadow-sm transition-all flex items-center space-x-1 cursor-pointer active:scale-95"
                    >
                      <i className="fas fa-link text-[10px]"></i>
                      <span>Connect</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* ========================================================= */}
      {/* MODAL 1: CONNECT APPLICATION (OAuth 2.0 & Verified Credentials) */}
      {/* ========================================================= */}
      {modalMode === 'connect' && selectedPlugin && (
        <div className="fixed inset-0 z-[250] flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
          <div className="w-full max-w-lg p-6 rounded-3xl glass-panel border border-pink-500/40 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto custom-scrollbar">
            
            {/* Modal Header */}
            <div className="flex items-start justify-between border-b border-white/10 pb-3">
              <div className="flex items-center space-x-3">
                <div
                  className="w-10 h-10 rounded-2xl flex items-center justify-center text-lg text-white"
                  style={{ backgroundColor: `${selectedPlugin.brandColor}30`, border: `1px solid ${selectedPlugin.brandColor}60` }}
                >
                  <i className={`fab ${selectedPlugin.icon}`} style={{ color: selectedPlugin.brandColor }}></i>
                </div>
                <div>
                  <h3 className="text-base font-black text-white">Connect {selectedPlugin.name}</h3>
                  <span className="text-[10px] uppercase font-bold text-gray-400">
                    {selectedPlugin.authType === 'oauth2' ? 'Official OAuth 2.0 Handshake' : 'API Token Authentication'}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setModalMode(null)}
                className="text-gray-400 hover:text-white p-1"
              >
                <i className="fas fa-times text-sm"></i>
              </button>
            </div>

            {/* Error or Success Banners */}
            {errorMessage && (
              <div className="p-3 rounded-xl bg-red-950/60 border border-red-500/40 text-red-300 text-xs flex items-start space-x-2">
                <i className="fas fa-circle-exclamation mt-0.5 shrink-0 text-red-400"></i>
                <span>{errorMessage}</span>
              </div>
            )}
            {successMessage && (
              <div className="p-3 rounded-xl bg-emerald-950/60 border border-emerald-500/40 text-emerald-300 text-xs flex items-start space-x-2">
                <i className="fas fa-circle-check mt-0.5 shrink-0 text-emerald-400"></i>
                <span>{successMessage}</span>
              </div>
            )}

            {/* Account Nickname */}
            <div className="space-y-1">
              <label className="text-xs font-bold text-gray-300">Account Nickname (Optional)</label>
              <input
                type="text"
                value={accountNickname}
                onChange={(e) => setAccountNickname(e.target.value)}
                placeholder={`e.g. My ${selectedPlugin.name} Account`}
                className="w-full bg-black/50 border border-white/15 focus:border-pink-500 rounded-xl px-3 py-2 text-xs text-white focus:outline-none"
              />
            </div>

            {/* Connect Mode Tabs if OAuth supported */}
            {selectedPlugin.authType === 'oauth2' && (
              <div className="flex rounded-xl bg-black/40 p-1 border border-white/10">
                <button
                  type="button"
                  onClick={() => setConnectTab('oauth')}
                  className={`flex-1 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    connectTab === 'oauth' ? 'bg-pink-600 text-white shadow' : 'text-gray-400 hover:text-white'
                  }`}
                >
                  <i className="fas fa-shield-halved mr-1.5 text-[10px]"></i>
                  OAuth 2.0 Popup Handshake
                </button>
                <button
                  type="button"
                  onClick={() => setConnectTab('manual')}
                  className={`flex-1 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    connectTab === 'manual' ? 'bg-pink-600 text-white shadow' : 'text-gray-400 hover:text-white'
                  }`}
                >
                  <i className="fas fa-key mr-1.5 text-[10px]"></i>
                  Manual Token Entry
                </button>
              </div>
            )}

            {/* TAB A: OAuth 2.0 Popup Flow */}
            {selectedPlugin.authType === 'oauth2' && connectTab === 'oauth' && (
              <div className="space-y-4 p-4 rounded-2xl bg-black/40 border border-white/10 text-center">
                <div className="w-12 h-12 rounded-2xl bg-blue-500/10 border border-blue-500/30 text-blue-400 flex items-center justify-center mx-auto text-xl">
                  <i className="fas fa-lock"></i>
                </div>
                <div className="space-y-1">
                  <h4 className="text-sm font-bold text-white">Encrypted OAuth 2.0 Handshake</h4>
                  <p className="text-xs text-gray-400 max-w-sm mx-auto">
                    Authenticate securely directly on {selectedPlugin.name}. Little AI exchanges the authorization code for encrypted tokens stored in Firestore.
                  </p>
                </div>

                {handshakeStatus && (
                  <div className="p-2.5 rounded-xl bg-blue-950/40 border border-blue-500/30 text-blue-300 text-xs flex items-center justify-center space-x-2">
                    <i className="fas fa-circle-notch fa-spin text-blue-400"></i>
                    <span>{handshakeStatus}</span>
                  </div>
                )}

                <button
                  type="button"
                  onClick={launchOAuthPopup}
                  disabled={Boolean(pendingHandshakePlatform)}
                  className="w-full py-2.5 rounded-xl bg-gradient-to-r from-pink-600 via-purple-600 to-indigo-600 hover:opacity-95 text-white font-bold text-xs shadow-lg transition-all cursor-pointer active:scale-95 disabled:opacity-50 flex items-center justify-center space-x-2"
                >
                  <i className="fas fa-arrow-up-right-from-square text-xs"></i>
                  <span>Launch Official {selectedPlugin.name} Handshake</span>
                </button>
              </div>
            )}

            {/* TAB B: Manual Credentials Input */}
            {(selectedPlugin.authType !== 'oauth2' || connectTab === 'manual') && (
              <div className="space-y-3">
                {selectedPlugin.requiredCredentials && selectedPlugin.requiredCredentials.map(field => (
                  <div key={field.key} className="space-y-1">
                    <label className="text-xs font-semibold text-gray-200">{field.label}</label>
                    <input
                      type={field.type}
                      value={credentialInputs[field.key] || ''}
                      onChange={(e) => setCredentialInputs({ ...credentialInputs, [field.key]: e.target.value })}
                      placeholder={field.placeholder}
                      className="w-full bg-black/60 border border-white/20 focus:border-pink-500 rounded-xl px-3 py-2 text-xs text-white focus:outline-none font-mono"
                    />
                    {field.hint && (
                      <span className="text-[10px] text-gray-400 block">{field.hint}</span>
                    )}
                  </div>
                ))}

                <button
                  type="button"
                  onClick={handleManualConnect}
                  disabled={isSubmitting}
                  className="w-full py-2.5 rounded-xl bg-pink-600 hover:bg-pink-500 text-white font-bold text-xs shadow transition-all cursor-pointer active:scale-95 disabled:opacity-50 flex items-center justify-center space-x-2"
                >
                  {isSubmitting ? (
                    <>
                      <i className="fas fa-circle-notch fa-spin"></i>
                      <span>Verifying with Official API...</span>
                    </>
                  ) : (
                    <>
                      <i className="fas fa-check"></i>
                      <span>Verify Credentials &amp; Connect</span>
                    </>
                  )}
                </button>
              </div>
            )}

            {/* Documentation Link */}
            {selectedPlugin.documentationUrl && (
              <div className="text-[11px] text-gray-400 pt-2 flex items-center space-x-1.5">
                <i className="fas fa-book text-pink-400 text-[10px]"></i>
                <span>Official Developer Portal:</span>
                <a
                  href={selectedPlugin.documentationUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-pink-400 hover:underline font-bold"
                >
                  {selectedPlugin.name} API Documentation
                </a>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* MODAL 2: MANAGE CONNECTED APP (Tokens, Actions, Revocation) */}
      {/* ========================================================= */}
      {modalMode === 'manage' && selectedPlugin && (
        <div className="fixed inset-0 z-[250] flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
          <div className="w-full max-w-lg p-6 rounded-3xl glass-panel border border-emerald-500/40 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto custom-scrollbar">
            
            {/* Modal Header */}
            <div className="flex items-start justify-between border-b border-white/10 pb-3">
              <div className="flex items-center space-x-3">
                <div
                  className="w-10 h-10 rounded-2xl flex items-center justify-center text-lg text-white"
                  style={{ backgroundColor: `${selectedPlugin.brandColor}30`, border: `1px solid ${selectedPlugin.brandColor}60` }}
                >
                  <i className={`fab ${selectedPlugin.icon}`} style={{ color: selectedPlugin.brandColor }}></i>
                </div>
                <div>
                  <div className="flex items-center space-x-2">
                    <h3 className="text-base font-black text-white">{selectedPlugin.name}</h3>
                    <span className="px-2 py-0.5 rounded-full bg-emerald-500/25 text-emerald-300 text-[9px] font-extrabold border border-emerald-500/30">
                      Active
                    </span>
                  </div>
                  <span className="text-[10px] text-emerald-400 font-semibold">
                    {connectedMap.get(selectedPlugin.id)?.accountName || 'Verified Account'}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setModalMode(null)}
                className="text-gray-400 hover:text-white p-1"
              >
                <i className="fas fa-times text-sm"></i>
              </button>
            </div>

            {/* Error or Success Banners */}
            {errorMessage && (
              <div className="p-3 rounded-xl bg-red-950/60 border border-red-500/40 text-red-300 text-xs flex items-start space-x-2">
                <i className="fas fa-circle-exclamation mt-0.5 shrink-0 text-red-400"></i>
                <span>{errorMessage}</span>
              </div>
            )}
            {successMessage && (
              <div className="p-3 rounded-xl bg-emerald-950/60 border border-emerald-500/40 text-emerald-300 text-xs flex items-start space-x-2">
                <i className="fas fa-circle-check mt-0.5 shrink-0 text-emerald-400"></i>
                <span>{successMessage}</span>
              </div>
            )}

            {/* Health & Token Management Card */}
            <div className="p-4 rounded-2xl bg-black/40 border border-white/10 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-[10px] uppercase font-bold text-gray-400 block">Token Security</span>
                  <span className="text-xs font-bold text-white flex items-center space-x-1.5 mt-0.5">
                    <i className="fas fa-shield-check text-emerald-400"></i>
                    <span>AES-256-GCM Encrypted at Rest</span>
                  </span>
                </div>

                {selectedPlugin.authType === 'oauth2' && (
                  <button
                    type="button"
                    onClick={() => handleRefreshToken(selectedPlugin.id)}
                    disabled={isRefreshingToken}
                    className="px-3 py-1.5 rounded-xl bg-pink-600 hover:bg-pink-500 text-white text-xs font-bold transition-all cursor-pointer flex items-center space-x-1.5 disabled:opacity-50"
                  >
                    <i className={`fas fa-arrows-rotate text-[10px] ${isRefreshingToken ? 'fa-spin' : ''}`}></i>
                    <span>Refresh Token</span>
                  </button>
                )}
              </div>

              {/* Scopes */}
              <div className="space-y-1 pt-1 border-t border-white/5">
                <span className="text-[10px] text-gray-400 font-bold uppercase">Authorized Permissions:</span>
                <div className="flex flex-wrap gap-1">
                  {selectedPlugin.availableScopes.map((scope, idx) => (
                    <span key={idx} className="px-2 py-0.5 rounded-md bg-white/5 border border-white/10 text-[9px] font-mono text-gray-300">
                      {scope}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            {/* Test Supported Actions */}
            <div className="space-y-2">
              <span className="text-xs font-black uppercase tracking-wider text-pink-400">
                Execute Supported AI Actions
              </span>
              <div className="space-y-2">
                {selectedPlugin.actions.map(action => (
                  <div
                    key={action.id}
                    className="p-3 rounded-2xl glass-panel border border-white/10 flex items-center justify-between gap-3 text-xs"
                  >
                    <div>
                      <h4 className="font-bold text-white">{action.name}</h4>
                      <p className="text-[11px] text-gray-400">{action.description}</p>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleRunActionTest(selectedPlugin.id, action.id)}
                      disabled={testingActionId === action.id}
                      className="px-3 py-1.5 rounded-xl bg-pink-600 hover:bg-pink-500 text-white text-xs font-bold transition-all shrink-0 cursor-pointer flex items-center space-x-1 disabled:opacity-50"
                    >
                      <i className={`fas ${testingActionId === action.id ? 'fa-circle-notch fa-spin' : 'fa-play'} text-[10px]`}></i>
                      <span>Run</span>
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* Test Output Preview */}
            {actionTestOutput && (
              <div className="p-3.5 rounded-2xl bg-black/60 border border-white/15 space-y-2 text-xs">
                <span className="text-[10px] font-bold uppercase text-gray-400">
                  Live Response ({actionTestOutput.actionId}):
                </span>
                {actionTestOutput.error ? (
                  <div className="text-red-400 font-mono text-[11px]">{actionTestOutput.error}</div>
                ) : (
                  <pre className="font-mono text-[10px] text-emerald-300 overflow-x-auto max-h-36 custom-scrollbar">
                    {JSON.stringify(actionTestOutput.result, null, 2)}
                  </pre>
                )}
              </div>
            )}

            {/* Revoke / Disconnect Button */}
            <div className="pt-2 border-t border-white/10 flex items-center justify-between">
              <span className="text-[10px] text-gray-400">
                Revoking access will delete your stored tokens.
              </span>
              <button
                type="button"
                onClick={() => handleRevokeConnection(selectedPlugin.id)}
                className="px-3.5 py-1.5 rounded-xl bg-red-500/15 hover:bg-red-500/30 border border-red-500/40 text-red-300 text-xs font-bold transition-all cursor-pointer flex items-center space-x-1.5"
              >
                <i className="fas fa-unlink text-[10px]"></i>
                <span>Revoke &amp; Disconnect</span>
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};
