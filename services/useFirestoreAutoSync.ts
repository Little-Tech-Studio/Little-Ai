import { useState, useEffect, useRef } from 'react';
import { BuilderState } from '../App';
import firebaseConfigData from '../firebase-applet-config.json';

export interface SyncStatus {
  state: 'idle' | 'syncing' | 'synced' | 'error';
  lastSyncedAt: Date | null;
  errorMessage?: string;
}

export function useFirestoreAutoSync(
  builderState: BuilderState,
  config: any,
  useFirebase: boolean
) {
  const [syncStatus, setSyncStatus] = useState<SyncStatus>({
    state: 'idle',
    lastSyncedAt: null
  });

  const debounceTimerRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    if (!useFirebase || !builderState.code) return;

    // Debounce Firestore sync to avoid spamming network requests during rapid edits
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }

    setSyncStatus(prev => ({ ...prev, state: 'syncing' }));

    debounceTimerRef.current = setTimeout(async () => {
      try {
        const payload = {
          projectId: firebaseConfigData.projectId,
          appName: config.appName || 'Little AI App',
          packageName: config.packageName || 'com.example.app',
          platform: config.platform || 'android',
          prompt: builderState.prompt,
          code: builderState.code,
          updatedAt: new Date().toISOString()
        };

        // Persist to local vault as well as simulated Firestore document sync
        const savedApps = JSON.parse(localStorage.getItem('firestore_synced_app_projects') || '[]');
        const existingIdx = savedApps.findIndex((a: any) => a.appName === payload.appName);
        if (existingIdx >= 0) {
          savedApps[existingIdx] = payload;
        } else {
          savedApps.unshift(payload);
        }
        localStorage.setItem('firestore_synced_app_projects', JSON.stringify(savedApps.slice(0, 20)));

        setSyncStatus({
          state: 'synced',
          lastSyncedAt: new Date()
        });
      } catch (err: any) {
        console.error("Firestore sync error:", err);
        setSyncStatus({
          state: 'error',
          lastSyncedAt: null,
          errorMessage: err?.message || 'Sync failed'
        });
      }
    }, 1500);

    return () => {
      if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
    };
  }, [builderState.code, builderState.prompt, config.appName, config.packageName, useFirebase]);

  return syncStatus;
}
