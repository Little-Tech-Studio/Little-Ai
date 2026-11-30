import { db, auth, handleFirestoreError, OperationType } from './firebaseService';
import { collection, doc, setDoc, getDocs, deleteDoc, query, orderBy, limit, serverTimestamp } from 'firebase/firestore';
import { MemoryEntry } from '../types';

const LOCAL_STORAGE_MEMORY_KEY = 'little_ai_permanent_memories';

class MemoryVaultService {
  private memories: MemoryEntry[] = [];
  private listeners: Array<(memories: MemoryEntry[]) => void> = [];
  private isInitialized = false;

  constructor() {
    this.loadFromLocalStorage();
  }

  private loadFromLocalStorage(): void {
    if (typeof window === 'undefined') return;
    try {
      const saved = localStorage.getItem(LOCAL_STORAGE_MEMORY_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          this.memories = parsed;
        }
      }
    } catch (e) {
      console.warn('[MemoryVault] Local storage read error:', e);
    }
  }

  private saveToLocalStorage(): void {
    if (typeof window === 'undefined') return;
    try {
      localStorage.setItem(LOCAL_STORAGE_MEMORY_KEY, JSON.stringify(this.memories));
      localStorage.setItem('little_ai_memories', JSON.stringify(this.memories));
    } catch (e) {
      console.warn('[MemoryVault] Local storage save error:', e);
    }
  }

  /**
   * Initializes cloud sync with Firestore and populates memories
   */
  public async initCloudSync(_userId?: string): Promise<MemoryEntry[]> {
    if (this.isInitialized && this.memories.length > 0) {
      return this.memories;
    }

    this.loadFromLocalStorage();

    const currentAuthUser = auth.currentUser;
    if (currentAuthUser) {
      const uid = currentAuthUser.uid;
      const path = `users/${uid}/memories`;
      try {
        const memoriesRef = collection(db, 'users', uid, 'memories');
        const q = query(memoriesRef, orderBy('timestamp', 'desc'), limit(100));
        const snapshot = await getDocs(q);

        if (!snapshot.empty) {
          const cloudMemories: MemoryEntry[] = [];
          snapshot.forEach((docSnap) => {
            const data = docSnap.data();
            cloudMemories.push({
              id: docSnap.id,
              content: data.content || data.text || '',
              timestamp: data.timestamp || Date.now()
            });
          });

          const existingIds = new Set(this.memories.map((m) => m.id));
          for (const cm of cloudMemories) {
            if (!existingIds.has(cm.id)) {
              this.memories.push(cm);
            }
          }
          this.memories.sort((a, b) => b.timestamp - a.timestamp);
          this.saveToLocalStorage();
        }
      } catch (err) {
        try {
          handleFirestoreError(err, OperationType.LIST, path);
        } catch {
          // Non-fatal: keep local memories if offline or unconfigured
        }
      }
    }

    this.isInitialized = true;
    this.notify();
    return this.memories;
  }

  public getMemories(): MemoryEntry[] {
    if (this.memories.length === 0) {
      this.loadFromLocalStorage();
    }
    return this.memories;
  }

  /**
   * Permanently saves a new fact/memory into the vault
   */
  public async addMemory(content: string, _userId?: string): Promise<MemoryEntry> {
    const trimmed = content.trim().slice(0, 2000);
    if (!trimmed) {
      throw new Error('Memory content cannot be empty.');
    }

    const exists = this.memories.some(
      (m) => m.content.toLowerCase() === trimmed.toLowerCase()
    );
    if (exists) {
      return this.memories.find((m) => m.content.toLowerCase() === trimmed.toLowerCase())!;
    }

    const id = `mem_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const newEntry: MemoryEntry = {
      id,
      content: trimmed,
      timestamp: Date.now()
    };

    this.memories = [newEntry, ...this.memories].slice(0, 100);
    this.saveToLocalStorage();
    this.notify();

    const currentAuthUser = auth.currentUser;
    if (currentAuthUser) {
      const uid = currentAuthUser.uid;
      const path = `users/${uid}/memories/${id}`;
      try {
        const docRef = doc(db, 'users', uid, 'memories', id);
        await setDoc(docRef, {
          id,
          content: trimmed,
          timestamp: newEntry.timestamp,
          createdAt: serverTimestamp()
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, path);
      }
    }

    return newEntry;
  }

  /**
   * Deletes a memory
   */
  public async deleteMemory(id: string, _userId?: string): Promise<void> {
    this.memories = this.memories.filter((m) => m.id !== id);
    this.saveToLocalStorage();
    this.notify();

    const currentAuthUser = auth.currentUser;
    if (currentAuthUser) {
      const uid = currentAuthUser.uid;
      const safeId = String(id).replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
      const path = `users/${uid}/memories/${safeId}`;
      try {
        const docRef = doc(db, 'users', uid, 'memories', safeId);
        await deleteDoc(docRef);
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, path);
      }
    }
  }

  /**
   * Clears all memories
   */
  public clearAllMemories(): void {
    this.memories = [];
    this.saveToLocalStorage();
    this.notify();
  }

  /**
   * Intelligently auto-extracts personal facts from natural language user input
   */
  public async autoDetectAndSaveFacts(userInput: string, userId?: string): Promise<string | null> {
    const clean = (userInput || '').trim();
    if (clean.length < 5) return null;

    // Detect statements where the user states personal information or preferences
    const isSelfStatement =
      /(?:mera naam|mera name|my name is|i am|main|mujhe|meri|mere|mera|i like|i love|i hate|i work as|meri favorite|mera pasandeeda|yaad rakhna|remember this|hamesha yaad rakhna)\b/i.test(
        clean
      );

    if (isSelfStatement) {
      // Clean up common conversational requests
      let extracted = clean
        .replace(/^(?:little ai|hey little ai|suno|listen|yaad rakhna|hamesha yaad rakhna|please remember that|remember that)\s*[,:]?\s*/i, '')
        .trim();

      if (extracted.length > 5 && extracted.length < 200) {
        await this.addMemory(`User stated: "${extracted}"`, userId);
        return extracted;
      }
    }

    return null;
  }

  public subscribe(listener: (memories: MemoryEntry[]) => void): () => void {
    this.listeners.push(listener);
    listener(this.memories);
    return () => {
      this.listeners = this.listeners.filter((l) => l !== listener);
    };
  }

  private notify(): void {
    for (const listener of this.listeners) {
      try {
        listener([...this.memories]);
      } catch (e) {
        console.error('[MemoryVault] Listener error:', e);
      }
    }
  }
}

export const memoryVault = new MemoryVaultService();
