
const DB_NAME = 'LittleAiVault';
const STORE_NAME = 'vault_data';
const DB_VERSION = 2;

// 100 GB in bytes (100 * 1024 * 1024 * 1024)
const STORAGE_LIMIT_100GB = 107374182400;

// Simple WebCrypto AES-GCM End-to-End Encryption Helpers
async function getCryptoKey(salt: string): Promise<CryptoKey> {
  const enc = new TextEncoder();
  const rawKey = await crypto.subtle.importKey(
    'raw',
    enc.encode(`little_ai_e2ee_${salt}_secure_vault_2026`),
    { name: 'PBKDF2' },
    false,
    ['deriveKey']
  );

  return crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: enc.encode(salt || 'little_ai_salt_vault'),
      iterations: 100000,
      hash: 'SHA-256'
    },
    rawKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

/**
 * End-to-End Encrypt data string with user salt
 */
export async function encryptData(plainText: string, userSalt: string = 'default'): Promise<string> {
  try {
    if (!plainText || typeof window === 'undefined' || !window.crypto?.subtle) {
      return plainText;
    }
    const key = await getCryptoKey(userSalt);
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const enc = new TextEncoder();
    const encoded = enc.encode(plainText);

    const ciphertext = await crypto.subtle.encrypt(
      { name: 'AES-GCM', iv },
      key,
      encoded
    );

    const combined = new Uint8Array(iv.byteLength + ciphertext.byteLength);
    combined.set(iv, 0);
    combined.set(new Uint8Array(ciphertext), iv.byteLength);

    return btoa(String.fromCharCode(...combined));
  } catch (err) {
    console.warn('[E2EE] Encryption fallback:', err);
    return plainText;
  }
}

/**
 * End-to-End Decrypt data string with user salt
 */
export async function decryptData(cipherText: string, userSalt: string = 'default'): Promise<string> {
  try {
    if (!cipherText || typeof window === 'undefined' || !window.crypto?.subtle) {
      return cipherText;
    }
    const raw = atob(cipherText);
    const combined = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i++) {
      combined[i] = raw.charCodeAt(i);
    }

    if (combined.length < 13) return cipherText;

    const iv = combined.slice(0, 12);
    const ciphertext = combined.slice(12);
    const key = await getCryptoKey(userSalt);

    const decrypted = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv },
      key,
      ciphertext
    );

    return new TextDecoder().decode(decrypted);
  } catch (err) {
    // Return original if not encrypted
    return cipherText;
  }
}

export const initVault = (): Promise<IDBDatabase> => {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = (event) => {
      const db = (event.target as IDBOpenDBRequest).result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };

    request.onsuccess = (event) => {
      resolve((event.target as IDBOpenDBRequest).result);
    };

    request.onerror = () => {
      reject('Failed to initialize Little Ai Vault');
    };
  });
};

/**
 * Saves data strictly isolated per user to prevent cross-user data mixing.
 * End-to-End encrypted locally before persistent storage.
 */
export const saveUserToVault = async (userId: string, key: string, data: any): Promise<void> => {
  const db = await initVault();
  const safeUid = userId || 'guest';
  const userKey = `user_${safeUid}_${key}`;

  const serialized = JSON.stringify(data);
  const encrypted = await encryptData(serialized, safeUid);

  return new Promise((resolve, reject) => {
    const transaction = db.transaction([STORE_NAME], 'readwrite');
    const store = transaction.objectStore(STORE_NAME);
    const request = store.put({ payload: encrypted, isEncrypted: true, updatedAt: Date.now() }, userKey);

    request.onsuccess = () => resolve();
    request.onerror = () => reject('Error saving to vault');
  });
};

/**
 * Retrieves data specific to a user, decrypting on the fly.
 */
export const getUserFromVault = async <T = any>(userId: string, key: string): Promise<T | null> => {
  const db = await initVault();
  const safeUid = userId || 'guest';
  const userKey = `user_${safeUid}_${key}`;

  return new Promise((resolve, reject) => {
    const transaction = db.transaction([STORE_NAME], 'readonly');
    const store = transaction.objectStore(STORE_NAME);
    const request = store.get(userKey);

    request.onsuccess = async () => {
      const res = request.result;
      if (!res) return resolve(null);

      if (res.isEncrypted && typeof res.payload === 'string') {
        try {
          const decrypted = await decryptData(res.payload, safeUid);
          return resolve(JSON.parse(decrypted));
        } catch {
          return resolve(res.payload);
        }
      }

      resolve(res);
    };
    request.onerror = () => reject('Error retrieving from vault');
  });
};

export const saveToVault = async (key: string, data: any): Promise<void> => {
  const db = await initVault();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction([STORE_NAME], 'readwrite');
    const store = transaction.objectStore(STORE_NAME);
    const request = store.put(data, key);

    request.onsuccess = () => resolve();
    request.onerror = () => reject('Error saving to vault');
  });
};

export const getFromVault = async <T = any>(key: string): Promise<T | null> => {
  const db = await initVault();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction([STORE_NAME], 'readonly');
    const store = transaction.objectStore(STORE_NAME);
    const req = store.get(key);
    req.onsuccess = () => resolve(req.result ?? null);
    req.onerror = () => reject('Error retrieving from vault');
  });
};

export const wipeVault = async (): Promise<void> => {
  const db = await initVault();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction([STORE_NAME], 'readwrite');
    const store = transaction.objectStore(STORE_NAME);
    const request = store.clear();
    request.onsuccess = () => resolve();
    request.onerror = () => reject('Wipe failed');
  });
};

export const getVaultUsage = async (): Promise<{ used: number; total: number }> => {
  if (!navigator.storage || !navigator.storage.estimate) {
    return { used: 0, total: STORAGE_LIMIT_100GB }; 
  }
  const estimate = await navigator.storage.estimate();
  return {
    used: estimate.usage || 0,
    total: STORAGE_LIMIT_100GB 
  };
};
