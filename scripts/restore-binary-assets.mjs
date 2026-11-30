// Restores binary image/icon files from scripts/binary-chunks/*.json.
// The binary files cannot be pushed through the text-only GitHub snapshot
// push, so they are stored base64-encoded in small chunk files and
// reassembled back to their paths before every build (npm prebuild hook).
// The restore is idempotent: it rewrites the same bytes every time.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const chunkDir = path.join(root, 'scripts', 'binary-chunks');
const files = fs.readdirSync(chunkDir).filter((f) => f.endsWith('.json')).sort();
const grouped = new Map();
for (const file of files) {
  const chunk = JSON.parse(fs.readFileSync(path.join(chunkDir, file), 'utf8'));
  if (!grouped.has(chunk.path)) grouped.set(chunk.path, []);
  grouped.get(chunk.path)[chunk.index] = chunk.data;
}
let restored = 0;
for (const [rel, parts] of grouped.entries()) {
  if (parts.some((p) => typeof p !== 'string')) {
    throw new Error(`Missing chunk for binary asset: ${rel}`);
  }
  const dest = path.join(root, rel);
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.writeFileSync(dest, Buffer.from(parts.join(''), 'base64'));
  restored += 1;
}
console.log(`Restored ${restored} binary asset(s) from scripts/binary-chunks/.`);
