/**
 * Little Nova Studio Keys — one key system for Little AI and Little Script.
 *
 * Two shapes are valid, and both are demo keys kept only on this device
 * (localStorage). They identify the developer and will be checked by the
 * Little AI backend once it is live:
 *   LAI-XXXX-XXXX-XXXX  original Little AI keys (still valid)
 *   LS-XXXX-XXXX-XXXX   Little Script keys, made by makekey() in Little Script
 * New keys are generated in the Little Script (LS-) shape, so a key made
 * in Little Script works in Little AI, and vice versa. Chat in the demo
 * does NOT need a key — it runs on Little AI Core, offline.
 */

const KEY_STORAGE = "little_ai_own_key";
const KEY_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function randomGroup(): string {
  const bytes = new Uint32Array(4);
  if (typeof crypto !== "undefined" && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < 4; i++) bytes[i] = Math.floor(Math.random() * 4294967295);
  }
  let group = "";
  for (let i = 0; i < 4; i++) group += KEY_ALPHABET[bytes[i] % KEY_ALPHABET.length];
  return group;
}

/** Make a new studio key in the Little Script (LS-) shape. */
export function generateStudioKey(): string {
  return `LS-${randomGroup()}-${randomGroup()}-${randomGroup()}`;
}

/** Original Little AI key generator, kept for compatibility. */
export function generateLittleAiKey(): string {
  return generateStudioKey();
}

const STUDIO_KEY_PATTERN = /^(LAI|LS)-[A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}$/;

/** True for both LAI- and LS- studio keys. */
export function isValidStudioKey(key: string): boolean {
  return STUDIO_KEY_PATTERN.test(key.trim().toUpperCase());
}

/** Original validator name, kept for compatibility. */
export function isValidLittleAiKey(key: string): boolean {
  return isValidStudioKey(key);
}

/** The stored key, or null when none is saved or it is not a studio key. */
export function getStudioKey(): string | null {
  try {
    const saved = localStorage.getItem(KEY_STORAGE);
    return saved && isValidStudioKey(saved) ? saved.trim().toUpperCase() : null;
  } catch {
    return null;
  }
}

export function getLittleAiKey(): string | null {
  return getStudioKey();
}

/** Save a studio key (LAI- or LS-) on this device only. Returns false when invalid. */
export function saveStudioKey(key: string): boolean {
  if (!isValidStudioKey(key)) return false;
  try {
    localStorage.setItem(KEY_STORAGE, key.trim().toUpperCase());
  } catch {
    // Storage unavailable (private mode): the key simply is not kept.
  }
  return true;
}

export function saveLittleAiKey(key: string): void {
  saveStudioKey(key);
}

/** Return the stored studio key, generating and saving an LS- key when none exists. */
export function ensureLittleAiKey(): string {
  const existing = getStudioKey();
  if (existing) return existing;
  const fresh = generateStudioKey();
  saveStudioKey(fresh);
  return fresh;
}
