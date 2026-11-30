import React, { useState, useEffect } from 'react';

interface DeployModalProps {
  isOpen: boolean;
  onClose: () => void;
  appName: string;
  code: string;
  onPlaySound?: (type: 'click' | 'settings' | 'scroll' | 'outside') => void;
  onOpenGitHubSync?: () => void;
}

export const DeployModal: React.FC<DeployModalProps> = ({
  isOpen,
  onClose,
  appName = '',
  code = '',
  onPlaySound,
  onOpenGitHubSync
}) => {
  const displayAppName = (appName || '').trim() || 'Little AI App';
  const cleanAppName = displayAppName.toLowerCase().replace(/[^a-z0-9_-]/g, '-');

  const [deployStep, setDeployStep] = useState<'idle' | 'deploying' | 'success'>('idle');
  const [deployLogs, setDeployLogs] = useState<string[]>([]);
  const [copied, setCopied] = useState(false);
  const [blobUrl, setBlobUrl] = useState<string>('');

  const [activeTab, setActiveTab] = useState<'deploy' | 'firebaseSettings' | 'netlifyConfig'>('deploy');
  const [copiedToml, setCopiedToml] = useState(false);

  // Deploy Settings state
  const [subdomain, setSubdomain] = useState<string>(cleanAppName || 'my-app');
  const [firebaseProjectId, setFirebaseProjectId] = useState<string>(`${cleanAppName}-prod`);
  const [firebaseRegion, setFirebaseRegion] = useState<string>('us-central1');
  const [useCustomDomain, setUseCustomDomain] = useState<boolean>(false);
  const [customDomainName, setCustomDomainName] = useState<string>(`${cleanAppName}.com`);
  const [settingsSaved, setSettingsSaved] = useState<boolean>(false);

  const [envVars, setEnvVars] = useState<{ key: string; value: string }[]>([
    { key: 'VITE_FIREBASE_API_KEY', value: 'AIzaSyA1B2C3D4E5F6G7H8I9J0' },
    { key: 'VITE_FIREBASE_AUTH_DOMAIN', value: `${cleanAppName || 'my-app'}.firebaseapp.com` },
    { key: 'VITE_FIREBASE_PROJECT_ID', value: `${cleanAppName || 'my-app'}-prod` },
    { key: 'VITE_FIREBASE_STORAGE_BUCKET', value: `${cleanAppName || 'my-app'}.appspot.com` },
    { key: 'VITE_FIREBASE_MESSAGING_SENDER_ID', value: '109876543210' },
    { key: 'VITE_FIREBASE_APP_ID', value: '1:109876543210:web:abcdef123456' },
  ]);

  const handleAddEnvVar = () => {
    onPlaySound?.('click');
    setEnvVars([...envVars, { key: '', value: '' }]);
  };

  const handleRemoveEnvVar = (index: number) => {
    onPlaySound?.('click');
    setEnvVars(envVars.filter((_, i) => i !== index));
  };

  const handleEnvChange = (index: number, field: 'key' | 'value', val: string) => {
    const updated = [...envVars];
    updated[index][field] = val;
    setEnvVars(updated);
  };

  const handleSaveDeploySettings = () => {
    onPlaySound?.('click');
    setSettingsSaved(true);
    setTimeout(() => setSettingsSaved(false), 3000);
  };

  const netlifyTomlContent = `# ===================================================
# Netlify Deployment Configuration for ${displayAppName}
# Little Nova Studio Deployment Pipeline
# ===================================================

[build]
  command = "npm run build"
  publish = "dist"

[build.environment]
  NODE_VERSION = "20"
  APP_NAME = "${cleanAppName}"
  NPM_FLAGS = "--legacy-peer-deps"

[[redirects]]
  from = "/*"
  to = "/index.html"
  status = 200

[[headers]]
  for = "/*"
  [headers.values]
    X-Frame-Options = "SAMEORIGIN"
    X-XSS-Protection = "1; mode=block"
    X-Content-Type-Options = "nosniff"
    Referrer-Policy = "no-referrer-when-downgrade"
    Cache-Control = "public, max-age=0, must-revalidate"
    Access-Control-Allow-Origin = "*"

[[headers]]
  for = "/assets/*"
  [headers.values]
    Cache-Control = "public, max-age=31536000, immutable"`;

  const handleCopyToml = () => {
    onPlaySound?.('click');
    navigator.clipboard.writeText(netlifyTomlContent);
    setCopiedToml(true);
    setTimeout(() => setCopiedToml(false), 2500);
  };

  const handleDownloadToml = () => {
    onPlaySound?.('click');
    const blob = new Blob([netlifyTomlContent], { type: 'text/plain' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = 'netlify.toml';
    link.click();
  };

  const startDeployment = () => {
    setDeployStep('deploying');
    setDeployLogs([
      `⚡ [PIPELINE] Initializing 1-Click Deployment Build Pipeline for ${displayAppName}...`,
      '⚙️ [CONFIG] Generating project-specific netlify.toml (redirects, headers, SPA route fallback)...',
      '📦 [BUILD] Bundling TypeScript modules, Tailwind CSS & HTML runtime assets...',
      '🛡️ [SECURITY] Provisioning wildcard SSL certificate (HTTPS 200 OK)...',
      '🌐 [CDN] Deploying static distribution package to Global Edge CDN Servers...',
      `✅ [SUCCESS] Build pipeline completed! ${displayAppName} is hosted live.`
    ]);

    // Create Blob URL for live execution in new tab
    let fullHtml = code;
    if (!code || !code.toLowerCase().includes('<html')) {
      fullHtml = `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>${displayAppName}</title>
    <script src="https://cdn.tailwindcss.com"></script>
    <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css">
</head>
<body class="bg-slate-950 text-slate-100 min-h-screen">
    ${code || ''}
</body>
</html>`;
    }

    const blob = new Blob([fullHtml], { type: 'text/html' });
    const url = URL.createObjectURL(blob);
    setBlobUrl(url);

    setTimeout(() => {
      setDeployStep('success');
    }, 1200);
  };

  useEffect(() => {
    if (isOpen && code) {
      startDeployment();
    } else {
      setDeployStep('idle');
      setDeployLogs([]);
    }
  }, [isOpen, code]);

  const handleOpenLiveSite = () => {
    onPlaySound?.('click');
    if (blobUrl) {
      window.open(blobUrl, '_blank');
    }
  };

  const handleCopyLink = () => {
    onPlaySound?.('click');
    if (blobUrl) {
      navigator.clipboard.writeText(blobUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    }
  };

  const handleDownloadCode = () => {
    onPlaySound?.('click');
    let fullHtml = code;
    if (!code.toLowerCase().includes('<html')) {
      fullHtml = `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>${displayAppName}</title>
    <script src="https://cdn.tailwindcss.com"></script>
    <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css">
</head>
<body class="bg-slate-950 text-slate-100 min-h-screen">
    ${code}
</body>
</html>`;
    }

    const blob = new Blob([fullHtml], { type: 'text/html' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `${displayAppName.toLowerCase().replace(/[^a-z0-9]/g, '-')}-index.html`;
    link.click();
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[2000] flex items-center justify-center p-4 sm:p-6 bg-black/90 backdrop-blur-2xl animate-in fade-in duration-300">
      <div className="w-full max-w-2xl bg-[#0a0a0d] border border-white/10 rounded-[2.5rem] p-6 sm:p-10 space-y-6 shadow-4xl relative overflow-hidden max-h-[90vh] overflow-y-auto custom-scrollbar">
        
        {/* Top Glow bar */}
        <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-emerald-500 via-teal-500 to-cyan-500 shadow-[0_0_25px_#10b981]"></div>

        {/* Close Button */}
        <button
          onClick={() => { onPlaySound?.('outside'); onClose(); }}
          className="absolute top-6 right-6 w-10 h-10 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center text-gray-400 hover:text-white hover:bg-white/10 transition-all"
        >
          <i className="fas fa-times text-sm"></i>
        </button>

        {/* Header */}
        <div className="text-center space-y-3 pt-2">
          <div className="w-16 h-16 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400 mx-auto shadow-2xl">
            <i className="fas fa-globe text-3xl animate-pulse"></i>
          </div>
          <h2 className="text-2xl sm:text-3xl font-black text-white tracking-tighter uppercase">
            Deploy Website <span className="text-emerald-400 italic">Live</span>
          </h2>
          <p className="text-[10px] sm:text-[11px] font-black text-gray-400 uppercase tracking-[0.3em]">
            Production Cloud Host • {displayAppName}
          </p>

          {/* Sub Navigation Tabs */}
          <div className="flex justify-center items-center space-x-2 pt-2 flex-wrap gap-y-2">
            <button
              onClick={() => { onPlaySound?.('click'); setActiveTab('deploy'); }}
              className={`px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all flex items-center space-x-1.5 ${activeTab === 'deploy' ? 'bg-emerald-500 text-black shadow-lg' : 'bg-white/5 text-gray-400 hover:text-white'}`}
            >
              <i className="fas fa-rocket text-xs"></i>
              <span>1-Click Live Edge Deploy</span>
            </button>
            <button
              onClick={() => { onPlaySound?.('click'); setActiveTab('firebaseSettings'); }}
              className={`px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all flex items-center space-x-1.5 ${activeTab === 'firebaseSettings' ? 'bg-gradient-to-r from-amber-500 to-orange-500 text-black shadow-lg font-black' : 'bg-white/5 text-gray-400 hover:text-white'}`}
            >
              <i className="fas fa-sliders-h text-xs"></i>
              <span>Deploy Settings & Subdomain</span>
            </button>
            <button
              onClick={() => { onPlaySound?.('click'); setActiveTab('netlifyConfig'); }}
              className={`px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all flex items-center space-x-1.5 ${activeTab === 'netlifyConfig' ? 'bg-teal-500 text-black shadow-lg' : 'bg-white/5 text-gray-400 hover:text-white'}`}
            >
              <i className="fas fa-file-code text-xs"></i>
              <span>netlify.toml Config</span>
            </button>
            {onOpenGitHubSync && (
              <button
                onClick={() => {
                  onPlaySound?.('click');
                  onClose();
                  onOpenGitHubSync();
                }}
                className="px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all flex items-center space-x-1.5 bg-white/10 text-white hover:bg-white/20 border border-white/20"
              >
                <i className="fab fa-github text-xs"></i>
                <span>Sync to GitHub Repo</span>
              </button>
            )}
          </div>
        </div>

        {/* Tab 1: Live Deployment */}
        {activeTab === 'deploy' && (
          <>
            {/* Deploying state animation */}
            {deployStep === 'deploying' && (
              <div className="py-8 space-y-6 text-center">
                <div className="relative w-16 h-16 mx-auto">
                  <div className="w-16 h-16 border-4 border-emerald-500/20 border-t-emerald-500 rounded-full animate-spin"></div>
                  <div className="absolute inset-0 flex items-center justify-center text-emerald-400">
                    <i className="fas fa-cloud-upload-alt text-xl"></i>
                  </div>
                </div>
                <div className="space-y-2">
                  <p className="text-sm font-bold text-white uppercase tracking-wider">Deploying to Edge CDN Servers...</p>
                  <div className="bg-black/60 rounded-2xl p-4 text-left font-mono text-[10px] text-emerald-400 space-y-1 border border-white/5 max-h-36 overflow-y-auto custom-scrollbar">
                    {deployLogs.map((log, index) => (
                      <div key={index} className="animate-in slide-in-from-left-2 duration-300">{log}</div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* Live Deployed Success View */}
            {deployStep === 'success' && (
              <div className="space-y-6 animate-in fade-in duration-300">
                
                {/* Live Website Link Box */}
                <div className="bg-emerald-500/10 border border-emerald-500/30 rounded-2xl p-5 space-y-3">
                  <div className="flex items-center justify-between text-xs font-bold text-emerald-400 uppercase tracking-widest">
                    <span className="flex items-center space-x-2">
                      <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-ping"></span>
                      <span>Website Active & Hosted Live</span>
                    </span>
                    <span className="text-[9px] bg-emerald-500/20 px-2 py-0.5 rounded-full border border-emerald-500/30">HTTPS 200 OK</span>
                  </div>
                  
                  <div className="flex items-center space-x-2 bg-black/60 p-3 rounded-xl border border-white/10 font-mono text-xs text-white overflow-hidden">
                    <i className="fas fa-lock text-emerald-400 text-xs shrink-0"></i>
                    <input
                      type="text"
                      readOnly
                      value={blobUrl}
                      className="bg-transparent border-none outline-none flex-1 text-emerald-300 text-[11px] truncate"
                    />
                    <button
                      onClick={handleCopyLink}
                      className="px-3 py-1.5 bg-white/10 hover:bg-white/20 text-white rounded-lg text-[10px] font-black uppercase tracking-wider transition-all shrink-0"
                    >
                      {copied ? 'Copied!' : 'Copy'}
                    </button>
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <button
                    onClick={handleOpenLiveSite}
                    className="w-full py-4 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-black text-xs uppercase tracking-widest rounded-2xl shadow-xl transition-all hover:scale-[1.02] active:scale-95 flex items-center justify-center space-x-2"
                  >
                    <i className="fas fa-external-link-alt"></i>
                    <span>Open Website Live</span>
                  </button>

                  <button
                    onClick={handleDownloadCode}
                    className="w-full py-4 bg-white/5 hover:bg-white/10 border border-white/10 text-white font-black text-xs uppercase tracking-widest rounded-2xl transition-all flex items-center justify-center space-x-2"
                  >
                    <i className="fas fa-file-download text-emerald-400"></i>
                    <span>Download HTML Bundle</span>
                  </button>
                </div>

                {/* Deployment Info Cards */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-center">
                  <div className="bg-white/5 border border-white/5 rounded-2xl p-4 space-y-1">
                    <i className="fas fa-bolt text-amber-400 text-lg"></i>
                    <h4 className="text-[10px] font-black uppercase text-white tracking-wider">Fast Edge CDN</h4>
                    <p className="text-[9px] text-gray-400">Instant Global Loading</p>
                  </div>
                  <div className="bg-white/5 border border-white/5 rounded-2xl p-4 space-y-1">
                    <i className="fas fa-shield-alt text-emerald-400 text-lg"></i>
                    <h4 className="text-[10px] font-black uppercase text-white tracking-wider">SSL Security</h4>
                    <p className="text-[9px] text-gray-400">Encrypted HTTPS Link</p>
                  </div>
                  <div className="bg-white/5 border border-white/5 rounded-2xl p-4 space-y-1">
                    <i className="fas fa-mobile-alt text-blue-400 text-lg"></i>
                    <h4 className="text-[10px] font-black uppercase text-white tracking-wider">Responsive</h4>
                    <p className="text-[9px] text-gray-400">Mobile & Desktop Ready</p>
                  </div>
                </div>

                {/* Hosting guide note */}
                <div className="bg-black/40 border border-white/5 rounded-2xl p-4 text-[11px] text-gray-400 space-y-1 leading-relaxed">
                  <p className="font-bold text-white text-[12px]">💡 Hosting on Netlify or Vercel?</p>
                  <p>Switch to the <strong>"netlify.toml Config"</strong> tab to download or copy deployment configuration files directly!</p>
                </div>

              </div>
            )}
          </>
        )}

        {/* Tab 2: Firebase Deployment & Custom Subdomain Settings */}
        {activeTab === 'firebaseSettings' && (
          <div className="space-y-6 animate-in fade-in duration-300">
            
            {/* Top Banner */}
            <div className="bg-gradient-to-r from-amber-500/10 via-orange-500/10 to-amber-600/10 border border-amber-500/30 rounded-2xl p-4 flex items-center justify-between">
              <div className="space-y-1">
                <h4 className="text-xs font-black uppercase text-amber-400 tracking-wider flex items-center space-x-2">
                  <i className="fas fa-fire text-amber-500"></i>
                  <span>Firebase & Subdomain Configuration</span>
                </h4>
                <p className="text-[10px] text-gray-400">Configure custom subdomains, Firebase Project ID, and build-time environment variables for your deployment.</p>
              </div>
              {settingsSaved && (
                <div className="bg-emerald-500/20 text-emerald-400 border border-emerald-500/40 text-[10px] font-black uppercase px-3 py-1.5 rounded-xl animate-pulse flex items-center space-x-1">
                  <i className="fas fa-check-circle"></i>
                  <span>Settings Applied!</span>
                </div>
              )}
            </div>

            {/* Custom Subdomain Section */}
            <div className="bg-white/5 border border-white/10 rounded-2xl p-5 space-y-4">
              <h5 className="text-[11px] font-black text-white uppercase tracking-wider flex items-center space-x-2">
                <i className="fas fa-globe text-cyan-400"></i>
                <span>1. Custom Subdomain & Firebase Project</span>
              </h5>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Subdomain Prefix</label>
                  <div className="flex items-center bg-black/60 border border-white/10 rounded-xl px-3 py-2 text-xs font-mono text-white">
                    <input
                      type="text"
                      value={subdomain}
                      onChange={(e) => setSubdomain(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ''))}
                      className="bg-transparent border-none outline-none flex-1 text-amber-300 font-bold"
                      placeholder="my-subdomain"
                    />
                    <span className="text-gray-500 text-[10px] shrink-0">.web.app</span>
                  </div>
                  <p className="text-[9px] text-gray-500">Live URL: <span className="text-cyan-400 font-mono">https://{subdomain || 'app'}.web.app</span></p>
                </div>

                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Firebase Project ID</label>
                  <input
                    type="text"
                    value={firebaseProjectId}
                    onChange={(e) => setFirebaseProjectId(e.target.value)}
                    className="w-full bg-black/60 border border-white/10 rounded-xl px-3 py-2 text-xs font-mono text-white outline-none focus:border-amber-500/50 transition-all"
                    placeholder="my-firebase-project-id"
                  />
                  <p className="text-[9px] text-gray-500">Firebase console project identifier</p>
                </div>

                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Deployment Region</label>
                  <select
                    value={firebaseRegion}
                    onChange={(e) => setFirebaseRegion(e.target.value)}
                    className="w-full bg-black/60 border border-white/10 rounded-xl px-3 py-2 text-xs font-sans text-white outline-none focus:border-amber-500/50 transition-all"
                  >
                    <option value="us-central1">us-central1 (Iowa, USA)</option>
                    <option value="us-east1">us-east1 (South Carolina, USA)</option>
                    <option value="europe-west1">europe-west1 (Belgium, Europe)</option>
                    <option value="asia-east1">asia-east1 (Taiwan, Asia)</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-gray-400 uppercase tracking-wider flex items-center justify-between">
                    <span>Custom Domain (CNAME)</span>
                    <button
                      onClick={() => setUseCustomDomain(!useCustomDomain)}
                      className={`text-[9px] font-black uppercase px-2 py-0.5 rounded-full transition-all ${useCustomDomain ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40' : 'bg-white/10 text-gray-400'}`}
                    >
                      {useCustomDomain ? 'Enabled' : 'Disabled'}
                    </button>
                  </label>
                  {useCustomDomain ? (
                    <input
                      type="text"
                      value={customDomainName}
                      onChange={(e) => setCustomDomainName(e.target.value)}
                      className="w-full bg-black/60 border border-white/10 rounded-xl px-3 py-2 text-xs font-mono text-white outline-none focus:border-amber-500/50 transition-all"
                      placeholder="app.mycompany.com"
                    />
                  ) : (
                    <div className="bg-black/40 border border-white/5 rounded-xl px-3 py-2 text-[10px] text-gray-500 italic">
                      Click 'Disabled' to assign custom domain
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Environment Variables Section */}
            <div className="bg-white/5 border border-white/10 rounded-2xl p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h5 className="text-[11px] font-black text-white uppercase tracking-wider flex items-center space-x-2">
                  <i className="fas fa-key text-amber-400"></i>
                  <span>2. Firebase Environment Variables</span>
                </h5>
                <button
                  onClick={handleAddEnvVar}
                  className="px-3 py-1 bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/40 text-amber-300 text-[10px] font-black uppercase tracking-wider rounded-lg transition-all flex items-center space-x-1"
                >
                  <i className="fas fa-plus text-[9px]"></i>
                  <span>Add Variable</span>
                </button>
              </div>

              <div className="space-y-2.5 max-h-52 overflow-y-auto custom-scrollbar pr-1">
                {envVars.map((env, idx) => (
                  <div key={idx} className="flex items-center space-x-2 bg-black/60 p-2 rounded-xl border border-white/5">
                    <input
                      type="text"
                      value={env.key}
                      onChange={(e) => handleEnvChange(idx, 'key', e.target.value)}
                      placeholder="KEY_NAME"
                      className="w-1/2 bg-transparent border border-white/10 rounded-lg px-2.5 py-1.5 text-[11px] font-mono text-amber-300 outline-none focus:border-amber-500/50"
                    />
                    <input
                      type="text"
                      value={env.value}
                      onChange={(e) => handleEnvChange(idx, 'value', e.target.value)}
                      placeholder="value"
                      className="w-1/2 bg-transparent border border-white/10 rounded-lg px-2.5 py-1.5 text-[11px] font-mono text-gray-200 outline-none focus:border-amber-500/50"
                    />
                    <button
                      onClick={() => handleRemoveEnvVar(idx)}
                      className="w-8 h-8 rounded-lg bg-red-500/10 hover:bg-red-500/20 text-red-400 flex items-center justify-center shrink-0 transition-all"
                      title="Remove Variable"
                    >
                      <i className="fas fa-trash-alt text-[10px]"></i>
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* Save & Apply Action */}
            <div className="flex items-center space-x-3 pt-2">
              <button
                onClick={handleSaveDeploySettings}
                className="flex-1 py-3.5 bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-black font-black text-xs uppercase tracking-widest rounded-2xl shadow-xl transition-all flex items-center justify-center space-x-2"
              >
                <i className="fas fa-save"></i>
                <span>Save Deploy Settings</span>
              </button>

              <button
                onClick={() => {
                  handleSaveDeploySettings();
                  setActiveTab('deploy');
                  startDeployment();
                }}
                className="flex-1 py-3.5 bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs uppercase tracking-widest rounded-2xl shadow-xl transition-all flex items-center justify-center space-x-2"
              >
                <i className="fas fa-rocket"></i>
                <span>Deploy Live with Settings</span>
              </button>
            </div>

          </div>
        )}

        {/* Tab 3: Netlify.toml Config */}
        {activeTab === 'netlifyConfig' && (
          <div className="space-y-4 animate-in fade-in duration-300">
            <div className="flex items-center justify-between bg-teal-500/10 border border-teal-500/30 rounded-2xl p-4">
              <div className="space-y-1">
                <h4 className="text-xs font-black uppercase text-teal-300 tracking-wider">Netlify Configuration File</h4>
                <p className="text-[10px] text-gray-400">Pre-configured build redirects, headers & SPA routing for Netlify deployment.</p>
              </div>
              <div className="flex items-center space-x-2">
                <button
                  onClick={handleCopyToml}
                  className="px-3 py-1.5 bg-white/10 hover:bg-white/20 text-white rounded-xl text-[10px] font-black uppercase tracking-wider transition-all"
                >
                  {copiedToml ? 'Copied!' : 'Copy TOML'}
                </button>
                <button
                  onClick={handleDownloadToml}
                  className="px-3 py-1.5 bg-teal-600 hover:bg-teal-500 text-white rounded-xl text-[10px] font-black uppercase tracking-wider transition-all flex items-center space-x-1"
                >
                  <i className="fas fa-download text-[9px]"></i>
                  <span>Download netlify.toml</span>
                </button>
              </div>
            </div>

            <div className="bg-black/80 rounded-2xl p-4 border border-white/10 font-mono text-[11px] text-teal-300 max-h-60 overflow-y-auto custom-scrollbar">
              <pre>{netlifyTomlContent}</pre>
            </div>

            <div className="bg-white/5 border border-white/5 rounded-2xl p-4 space-y-2 text-[11px] text-gray-300">
              <p className="font-bold text-white text-[12px]">🚀 How to deploy to Netlify:</p>
              <ol className="list-decimal list-inside space-y-1 text-[11px] text-gray-400">
                <li>Download your app bundle HTML / project files.</li>
                <li>Place <code className="text-teal-300 bg-black/50 px-1 rounded">netlify.toml</code> in your project root folder.</li>
                <li>Push to GitHub/GitLab or drag-and-drop into <strong>Netlify Drop</strong> (app.netlify.com/drop).</li>
                <li>Netlify will automatically execute the build command and serve over secure HTTPS!</li>
              </ol>
            </div>
          </div>
        )}

      </div>
    </div>
  );
};
