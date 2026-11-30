import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from './firebaseService';
import { AppView, ChatSession, MemoryEntry, SessionSnapshot, SessionSnapshotSettings } from '../types';

const LOCAL_SNAPSHOTS_KEY = 'little_ai_session_snapshots_v1';
const SNAPSHOT_VERSION = '3.2.0';

function generateSnapshotId(): string {
  const randomSuffix =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 14)
      : Math.random().toString(36).slice(2, 12);
  return `snap_${Date.now()}_${randomSuffix}`;
}

function sanitizeSessionsForSnapshot(sessions: ChatSession[]): ChatSession[] {
  return (sessions || []).slice(0, 50).map((s) => ({
    id: String(s.id || `chat_${Date.now()}`).slice(0, 128),
    title: String(s.title || 'Untitled Chat').slice(0, 200),
    updatedAt: Number(s.updatedAt || Date.now()),
    startTime: Number(s.startTime || Date.now()),
    messages: (s.messages || []).slice(-60).map((m) => ({
      id: String(m.id || ''),
      role: m.role === 'user' ? 'user' : 'model',
      content: typeof m.content === 'string' ? m.content.slice(0, 8000) : String(m.content || ''),
      timestamp: Number(m.timestamp || Date.now()),
      type: m.type || 'text',
    })),
  }));
}

function sanitizeMemoriesForSnapshot(memories: MemoryEntry[]): MemoryEntry[] {
  return (memories || []).slice(0, 100).map((m) => ({
    id: String(m.id || `mem_${Date.now()}`).slice(0, 128),
    content: String(m.content || '').slice(0, 2000),
    timestamp: Number(m.timestamp || Date.now()),
  }));
}

function sanitizeSettingsForSnapshot(settings: SessionSnapshotSettings): SessionSnapshotSettings {
  return {
    theme: String(settings.theme || 'rose').slice(0, 32),
    voiceOutputEnabled: Boolean(settings.voiceOutputEnabled),
    voiceGender: settings.voiceGender === 'male' ? 'male' : 'female',
    girlfriendPersona: String(settings.girlfriendPersona || 'loving_girlfriend').slice(0, 40),
    affectionLevel:
      settings.affectionLevel === 'high' || settings.affectionLevel === 'ultra'
        ? settings.affectionLevel
        : 'sweet',
    moodMode: String(settings.moodMode || 'happy').slice(0, 24),
    soundEffectsEnabled: Boolean(settings.soundEffectsEnabled),
    fontSize:
      settings.fontSize === 'small' || settings.fontSize === 'large'
        ? settings.fontSize
        : 'medium',
    autoOpenSidebar: Boolean(settings.autoOpenSidebar),
    girlfriendMode: Boolean(settings.girlfriendMode),
  };
}

function readLocalSnapshots(): SessionSnapshot[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(LOCAL_SNAPSHOTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeLocalSnapshots(list: SessionSnapshot[]): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(LOCAL_SNAPSHOTS_KEY, JSON.stringify(list.slice(0, 30)));
  } catch (e) {
    console.warn('[SnapshotService] Local cache warning:', e);
  }
}

export function buildSnapshotShareUrl(snapshotId: string): string {
  if (typeof window === 'undefined') return `/?snapshot=${encodeURIComponent(snapshotId)}`;
  const url = new URL(window.location.href);
  url.search = `?snapshot=${encodeURIComponent(snapshotId)}`;
  url.hash = '';
  return url.toString();
}

export function downloadSnapshotAsJson(snapshot: SessionSnapshot): void {
  const exportPayload = {
    schema: 'little-ai.session-snapshot/v1',
    id: snapshot.id,
    title: snapshot.title,
    version: snapshot.version,
    ownerDisplayName: snapshot.ownerDisplayName || 'Little AI User',
    activeView: snapshot.activeView,
    activeSessionId: snapshot.activeSessionId || '',
    isPublic: snapshot.isPublic,
    capturedAtMs: snapshot.capturedAtMs,
    capturedAtIso: new Date(snapshot.capturedAtMs).toISOString(),
    settings: snapshot.settings,
    sessions: snapshot.sessions,
    memories: snapshot.memories,
  };
  const blob = new Blob([JSON.stringify(exportPayload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const safeSlug = (snapshot.title || 'snapshot')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 36);
  a.href = url;
  a.download = `little-ai-snapshot-${safeSlug || snapshot.id}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

export function parseSnapshotJsonFile(rawText: string): SessionSnapshot {
  const parsed = JSON.parse(rawText);
  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Invalid snapshot JSON structure.');
  }
  const sessions: ChatSession[] = Array.isArray(parsed.sessions) ? sanitizeSessionsForSnapshot(parsed.sessions) : [];
  const memories: MemoryEntry[] = Array.isArray(parsed.memories) ? sanitizeMemoriesForSnapshot(parsed.memories) : [];
  const settings = sanitizeSettingsForSnapshot(parsed.settings || {});

  return {
    id: String(parsed.id || generateSnapshotId()).replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128),
    ownerId: String(parsed.ownerId || auth.currentUser?.uid || 'local_user'),
    ownerDisplayName: String(parsed.ownerDisplayName || 'Imported Snapshot').slice(0, 80),
    title: String(parsed.title || 'Imported Little AI Snapshot').slice(0, 160),
    version: String(parsed.version || SNAPSHOT_VERSION).slice(0, 24),
    activeView: (parsed.activeView as AppView) || AppView.CHAT,
    activeSessionId: parsed.activeSessionId ? String(parsed.activeSessionId).slice(0, 128) : (sessions[0]?.id || undefined),
    isPublic: Boolean(parsed.isPublic),
    capturedAtMs: Number(parsed.capturedAtMs || Date.now()),
    settings,
    sessions,
    memories,
    source: 'file',
  };
}

export async function createAndSaveSnapshot(params: {
  title?: string;
  activeView: AppView;
  activeSessionId: string | null;
  settings: SessionSnapshotSettings;
  sessions: ChatSession[];
  memories: MemoryEntry[];
  ownerDisplayName?: string;
  isPublic?: boolean;
}): Promise<{ snapshot: SessionSnapshot; savedToCloud: boolean; shareUrl: string }> {
  const id = generateSnapshotId();
  const capturedAtMs = Date.now();
  const fbUser = auth.currentUser;
  const safeTitle = (
    params.title?.trim() ||
    `Snapshot (${new Date(capturedAtMs).toLocaleDateString()} ${new Date(capturedAtMs).toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    })})`
  ).slice(0, 160);

  const sanitizedSettings = sanitizeSettingsForSnapshot(params.settings);
  const sanitizedSessions = sanitizeSessionsForSnapshot(params.sessions);
  const sanitizedMemories = sanitizeMemoriesForSnapshot(params.memories);
  const isPublic = params.isPublic !== undefined ? Boolean(params.isPublic) : true;

  const snapshot: SessionSnapshot = {
    id,
    ownerId: fbUser?.uid || 'local_user',
    ownerDisplayName: (params.ownerDisplayName || fbUser?.displayName || 'Workspace Owner').slice(0, 80),
    title: safeTitle,
    version: SNAPSHOT_VERSION,
    activeView: String(params.activeView || AppView.CHAT).slice(0, 64),
    activeSessionId: (params.activeSessionId || sanitizedSessions[0]?.id || '').slice(0, 128),
    isPublic,
    capturedAtMs,
    settings: sanitizedSettings,
    sessions: sanitizedSessions,
    memories: sanitizedMemories,
    source: fbUser ? 'firebase' : 'local',
  };

  // Always save to local mirror immediately
  const existingLocal = readLocalSnapshots().filter((s) => s.id !== snapshot.id);
  writeLocalSnapshots([snapshot, ...existingLocal]);

  let savedToCloud = false;
  if (fbUser) {
    const path = `session_snapshots/${id}`;
    try {
      await setDoc(doc(db, 'session_snapshots', id), {
        id: snapshot.id,
        ownerId: fbUser.uid,
        ownerDisplayName: snapshot.ownerDisplayName,
        title: snapshot.title,
        version: snapshot.version,
        activeView: snapshot.activeView,
        activeSessionId: snapshot.activeSessionId || '',
        isPublic: snapshot.isPublic,
        capturedAtMs: snapshot.capturedAtMs,
        settings: snapshot.settings,
        sessions: snapshot.sessions,
        memories: snapshot.memories,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      savedToCloud = true;
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  }

  return {
    snapshot,
    savedToCloud,
    shareUrl: buildSnapshotShareUrl(snapshot.id),
  };
}

export async function listSnapshots(): Promise<SessionSnapshot[]> {
  const local = readLocalSnapshots();
  const fbUser = auth.currentUser;
  if (!fbUser) {
    return local.sort((a, b) => b.capturedAtMs - a.capturedAtMs);
  }

  const path = 'session_snapshots';
  try {
    const q = query(collection(db, 'session_snapshots'), where('ownerId', '==', fbUser.uid));
    const snap = await getDocs(q);
    const cloudMap = new Map<string, SessionSnapshot>();

    snap.forEach((docSnap) => {
      const data = docSnap.data();
      cloudMap.set(docSnap.id, {
        id: data.id,
        ownerId: data.ownerId,
        ownerDisplayName: data.ownerDisplayName || 'Workspace Owner',
        title: data.title,
        version: data.version || SNAPSHOT_VERSION,
        activeView: data.activeView || AppView.CHAT,
        activeSessionId: data.activeSessionId || undefined,
        isPublic: Boolean(data.isPublic),
        capturedAtMs: Number(data.capturedAtMs || Date.now()),
        settings: sanitizeSettingsForSnapshot(data.settings || {}),
        sessions: Array.isArray(data.sessions) ? data.sessions : [],
        memories: Array.isArray(data.memories) ? data.memories : [],
        source: 'firebase',
      });
    });

    for (const loc of local) {
      if (!cloudMap.has(loc.id)) {
        cloudMap.set(loc.id, loc);
      }
    }

    const merged = Array.from(cloudMap.values()).sort((a, b) => b.capturedAtMs - a.capturedAtMs);
    writeLocalSnapshots(merged);
    return merged;
  } catch (error) {
    try {
      handleFirestoreError(error, OperationType.LIST, path);
    } catch {
      return local.sort((a, b) => b.capturedAtMs - a.capturedAtMs);
    }
    return local;
  }
}

export async function loadSnapshotById(snapshotId: string): Promise<SessionSnapshot | null> {
  const safeId = String(snapshotId || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128);
  if (!safeId) return null;

  const localHit = readLocalSnapshots().find((s) => s.id === safeId);
  const path = `session_snapshots/${safeId}`;
  try {
    const snap = await getDoc(doc(db, 'session_snapshots', safeId));
    if (snap.exists()) {
      const data = snap.data();
      return {
        id: data.id,
        ownerId: data.ownerId,
        ownerDisplayName: data.ownerDisplayName || 'Shared Snapshot',
        title: data.title,
        version: data.version || SNAPSHOT_VERSION,
        activeView: data.activeView || AppView.CHAT,
        activeSessionId: data.activeSessionId || undefined,
        isPublic: Boolean(data.isPublic),
        capturedAtMs: Number(data.capturedAtMs || Date.now()),
        settings: sanitizeSettingsForSnapshot(data.settings || {}),
        sessions: Array.isArray(data.sessions) ? data.sessions : [],
        memories: Array.isArray(data.memories) ? data.memories : [],
        source: 'firebase',
      };
    }
  } catch (error) {
    if (localHit) return localHit;
    handleFirestoreError(error, OperationType.GET, path);
  }

  return localHit || null;
}

export async function deleteSnapshot(snapshotId: string): Promise<void> {
  const safeId = String(snapshotId || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128);
  if (!safeId) return;

  const filtered = readLocalSnapshots().filter((s) => s.id !== safeId);
  writeLocalSnapshots(filtered);

  if (auth.currentUser) {
    const path = `session_snapshots/${safeId}`;
    try {
      await deleteDoc(doc(db, 'session_snapshots', safeId));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  }
}
