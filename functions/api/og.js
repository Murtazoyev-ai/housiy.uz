// Minimalist MoMA Gallery Card PNG generator (1200x630) with zero external dependencies.

const WIDTH = 1200;
const HEIGHT = 630;

// 5x7 bitmap font for crisp uppercase & symbol rendering
const FONT = {
  'A': ['01110', '10001', '10001', '11111', '10001', '10001', '10001'],
  'B': ['11110', '10001', '10001', '11110', '10001', '10001', '11110'],
  'C': ['01110', '10001', '10000', '10000', '10000', '10001', '01110'],
  'D': ['11110', '10001', '10001', '10001', '10001', '10001', '11110'],
  'E': ['11111', '10000', '10000', '11110', '10000', '10000', '11111'],
  'F': ['11111', '10000', '10000', '11110', '10000', '10000', '10000'],
  'G': ['01110', '10001', '10000', '10111', '10001', '10001', '01110'],
  'H': ['10001', '10001', '10001', '11111', '10001', '10001', '10001'],
  'I': ['01110', '00100', '00100', '00100', '00100', '00100', '01110'],
  'J': ['00111', '00010', '00010', '00010', '10010', '10010', '01100'],
  'K': ['10001', '10010', '10100', '11000', '10100', '10010', '10001'],
  'L': ['10000', '10000', '10000', '10000', '10000', '10000', '11111'],
  'M': ['10001', '11011', '10101', '10101', '10001', '10001', '10001'],
  'N': ['10001', '11001', '10101', '10011', '10001', '10001', '10001'],
  'O': ['01110', '10001', '10001', '10001', '10001', '10001', '01110'],
  'P': ['11110', '10001', '10001', '11110', '10000', '10000', '10000'],
  'Q': ['01110', '10001', '10001', '10001', '10101', '10010', '01101'],
  'R': ['11110', '10001', '10001', '11110', '10100', '10010', '10001'],
  'S': ['01111', '10000', '10000', '01110', '00001', '00001', '11110'],
  'T': ['11111', '00100', '00100', '00100', '00100', '00100', '00100'],
  'U': ['10001', '10001', '10001', '10001', '10001', '10001', '01110'],
  'V': ['10001', '10001', '10001', '10001', '10001', '01010', '00100'],
  'W': ['10001', '10001', '10001', '10101', '10101', '11011', '10001'],
  'X': ['10001', '10001', '01010', '00100', '01010', '10001', '10001'],
  'Y': ['10001', '10001', '01010', '00100', '00100', '00100', '00100'],
  'Z': ['11111', '00001', '00010', '00100', '01000', '10000', '11111'],
  '0': ['01110', '10001', '10011', '10101', '11001', '10001', '01110'],
  '1': ['00100', '01100', '00100', '00100', '00100', '00100', '01110'],
  '2': ['01110', '10001', '00001', '00110', '01000', '10000', '11111'],
  '6': ['01110', '10000', '10000', '11110', '10001', '10001', '01110'],
  '.': ['00000', '00000', '00000', '00000', '00000', '01100', '01100'],
  '/': ['00001', '00010', '00010', '00100', '01000', '01000', '10000'],
  '&': ['01100', '10010', '10100', '01000', '10101', '10010', '01101'],
  '·': ['00000', '00000', '00000', '00100', '00000', '00000', '00000'],
  '-': ['00000', '00000', '00000', '11111', '00000', '00000', '00000'],
  ' ': ['00000', '00000', '00000', '00000', '00000', '00000', '00000']
};

function setPixel(buf, x, y, r, g, b) {
  if (x < 0 || x >= WIDTH || y < 0 || y >= HEIGHT) return;
  const idx = (y * (WIDTH * 3 + 1)) + 1 + x * 3;
  buf[idx] = r;
  buf[idx + 1] = g;
  buf[idx + 2] = b;
}

function fillRect(buf, x, y, w, h, r, g, b) {
  const x0 = Math.max(0, x | 0);
  const y0 = Math.max(0, y | 0);
  const x1 = Math.min(WIDTH, (x + w) | 0);
  const y1 = Math.min(HEIGHT, (y + h) | 0);
  for (let py = y0; py < y1; py++) {
    const rowStart = py * (WIDTH * 3 + 1) + 1;
    for (let px = x0; px < x1; px++) {
      const idx = rowStart + px * 3;
      buf[idx] = r;
      buf[idx + 1] = g;
      buf[idx + 2] = b;
    }
  }
}

function strokeRect(buf, x, y, w, h, thickness, r, g, b) {
  fillRect(buf, x, y, w, thickness, r, g, b);
  fillRect(buf, x, y + h - thickness, w, thickness, r, g, b);
  fillRect(buf, x, y, thickness, h, r, g, b);
  fillRect(buf, x + w - thickness, y, thickness, h, r, g, b);
}

function drawText(buf, text, startX, startY, scale, spacing, r, g, b) {
  let cursorX = startX;
  const upper = text.toUpperCase();
  for (const ch of upper) {
    const glyph = FONT[ch] || FONT[' '];
    for (let row = 0; row < 7; row++) {
      for (let col = 0; col < 5; col++) {
        if (glyph[row][col] === '1') {
          fillRect(buf, cursorX + col * scale, startY + row * scale, scale, scale, r, g, b);
        }
      }
    }
    cursorX += 5 * scale + spacing;
  }
}

const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    }
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(bytes) {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function makeChunk(type, data) {
  const out = new Uint8Array(4 + 4 + data.length + 4);
  const view = new DataView(out.buffer);
  view.setUint32(0, data.length);
  for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i);
  out.set(data, 8);
  const crc = crc32(out.subarray(4, 8 + data.length));
  view.setUint32(8 + data.length, crc);
  return out;
}

async function encodePng(rawScanlines) {
  const cs = new CompressionStream('deflate');
  const writer = cs.writable.getWriter();
  writer.write(rawScanlines);
  writer.close();
  const compressed = new Uint8Array(await new Response(cs.readable).arrayBuffer());

  const signature = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdrData = new Uint8Array(13);
  const ihdrView = new DataView(ihdrData.buffer);
  ihdrView.setUint32(0, WIDTH);
  ihdrView.setUint32(4, HEIGHT);
  ihdrData[8] = 8; // bit depth
  ihdrData[9] = 2; // color type RGB
  ihdrData[10] = 0;
  ihdrData[11] = 0;
  ihdrData[12] = 0;

  const ihdr = makeChunk('IHDR', ihdrData);
  const idat = makeChunk('IDAT', compressed);
  const iend = makeChunk('IEND', new Uint8Array(0));

  const png = new Uint8Array(signature.length + ihdr.length + idat.length + iend.length);
  let offset = 0;
  png.set(signature, offset); offset += signature.length;
  png.set(ihdr, offset); offset += ihdr.length;
  png.set(idat, offset); offset += idat.length;
  png.set(iend, offset);
  return png;
}

export async function onRequestGet({ request }) {
  const cache = typeof caches !== 'undefined' ? caches.default : null;
  if (cache) {
    const cached = await cache.match(request);
    if (cached) return cached;
  }

  const url = new URL(request.url);
  const customTitle = (url.searchParams.get('title') || '').slice(0, 28);

  const rowStride = WIDTH * 3 + 1;
  const raw = new Uint8Array(HEIGHT * rowStride);

  // Fill background (#0a0a0c)
  fillRect(raw, 0, 0, WIDTH, HEIGHT, 10, 10, 12);

  // Outer museum gallery frame
  strokeRect(raw, 36, 36, WIDTH - 72, HEIGHT - 72, 2, 46, 46, 52);
  strokeRect(raw, 52, 52, WIDTH - 104, HEIGHT - 104, 1, 28, 28, 34);

  // Right-side MoMA framed artwork composition (Suprematist / Bauhaus gallery piece)
  const artX = 760;
  const artY = 115;
  const artW = 340;
  const artH = 400;
  strokeRect(raw, artX, artY, artW, artH, 3, 244, 244, 240); // outer white frame
  fillRect(raw, artX + 18, artY + 18, artW - 36, artH - 36, 20, 20, 24); // mat
  // Abstract geometric gallery artwork inside frame
  fillRect(raw, artX + 55, artY + 60, 150, 150, 244, 244, 240); // white square
  fillRect(raw, artX + 135, artY + 140, 130, 130, 29, 78, 216); // cobalt blue block
  fillRect(raw, artX + 75, artY + 235, 95, 95, 220, 38, 38); // vermilion accent
  fillRect(raw, artX + 195, artY + 75, 55, 55, 234, 179, 8); // gold accent
  // Plaque under frame
  fillRect(raw, artX, artY + artH + 18, 120, 6, 113, 113, 122);

  // Left-side typography
  drawText(raw, '01 / PERMANENT EXHIBITION', 96, 118, 2, 4, 140, 140, 150);
  drawText(raw, 'HOUSIY', 96, 175, 16, 16, 244, 244, 240);

  // Divider line
  fillRect(raw, 96, 325, 540, 2, 63, 63, 70);

  const subtitle = customTitle || 'MURTAZOYEV ALISHER';
  drawText(raw, subtitle, 96, 365, 3, 6, 212, 212, 216);
  drawText(raw, 'ART · THOUGHTS · DIGITAL SPACE', 96, 415, 2, 5, 130, 130, 140);

  // Bottom badge
  strokeRect(raw, 96, 480, 180, 44, 1, 82, 82, 91);
  drawText(raw, 'HOUSIY.UZ', 118, 495, 2, 5, 244, 244, 240);

  const png = await encodePng(raw);
  const response = new Response(png, {
    headers: {
      'Content-Type': 'image/png',
      'Cache-Control': 'public, max-age=86400',
      'X-Content-Type-Options': 'nosniff'
    }
  });
  if (cache) {
    await cache.put(request, response.clone());
  }
  return response;
}
