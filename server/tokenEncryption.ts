import crypto from 'crypto';
import fs from 'fs';
import path from 'path';

const ALGORITHM = 'aes-256-gcm';
const IV_LENGTH = 12; // Standard 96-bit IV for AES-GCM
const TAG_LENGTH = 16; // 128-bit authentication tag

// Derive or load a persistent 256-bit encryption key
function getMasterKey(): Buffer {
  if (process.env.OAUTH_ENCRYPTION_KEY && process.env.OAUTH_ENCRYPTION_KEY.length >= 32) {
    return crypto.scryptSync(process.env.OAUTH_ENCRYPTION_KEY, 'little_ai_salt_v3_2', 32);
  }

  const keyFilePath = path.resolve(process.cwd(), 'data', '.oauth_master_key');
  try {
    if (fs.existsSync(keyFilePath)) {
      const savedKeyHex = fs.readFileSync(keyFilePath, 'utf-8').trim();
      if (savedKeyHex.length === 64) {
        return Buffer.from(savedKeyHex, 'hex');
      }
    }
  } catch (err) {
    console.warn('[Encryption] Could not read master key file, generating fresh key', err);
  }

  // Generate and save a new secure 256-bit key
  const newKey = crypto.randomBytes(32);
  try {
    const dataDir = path.resolve(process.cwd(), 'data');
    if (!fs.existsSync(dataDir)) {
      fs.mkdirSync(dataDir, { recursive: true });
    }
    fs.writeFileSync(keyFilePath, newKey.toString('hex'), { mode: 0o600 });
  } catch (err) {
    console.warn('[Encryption] Could not persist master key file:', err);
  }
  return newKey;
}

const MASTER_KEY = getMasterKey();

export interface EncryptedPayload {
  encrypted: string;
  iv: string;
  tag: string;
}

/**
 * Encrypt sensitive OAuth tokens at rest using AES-256-GCM
 */
export function encryptToken(plainText: string): EncryptedPayload {
  if (!plainText) {
    return { encrypted: '', iv: '', tag: '' };
  }

  const iv = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv(ALGORITHM, MASTER_KEY, iv, { authTagLength: TAG_LENGTH });

  let encrypted = cipher.update(plainText, 'utf8', 'hex');
  encrypted += cipher.final('hex');

  const tag = cipher.getAuthTag();

  return {
    encrypted,
    iv: iv.toString('hex'),
    tag: tag.toString('hex')
  };
}

/**
 * Decrypt OAuth tokens with authenticity tag validation
 */
export function decryptToken(payload: EncryptedPayload): string {
  if (!payload || !payload.encrypted || !payload.iv || !payload.tag) {
    return '';
  }

  try {
    const iv = Buffer.from(payload.iv, 'hex');
    const tag = Buffer.from(payload.tag, 'hex');
    const decipher = crypto.createDecipheriv(ALGORITHM, MASTER_KEY, iv, { authTagLength: TAG_LENGTH });

    decipher.setAuthTag(tag);

    let decrypted = decipher.update(payload.encrypted, 'hex', 'utf8');
    decrypted += decipher.final('utf8');

    return decrypted;
  } catch (err: any) {
    console.error('[Decryption] Failed to decrypt token (tampering detected or invalid key):', err.message);
    throw new Error('Token decryption failed: authentication tag verification failed.');
  }
}
