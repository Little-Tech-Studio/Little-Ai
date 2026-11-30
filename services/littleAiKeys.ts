/**
 * Little AI Keys — Azan's own key system for Little AI (demo).
 *
 * Like Google and other companies, Little AI has its own keys, in the
 * shape LAI-XXXX-XXXX-XXXX. In this demo the key is created and kept
 * only on this device (localStorage): it identifies the developer and
 * will be checked by the Little AI backend once it is live. Chat in the
 * demo does NOT need a key — it runs on Little AI Core, offline.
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

export function generateLittleAiKey(): string {
  return `LAI-${randomGroup()}-${randomGroup()}-${randomGroup()}`;
}

export function isValidLittleAiKey(key: string): boolean {
  return /^LAI-[A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}$/.test(key.trim().toUpperCase());
}

export function getLittleAiKey(): string | null {
  try {
    const saved = localStorage.getItem(KEY_STORAGE);
    return saved && isValidLittleAiKey(saved) ? saved : null;
  } catch {
    return null;
  }
}

export function saveLittleAiKey(key: string): void {
  try {
    localStorage.setItem(KEY_STORAGE, key.trim().toUpperCase());
  } catch {
    // Storage unavailable (private mode): the key simply is not kept.
  }
}

export function ensureLittleAiKey(): string {
  const existing = getLittleAiKey();
  if (existing) return existing;
  const fresh = generateLittleAiKey();
  saveLittleAiKey(fresh);
  return fresh;
}
