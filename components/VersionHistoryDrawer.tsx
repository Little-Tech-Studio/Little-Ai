import React, { useState, useEffect } from 'react';

export interface CodeVersion {
  id: string;
  versionNumber: number;
  timestamp: number;
  prompt: string;
  code: string;
  platform?: string;
  sizeBytes: number;
}

interface VersionHistoryDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  currentCode: string;
  onRollback: (version: CodeVersion) => void;
  onPlaySound?: (type: 'click' | 'settings' | 'scroll' | 'outside') => void;
}

const STORAGE_KEY = 'little_ai_code_versions';

export const VersionHistoryDrawer: React.FC<VersionHistoryDrawerProps> = ({
  isOpen,
  onClose,
  currentCode,
  onRollback,
  onPlaySound
}) => {
  const [versions, setVersions] = useState<CodeVersion[]>([]);
  const [previewVersion, setPreviewVersion] = useState<CodeVersion | null>(null);

  useEffect(() => {
    loadVersions();
  }, [isOpen]);

  const loadVersions = () => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        setVersions(JSON.parse(saved));
      }
    } catch (e) {
      console.error("Failed to load versions from localStorage:", e);
    }
  };

  const handleCreateSnapshot = (customPrompt?: string) => {
    if (!currentCode || !currentCode.trim()) return;
    onPlaySound?.('click');

    const nextVerNum = versions.length > 0 ? Math.max(...versions.map(v => v.versionNumber)) + 1 : 1;
    const newVersion: CodeVersion = {
      id: `ver_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      versionNumber: nextVerNum,
      timestamp: Date.now(),
      prompt: customPrompt || `Manual Snapshot v${nextVerNum}`,
      code: currentCode,
      sizeBytes: new Blob([currentCode]).size
    };

    const updated = [newVersion, ...versions].slice(0, 30); // keep up to 30 snapshots
    setVersions(updated);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
  };

  const handleDeleteVersion = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    onPlaySound?.('outside');
    const updated = versions.filter(v => v.id !== id);
    setVersions(updated);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
    if (previewVersion?.id === id) setPreviewVersion(null);
  };

  const handleRollbackClick = (ver: CodeVersion) => {
    onPlaySound?.('click');
    onRollback(ver);
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-y-0 right-0 z-[2200] w-80 sm:w-96 bg-[#0a0a0d]/95 border-l border-white/10 shadow-4xl backdrop-blur-2xl flex flex-col animate-in slide-in-from-right duration-300">
      
      {/* Top Header */}
      <div className="p-5 border-b border-white/10 flex items-center justify-between bg-black/40">
        <div className="flex items-center space-x-3">
          <div className="w-9 h-9 rounded-xl bg-purple-500/10 border border-purple-500/30 flex items-center justify-center text-purple-400">
            <i className="fas fa-history text-lg"></i>
          </div>
          <div>
            <h3 className="text-xs font-black text-white uppercase tracking-wider">Version History</h3>
            <p className="text-[9px] text-gray-400">View timeline & rollback code iterations</p>
          </div>
        </div>

        <button
          onClick={() => { onPlaySound?.('outside'); onClose(); }}
          className="w-8 h-8 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center text-gray-400 hover:text-white transition-all"
        >
          <i className="fas fa-times text-xs"></i>
        </button>
      </div>

      {/* Quick Action: Save Snapshot */}
      <div className="p-4 border-b border-white/5 bg-black/20 flex items-center justify-between">
        <span className="text-[10px] font-bold text-gray-300 uppercase tracking-wider">
          {versions.length} Saved Snapshots
        </span>
        <button
          onClick={() => handleCreateSnapshot()}
          className="px-3 py-1.5 bg-purple-600 hover:bg-purple-500 text-white font-black text-[9px] uppercase tracking-wider rounded-xl transition-all shadow-md flex items-center space-x-1"
        >
          <i className="fas fa-camera text-[8px]"></i>
          <span>Save Version</span>
        </button>
      </div>

      {/* Version Timeline */}
      <div className="flex-1 overflow-y-auto custom-scrollbar p-4 space-y-3">
        {versions.length === 0 ? (
          <div className="py-12 text-center space-y-3 text-gray-500">
            <i className="fas fa-code-branch text-3xl text-gray-700"></i>
            <p className="text-xs font-bold text-gray-400">No previous versions saved yet</p>
            <p className="text-[10px] max-w-xs mx-auto">
              Snapshots are automatically recorded during builds, or you can click "Save Version" to create a checkpoint anytime.
            </p>
          </div>
        ) : (
          versions.map((ver) => (
            <div
              key={ver.id}
              onClick={() => { onPlaySound?.('click'); setPreviewVersion(ver); }}
              className={`p-4 rounded-2xl border transition-all cursor-pointer space-y-2 relative group shadow-lg ${
                previewVersion?.id === ver.id
                  ? 'bg-purple-500/10 border-purple-500/50 text-white'
                  : 'bg-white/5 border-white/10 hover:border-purple-500/30 text-gray-300 hover:bg-white/10'
              }`}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-2">
                  <span className="text-[9px] font-black uppercase bg-purple-500/20 text-purple-300 px-2 py-0.5 rounded-full border border-purple-500/30 font-mono">
                    v{ver.versionNumber}
                  </span>
                  <span className="text-[9px] text-gray-500 font-mono">
                    {new Date(ver.timestamp).toLocaleTimeString()}
                  </span>
                </div>

                <button
                  onClick={(e) => handleDeleteVersion(ver.id, e)}
                  className="w-6 h-6 rounded-lg bg-red-500/10 hover:bg-red-500/20 text-red-400 flex items-center justify-center text-[10px] opacity-0 group-hover:opacity-100 transition-opacity"
                  title="Delete Snapshot"
                >
                  <i className="fas fa-trash-alt"></i>
                </button>
              </div>

              <p className="text-xs font-bold text-white line-clamp-2">{ver.prompt}</p>

              <div className="flex items-center justify-between pt-1 text-[9px] font-mono text-gray-400">
                <span>{(ver.sizeBytes / 1024).toFixed(1)} KB</span>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    handleRollbackClick(ver);
                  }}
                  className="px-2.5 py-1 bg-purple-600 hover:bg-purple-500 text-white font-black uppercase tracking-wider rounded-lg transition-all shadow-md flex items-center space-x-1"
                >
                  <i className="fas fa-undo text-[8px]"></i>
                  <span>Roll Back</span>
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Preview Modal for selected version */}
      {previewVersion && (
        <div className="p-4 bg-black/80 border-t border-purple-500/30 space-y-3 animate-in slide-in-from-bottom-2 duration-300">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-black text-purple-300 uppercase tracking-wider flex items-center space-x-1">
              <i className="fas fa-eye text-xs"></i>
              <span>Previewing Snapshot v{previewVersion.versionNumber}</span>
            </span>
            <button
              onClick={() => setPreviewVersion(null)}
              className="text-gray-400 hover:text-white text-[10px]"
            >
              Close Preview
            </button>
          </div>

          <div className="max-h-36 overflow-y-auto custom-scrollbar font-mono text-[9px] text-purple-200 bg-black/60 p-2.5 rounded-xl border border-white/10">
            <pre>{previewVersion.code.substring(0, 800)}...</pre>
          </div>

          <button
            onClick={() => handleRollbackClick(previewVersion)}
            className="w-full py-2 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white font-black text-xs uppercase tracking-widest rounded-xl shadow-lg transition-all flex items-center justify-center space-x-2"
          >
            <i className="fas fa-undo"></i>
            <span>Restore Code to v{previewVersion.versionNumber}</span>
          </button>
        </div>
      )}

    </div>
  );
};
