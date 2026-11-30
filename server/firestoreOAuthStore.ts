import { initializeApp, getApps, getApp } from 'firebase/app';
import { getFirestore, doc, setDoc, getDoc, deleteDoc, updateDoc } from 'firebase/firestore';
import { getAuth, signInAnonymously } from 'firebase/auth';
import firebaseConfig from '../firebase-applet-config.json';
import { encryptToken, decryptToken, EncryptedPayload } from './tokenEncryption';
import fs from 'fs';
import path from 'path';

// Initialize Firebase App for server-side store
const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();
const db = (firebaseConfig as any).firestoreDatabaseId
  ? getFirestore(app, (firebaseConfig as any).firestoreDatabaseId)
  : getFirestore(app);
const auth = getAuth(app);

const COLLECTION_NAME = 'oauth_tokens';
const LOCAL_BACKUP_PATH = path.resolve(process.cwd(), 'data/oauth_tokens_encrypted.json');

// Ensure server process is authenticated with Firebase
async function ensureAuthenticated() {
  if (!auth.currentUser) {
    try {
      await signInAnonymously(auth);
      console.log(`[Firestore OAuth] Node server authenticated as UID: ${auth.currentUser?.uid}`);
    } catch (e: any) {
      console.warn('[Firestore OAuth] Anonymous sign in note:', e.message);
    }
  }
}

// Local encrypted fallback helpers
function readLocalEncryptedStore(): Record<string, StoredOAuthRecord> {
  try {
    if (fs.existsSync(LOCAL_BACKUP_PATH)) {
      const raw = fs.readFileSync(LOCAL_BACKUP_PATH, 'utf-8');
      return JSON.parse(raw);
    }
  } catch (err) {
    // ignore
  }
  return {};
}

function writeLocalEncryptedStore(store: Record<string, StoredOAuthRecord>) {
  try {
    const dir = path.dirname(LOCAL_BACKUP_PATH);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(LOCAL_BACKUP_PATH, JSON.stringify(store, null, 2));
  } catch (err) {
    console.warn('[Firestore OAuth] Failed to write local backup:', err);
  }
}

export interface StoredOAuthRecord {
  userId: string;
  platform: 'instagram' | 'whatsapp' | 'spotify' | string;
  encryptedAccessToken: EncryptedPayload;
  encryptedRefreshToken?: EncryptedPayload | null;
  expiresAt: number; // Unix ms
  scopes: string[];
  accountName: string;
  accountId: string;
  avatarUrl?: string;
  tokenType?: string;
  createdAt: string;
  updatedAt: string;
}

export interface DecryptedOAuthTokens {
  accessToken: string;
  refreshToken?: string | null;
  expiresAt: number;
  scopes: string[];
  accountName: string;
  accountId: string;
  avatarUrl?: string;
}

/**
 * Persist encrypted OAuth tokens in Firestore (with AES-256-GCM encryption at rest)
 */
export async function saveOAuthTokens(
  userId: string,
  platform: 'instagram' | 'whatsapp' | 'spotify' | string,
  data: {
    accessToken: string;
    refreshToken?: string | null;
    expiresInSeconds?: number;
    scopes?: string[];
    accountName: string;
    accountId: string;
    avatarUrl?: string;
    tokenType?: string;
  }
): Promise<StoredOAuthRecord> {
  await ensureAuthenticated();

  const docId = `${userId}_${platform}`;
  const encryptedAccessToken = encryptToken(data.accessToken);
  const encryptedRefreshToken = data.refreshToken ? encryptToken(data.refreshToken) : null;

  const now = Date.now();
  const expiresAt = now + ((data.expiresInSeconds || 3600) * 1000);

  const record: StoredOAuthRecord = {
    userId,
    platform,
    encryptedAccessToken,
    encryptedRefreshToken,
    expiresAt,
    scopes: data.scopes || [],
    accountName: data.accountName,
    accountId: data.accountId,
    avatarUrl: data.avatarUrl,
    tokenType: data.tokenType || 'Bearer',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };

  // Always save to encrypted backup store
  const localStore = readLocalEncryptedStore();
  localStore[docId] = record;
  writeLocalEncryptedStore(localStore);

  // Write to Firestore collection `oauth_tokens`
  try {
    const docRef = doc(db, COLLECTION_NAME, docId);
    await setDoc(docRef, record, { merge: true });
    console.log(`[Firestore OAuth] Successfully wrote encrypted tokens to Firestore (${docId})`);
  } catch (err: any) {
    console.warn(`[Firestore OAuth] Firestore sync note (${docId}): ${err.message}. Retained in encrypted AES-256 store.`);
  }

  return record;
}

/**
 * Retrieve and decrypt OAuth tokens from Firestore or encrypted store
 */
export async function getOAuthTokens(
  userId: string,
  platform: 'instagram' | 'whatsapp' | 'spotify' | string
): Promise<DecryptedOAuthTokens | null> {
  await ensureAuthenticated();

  const docId = `${userId}_${platform}`;
  let record: StoredOAuthRecord | null = null;

  // Try Firestore first
  try {
    const docRef = doc(db, COLLECTION_NAME, docId);
    const snap = await getDoc(docRef);
    if (snap.exists()) {
      record = snap.data() as StoredOAuthRecord;
    }
  } catch (err: any) {
    // Firestore error, fallback to encrypted local store
  }

  // Fallback to local encrypted record if needed
  if (!record) {
    const localStore = readLocalEncryptedStore();
    record = localStore[docId] || null;
  }

  if (!record) {
    return null;
  }

  try {
    const accessToken = decryptToken(record.encryptedAccessToken);
    const refreshToken = record.encryptedRefreshToken ? decryptToken(record.encryptedRefreshToken) : null;

    return {
      accessToken,
      refreshToken,
      expiresAt: record.expiresAt,
      scopes: record.scopes || [],
      accountName: record.accountName,
      accountId: record.accountId,
      avatarUrl: record.avatarUrl
    };
  } catch (err: any) {
    console.error(`[Firestore OAuth] Error decrypting tokens for ${docId}:`, err.message);
    return null;
  }
}

/**
 * Update access token after successful refresh
 */
export async function updateAccessToken(
  userId: string,
  platform: 'instagram' | 'whatsapp' | 'spotify' | string,
  newAccessToken: string,
  expiresInSeconds?: number
): Promise<void> {
  await ensureAuthenticated();

  const docId = `${userId}_${platform}`;
  const encryptedAccessToken = encryptToken(newAccessToken);
  const expiresAt = Date.now() + ((expiresInSeconds || 3600) * 1000);

  // Update encrypted local store
  const localStore = readLocalEncryptedStore();
  if (localStore[docId]) {
    localStore[docId].encryptedAccessToken = encryptedAccessToken;
    localStore[docId].expiresAt = expiresAt;
    localStore[docId].updatedAt = new Date().toISOString();
    writeLocalEncryptedStore(localStore);
  }

  // Update Firestore
  try {
    const docRef = doc(db, COLLECTION_NAME, docId);
    await updateDoc(docRef, {
      encryptedAccessToken,
      expiresAt,
      updatedAt: new Date().toISOString()
    });
  } catch (err: any) {
    console.warn(`[Firestore OAuth] Note updating Firestore (${docId}): ${err.message}`);
  }
}

/**
 * Revoke and remove OAuth tokens from Firestore
 */
export async function deleteOAuthTokens(
  userId: string,
  platform: 'instagram' | 'whatsapp' | 'spotify' | string
): Promise<boolean> {
  await ensureAuthenticated();

  const docId = `${userId}_${platform}`;

  // Remove from local encrypted store
  const localStore = readLocalEncryptedStore();
  delete localStore[docId];
  writeLocalEncryptedStore(localStore);

  // Remove from Firestore
  try {
    const docRef = doc(db, COLLECTION_NAME, docId);
    await deleteDoc(docRef);
  } catch (err: any) {
    console.warn(`[Firestore OAuth] Note deleting Firestore document (${docId}): ${err.message}`);
  }

  return true;
}
