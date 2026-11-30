import fs from 'fs';
import path from 'path';
import zlib from 'zlib';

// Function to generate a valid PNG buffer from pixel function
function createPng(width, height, pixelFn) {
  // CRC32 table
  const crcTable = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      if (c & 1) c = 0xedb88320 ^ (c >>> 1);
      else c = c >>> 1;
    }
    crcTable[n] = c;
  }

  function crc32(buf, offset = 0, length = buf.length) {
    let c = 0xffffffff;
    for (let i = offset; i < offset + length; i++) {
      c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
    }
    return (c ^ 0xffffffff) >>> 0;
  }

  function makeChunk(type, data) {
    const len = data.length;
    const buf = Buffer.alloc(12 + len);
    buf.writeUInt32BE(len, 0);
    buf.write(type, 4, 4, 'ascii');
    data.copy(buf, 8);
    const crc = crc32(buf, 4, 4 + len);
    buf.writeUInt32BE(crc, 8 + len);
    return buf;
  }

  // PNG Signature
  const signature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

  // IHDR
  const ihdrData = Buffer.alloc(13);
  ihdrData.writeUInt32BE(width, 0);
  ihdrData.writeUInt32BE(height, 4);
  ihdrData[8] = 8; // bit depth: 8
  ihdrData[9] = 6; // color type: RGBA
  ihdrData[10] = 0; // compression
  ihdrData[11] = 0; // filter
  ihdrData[12] = 0; // interlace
  const ihdrChunk = makeChunk('IHDR', ihdrData);

  // Raw image data with filter byte 0 at start of each scanline
  const scanlineLength = width * 4 + 1;
  const rawData = Buffer.alloc(scanlineLength * height);

  for (let y = 0; y < height; y++) {
    const rowOffset = y * scanlineLength;
    rawData[rowOffset] = 0; // Filter type: None
    for (let x = 0; x < width; x++) {
      const pxOffset = rowOffset + 1 + x * 4;
      const [r, g, b, a] = pixelFn(x, y, width, height);
      rawData[pxOffset] = r;
      rawData[pxOffset + 1] = g;
      rawData[pxOffset + 2] = b;
      rawData[pxOffset + 3] = a;
    }
  }

  const compressedData = zlib.deflateSync(rawData, { level: 9 });
  const idatChunk = makeChunk('IDAT', compressedData);

  // IEND
  const iendChunk = makeChunk('IEND', Buffer.alloc(0));

  return Buffer.concat([signature, ihdrChunk, idatChunk, iendChunk]);
}

// Sparkle distance function
function sparkleDist(nx, ny) {
  // nx, ny in range [-1, 1]
  const ax = Math.abs(nx);
  const ay = Math.abs(ny);
  // astroid shape equation: x^(2/3) + y^(2/3) <= 1
  return Math.pow(ax, 0.7) + Math.pow(ay, 0.7);
}

function makeLittleAiIcon(isMaskable = false) {
  return (x, y, w, h) => {
    const cx = w / 2;
    const cy = h / 2;
    const dx = x - cx;
    const dy = y - cy;
    const dist = Math.sqrt(dx * dx + dy * dy);
    const maxRadius = w / 2;

    // Background gradient: dark violet/black
    const bgFactor = Math.min(1, dist / maxRadius);
    let r = Math.round(20 * (1 - bgFactor) + 5 * bgFactor);
    let g = Math.round(12 * (1 - bgFactor) + 3 * bgFactor);
    let b = Math.round(28 * (1 - bgFactor) + 10 * bgFactor);
    let a = 255;

    // Maskable padding: inner content safe zone is within 80% circle
    const scale = isMaskable ? 0.65 : 0.85;
    const nx = dx / (maxRadius * scale);
    const ny = dy / (maxRadius * scale);

    // Glowing outer ring
    const ringDist = Math.abs(dist - maxRadius * scale * 0.8);
    if (ringDist < 6) {
      const ringAlpha = (1 - ringDist / 6) * 0.5;
      r = Math.min(255, Math.round(r + 236 * ringAlpha));
      g = Math.min(255, Math.round(g + 72 * ringAlpha));
      b = Math.min(255, Math.round(b + 153 * ringAlpha));
    }

    // Astroid / Star Sparkle
    const starVal = sparkleDist(nx, ny);
    if (starVal <= 1.0) {
      // Inside star
      const coreFactor = 1 - starVal;
      // Pink to purple gradient
      const pinkR = Math.round(244 * (1 - coreFactor * 0.4) + 255 * (coreFactor * 0.4));
      const pinkG = Math.round(114 * (1 - coreFactor) + 255 * coreFactor);
      const pinkB = Math.round(182 * (1 - coreFactor) + 255 * coreFactor);

      r = Math.min(255, Math.round(r * 0.2 + pinkR));
      g = Math.min(255, Math.round(g * 0.2 + pinkG));
      b = Math.min(255, Math.round(b * 0.2 + pinkB));
    } else if (starVal <= 1.4) {
      // Outer glow of star
      const glowAlpha = (1.4 - starVal) / 0.4 * 0.45;
      r = Math.min(255, Math.round(r + 236 * glowAlpha));
      g = Math.min(255, Math.round(g + 72 * glowAlpha));
      b = Math.min(255, Math.round(b + 153 * glowAlpha));
    }

    // Center bright core
    if (dist < maxRadius * 0.08) {
      const centerFactor = 1 - dist / (maxRadius * 0.08);
      r = Math.min(255, Math.round(r + 255 * centerFactor));
      g = Math.min(255, Math.round(g + 255 * centerFactor));
      b = Math.min(255, Math.round(b + 255 * centerFactor));
    }

    return [r, g, b, a];
  };
}

const outDir = path.resolve('public');
if (!fs.existsSync(outDir)) {
  fs.mkdirSync(outDir, { recursive: true });
}

console.log('Generating PWA compliant PNG icons...');

// 1. 192x192
const icon192 = createPng(192, 192, makeLittleAiIcon(false));
fs.writeFileSync(path.join(outDir, 'pwa-192x192.png'), icon192);

// 2. 512x512
const icon512 = createPng(512, 512, makeLittleAiIcon(false));
fs.writeFileSync(path.join(outDir, 'pwa-512x512.png'), icon512);

// 3. 512x512 Maskable (with 15% safe-zone margin)
const iconMaskable = createPng(512, 512, makeLittleAiIcon(true));
fs.writeFileSync(path.join(outDir, 'pwa-maskable-512x512.png'), iconMaskable);

// 4. apple-touch-icon 180x180
const iconApple = createPng(180, 180, makeLittleAiIcon(false));
fs.writeFileSync(path.join(outDir, 'apple-touch-icon.png'), iconApple);

// 5. favicon 64x64 as png (browsers accept PNG icons or .ico)
const iconFavicon = createPng(64, 64, makeLittleAiIcon(false));
fs.writeFileSync(path.join(outDir, 'favicon.ico'), iconFavicon);

console.log('Successfully generated all PWA icons in /public.');
