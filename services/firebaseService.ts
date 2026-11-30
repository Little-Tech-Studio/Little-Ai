import { initializeApp, getApps, getApp } from 'firebase/app';
import { 
  getFirestore, 
  doc, 
  setDoc, 
  getDoc, 
  getDocFromServer,
  collection, 
  query, 
  where, 
  getDocs, 
  deleteDoc, 
  serverTimestamp,
  enableIndexedDbPersistence
} from 'firebase/firestore';
import { getAuth, signInWithPopup, GoogleAuthProvider, FacebookAuthProvider, OAuthProvider, signInWithEmailAndPassword, createUserWithEmailAndPassword, updateProfile, signOut, onAuthStateChanged, User as FirebaseUser } from 'firebase/auth';
import firebaseConfig from '../firebase-applet-config.json';
import { ChatSession, User } from '../types';

// Initialize Firebase App gracefully
const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();
export const db = (firebaseConfig as any).firestoreDatabaseId 
  ? getFirestore(app, (firebaseConfig as any).firestoreDatabaseId) 
  : getFirestore(app);

// Enable Firestore IndexedDb offline persistence
if (typeof window !== 'undefined') {
  enableIndexedDbPersistence(db).catch((err) => {
    if (err.code !== 'failed-precondition' && err.code !== 'unimplemented') {
      console.warn('[Firestore] Offline persistence notice:', err);
    }
  });
}

export const auth = getAuth(app);

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testConnection(): Promise<boolean> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return true;
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration (the client is offline).');
      return false;
    }
    return true;
  }
}

if (typeof window !== 'undefined') {
  testConnection();
}

function normalizeTimestampString(value: any): string {
  if (!value) return new Date().toISOString();
  if (typeof value === 'string') return value;
  if (typeof value?.toDate === 'function') return value.toDate().toISOString();
  if (typeof value === 'number') return new Date(value).toISOString();
  return new Date().toISOString();
}

// Provider Instances
const googleProvider = new GoogleAuthProvider();
const facebookProvider = new FacebookAuthProvider();
const appleProvider = new OAuthProvider('apple.com');

/**
 * Helper to convert FirebaseUser to App User object
 */
export function formatFirebaseUser(fbUser: FirebaseUser): User {
  return {
    username: fbUser.email ? fbUser.email.split('@')[0] : (fbUser.displayName || fbUser.uid.substring(0, 8)),
    name: fbUser.displayName || fbUser.email || 'User',
    fullName: fbUser.displayName || 'Little Ai User',
    phone: fbUser.phoneNumber || '',
    gender: '',
    credit: 100,
    birthday: { day: '1', month: '1', year: '2000' },
    isLoggedIn: true,
    isOnboarded: true
  };
}

/**
 * 0. Firebase Auth Helpers (Google, Facebook, Apple, Email/Password, Register)
 */
export async function signInWithGoogle(): Promise<User> {
  try {
    const result = await signInWithPopup(auth, googleProvider);
    const fbUser = result.user;
    await syncUserProfile(fbUser.uid, fbUser.email || '', fbUser.displayName || '');
    return formatFirebaseUser(fbUser);
  } catch (error: any) {
    console.error('[Firebase Auth] Google Sign-In Error:', error);
    if (error.code === 'auth/popup-closed-by-user' || error.code === 'auth/cancelled-popup-request') {
      throw new Error('Sign-in popup was closed before completing authentication. Please click to try again.');
    } else if (error.code === 'auth/popup-blocked') {
      throw new Error('Sign-in popup was blocked by your browser. Please allow popups for this site.');
    } else if (error.code === 'auth/operation-not-allowed') {
      throw new Error('Google Sign-In is not enabled in Firebase Console yet.');
    }
    throw new Error(error.message || 'Google sign-in failed.');
  }
}

export async function signInWithFacebook(): Promise<User> {
  try {
    const result = await signInWithPopup(auth, facebookProvider);
    const fbUser = result.user;
    await syncUserProfile(fbUser.uid, fbUser.email || '', fbUser.displayName || '');
    return formatFirebaseUser(fbUser);
  } catch (error: any) {
    console.error('[Firebase Auth] Facebook Sign-In Error:', error);
    if (error.code === 'auth/popup-closed-by-user' || error.code === 'auth/cancelled-popup-request') {
      throw new Error('Sign-in popup was closed before completing authentication. Please click to try again.');
    } else if (error.code === 'auth/popup-blocked') {
      throw new Error('Sign-in popup was blocked by your browser. Please allow popups for this site.');
    } else if (error.code === 'auth/operation-not-allowed') {
      throw new Error('Facebook Sign-In is not enabled in Firebase Console yet.');
    }
    throw new Error(error.message || 'Facebook sign-in failed.');
  }
}

export async function signInWithApple(): Promise<User> {
  try {
    const result = await signInWithPopup(auth, appleProvider);
    const fbUser = result.user;
    await syncUserProfile(fbUser.uid, fbUser.email || '', fbUser.displayName || '');
    return formatFirebaseUser(fbUser);
  } catch (error: any) {
    console.error('[Firebase Auth] Apple Sign-In Error:', error);
    if (error.code === 'auth/popup-closed-by-user' || error.code === 'auth/cancelled-popup-request') {
      throw new Error('Sign-in popup was closed before completing authentication. Please click to try again.');
    } else if (error.code === 'auth/popup-blocked') {
      throw new Error('Sign-in popup was blocked by your browser. Please allow popups for this site.');
    } else if (error.code === 'auth/operation-not-allowed') {
      throw new Error('Apple Sign-In is not enabled in Firebase Console yet.');
    }
    throw new Error(error.message || 'Apple sign-in failed.');
  }
}

export async function loginWithEmail(email: string, pass: string): Promise<User> {
  try {
    const result = await signInWithEmailAndPassword(auth, email, pass);
    const fbUser = result.user;
    await syncUserProfile(fbUser.uid, fbUser.email || email, fbUser.displayName || '');
    return formatFirebaseUser(fbUser);
  } catch (error: any) {
    console.error('[Firebase Auth] Email Login Error:', error);
    if (error.code === 'auth/user-not-found' || error.code === 'auth/wrong-password' || error.code === 'auth/invalid-credential') {
      throw new Error('Invalid email or password. Please check your credentials.');
    } else if (error.code === 'auth/invalid-email') {
      throw new Error('Please enter a valid email address.');
    }
    throw new Error(error.message || 'Email authentication failed.');
  }
}

export async function registerWithEmail(email: string, pass: string, fullName?: string): Promise<User> {
  try {
    const result = await createUserWithEmailAndPassword(auth, email, pass);
    const fbUser = result.user;
    if (fullName) {
      await updateProfile(fbUser, { displayName: fullName });
    }
    await syncUserProfile(fbUser.uid, email, fullName || fbUser.displayName || '');
    return formatFirebaseUser(fbUser);
  } catch (error: any) {
    console.error('[Firebase Auth] Register Error:', error);
    if (error.code === 'auth/email-already-in-use') {
      throw new Error('This email address is already registered. Try logging in.');
    } else if (error.code === 'auth/weak-password') {
      throw new Error('Password should be at least 6 characters long.');
    } else if (error.code === 'auth/invalid-email') {
      throw new Error('Please enter a valid email address.');
    }
    throw new Error(error.message || 'Account creation failed.');
  }
}

export async function logoutFirebase(): Promise<void> {
  try {
    const currentToken = typeof window !== 'undefined' 
      ? (localStorage.getItem('jwt_token') || localStorage.getItem('auth_token') || '') 
      : '';

    try {
      await fetch('/api/auth/logout', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': currentToken ? `Bearer ${currentToken}` : ''
        }
      });
    } catch (e) {
      console.warn('[Auth] Server logout notification bypassed:', e);
    }

    await signOut(auth);

    if (typeof window !== 'undefined') {
      localStorage.removeItem('auth_token');
      localStorage.removeItem('jwt_token');
      localStorage.removeItem('little_ai_jwt');
      localStorage.removeItem('little_ai_user');

      try {
        const keysToRemove: string[] = [];
        for (let i = 0; i < localStorage.length; i++) {
          const key = localStorage.key(i);
          if (key && (key.startsWith('firebase:authUser') || key.startsWith('firebase:token') || key.includes('auth'))) {
            keysToRemove.push(key);
          }
        }
        keysToRemove.forEach((k) => localStorage.removeItem(k));
      } catch (storageErr) {
        console.warn('[Auth] Local storage scrub warning:', storageErr);
      }

      sessionStorage.clear();

      try {
        document.cookie.split(";").forEach((c) => {
          const eqPos = c.indexOf("=");
          const name = eqPos > -1 ? c.substring(0, eqPos).trim() : c.trim();
          if (name.includes('token') || name.includes('jwt') || name.includes('auth') || name.includes('session')) {
            document.cookie = `${name}=;expires=Thu, 01 Jan 1970 00:00:00 GMT;path=/;`;
          }
        });
      } catch (cookieErr) {
        console.warn('[Auth] Cookie clear warning:', cookieErr);
      }
    }
  } catch (error) {
    console.error('[Firebase Auth] Signout Error:', error);
  }
}

export function subscribeToAuthChanges(onUserChanged: (user: User | null) => void) {
  return onAuthStateChanged(auth, async (fbUser) => {
    if (fbUser) {
      try {
        const token = await fbUser.getIdToken();
        if (typeof window !== 'undefined') {
          localStorage.setItem('auth_token', token);
          localStorage.setItem('jwt_token', token);
        }
      } catch (tokErr) {
        console.warn('[Auth] Failed to acquire ID token:', tokErr);
      }
      const formatted = formatFirebaseUser(fbUser);
      if (typeof window !== 'undefined') {
        localStorage.setItem('little_ai_active_user', JSON.stringify(formatted));
      }
      try {
        await syncUserProfile(fbUser.uid, fbUser.email || '', fbUser.displayName || '');
      } catch {
        // Non-blocking profile sync
      }
      onUserChanged(formatted);
    } else {
      if (typeof window !== 'undefined') {
        const cached = localStorage.getItem('little_ai_active_user');
        if (cached) {
          try {
            const parsed = JSON.parse(cached);
            if (parsed && (parsed.isLoggedIn || parsed.username)) {
              onUserChanged(parsed);
              return;
            }
          } catch {}
        }
      }
      onUserChanged(null);
    }
  });
}

export interface FirestoreUserProfile {
  uid: string;
  email: string;
  displayName: string;
  theme: string;
  updatedAt: string;
}

export interface FirestoreWorkspaceLog {
  id: string;
  userId: string;
  service: string;
  action: string;
  targetUrl: string;
  timestamp: string;
}

/**
 * 1. User Profile syncing
 */
export async function syncUserProfile(_uid: string, email: string, displayName: string, theme: string = 'rose'): Promise<void> {
  const currentAuthUser = auth.currentUser;
  if (!currentAuthUser) {
    return;
  }
  const targetUid = currentAuthUser.uid;
  const path = `users/${targetUid}`;
  try {
    const userRef = doc(db, 'users', targetUid);
    const profile = {
      uid: targetUid,
      email: (email || currentAuthUser.email || '').slice(0, 254),
      displayName: (displayName || currentAuthUser.displayName || (email ? email.split('@')[0] : 'User')).slice(0, 120),
      theme: (theme || 'rose').slice(0, 32),
      updatedAt: serverTimestamp()
    };
    await setDoc(userRef, profile, { merge: true });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function getUserProfile(uid: string): Promise<FirestoreUserProfile | null> {
  if (!auth.currentUser) return null;
  const path = `users/${uid}`;
  try {
    const userRef = doc(db, 'users', uid);
    const snap = await getDoc(userRef);
    if (snap.exists()) {
      const data = snap.data();
      return {
        uid: data.uid,
        email: data.email || '',
        displayName: data.displayName || '',
        theme: data.theme || 'rose',
        updatedAt: normalizeTimestampString(data.updatedAt)
      };
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
  return null;
}

/**
 * 2. Chat Sessions synchronization
 */
export async function syncChatSession(session: ChatSession, _userId: string): Promise<void> {
  const currentAuthUser = auth.currentUser;
  if (!currentAuthUser) return;
  const safeId = String(session.id || '').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  if (!safeId) return;
  const path = `chats/${safeId}`;
  try {
    const chatRef = doc(db, 'chats', safeId);
    const safeMessages = (session.messages || []).slice(-500).map((m) => ({
      id: String(m.id || ''),
      role: m.role,
      content: typeof m.content === 'string' ? m.content.slice(0, 20000) : String(m.content || ''),
      timestamp: Number(m.timestamp || Date.now()),
      type: m.type || 'text'
    }));
    const data = {
      id: safeId,
      userId: currentAuthUser.uid,
      title: String(session.title || 'Untitled Link').slice(0, 200),
      messages: safeMessages,
      updatedAt: serverTimestamp()
    };
    await setDoc(chatRef, data, { merge: true });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteChatSessionFromFirestore(chatId: string): Promise<void> {
  if (!auth.currentUser) return;
  const safeId = String(chatId || '').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  const path = `chats/${safeId}`;
  try {
    const chatRef = doc(db, 'chats', safeId);
    await deleteDoc(chatRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function loadChatSessionsFromFirestore(_userId: string): Promise<ChatSession[]> {
  const currentAuthUser = auth.currentUser;
  if (!currentAuthUser) return [];
  const path = 'chats';
  try {
    const chatsCol = collection(db, 'chats');
    const q = query(chatsCol, where('userId', '==', currentAuthUser.uid));
    const querySnapshot = await getDocs(q);
    const list: ChatSession[] = [];
    querySnapshot.forEach((docSnap) => {
      const data = docSnap.data();
      const updatedMs = typeof data.updatedAt?.toMillis === 'function'
        ? data.updatedAt.toMillis()
        : Number(data.updatedAt || Date.now());
      list.push({
        id: data.id,
        title: data.title,
        messages: data.messages || [],
        systemPrompt: data.systemPrompt || '',
        temperature: data.temperature || 0.7,
        topP: data.topP || 0.9,
        modelName: data.modelName || 'gemini-3.5-flash',
        searchGrounding: !!data.searchGrounding,
        webResults: data.webResults || [],
        videoContext: data.videoContext || null,
        companyInfo: data.companyInfo || null,
        updatedAt: updatedMs,
        startTime: data.startTime || updatedMs || Date.now()
      });
    });
    return list;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

/**
 * 3. Workspace Transaction Audit Logging
 */
export async function logWorkspaceAction(
  _userId: string, 
  service: string, 
  action: string, 
  targetUrl: string = ''
): Promise<void> {
  const currentAuthUser = auth.currentUser;
  if (!currentAuthUser) return;
  const logId = `log_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
  const path = `workspace_logs/${logId}`;
  try {
    const logRef = doc(db, 'workspace_logs', logId);
    const data = {
      id: logId,
      userId: currentAuthUser.uid,
      service: String(service || 'workspace').slice(0, 64),
      action: String(action || 'action').slice(0, 240),
      targetUrl: String(targetUrl || '').slice(0, 512),
      timestamp: serverTimestamp()
    };
    await setDoc(logRef, data);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function loadWorkspaceLogsFromFirestore(_userId: string): Promise<FirestoreWorkspaceLog[]> {
  const currentAuthUser = auth.currentUser;
  if (!currentAuthUser) return [];
  const path = 'workspace_logs';
  try {
    const logsCol = collection(db, 'workspace_logs');
    const q = query(logsCol, where('userId', '==', currentAuthUser.uid));
    const querySnapshot = await getDocs(q);
    const list: FirestoreWorkspaceLog[] = [];
    querySnapshot.forEach((docSnap) => {
      const raw = docSnap.data();
      list.push({
        id: raw.id,
        userId: raw.userId,
        service: raw.service,
        action: raw.action,
        targetUrl: raw.targetUrl || '',
        timestamp: normalizeTimestampString(raw.timestamp)
      });
    });
    return list.sort((a, b) => b.timestamp.localeCompare(a.timestamp));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}
