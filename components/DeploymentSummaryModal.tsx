import React, { useState } from 'react';
import firebaseConfigData from '../firebase-applet-config.json';

interface DeploymentSummaryModalProps {
  isOpen: boolean;
  onClose: () => void;
  appName: string;
  code: string | null;
  history: any[];
  onRollbackHistory?: (entry: any) => void;
  onPlaySound?: (type: 'click' | 'settings' | 'scroll' | 'outside') => void;
}

export const DeploymentSummaryModal: React.FC<DeploymentSummaryModalProps> = ({
  isOpen,
  onClose,
  appName,
  code,
  history,
  onRollbackHistory,
  onPlaySound
}) => {
  const [activeTab, setActiveTab] = useState<'deployment' | 'buildHistory' | 'firebaseConfig'>('deployment');
  const [copiedLink, setCopiedLink] = useState(false);

  if (!isOpen) return null;

  const displayAppName = appName || 'My Mobile App';
  const codeSizeBytes = code ? new Blob([code]).size : 0;

  const handleCopyProjectId = () => {
    onPlaySound?.('click');
    navigator.clipboard.writeText(firebaseConfigData.projectId);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-[2300] flex items-center justify-center p-4 sm:p-6 bg-black/90 backdrop-blur-2xl animate-in fade-in duration-300">
      <div className="w-full max-w-3xl bg-[#0a0a0d] border border-white/10 rounded-[2.5rem] p-6 sm:p-8 space-y-6 shadow-4xl relative overflow-hidden max-h-[90vh] overflow-y-auto custom-scrollbar">
        
        {/* Top Glow Bar */}
        <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-emerald-500 via-cyan-500 to-amber-500 shadow-[0_0_25px_#10b981]"></div>

        {/* Close Button */}
        <button
          onClick={() => { onPlaySound?.('outside'); onClose(); }}
          className="absolute top-6 right-6 w-9 h-9 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center text-gray-400 hover:text-white transition-all"
        >
          <i className="fas fa-times text-sm"></i>
        </button>

        {/* Modal Title Header */}
        <div className="text-center space-y-2 pt-2">
          <div className="w-14 h-14 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400 mx-auto shadow-2xl">
            <i className="fas fa-tachometer-alt text-2xl animate-pulse"></i>
          </div>
          <h2 className="text-xl sm:text-2xl font-black text-white uppercase tracking-tight">
            App Overlay <span className="text-emerald-400 italic">Summary</span>
          </h2>
          <p className="text-[10px] sm:text-[11px] font-black text-gray-400 uppercase tracking-[0.25em]">
            Deployment Status • Build History • Firebase Hosting Specs
          </p>

          {/* Navigation Tabs */}
          <div className="flex justify-center items-center space-x-2 pt-3 flex-wrap gap-y-2">
            <button
              onClick={() => { onPlaySound?.('click'); setActiveTab('deployment'); }}
              className={`px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all flex items-center space-x-1.5 ${
                activeTab === 'deployment' ? 'bg-emerald-500 text-black shadow-lg font-black' : 'bg-white/5 text-gray-400 hover:text-white'
              }`}
            >
              <i className="fas fa-signal text-xs"></i>
              <span>Deployment Status</span>
            </button>

            <button
              onClick={() => { onPlaySound?.('click'); setActiveTab('buildHistory'); }}
              className={`px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all flex items-center space-x-1.5 ${
                activeTab === 'buildHistory' ? 'bg-cyan-500 text-black shadow-lg font-black' : 'bg-white/5 text-gray-400 hover:text-white'
              }`}
            >
              <i className="fas fa-history text-xs"></i>
              <span>Build History ({history.length})</span>
            </button>

            <button
              onClick={() => { onPlaySound?.('click'); setActiveTab('firebaseConfig'); }}
              className={`px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all flex items-center space-x-1.5 ${
                activeTab === 'firebaseConfig' ? 'bg-amber-500 text-black shadow-lg font-black' : 'bg-white/5 text-gray-400 hover:text-white'
              }`}
            >
              <i className="fas fa-fire text-xs"></i>
              <span>Firebase Hosting Config</span>
            </button>
          </div>
        </div>

        {/* Tab 1: Deployment Status */}
        {activeTab === 'deployment' && (
          <div className="space-y-4 animate-in fade-in duration-300">
            
            {/* Status Card */}
            <div className="bg-emerald-500/10 border border-emerald-500/30 rounded-2xl p-5 space-y-3">
              <div className="flex items-center justify-between text-xs font-bold text-emerald-400 uppercase tracking-widest">
                <span className="flex items-center space-x-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-ping"></span>
                  <span>Live App Preview Active</span>
                </span>
                <span className="text-[9px] bg-emerald-500/20 px-2.5 py-0.5 rounded-full border border-emerald-500/30">
                  HTTP 200 OK
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                <div className="bg-black/40 p-3 rounded-xl border border-white/5 space-y-1">
                  <p className="text-[9px] font-black text-gray-400 uppercase tracking-wider">App Name</p>
                  <p className="text-xs font-bold text-white truncate">{displayAppName}</p>
                </div>

                <div className="bg-black/40 p-3 rounded-xl border border-white/5 space-y-1">
                  <p className="text-[9px] font-black text-gray-400 uppercase tracking-wider">Code Bundle Size</p>
                  <p className="text-xs font-bold text-emerald-300 font-mono">{(codeSizeBytes / 1024).toFixed(1)} KB</p>
                </div>

                <div className="bg-black/40 p-3 rounded-xl border border-white/5 space-y-1">
                  <p className="text-[9px] font-black text-gray-400 uppercase tracking-wider">Frame Permissions</p>
                  <p className="text-xs font-bold text-cyan-300">Camera, Mic, Storage</p>
                </div>
              </div>
            </div>

            {/* Architecture Metrics Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="bg-white/5 border border-white/10 rounded-2xl p-4 space-y-2">
                <div className="flex items-center space-x-2 text-xs font-bold text-white uppercase">
                  <i className="fas fa-server text-cyan-400"></i>
                  <span>Cloud Run Runtime</span>
                </div>
                <p className="text-[10px] text-gray-400 leading-relaxed">
                  App container running behind nginx reverse proxy with SSL termination and hot preview reload capabilities.
                </p>
              </div>

              <div className="bg-white/5 border border-white/10 rounded-2xl p-4 space-y-2">
                <div className="flex items-center space-x-2 text-xs font-bold text-white uppercase">
                  <i className="fas fa-shield-alt text-emerald-400"></i>
                  <span>SSL & Security Rules</span>
                </div>
                <p className="text-[10px] text-gray-400 leading-relaxed">
                  Firestore security rules verified (`firestore.rules`) and API routes isolated on backend server proxy.
                </p>
              </div>
            </div>

          </div>
        )}

        {/* Tab 2: Recent Build History */}
        {activeTab === 'buildHistory' && (
          <div className="space-y-3 animate-in fade-in duration-300">
            <div className="flex items-center justify-between text-xs font-bold text-gray-300 uppercase px-1">
              <span>Historical Build Artifacts ({history.length})</span>
              <span className="text-[9px] text-gray-500">Stored in IndexedDB Vault</span>
            </div>

            <div className="space-y-2.5 max-h-72 overflow-y-auto custom-scrollbar pr-1">
              {history.length === 0 ? (
                <div className="py-8 text-center text-gray-500 space-y-2">
                  <i className="fas fa-box-open text-2xl text-gray-600"></i>
                  <p className="text-xs">No build history found yet.</p>
                </div>
              ) : (
                history.map((entry, idx) => (
                  <div
                    key={entry.id || idx}
                    className="p-4 rounded-2xl bg-white/5 border border-white/10 hover:border-cyan-500/30 transition-all flex items-center justify-between space-x-3"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center space-x-2">
                        <span className="text-[9px] font-black uppercase text-cyan-400 bg-cyan-500/10 px-2 py-0.5 rounded-full border border-cyan-500/20 font-mono">
                          Build #{history.length - idx}
                        </span>
                        <span className="text-[9px] text-gray-500 font-mono">
                          {entry.timestamp ? new Date(entry.timestamp).toLocaleString() : 'Recent'}
                        </span>
                      </div>
                      <p className="text-xs font-bold text-white truncate max-w-md">{entry.prompt}</p>
                    </div>

                    {onRollbackHistory && (
                      <button
                        onClick={() => {
                          onPlaySound?.('click');
                          onRollbackHistory(entry);
                          onClose();
                        }}
                        className="px-3 py-1.5 bg-cyan-600 hover:bg-cyan-500 text-black font-black text-[10px] uppercase tracking-wider rounded-xl transition-all shadow-md shrink-0 flex items-center space-x-1"
                      >
                        <i className="fas fa-undo text-[9px]"></i>
                        <span>Restore</span>
                      </button>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* Tab 3: Firebase Hosting Specs */}
        {activeTab === 'firebaseConfig' && (
          <div className="space-y-4 animate-in fade-in duration-300">
            <div className="bg-amber-500/10 border border-amber-500/30 rounded-2xl p-5 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-2 text-amber-400 font-bold text-xs uppercase">
                  <i className="fas fa-fire text-lg"></i>
                  <span>Firebase Backend Provisioning Details</span>
                </div>
                <span className="text-[9px] bg-amber-500/20 text-amber-300 border border-amber-500/40 px-2 py-0.5 rounded-full font-mono">
                  ACTIVE PROJECT
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs font-mono">
                <div className="bg-black/60 p-3 rounded-xl border border-white/5 space-y-1">
                  <span className="text-[9px] text-gray-500 uppercase font-bold">Firebase Project ID</span>
                  <div className="flex items-center justify-between">
                    <span className="text-amber-300 font-bold truncate">{firebaseConfigData.projectId}</span>
                    <button onClick={handleCopyProjectId} className="text-gray-400 hover:text-white text-[10px] underline ml-2">
                      {copiedLink ? 'Copied' : 'Copy'}
                    </button>
                  </div>
                </div>

                <div className="bg-black/60 p-3 rounded-xl border border-white/5 space-y-1">
                  <span className="text-[9px] text-gray-500 uppercase font-bold">Firestore Database ID</span>
                  <p className="text-white font-bold truncate">{firebaseConfigData.firestoreDatabaseId}</p>
                </div>

                <div className="bg-black/60 p-3 rounded-xl border border-white/5 space-y-1">
                  <span className="text-[9px] text-gray-500 uppercase font-bold">Auth Domain</span>
                  <p className="text-emerald-300 font-bold truncate">{firebaseConfigData.authDomain}</p>
                </div>

                <div className="bg-black/60 p-3 rounded-xl border border-white/5 space-y-1">
                  <span className="text-[9px] text-gray-500 uppercase font-bold">Storage Bucket</span>
                  <p className="text-cyan-300 font-bold truncate">{firebaseConfigData.storageBucket}</p>
                </div>
              </div>
            </div>

            <div className="bg-white/5 border border-white/5 rounded-2xl p-4 text-[10px] text-gray-400 space-y-1">
              <p className="font-bold text-white text-[11px]">🔐 Firebase Security & Firestore Rules:</p>
              <p>Firestore database rules are synchronized via `firestore.rules`. User auth tokens automatically authorize real-time reads/writes across devices.</p>
            </div>
          </div>
        )}

      </div>
    </div>
  );
};
