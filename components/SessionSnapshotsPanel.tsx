import React, { useState, useEffect, useRef } from 'react';
import { AppView, ChatSession, MemoryEntry, SessionSnapshot, SessionSnapshotSettings, User } from '../types';
import { AppSettings } from '../App';
import { auth } from '../services/firebaseService';
import {
  buildSnapshotShareUrl,
  createAndSaveSnapshot,
  deleteSnapshot,
  downloadSnapshotAsJson,
  listSnapshots,
  parseSnapshotJsonFile,
} from '../services/snapshotService';

interface SessionSnapshotsPanelProps {
  currentView: AppView;
  activeSessionId: string | null;
  sessions: ChatSession[];
  memories: MemoryEntry[];
  settings: AppSettings;
  user: User | null;
  onRestoreSnapshot: (snapshot: SessionSnapshot) => void;
  onPlaySound?: (type: 'click' | 'settings' | 'scroll' | 'outside') => void;
}

export const SessionSnapshotsPanel: React.FC<SessionSnapshotsPanelProps> = ({
  currentView,
  activeSessionId,
  sessions,
  memories,
  settings,
  user,
  onRestoreSnapshot,
  onPlaySound,
}) => {
  const [snapshots, setSnapshots] = useState<SessionSnapshot[]>([]);
  const [titleInput, setTitleInput] = useState('');
  const [isPublic, setIsPublic] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isLoadingList, setIsLoadingList] = useState(false);
  const [statusNotice, setStatusNotice] = useState<{ type: 'ok' | 'info' | 'err'; text: string } | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const importInputRef = useRef<HTMLInputElement>(null);

  const refreshSnapshots = async () => {
    setIsLoadingList(true);
    try {
      const items = await listSnapshots();
      setSnapshots(items);
    } catch (e: any) {
      setStatusNotice({ type: 'err', text: e?.message || 'Could not load saved snapshots.' });
    } finally {
      setIsLoadingList(false);
    }
  };

  useEffect(() => {
    refreshSnapshots();
  }, [user?.username]);

  const extractSnapshotSettings = (): SessionSnapshotSettings => ({
    theme: settings.accentColor || 'rose',
    voiceOutputEnabled: settings.voiceGreetingOnOpen !== false,
    voiceGender: 'female',
    girlfriendPersona: settings.girlfriendPersona || 'loving_girlfriend',
    affectionLevel: settings.affectionLevel || 'sweet',
    moodMode: settings.darkMode ? 'calm' : 'happy',
    soundEffectsEnabled: settings.soundEffects !== false,
    fontSize: 'medium',
    autoOpenSidebar: false,
    girlfriendMode: Boolean(settings.girlfriendMode),
  });

  const handleCreateSnapshot = async () => {
    if (isSaving) return;
    onPlaySound?.('click');
    setIsSaving(true);
    setStatusNotice(null);

    try {
      const res = await createAndSaveSnapshot({
        title: titleInput,
        activeView: currentView,
        activeSessionId,
        settings: extractSnapshotSettings(),
        sessions,
        memories,
        ownerDisplayName: user?.name || user?.username || 'Workspace Owner',
        isPublic,
      });

      setTitleInput('');
      setSnapshots((prev) => [res.snapshot, ...prev.filter((s) => s.id !== res.snapshot.id)]);

      if (res.savedToCloud) {
        try {
          await navigator.clipboard.writeText(res.shareUrl);
        } catch {}
        setStatusNotice({
          type: 'ok',
          text: 'Snapshot saved to Firebase and share link copied to clipboard.',
        });
      } else {
        setStatusNotice({
          type: 'info',
          text: 'Snapshot saved locally. Sign in with your Firebase account to publish a cloud share link, or download the JSON artifact.',
        });
      }
    } catch (e: any) {
      setStatusNotice({ type: 'err', text: e?.message || 'Failed to create snapshot.' });
    } finally {
      setIsSaving(false);
    }
  };

  const handleCopyLink = async (snap: SessionSnapshot) => {
    onPlaySound?.('click');
    const url = buildSnapshotShareUrl(snap.id);
    try {
      await navigator.clipboard.writeText(url);
      setCopiedId(snap.id);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      setStatusNotice({ type: 'info', text: `Share URL: ${url}` });
    }
  };

  const handleImportJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = parseSnapshotJsonFile(String(reader.result || ''));
        onPlaySound?.('settings');
        onRestoreSnapshot(parsed);
        setStatusNotice({
          type: 'ok',
          text: `Restored "${parsed.title}" (${parsed.sessions.length} chats, ${parsed.memories.length} memories).`,
        });
      } catch (err: any) {
        setStatusNotice({ type: 'err', text: err?.message || 'Invalid snapshot JSON file.' });
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleDelete = async (id: string) => {
    onPlaySound?.('outside');
    try {
      await deleteSnapshot(id);
      setSnapshots((prev) => prev.filter((s) => s.id !== id));
    } catch (e: any) {
      setStatusNotice({ type: 'err', text: e?.message || 'Failed to delete snapshot.' });
    }
  };

  const isFirebaseSignedIn = Boolean(auth.currentUser);

  return (
    <div className="glass-panel border border-white/10 rounded-2xl p-4 sm:p-6 space-y-4 shadow-xl text-left">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-white/10 pb-3">
        <div>
          <h3 className="text-sm sm:text-base font-bold text-primary flex items-center gap-2">
            <i className="fas fa-camera-retro text-sky-400"></i>
            <span>Session Snapshots &amp; State Artifact</span>
          </h3>
          <p className="text-[11px] text-secondary mt-0.5">
            Capture your active view, settings, memories, and chat history as a Firebase cloud state or downloadable JSON file.
          </p>
        </div>
        <span
          className={`px-2.5 py-1 rounded-lg text-[10px] font-semibold border whitespace-nowrap shrink-0 ${
            isFirebaseSignedIn
              ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
              : 'bg-amber-500/15 text-amber-300 border-amber-500/30'
          }`}
        >
          {isFirebaseSignedIn ? 'Firebase Cloud Ready' : 'Local + JSON Artifact'}
        </span>
      </div>

      {/* Create Snapshot Controls */}
      <div className="flex flex-col sm:flex-row gap-2.5">
        <input
          type="text"
          value={titleInput}
          onChange={(e) => setTitleInput(e.target.value)}
          placeholder="Snapshot label (optional, e.g. Project Alpha Checkpoint)"
          maxLength={120}
          className="flex-1 px-3.5 py-2.5 rounded-xl bg-black/40 border border-white/10 text-xs text-white focus:outline-none focus:border-sky-400"
        />

        <label className="flex items-center gap-2 px-3 py-2 rounded-xl bg-black/30 border border-white/10 text-[11px] text-gray-300 cursor-pointer shrink-0">
          <input
            type="checkbox"
            checked={isPublic}
            onChange={(e) => setIsPublic(e.target.checked)}
            className="accent-sky-400"
          />
          <span>Shareable link</span>
        </label>

        <button
          type="button"
          onClick={handleCreateSnapshot}
          disabled={isSaving}
          className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-sky-600 to-indigo-600 hover:from-sky-500 hover:to-indigo-500 text-white text-xs font-bold flex items-center justify-center gap-2 shadow-lg transition-all active:scale-95 disabled:opacity-50 cursor-pointer shrink-0"
        >
          <i className={`fas ${isSaving ? 'fa-spinner fa-spin' : 'fa-cloud-arrow-up'}`}></i>
          <span>{isSaving ? 'Capturing...' : 'Create Snapshot'}</span>
        </button>

        <button
          type="button"
          onClick={() => importInputRef.current?.click()}
          className="px-3.5 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-gray-200 flex items-center justify-center gap-1.5 transition-all cursor-pointer shrink-0"
        >
          <i className="fas fa-file-import text-pink-400"></i>
          <span>Import JSON</span>
        </button>
        <input
          ref={importInputRef}
          type="file"
          accept=".json,application/json"
          className="hidden"
          onChange={handleImportJson}
        />
      </div>

      {statusNotice && (
        <div
          className={`px-3.5 py-2.5 rounded-xl text-xs border ${
            statusNotice.type === 'ok'
              ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-200'
              : statusNotice.type === 'err'
              ? 'bg-rose-500/15 border-rose-500/30 text-rose-200'
              : 'bg-sky-500/15 border-sky-500/30 text-sky-200'
          }`}
        >
          {statusNotice.text}
        </div>
      )}

      {/* Saved Snapshots List */}
      <div className="space-y-2 pt-1">
        <div className="flex items-center justify-between text-[11px] text-secondary">
          <span className="font-semibold">Saved Snapshots ({snapshots.length})</span>
          <button
            type="button"
            onClick={() => {
              onPlaySound?.('click');
              refreshSnapshots();
            }}
            className="text-sky-400 hover:text-sky-300 text-[11px] font-medium cursor-pointer"
          >
            {isLoadingList ? 'Refreshing...' : 'Refresh'}
          </button>
        </div>

        {snapshots.length === 0 ? (
          <div className="p-4 rounded-xl bg-black/30 border border-white/5 text-center text-xs text-gray-400">
            No snapshots created yet. Click Create Snapshot above to save your workspace state.
          </div>
        ) : (
          <div className="space-y-2 max-h-64 overflow-y-auto custom-scrollbar pr-1">
            {snapshots.map((snap) => (
              <div
                key={snap.id}
                className="p-3 rounded-xl bg-black/35 border border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-white truncate">{snap.title}</span>
                    <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-white/10 text-gray-300 uppercase shrink-0">
                      {snap.source === 'firebase' ? 'Firebase' : 'Local'}
                    </span>
                  </div>
                  <div className="text-[10px] text-gray-400 mt-0.5 tabular-nums">
                    View: {snap.activeView} · {snap.sessions.length} chats · {snap.memories.length} memories ·{' '}
                    {new Date(snap.capturedAtMs).toLocaleString()}
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      onPlaySound?.('settings');
                      onRestoreSnapshot(snap);
                      setStatusNotice({ type: 'ok', text: `Restored snapshot "${snap.title}".` });
                    }}
                    className="px-2.5 py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/30 text-emerald-300 text-[10px] font-bold cursor-pointer"
                    title="Restore workspace to this snapshot"
                  >
                    Restore
                  </button>
                  <button
                    type="button"
                    onClick={() => handleCopyLink(snap)}
                    className="px-2.5 py-1.5 rounded-lg bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/30 text-sky-300 text-[10px] font-bold cursor-pointer"
                    title="Copy shareable link"
                  >
                    {copiedId === snap.id ? 'Copied' : 'Share Link'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onPlaySound?.('click');
                      downloadSnapshotAsJson(snap);
                    }}
                    className="px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-white/15 border border-white/10 text-gray-200 text-[10px] font-bold cursor-pointer"
                    title="Download JSON artifact"
                  >
                    JSON
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(snap.id)}
                    className="px-2 py-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/25 text-rose-300 text-[10px] cursor-pointer"
                    title="Delete snapshot"
                  >
                    <i className="fas fa-trash"></i>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
