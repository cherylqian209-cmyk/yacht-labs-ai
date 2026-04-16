import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { deflateSync } from 'node:zlib';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const PUBLIC_DIR = resolve(ROOT, 'public');

const FILLED_CELLS = new Set(['0,0', '2,0', '1,1', '0,2', '2,2']);

function crc32(buffer) {
  let crc = 0xffffffff;
  for (let i = 0; i < buffer.length; i += 1) {
    crc ^= buffer[i];
    for (let bit = 0; bit < 8; bit += 1) {
      const mask = -(crc & 1);
      crc = (crc >>> 1) ^ (0xedb88320 & mask);
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuffer = Buffer.from(type, 'ascii');
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([typeBuffer, data])), 0);
  return Buffer.concat([len, typeBuffer, data, crc]);
}

function checkerPng(size) {
  const bounds = Array.from({ length: 4 }, (_, i) => Math.round((i * size) / 3));
  const rows = [];
  for (let y = 0; y < size; y += 1) {
    const gy = y < bounds[1] ? 0 : y < bounds[2] ? 1 : 2;
    const row = [0]; // PNG filter byte.
    for (let x = 0; x < size; x += 1) {
      const gx = x < bounds[1] ? 0 : x < bounds[2] ? 1 : 2;
      const on = FILLED_CELLS.has(`${gx},${gy}`);
      row.push(on ? 0 : 255, on ? 0 : 255, on ? 0 : 255, on ? 255 : 0);
    }
    rows.push(Buffer.from(row));
  }

  const signature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr.writeUInt8(8, 8); // Bit depth
  ihdr.writeUInt8(6, 9); // RGBA
  ihdr.writeUInt8(0, 10); // Compression
  ihdr.writeUInt8(0, 11); // Filter
  ihdr.writeUInt8(0, 12); // Interlace

  const idat = deflateSync(Buffer.concat(rows), { level: 9 });

  return Buffer.concat([
    signature,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', idat),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

function checkerIco(entries) {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0); // reserved
  header.writeUInt16LE(1, 2); // ICO type
  header.writeUInt16LE(entries.length, 4);

  const table = [];
  const images = [];
  let offset = 6 + entries.length * 16;

  for (const entry of entries) {
    const descriptor = Buffer.alloc(16);
    descriptor.writeUInt8(entry.size === 256 ? 0 : entry.size, 0);
    descriptor.writeUInt8(entry.size === 256 ? 0 : entry.size, 1);
    descriptor.writeUInt8(0, 2); // palette
    descriptor.writeUInt8(0, 3); // reserved
    descriptor.writeUInt16LE(1, 4); // color planes
    descriptor.writeUInt16LE(32, 6); // bpp
    descriptor.writeUInt32LE(entry.data.length, 8);
    descriptor.writeUInt32LE(offset, 12);
    table.push(descriptor);
    images.push(entry.data);
    offset += entry.data.length;
  }

  return Buffer.concat([header, ...table, ...images]);
}

function writeAsset(file, data) {
  writeFileSync(resolve(PUBLIC_DIR, file), data);
  console.log(`generated ${file}`);
}

mkdirSync(PUBLIC_DIR, { recursive: true });

const png16 = checkerPng(16);
const png32 = checkerPng(32);

writeAsset('favicon-16x16.png', png16);
writeAsset('favicon-32x32.png', png32);
writeAsset('favicon.png', png32);
writeAsset('apple-touch-icon.png', checkerPng(180));
writeAsset(
  'favicon.ico',
  checkerIco([
    { size: 16, data: png16 },
    { size: 32, data: png32 },
  ]),
);
