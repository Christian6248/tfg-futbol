// Genera los iconos a partir del logo existente, sin dependencias externas.
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');

const publicDir = path.resolve(__dirname, '../public');
const crcTable = Array.from({ length: 256 }, (_, n) => {
  for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1;
  return n >>> 0;
});

function chunk(type, data) {
  const name = Buffer.from(type);
  const content = Buffer.concat([name, data]);
  let crc = 0xffffffff;
  for (const byte of content) crc = crcTable[(crc ^ byte) & 255] ^ (crc >>> 8);
  const length = Buffer.alloc(4), checksum = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  checksum.writeUInt32BE((crc ^ 0xffffffff) >>> 0);
  return Buffer.concat([length, content, checksum]);
}

function paeth(a, b, c) {
  const p = a + b - c;
  const pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
  return pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
}

function readPng(file) {
  const png = fs.readFileSync(file);
  const width = png.readUInt32BE(16), height = png.readUInt32BE(20);
  if (png[24] !== 8 || png[25] !== 6 || png[28] !== 0) {
    throw new Error('El logo debe ser un PNG RGBA de 8 bits sin entrelazado.');
  }
  const idat = [];
  for (let p = 8; p < png.length;) {
    const length = png.readUInt32BE(p), type = png.toString('ascii', p + 4, p + 8);
    if (type === 'IDAT') idat.push(png.subarray(p + 8, p + 8 + length));
    p += length + 12;
  }
  const raw = zlib.inflateSync(Buffer.concat(idat)), stride = width * 4;
  const pixels = Buffer.alloc(stride * height);
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)];
    for (let x = 0; x < stride; x++) {
      const i = y * stride + x;
      const a = x >= 4 ? pixels[i - 4] : 0;
      const b = y ? pixels[i - stride] : 0;
      const c = y && x >= 4 ? pixels[i - stride - 4] : 0;
      const predictor = [0, a, b, Math.floor((a + b) / 2), paeth(a, b, c)][filter];
      if (predictor === undefined) throw new Error('Filtro PNG desconocido.');
      pixels[i] = (raw[y * (stride + 1) + 1 + x] + predictor) & 255;
    }
  }
  return { width, height, pixels };
}

function encodePng(size, pixels) {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(size, 0); header.writeUInt32BE(size, 4);
  header[8] = 8; header[9] = 6;
  const rows = Buffer.alloc(size * (size * 4 + 1));
  for (let y = 0; y < size; y++) {
    pixels.copy(rows, y * (size * 4 + 1) + 1, y * size * 4, (y + 1) * size * 4);
  }
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', header), chunk('IDAT', zlib.deflateSync(rows, { level: 9 })), chunk('IEND', Buffer.alloc(0))
  ]);
}

const logo = readPng(path.join(publicDir, 'logo.png'));
let left = logo.width, top = logo.height, right = -1, bottom = -1;
for (let y = 0; y < logo.height; y++) for (let x = 0; x < logo.width; x++) {
  if (logo.pixels[(y * logo.width + x) * 4 + 3] < 8) continue;
  left = Math.min(left, x); right = Math.max(right, x);
  top = Math.min(top, y); bottom = Math.max(bottom, y);
}
if (right < left) throw new Error('El logo está vacío.');
const cx = (left + right) / 2, cy = (top + bottom) / 2;
let radius = 1;
for (let y = top; y <= bottom; y++) for (let x = left; x <= right; x++) {
  if (logo.pixels[(y * logo.width + x) * 4 + 3] >= 8) radius = Math.max(radius, Math.hypot(x - cx, y - cy));
}

function render(size, mode = 'normal') {
  const pixels = Buffer.alloc(size * size * 4);
  const scale = mode === 'maskable' ? size * .39 / radius : size * .82 / Math.max(right - left + 1, bottom - top + 1);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const sx = (x + .5 - size / 2) / scale + cx, sy = (y + .5 - size / 2) / scale + cy;
    const rgb = [0, 0, 0]; let alpha = 0;
    const acumular = (px, py, peso) => {
      if (px < 0 || py < 0 || px >= logo.width || py >= logo.height) return;
      const index = (py * logo.width + px) * 4;
      const weight = peso * logo.pixels[index + 3] / 255;
      alpha += weight;
      for (let c = 0; c < 3; c++) rgb[c] += logo.pixels[index + c] * weight;
    };
    if (scale < 1) {
      // Promedia el área cubierta por cada píxel al reducir el logo.
      const half = .5 / scale, x1 = sx - half, x2 = sx + half, y1 = sy - half, y2 = sy + half;
      for (let py = Math.floor(y1 + .5); py <= Math.floor(y2 + .5); py++) {
        const wy = Math.max(0, Math.min(y2, py + .5) - Math.max(y1, py - .5));
        for (let px = Math.floor(x1 + .5); px <= Math.floor(x2 + .5); px++) {
          const wx = Math.max(0, Math.min(x2, px + .5) - Math.max(x1, px - .5));
          acumular(px, py, wx * wy * scale * scale);
        }
      }
    } else {
      const x0 = Math.floor(sx), y0 = Math.floor(sy), dx = sx - x0, dy = sy - y0;
      for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) {
        acumular(x0 + i, y0 + j, (i ? dx : 1 - dx) * (j ? dy : 1 - dy));
      }
    }
    let coverage = 1;
    if (mode === 'normal') {
      const r = size * .2;
      const qx = Math.max(Math.abs(x + .5 - size / 2) - (size / 2 - r), 0);
      const qy = Math.max(Math.abs(y + .5 - size / 2) - (size / 2 - r), 0);
      coverage = Math.max(0, Math.min(1, r + .5 - Math.hypot(qx, qy)));
    }
    const index = (y * size + x) * 4;
    for (let c = 0; c < 3; c++) pixels[index + c] = Math.round(rgb[c] + 255 * (1 - alpha));
    pixels[index + 3] = Math.round(255 * coverage);
  }
  return encodePng(size, pixels);
}

function write(file, data) { fs.writeFileSync(path.join(publicDir, file), data); }
for (const size of [72, 96, 128, 144, 152, 192, 384, 512]) write(`icons/icon-${size}x${size}.png`, render(size));
for (const size of [192, 512]) write(`icons/maskable-${size}x${size}.png`, render(size, 'maskable'));
write('apple-touch-icon.png', render(180, 'opaque'));
write('favicon-32x32.png', render(32));

const sizes = [16, 32, 48], frames = sizes.map(size => render(size));
const directory = Buffer.alloc(6 + 16 * sizes.length);
directory.writeUInt16LE(1, 2); directory.writeUInt16LE(sizes.length, 4);
let offset = directory.length;
frames.forEach((frame, i) => {
  const p = 6 + i * 16;
  directory[p] = sizes[i]; directory[p + 1] = sizes[i];
  directory.writeUInt16LE(1, p + 4); directory.writeUInt16LE(32, p + 6);
  directory.writeUInt32LE(frame.length, p + 8); directory.writeUInt32LE(offset, p + 12);
  offset += frame.length;
});
write('favicon.ico', Buffer.concat([directory, ...frames]));
