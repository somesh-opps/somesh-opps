#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const ASSETS_DIR = path.join(ROOT_DIR, 'assets');
const PROFILE_IMAGE_PATH = path.join(ROOT_DIR, 'profileimage.jpeg');
const CONFIG_PATH = path.join(ROOT_DIR, 'projects.config.json');
const TECHSTACK_CONFIG_PATH = path.join(ROOT_DIR, 'techstack.config.json');
const README_PATH = path.join(ROOT_DIR, 'README.md');

const USERNAME = process.env.GITHUB_USERNAME || 'somesh-opps';
const TOKEN = process.env.GITHUB_TOKEN || process.env.GH_PAT || '';
const FORCE_SAMPLE = process.argv.includes('--sample');

const FONT_MONO =
  "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, 'Liberation Mono', 'Courier New', monospace";

const COLORS = {
  bgCard: '#111720',
  bgCardAlt: '#0e131b',
  border: '#222b38',
  borderBright: '#36465d',
  green: '#3fb950',
  greenBright: '#56d364',
  textPrimary: '#f0f6fc',
  textSecondary: '#c9d1d9',
  textMuted: '#8b949e',
  cream: '#f0e8d4',
};

const LANG_COLORS = {
  TypeScript: '#3178c6',
  Dart: '#00b4ab',
  Python: '#3572A5',
  HTML: '#e34c26',
  'C++': '#f34b7d',
  JavaScript: '#f1e05a',
  CSS: '#563d7c',
  Java: '#b07219',
  C: '#555555',
  Go: '#00ADD8',
  Rust: '#dea584',
  Shell: '#89e051',
};

// 5x7 bitmap pixel font (each string is 5 bits wide, 7 rows tall)
const PIXEL_FONT_5X7 = {
  A: ['01110', '10001', '10001', '11111', '10001', '10001', '10001'],
  B: ['11110', '10001', '10001', '11110', '10001', '10001', '11110'],
  C: ['01111', '10000', '10000', '10000', '10000', '10000', '01111'],
  D: ['11110', '10001', '10001', '10001', '10001', '10001', '11110'],
  E: ['11111', '10000', '10000', '11110', '10000', '10000', '11111'],
  F: ['11111', '10000', '10000', '11110', '10000', '10000', '10000'],
  G: ['01111', '10000', '10000', '10111', '10001', '10001', '01111'],
  H: ['10001', '10001', '10001', '11111', '10001', '10001', '10001'],
  I: ['01110', '00100', '00100', '00100', '00100', '00100', '01110'],
  J: ['00111', '00010', '00010', '00010', '10010', '10010', '01100'],
  K: ['10001', '10010', '10100', '11000', '10100', '10010', '10001'],
  L: ['10000', '10000', '10000', '10000', '10000', '10000', '11111'],
  M: ['10001', '11011', '10101', '10101', '10001', '10001', '10001'],
  N: ['10001', '11001', '10101', '10011', '10001', '10001', '10001'],
  O: ['01110', '10001', '10001', '10001', '10001', '10001', '01110'],
  P: ['11110', '10001', '10001', '11110', '10000', '10000', '10000'],
  Q: ['01110', '10001', '10001', '10001', '10101', '10010', '01101'],
  R: ['11110', '10001', '10001', '11110', '10100', '10010', '10001'],
  S: ['01111', '10000', '10000', '01110', '00001', '00001', '11110'],
  T: ['11111', '00100', '00100', '00100', '00100', '00100', '00100'],
  U: ['10001', '10001', '10001', '10001', '10001', '10001', '01110'],
  V: ['10001', '10001', '10001', '10001', '10001', '01010', '00100'],
  W: ['10001', '10001', '10001', '10101', '10101', '11011', '10001'],
  X: ['10001', '10001', '01010', '00100', '01010', '10001', '10001'],
  Y: ['10001', '10001', '01010', '00100', '00100', '00100', '00100'],
  Z: ['11111', '00001', '00010', '00100', '01000', '10000', '11111'],
  0: ['01110', '10011', '10101', '10101', '11001', '10001', '01110'],
  1: ['00100', '01100', '00100', '00100', '00100', '00100', '01110'],
  2: ['01110', '10001', '00001', '00110', '01000', '10000', '11111'],
  3: ['11110', '00001', '00001', '01110', '00001', '00001', '11110'],
  4: ['00010', '00110', '01010', '10010', '11111', '00010', '00010'],
  5: ['11111', '10000', '11110', '00001', '00001', '10001', '01110'],
  6: ['01110', '10000', '10000', '11110', '10001', '10001', '01110'],
  7: ['11111', '00001', '00010', '00100', '01000', '01000', '01000'],
  8: ['01110', '10001', '10001', '01110', '10001', '10001', '01110'],
  9: ['01110', '10001', '10001', '01111', '00001', '00001', '01110'],
  ' ': ['00000', '00000', '00000', '00000', '00000', '00000', '00000'],
  '-': ['00000', '00000', '00000', '11111', '00000', '00000', '00000'],
  '.': ['00000', '00000', '00000', '00000', '00000', '01100', '01100'],
  '/': ['00001', '00010', '00010', '00100', '01000', '01000', '10000'],
  ':': ['00000', '01100', '01100', '00000', '01100', '01100', '00000'],
  ',': ['00000', '00000', '00000', '00000', '00110', '00100', '01000'],
  '+': ['00000', '00100', '00100', '11111', '00100', '00100', '00000'],
  '#': ['01010', '11111', '01010', '01010', '11111', '01010', '00000'],
  '_': ['00000', '00000', '00000', '00000', '00000', '00000', '11111'],
};

function measurePixelTextCols(text) {
  const chars = String(text).toUpperCase().split('');
  if (chars.length === 0) return 0;
  return chars.length * 6 - 1;
}

function renderPixelText({ text, x, y, pixelSize = 3, fill = '#f0f6fc', align = 'left' }) {
  const str = String(text).toUpperCase();
  const totalWidth = measurePixelTextCols(str) * pixelSize;
  const startX =
    align === 'center' ? x - totalWidth / 2 : align === 'right' ? x - totalWidth : x;

  const rects = [];
  for (let i = 0; i < str.length; i++) {
    const glyph = PIXEL_FONT_5X7[str[i]] || PIXEL_FONT_5X7[' '];
    const gx = startX + i * 6 * pixelSize;
    for (let row = 0; row < 7; row++) {
      for (let col = 0; col < 5; col++) {
        if (glyph[row][col] === '1') {
          const rx = Number((gx + col * pixelSize).toFixed(2));
          const ry = Number((y + row * pixelSize).toFixed(2));
          rects.push(
            `<rect x="${rx}" y="${ry}" width="${pixelSize}" height="${pixelSize}" fill="${fill}" />`
          );
        }
      }
    }
  }
  return `<g shape-rendering="crispEdges">${rects.join('')}</g>`;
}

// Build a deterministic 52x7 contribution grid for sample fallback (sums to 193, max streak 6, current streak 1)
function buildSampleCalendar() {
  const weeks = [];
  // Deterministic active day offsets (col, row, count) across 52 weeks
  const counts = new Map();
  const add = (w, d, c) => counts.set(`${w},${d}`, c);

  // 6-day best streak in week 36 (Mon..Sat)
  for (let d = 1; d <= 6; d++) add(36, d, (d % 3) + 2);

  // Distributed activity across the year
  const seeds = [
    [1, 2, 2], [2, 4, 3], [4, 1, 1], [5, 5, 4], [7, 0, 2], [8, 3, 5],
    [10, 2, 3], [11, 6, 6], [13, 1, 2], [14, 4, 4], [16, 0, 1], [17, 3, 7],
    [19, 2, 3], [20, 5, 2], [22, 1, 4], [23, 6, 8], [25, 2, 3], [26, 4, 5],
    [28, 0, 2], [29, 3, 6], [31, 1, 3], [32, 5, 4], [34, 2, 5], [34, 3, 3],
    [38, 1, 2], [39, 4, 7], [40, 2, 3], [41, 6, 5], [43, 0, 4], [43, 1, 2],
    [44, 3, 6], [45, 5, 3], [46, 2, 4], [47, 4, 8], [48, 1, 3], [48, 2, 5],
    [49, 0, 2], [49, 4, 6], [50, 1, 4], [50, 3, 7], [51, 1, 3], [51, 3, 4],
  ];
  for (const [w, d, c] of seeds) add(w, d, c);

  // Ensure sum is exactly 193 and final day (51, 6) > 0 with (51, 5) == 0 for 1-day current streak
  let sum = 0;
  for (const v of counts.values()) sum += v;
  const lastCount = Math.max(1, 193 - sum);
  add(51, 6, lastCount);

  const baseMs = Date.UTC(2025, 11, 7); // 52 weeks ending 2026-12-05
  for (let w = 0; w < 52; w++) {
    const contributionDays = [];
    for (let d = 0; d < 7; d++) {
      const isoDate = new Date(baseMs + (w * 7 + d) * 86400000).toISOString().slice(0, 10);
      contributionDays.push({
        contributionCount: counts.get(`${w},${d}`) || 0,
        weekday: d,
        date: isoDate,
      });
    }
    weeks.push({ contributionDays });
  }
  return weeks;
}

const SAMPLE_DATA = {
  username: 'somesh-opps',
  name: 'Somesh Kumar Sahoo',
  bio: 'Flutter & Full-Stack Developer | IoT & Embedded Systems | Cloud & Edge AI | React • FastAPI • MongoDB',
  location: 'India',
  company: 'University of Engineering and Management',
  followers: 8,
  publicRepos: 13,
  totalCommits: 181,
  totalPRs: 0,
  totalStars: 32,
  currentStreak: 1,
  longestStreak: 6,
  totalContributions: 193,
  weatherScene: 'clear_day',
  avatarDataUri: null,
  commits: [
    'somesh-opps: perf: optimize pixel room assets',
    'AEGIS-Guardian: feat: enhance alert pipeline',
    'AEGIS-Guardian: style: polish dashboard layout',
    'a-larm: updated the api requests',
    'a-larm: added license and docs',
    'SmartPark: feat: realtime slot sync',
    'MoneyMirrorAI: fix: transaction parser',
    'portal: chore: update event schedule',
  ],
  topLanguages: [
    { name: 'TypeScript', color: LANG_COLORS.TypeScript },
    { name: 'Dart', color: LANG_COLORS.Dart },
    { name: 'Python', color: LANG_COLORS.Python },
    { name: 'HTML', color: LANG_COLORS.HTML },
    { name: 'C++', color: LANG_COLORS['C++'] },
    { name: 'JavaScript', color: LANG_COLORS.JavaScript },
  ],
  languageBytes: {
    TypeScript: 450000,
    Dart: 260000,
    Python: 160000,
    HTML: 50000,
    JavaScript: 50000,
    'C++': 30000,
  },
  repos: [
    {
      name: 'AEGIS-Guardian',
      description: 'AEGIS Mission Control (also referred to as AEGIS Guardian) is a comprehensive, full-stack campus monitoring and emergency detection platform.',
      stars: 3,
      language: 'TypeScript',
      languageColor: LANG_COLORS.TypeScript,
      url: 'https://github.com/somesh-opps/AEGIS-Guardian',
    },
    {
      name: 'a-larm',
      description: 'A-LARM converts raw spacecraft observations into understandable, actionable early-warning telemetry.',
      stars: 3,
      language: 'Python',
      languageColor: LANG_COLORS.Python,
      url: 'https://github.com/somesh-opps/a-larm',
    },
    {
      name: 'MoneyMirrorAI',
      description: 'Upload Your Transactions -> Understand Your Future in Under 60 Seconds with AI analytics.',
      stars: 2,
      language: 'TypeScript',
      languageColor: LANG_COLORS.TypeScript,
      url: 'https://github.com/somesh-opps/MoneyMirrorAI',
    },
    {
      name: 'SmartPark',
      description: 'SmartPark is an end-to-end smart parking system designed for real-time parking visibility and slot tracking.',
      stars: 3,
      language: 'Dart',
      languageColor: LANG_COLORS.Dart,
      url: 'https://github.com/somesh-opps/SmartPark',
      pushedAt: '2026-10-01T00:00:00Z',
    },
    {
      name: 'CropIntel',
      description: 'AI-powered smart farm assistant with crop health analysis, local language support, and voice assistant.',
      stars: 2,
      language: 'Dart',
      languageColor: LANG_COLORS.Dart,
      url: 'https://github.com/somesh-opps/CropIntel',
      pushedAt: '2026-09-20T00:00:00Z',
    },
    {
      name: 'portal',
      description: 'Interactive contest and project portal built with modern web animations and responsive design.',
      stars: 3,
      language: 'TypeScript',
      languageColor: LANG_COLORS.TypeScript,
      url: 'https://github.com/somesh-opps/portal',
      pushedAt: '2026-09-10T00:00:00Z',
    },
    {
      name: 'portfolio',
      description: 'My personal developer portfolio website showcasing projects and engineering work.',
      stars: 3,
      language: 'TypeScript',
      languageColor: LANG_COLORS.TypeScript,
      url: 'https://github.com/somesh-opps/portfolio',
      pushedAt: '2026-08-15T00:00:00Z',
    },
    {
      name: 'someshkumarsahoo.github.io',
      description: 'Personal website and developer portfolio hosted on GitHub Pages.',
      stars: 4,
      language: 'HTML',
      languageColor: LANG_COLORS.HTML,
      url: 'https://github.com/somesh-opps/someshkumarsahoo.github.io',
      pushedAt: '2026-08-01T00:00:00Z',
    },
  ],
  calendarWeeks: buildSampleCalendar(),
};

function escapeXml(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function truncate(str = '', max = 50) {
  const clean = String(str).replace(/\s+/g, ' ').trim();
  if (clean.length <= max) return clean;
  return clean.slice(0, Math.max(0, max - 1)).trimEnd() + '…';
}

function wrapLines(text = '', maxPerLine = 40, maxLines = 3) {
  const words = String(text).replace(/\s+/g, ' ').trim().split(' ').filter(Boolean);
  const lines = [];
  let current = '';
  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    const candidate = current ? `${current} ${w}` : w;
    if (candidate.length <= maxPerLine) {
      current = candidate;
    } else {
      if (lines.length + 1 >= maxLines) {
        lines.push(truncate(candidate, maxPerLine));
        current = '';
        break;
      }
      if (current) lines.push(current);
      current = w.length > maxPerLine ? truncate(w, maxPerLine) : w;
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current);
  }
  return lines;
}

function hashSeed(str = '') {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function langColor(name, apiColor) {
  return LANG_COLORS[name] || apiColor || '#8b949e';
}

function hexToRgb(hex = '#3178c6') {
  const clean = hex.replace('#', '');
  const num = parseInt(clean.length === 3 ? clean.replace(/(.)/g, '$1$1') : clean, 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function shadeHex(hex, factor) {
  const [r, g, b] = hexToRgb(hex);
  const clamp = (v) => Math.max(0, Math.min(255, Math.round(v)));
  const nr = clamp(r + (factor > 0 ? (255 - r) * factor : r * factor));
  const ng = clamp(g + (factor > 0 ? (255 - g) * factor : g * factor));
  const nb = clamp(b + (factor > 0 ? (255 - b) * factor : b * factor));
  return `#${((1 << 24) + (nr << 16) + (ng << 8) + nb).toString(16).slice(1)}`;
}

// Encode an RGBA buffer (size x size x 4) as a base64 PNG data URI via Node built-in zlib
function encodeRgbaToPngDataUri(rgba, width, height) {
  const raw = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y++) {
    const rowStart = y * (width * 4 + 1);
    raw[rowStart] = 0;
    rgba.copy(raw, rowStart + 1, y * width * 4, (y + 1) * width * 4);
  }

  function crc32(buf) {
    let crc = 0xffffffff;
    for (let i = 0; i < buf.length; i++) {
      crc ^= buf[i];
      for (let j = 0; j < 8; j++) {
        crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
      }
    }
    return (crc ^ 0xffffffff) >>> 0;
  }

  function chunk(type, data) {
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length, 0);
    const typeBuf = Buffer.from(type, 'ascii');
    const crcBuf = Buffer.alloc(4);
    crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
    return Buffer.concat([len, typeBuf, data, crcBuf]);
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const compressed = zlib.deflateSync(raw);
  const png = Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', compressed),
    chunk('IEND', Buffer.alloc(0)),
  ]);
  return `data:image/png;base64,${png.toString('base64')}`;
}

/**
 * Pure-JS Baseline JPEG (SOF0) decoder -> 64x64 box-filter downscale -> PNG data URI.
 * Zero external dependencies so GitHub Actions & local Node work identically.
 */
function decodeBaselineJpegToRgba(buf) {
  const ZIGZAG = [
    0, 1, 8, 16, 9, 2, 3, 10,
    17, 24, 32, 25, 18, 11, 4, 5,
    12, 19, 26, 33, 40, 48, 41, 34,
    27, 20, 13, 6, 7, 14, 21, 28,
    35, 42, 49, 56, 57, 50, 43, 36,
    29, 22, 15, 23, 30, 37, 44, 51,
    58, 59, 52, 45, 38, 31, 39, 46,
    53, 60, 61, 54, 47, 55, 62, 63,
  ];

  // Precompute cosine table for 8x8 IDCT
  const COS = new Float64Array(64);
  for (let u = 0; u < 8; u++) {
    for (let x = 0; x < 8; x++) {
      COS[u * 8 + x] = Math.cos(((2 * x + 1) * u * Math.PI) / 16) * (u === 0 ? 1 / Math.SQRT2 : 1);
    }
  }

  let pos = 0;
  if (buf[0] !== 0xff || buf[1] !== 0xd8) {
    throw new Error('Not a valid JPEG');
  }
  pos = 2;

  const qTables = new Array(4);
  const huffDC = new Array(4);
  const huffAC = new Array(4);
  let width = 0;
  let height = 0;
  let components = [];
  let restartInterval = 0;
  let scanStart = -1;
  let scanComps = [];

  function buildHuffTable(counts, symbols) {
    const codes = [];
    let code = 0;
    let k = 0;
    for (let bits = 1; bits <= 16; bits++) {
      for (let i = 0; i < counts[bits - 1]; i++) {
        codes.push({ bits, code, sym: symbols[k++] });
        code++;
      }
      code <<= 1;
    }
    const maxCode = new Int32Array(17).fill(-1);
    const minCode = new Int32Array(17).fill(0);
    const valPtr = new Int32Array(17).fill(0);
    let p = 0;
    for (let l = 1; l <= 16; l++) {
      if (counts[l - 1] > 0) {
        valPtr[l] = p;
        minCode[l] = codes[p].code;
        p += counts[l - 1];
        maxCode[l] = codes[p - 1].code;
      }
    }
    return { maxCode, minCode, valPtr, symbols };
  }

  while (pos < buf.length) {
    if (buf[pos] !== 0xff) {
      pos++;
      continue;
    }
    while (pos < buf.length && buf[pos] === 0xff) pos++;
    const marker = buf[pos++];
    if (marker === 0xd9) break; // EOI
    if (marker === 0x00 || (marker >= 0xd0 && marker <= 0xd7)) continue;

    const len = buf.readUInt16BE(pos);
    const segStart = pos + 2;
    const segEnd = pos + len;

    if (marker === 0xdb) {
      let p = segStart;
      while (p < segEnd) {
        const info = buf[p++];
        const precision = info >> 4;
        const id = info & 0x0f;
        const qt = new Int32Array(64);
        for (let i = 0; i < 64; i++) {
          qt[ZIGZAG[i]] = precision === 0 ? buf[p++] : (buf.readUInt16BE(p), (p += 2));
        }
        qTables[id] = qt;
      }
    } else if (marker === 0xc0) {
      height = buf.readUInt16BE(segStart + 1);
      width = buf.readUInt16BE(segStart + 3);
      const numComps = buf[segStart + 5];
      components = [];
      let p = segStart + 6;
      for (let i = 0; i < numComps; i++) {
        const id = buf[p++];
        const samp = buf[p++];
        const qtId = buf[p++];
        components.push({
          id,
          h: samp >> 4,
          v: samp & 0x0f,
          qtId,
          dcPred: 0,
        });
      }
    } else if (marker === 0xc2) {
      throw new Error('Progressive JPEG requires sharp');
    } else if (marker === 0xc4) {
      let p = segStart;
      while (p < segEnd) {
        const info = buf[p++];
        const cls = info >> 4; // 0 = DC, 1 = AC
        const id = info & 0x0f;
        const counts = buf.subarray(p, p + 16);
        p += 16;
        const total = counts.reduce((a, b) => a + b, 0);
        const symbols = buf.subarray(p, p + total);
        p += total;
        const tbl = buildHuffTable(counts, symbols);
        if (cls === 0) huffDC[id] = tbl;
        else huffAC[id] = tbl;
      }
    } else if (marker === 0xdd) {
      restartInterval = buf.readUInt16BE(segStart);
    } else if (marker === 0xda) {
      const ns = buf[segStart];
      let p = segStart + 1;
      scanComps = [];
      for (let i = 0; i < ns; i++) {
        const cid = buf[p++];
        const tbl = buf[p++];
        const comp = components.find((c) => c.id === cid);
        scanComps.push({ comp, dcId: tbl >> 4, acId: tbl & 0x0f });
      }
      scanStart = segEnd;
      break;
    }

    pos = segEnd;
  }

  if (!width || !height || scanStart < 0) {
    throw new Error('Incomplete JPEG stream');
  }

  let bytePos = scanStart;
  let bitBuf = 0;
  let bitCnt = 0;

  function nextByte() {
    while (bytePos < buf.length) {
      const b = buf[bytePos++];
      if (b === 0xff) {
        const n = buf[bytePos++];
        if (n === 0x00) return 0xff;
        if (n >= 0xd0 && n <= 0xd7) {
          bitBuf = 0;
          bitCnt = 0;
          return nextByte();
        }
        return 0;
      }
      return b;
    }
    return 0;
  }

  function readBit() {
    if (bitCnt === 0) {
      bitBuf = nextByte();
      bitCnt = 8;
    }
    bitCnt--;
    return (bitBuf >> bitCnt) & 1;
  }

  function readBits(n) {
    let val = 0;
    for (let i = 0; i < n; i++) {
      val = (val << 1) | readBit();
    }
    return val;
  }

  function decodeHuff(tbl) {
    let code = 0;
    for (let l = 1; l <= 16; l++) {
      code = (code << 1) | readBit();
      if (tbl.maxCode[l] >= 0 && code <= tbl.maxCode[l]) {
        return tbl.symbols[tbl.valPtr[l] + (code - tbl.minCode[l])];
      }
    }
    return 0;
  }

  function receiveExtend(len) {
    if (len === 0) return 0;
    const v = readBits(len);
    const threshold = 1 << (len - 1);
    return v < threshold ? v - (1 << len) + 1 : v;
  }

  function idct8x8(block, qt) {
    const tmp = new Float64Array(64);
    for (let y = 0; y < 8; y++) {
      for (let x = 0; x < 8; x++) {
        let sum = 0;
        for (let u = 0; u < 8; u++) {
          sum += block[y * 8 + u] * qt[y * 8 + u] * COS[u * 8 + x];
        }
        tmp[y * 8 + x] = sum;
      }
    }
    const out = new Uint8ClampedArray(64);
    for (let y = 0; y < 8; y++) {
      for (let x = 0; x < 8; x++) {
        let sum = 0;
        for (let v = 0; v < 8; v++) {
          sum += tmp[v * 8 + x] * COS[v * 8 + y];
        }
        out[y * 8 + x] = Math.round(sum * 0.25 + 128);
      }
    }
    return out;
  }

  const maxH = Math.max(...components.map((c) => c.h));
  const maxV = Math.max(...components.map((c) => c.v));
  const mcuW = maxH * 8;
  const mcuH = maxV * 8;
  const mcusX = Math.ceil(width / mcuW);
  const mcusY = Math.ceil(height / mcuH);

  const planes = components.map((c) => new Uint8Array(mcusX * c.h * 8 * mcusY * c.v * 8));
  const block = new Int32Array(64);
  let mcuCount = 0;

  for (let my = 0; my < mcusY; my++) {
    for (let mx = 0; mx < mcusX; mx++) {
      if (restartInterval > 0 && mcuCount > 0 && mcuCount % restartInterval === 0) {
        bitBuf = 0;
        bitCnt = 0;
        for (const c of components) c.dcPred = 0;
      }
      mcuCount++;

      for (let ci = 0; ci < scanComps.length; ci++) {
        const sc = scanComps[ci];
        const comp = sc.comp;
        const qt = qTables[comp.qtId];
        const planeW = mcusX * comp.h * 8;

        for (let v = 0; v < comp.v; v++) {
          for (let h = 0; h < comp.h; h++) {
            block.fill(0);
            const dcLen = decodeHuff(huffDC[sc.dcId]);
            const dcDiff = receiveExtend(dcLen);
            comp.dcPred += dcDiff;
            block[0] = comp.dcPred;

            let k = 1;
            while (k < 64) {
              const rs = decodeHuff(huffAC[sc.acId]);
              if (rs === 0) break;
              const run = rs >> 4;
              const size = rs & 0x0f;
              if (size === 0) {
                if (run === 15) k += 16;
                else break;
              } else {
                k += run;
                if (k < 64) {
                  block[ZIGZAG[k]] = receiveExtend(size);
                  k++;
                }
              }
            }

            const pixels = idct8x8(block, qt);
            const bx = (mx * comp.h + h) * 8;
            const by = (my * comp.v + v) * 8;
            for (let py = 0; py < 8; py++) {
              const dstOff = (by + py) * planeW + bx;
              for (let px = 0; px < 8; px++) {
                planes[ci][dstOff + px] = pixels[py * 8 + px];
              }
            }
          }
        }
      }
    }
  }

  const rgba = Buffer.alloc(width * height * 4);
  const comp0 = components[0];
  const comp1 = components[1];
  const comp2 = components[2];
  const w0 = mcusX * comp0.h * 8;
  const w1 = comp1 ? mcusX * comp1.h * 8 : w0;
  const w2 = comp2 ? mcusX * comp2.h * 8 : w0;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const yy = planes[0][Math.floor((y * comp0.v) / maxV) * w0 + Math.floor((x * comp0.h) / maxH)];
      let r = yy;
      let g = yy;
      let b = yy;
      if (comp1 && comp2) {
        const cb =
          planes[1][Math.floor((y * comp1.v) / maxV) * w1 + Math.floor((x * comp1.h) / maxH)] - 128;
        const cr =
          planes[2][Math.floor((y * comp2.v) / maxV) * w2 + Math.floor((x * comp2.h) / maxH)] - 128;
        r = Math.max(0, Math.min(255, Math.round(yy + 1.402 * cr)));
        g = Math.max(0, Math.min(255, Math.round(yy - 0.344136 * cb - 0.714136 * cr)));
        b = Math.max(0, Math.min(255, Math.round(yy + 1.772 * cb)));
      }
      const dst = (y * width + x) * 4;
      rgba[dst] = r;
      rgba[dst + 1] = g;
      rgba[dst + 2] = b;
      rgba[dst + 3] = 255;
    }
  }

  return { width, height, rgba };
}

function downsampleRgbaTo64(src, srcW, srcH) {
  const dstSize = 64;
  const out = Buffer.alloc(dstSize * dstSize * 4);
  // Center-crop to square before downscaling to avoid distortion
  const cropSize = Math.min(srcW, srcH);
  const offX = Math.floor((srcW - cropSize) / 2);
  const offY = Math.floor((srcH - cropSize) / 2);

  for (let dy = 0; dy < dstSize; dy++) {
    const sy0 = offY + Math.floor((dy * cropSize) / dstSize);
    const sy1 = Math.max(sy0 + 1, offY + Math.floor(((dy + 1) * cropSize) / dstSize));
    for (let dx = 0; dx < dstSize; dx++) {
      const sx0 = offX + Math.floor((dx * cropSize) / dstSize);
      const sx1 = Math.max(sx0 + 1, offX + Math.floor(((dx + 1) * cropSize) / dstSize));
      let sr = 0;
      let sg = 0;
      let sb = 0;
      let count = 0;
      for (let sy = sy0; sy < sy1; sy++) {
        for (let sx = sx0; sx < sx1; sx++) {
          const p = (sy * srcW + sx) * 4;
          sr += src[p];
          sg += src[p + 1];
          sb += src[p + 2];
          count++;
        }
      }
      const dst = (dy * dstSize + dx) * 4;
      out[dst] = Math.round(sr / count);
      out[dst + 1] = Math.round(sg / count);
      out[dst + 2] = Math.round(sb / count);
      out[dst + 3] = 255;
    }
  }
  return out;
}

function generatePixelPlaceholderAvatar64() {
  const size = 64;
  const rgba = Buffer.alloc(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const px = Math.floor(x / 4); // 16x16 pixel grid
      const py = Math.floor(y / 4);
      let [r, g, b] = [20, 29, 44];
      // Simple pixel-art dev portrait
      const inHead = px >= 5 && px <= 10 && py >= 3 && py <= 8;
      const inHair = px >= 5 && px <= 10 && py >= 2 && py <= 4;
      const inBody = px >= 4 && px <= 11 && py >= 10 && py <= 15;
      const isEye = (px === 6 || px === 9) && py === 6;
      const isSmile = px >= 7 && px <= 8 && py === 8;
      if (inHead) [r, g, b] = [228, 182, 146];
      if (inHair) [r, g, b] = [34, 38, 48];
      if (inBody) [r, g, b] = [47, 116, 192];
      if (isEye) [r, g, b] = [22, 27, 34];
      if (isSmile) [r, g, b] = [165, 96, 78];

      const dst = (y * size + x) * 4;
      rgba[dst] = r;
      rgba[dst + 1] = g;
      rgba[dst + 2] = b;
      rgba[dst + 3] = 255;
    }
  }
  return encodeRgbaToPngDataUri(rgba, size, size);
}

async function loadPixelAvatarDataUri() {
  try {
    const rawBuf = await fs.readFile(PROFILE_IMAGE_PATH);
    try {
      const { default: sharp } = await import('sharp');
      const resized = await sharp(rawBuf)
        .resize(64, 64, { fit: 'cover', position: 'centre' })
        .png({ compressionLevel: 9 })
        .toBuffer();
      console.log(`[ok] Downscaled profileimage.jpeg to 64x64 via sharp (${(resized.length / 1024).toFixed(1)} KB).`);
      return `data:image/png;base64,${resized.toString('base64')}`;
    } catch {
      const decoded = decodeBaselineJpegToRgba(rawBuf);
      const downscaled = downsampleRgbaTo64(decoded.rgba, decoded.width, decoded.height);
      const uri = encodeRgbaToPngDataUri(downscaled, 64, 64);
      console.log(`[ok] Downscaled profileimage.jpeg (${decoded.width}x${decoded.height}) to 64x64 pixel PNG via pure-JS decoder.`);
      return uri;
    }
  } catch (err) {
    console.warn(`[warn] Could not load profileimage.jpeg (${err.message}); using pixel-art placeholder.`);
    return generatePixelPlaceholderAvatar64();
  }
}

function computeStreaks(days) {
  // Deduplicate by date and sort chronologically
  const byDate = new Map();
  for (const d of days) {
    if (!d?.date) continue;
    const prev = byDate.get(d.date) || 0;
    byDate.set(d.date, Math.max(prev, d.contributionCount || 0));
  }
  const sorted = Array.from(byDate.entries())
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([date, contributionCount]) => ({ date, contributionCount }));

  let longest = 0;
  let longestStart = null;
  let longestEnd = null;
  let running = 0;
  let runStart = null;
  let prevMs = null;

  for (const d of sorted) {
    const curMs = Date.parse(`${d.date}T00:00:00Z`);
    const consecutive = prevMs !== null && Math.round((curMs - prevMs) / 86400000) === 1;
    if (d.contributionCount > 0) {
      if (running === 0 || !consecutive) {
        running = 1;
        runStart = d.date;
      } else {
        running += 1;
      }
      if (running > longest) {
        longest = running;
        longestStart = runStart;
        longestEnd = d.date;
      }
    } else {
      running = 0;
      runStart = null;
    }
    prevMs = curMs;
  }

  let current = 0;
  if (sorted.length > 0) {
    let idx = sorted.length - 1;
    if (sorted[idx].contributionCount === 0 && idx > 0 && sorted[idx - 1].contributionCount > 0) {
      idx -= 1;
    }
    let nextMs = null;
    while (idx >= 0 && sorted[idx].contributionCount > 0) {
      const curMs = Date.parse(`${sorted[idx].date}T00:00:00Z`);
      if (nextMs !== null && Math.round((nextMs - curMs) / 86400000) !== 1) break;
      current += 1;
      nextMs = curMs;
      idx -= 1;
    }
  }

  return {
    currentStreak: current,
    longestStreak: longest,
    longestStart: longestStart || 'N/A',
    longestEnd: longestEnd || 'N/A',
  };
}

function mapOpenMeteoWeather(weatherCode, isDay) {
  if (weatherCode === 0) return isDay ? 'clear_day' : 'clear_night';
  if (weatherCode === 1 || weatherCode === 2) return isDay ? 'partly_cloudy_day' : 'partly_cloudy_night';
  if (weatherCode === 3) return 'cloudy';
  if (weatherCode === 45 || weatherCode === 48) return 'fog';
  if (
    (weatherCode >= 51 && weatherCode <= 67) ||
    (weatherCode >= 71 && weatherCode <= 77) ||
    (weatherCode >= 80 && weatherCode <= 86)
  ) {
    return 'rain';
  }
  if (weatherCode >= 95) return 'thunderstorm';
  return isDay ? 'clear_day' : 'clear_night';
}

async function fetchWeatherScene() {
  if (FORCE_SAMPLE) return SAMPLE_DATA.weatherScene;
  try {
    const url =
      'https://api.open-meteo.com/v1/forecast?latitude=22.57&longitude=88.36&current=weather_code,is_day';
    const res = await fetch(url, { signal: AbortSignal.timeout(6000) });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const json = await res.json();
    const code = json?.current?.weather_code ?? 0;
    const isDay = (json?.current?.is_day ?? 1) === 1;
    const scene = mapOpenMeteoWeather(code, isDay);
    console.log(`[ok] Weather in Kolkata: code=${code}, is_day=${isDay} -> ${scene}`);
    return scene;
  } catch (err) {
    console.warn(`[warn] Weather fetch failed (${err.message}); falling back to sunny day.`);
    return 'clear_day';
  }
}

async function fetchLatestCommits() {
  if (FORCE_SAMPLE) return SAMPLE_DATA.commits;
  try {
    const headers = { 'User-Agent': 'somesh-opps-pixel-room' };
    if (TOKEN) headers.Authorization = `Bearer ${TOKEN}`;
    const res = await fetch(`https://api.github.com/users/${USERNAME}/events/public?per_page=30`, {
      headers,
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const events = await res.json();
    const lines = [];
    for (const ev of events) {
      if (ev.type !== 'PushEvent') continue;
      const repoShort = (ev.repo?.name || '').split('/').pop() || USERNAME;
      for (const c of ev.payload?.commits || []) {
        const msg = String(c.message || '').split('\n')[0].trim();
        if (msg) lines.push(`${repoShort}: ${msg}`);
        if (lines.length >= 8) break;
      }
      if (lines.length >= 8) break;
    }
    if (lines.length > 0) {
      console.log(`[ok] Fetched ${lines.length} latest commit lines.`);
      return lines;
    }
    throw new Error('No recent PushEvent commits');
  } catch (err) {
    console.warn(`[warn] Events commit fetch failed (${err.message}); using fallback commit feed.`);
    return SAMPLE_DATA.commits;
  }
}

const STATS_SCOPE = 'all-time'; // or 'last-12-months'

function buildScopeWindows(createdAtIso, scope) {
  const now = new Date();
  if (scope === 'last-12-months') {
    const from = new Date(now.getTime() - 365 * 86400000);
    return [{ year: String(now.getUTCFullYear()), from: from.toISOString(), to: now.toISOString() }];
  }

  const created = new Date(createdAtIso);
  const startYear = created.getUTCFullYear();
  const endYear = now.getUTCFullYear();
  const windows = [];

  for (let y = startYear; y <= endYear; y++) {
    const from = y === startYear ? created.toISOString() : `${y}-01-01T00:00:00Z`;
    const to = y === endYear ? now.toISOString() : `${y}-12-31T23:59:59Z`;
    windows.push({ year: String(y), from, to });
  }
  return windows;
}

function printVerificationTable(data) {
  const perYearStr = (data.commitsPerYear || []).map((p) => `${p.year}=${p.commits}`).join(', ');
  const repoStarsStr = (data.repoStarBreakdown || []).map((r) => `${r.name}=${r.stars}`).join(', ');
  console.log(`STATS scope: ${STATS_SCOPE}`);
  console.log(
    `commits (totalCommitContributions): ${data.totalCommits}   [per year: ${perYearStr || 'n/a'}]`
  );
  console.log(
    `pull requests (contributions): ${data.totalPRs}   | search cross-check: ${data.prSearchCount ?? data.totalPRs}`
  );
  console.log(`stars: ${data.totalStars}   [${repoStarsStr || 'none'}]`);
  console.log(
    `best streak: ${data.longestStreak} days (from ${data.longestStart || 'N/A'} to ${data.longestEnd || 'N/A'})`
  );
  console.log(`current streak: ${data.currentStreak} days`);
  console.log(`total contributions this year: ${data.totalContributions}`);
}

async function graphqlRequest(query, variables) {
  const res = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${TOKEN}`,
      'Content-Type': 'application/json',
      'User-Agent': 'somesh-opps-pixel-room',
    },
    body: JSON.stringify({ query, variables }),
    signal: AbortSignal.timeout(12000),
  });
  if (!res.ok) throw new Error(`GitHub GraphQL HTTP ${res.status}`);
  const json = await res.json();
  if (json.errors?.length) throw new Error(json.errors.map((e) => e.message).join('; '));
  return json.data;
}

async function loadProjectsConfig() {
  const defaults = {
    mode: 'auto',
    maxProjects: 4,
    pinned: [],
    overrides: {},
    hidden: [],
  };
  try {
    const raw = (await fs.readFile(CONFIG_PATH, 'utf8')).replace(/^\uFEFF/, '');
    const parsed = JSON.parse(raw);
    const maxRaw = Number(parsed.maxProjects);
    const maxProjects = Number.isFinite(maxRaw) ? Math.min(8, Math.max(1, Math.trunc(maxRaw))) : 4;
    return {
      mode: parsed.mode === 'manual' ? 'manual' : 'auto',
      maxProjects,
      pinned: Array.isArray(parsed.pinned) ? parsed.pinned.map(String) : [],
      overrides: parsed.overrides && typeof parsed.overrides === 'object' ? parsed.overrides : {},
      hidden: Array.isArray(parsed.hidden) ? parsed.hidden.map(String) : [],
    };
  } catch (err) {
    console.warn(`[warn] Could not read projects.config.json (${err.message}); using auto defaults.`);
    return defaults;
  }
}

function normalizeRepoItem(r) {
  const lang = r.primaryLanguage?.name || r.language || 'Code';
  return {
    name: r.name,
    description: r.description || 'No description provided.',
    stars: r.stargazerCount ?? r.stars ?? 0,
    language: lang,
    languageColor: langColor(lang, r.primaryLanguage?.color || r.languageColor),
    url: r.url || `https://github.com/${USERNAME}/${r.name}`,
    pushedAt: r.pushedAt || '',
  };
}

function applyRepoOverride(repo, overrides) {
  const ov = overrides?.[repo.name];
  if (!ov || typeof ov !== 'object') return repo;
  const updated = { ...repo };
  if (typeof ov.description === 'string' && ov.description.length > 0) {
    updated.description = ov.description;
  }
  if (typeof ov.language === 'string' && ov.language.length > 0) {
    updated.language = ov.language;
    updated.languageColor = langColor(ov.language);
  }
  return updated;
}

async function resolveSelectedProjects({ config, repoNodes, fetchSingleRepo }) {
  const byExact = new Map(repoNodes.map((r) => [r.name, r]));
  const byLower = new Map(repoNodes.map((r) => [r.name.toLowerCase(), r]));
  const hiddenSet = new Set(config.hidden);

  let selected = [];
  if (config.mode === 'manual') {
    for (const pinnedName of config.pinned) {
      if (selected.length >= config.maxProjects) break;
      let node = byExact.get(pinnedName) || byLower.get(pinnedName.toLowerCase());
      if (!node && fetchSingleRepo) {
        node = await fetchSingleRepo(pinnedName);
      }
      if (!node) {
        console.log(`PROJECT NOT FOUND: ${pinnedName}`);
        continue;
      }
      selected.push(applyRepoOverride(normalizeRepoItem(node), config.overrides));
    }
  } else {
    const sorted = [...repoNodes]
      .filter((r) => !hiddenSet.has(r.name))
      .sort((a, b) => {
        const starDiff = (b.stargazerCount ?? b.stars ?? 0) - (a.stargazerCount ?? a.stars ?? 0);
        if (starDiff !== 0) return starDiff;
        return new Date(b.pushedAt || 0).getTime() - new Date(a.pushedAt || 0).getTime();
      });
    selected = sorted
      .slice(0, config.maxProjects)
      .map((r) => applyRepoOverride(normalizeRepoItem(r), config.overrides));
  }

  console.log(`[projects] mode=${config.mode} maxProjects=${config.maxProjects} count=${selected.length}`);
  selected.forEach((p, idx) => {
    console.log(`  ${idx + 1}. ${p.name} (★ ${p.stars}, ${p.language})`);
  });
  return selected;
}

async function loadTechStackConfig() {
  const defaults = {
    groups: [
      {
        name: 'LANGUAGES',
        items: [
          { name: 'Dart', level: 'auto' },
          { name: 'TypeScript', level: 'auto' },
          { name: 'Python', level: 'auto' },
          { name: 'C++', level: 'auto' },
        ],
      },
    ],
    colors: {},
  };
  try {
    const raw = (await fs.readFile(TECHSTACK_CONFIG_PATH, 'utf8')).replace(/^\uFEFF/, '');
    const parsed = JSON.parse(raw);
    return {
      groups: Array.isArray(parsed.groups) ? parsed.groups : defaults.groups,
      colors: parsed.colors && typeof parsed.colors === 'object' ? parsed.colors : {},
    };
  } catch (err) {
    console.warn(`[warn] Could not read techstack.config.json (${err.message}); using defaults.`);
    return defaults;
  }
}

function resolveTechStack({ config, languageByteMap }) {
  let totalBytes = 0;
  for (const bytes of languageByteMap.values()) {
    totalBytes += bytes;
  }

  const pctExact = new Map();
  const pctLower = new Map();
  const shares = [];

  for (const [name, bytes] of languageByteMap.entries()) {
    const pct = totalBytes > 0 ? (bytes / totalBytes) * 100 : 0;
    pctExact.set(name, pct);
    pctLower.set(name.toLowerCase(), pct);
    shares.push({ name, pct });
  }
  shares.sort((a, b) => b.pct - a.pct);

  const shareSummary = shares.map((s) => `${s.name}=${s.pct.toFixed(1)}%`).join(', ');
  console.log(`[techstack] language shares: ${shareSummary || 'none'}`);

  const resolvedGroups = (config.groups || []).map((group) => {
    const items = (group.items || []).map((item) => {
      const name = String(item.name || '');
      const color = config.colors?.[name] || LANG_COLORS[name] || '#8b949e';
      let level = 1;
      let source = 'config';
      let pctUsed = null;

      if (item.level === 'auto') {
        source = 'auto';
        const pct = pctExact.has(name)
          ? pctExact.get(name)
          : pctLower.has(name.toLowerCase())
            ? pctLower.get(name.toLowerCase())
            : null;
        if (pct === null) {
          console.warn(`[warn] TECHSTACK: language "${name}" not found in repo bytes; defaulting to level 1`);
          level = 1;
        } else {
          pctUsed = pct;
          if (pct > 30) level = 5;
          else if (pct > 15) level = 4;
          else if (pct > 8) level = 3;
          else if (pct > 3) level = 2;
          else level = 1;
        }
      } else {
        const num = Number(item.level);
        level = Number.isFinite(num) ? Math.min(5, Math.max(1, Math.round(num))) : 1;
      }

      return { name, level, color, source, pctUsed };
    });

    return {
      name: String(group.name || ''),
      items,
    };
  });

  console.log('[techstack] resolved groups:');
  for (const g of resolvedGroups) {
    const itemStr = g.items
      .map((it) =>
        it.source === 'auto'
          ? `${it.name}=${it.level} (auto${it.pctUsed !== null ? `, ${it.pctUsed.toFixed(1)}%` : ''})`
          : `${it.name}=${it.level} (config)`
      )
      .join(', ');
    console.log(`  - ${g.name}: ${itemStr}`);
  }

  return resolvedGroups;
}

async function fetchGitHubData() {
  const [projectsConfig, techStackConfig] = await Promise.all([
    loadProjectsConfig(),
    loadTechStackConfig(),
  ]);

  if (FORCE_SAMPLE) {
    console.log('USING SAMPLE DATA');
    const [avatarDataUri, weatherScene, commits] = await Promise.all([
      loadPixelAvatarDataUri(),
      fetchWeatherScene(),
      fetchLatestCommits(),
    ]);
    const sampleDays = SAMPLE_DATA.calendarWeeks.flatMap((w) => w.contributionDays || []);
    const streaks = computeStreaks(sampleDays);
    const selectedRepos = await resolveSelectedProjects({
      config: projectsConfig,
      repoNodes: SAMPLE_DATA.repos,
      fetchSingleRepo: null,
    });
    const sampleByteMap = new Map(Object.entries(SAMPLE_DATA.languageBytes));
    const techStackGroups = resolveTechStack({
      config: techStackConfig,
      languageByteMap: sampleByteMap,
    });
    const sampleResult = {
      ...SAMPLE_DATA,
      repos: selectedRepos,
      techStackGroups,
      currentStreak: streaks.currentStreak,
      longestStreak: streaks.longestStreak,
      longestStart: streaks.longestStart,
      longestEnd: streaks.longestEnd,
      commitsPerYear: [{ year: '2026', commits: SAMPLE_DATA.totalCommits }],
      prSearchCount: SAMPLE_DATA.totalPRs,
      repoStarBreakdown: SAMPLE_DATA.repos.map((r) => ({ name: r.name, stars: r.stars })),
      avatarDataUri,
      weatherScene,
      commits,
    };
    printVerificationTable(sampleResult);
    return sampleResult;
  }

  if (!TOKEN) {
    console.error('STATS: real data fetch FAILED: GITHUB_TOKEN and GH_PAT are not set');
    console.error('ACTIVITY: real data fetch FAILED: GITHUB_TOKEN and GH_PAT are not set');
    process.exit(1);
  }

  const [avatarDataUri, weatherScene, commits] = await Promise.all([
    loadPixelAvatarDataUri(),
    fetchWeatherScene(),
    fetchLatestCommits(),
  ]);

  const baseQuery = `
    query ($login: String!, $prQuery: String!, $cursor: String) {
      user(login: $login) {
        createdAt
        name
        bio
        location
        company
        followers {
          totalCount
        }
        repositories(
          first: 100
          after: $cursor
          ownerAffiliations: OWNER
          isFork: false
          orderBy: { field: STARGAZERS, direction: DESC }
        ) {
          totalCount
          pageInfo {
            hasNextPage
            endCursor
          }
          nodes {
            name
            description
            stargazerCount
            pushedAt
            url
            isArchived
            primaryLanguage {
              name
              color
            }
            languages(first: 10, orderBy: { field: SIZE, direction: DESC }) {
              edges {
                size
                node {
                  name
                  color
                }
              }
            }
          }
        }
        contributionsCollection {
          contributionCalendar {
            totalContributions
            weeks {
              contributionDays {
                contributionCount
                date
                weekday
              }
            }
          }
        }
      }
      search(query: $prQuery, type: ISSUE, first: 1) {
        issueCount
      }
    }
  `;

  const repoPageQuery = `
    query ($login: String!, $cursor: String!) {
      user(login: $login) {
        repositories(
          first: 100
          after: $cursor
          ownerAffiliations: OWNER
          isFork: false
          orderBy: { field: STARGAZERS, direction: DESC }
        ) {
          pageInfo {
            hasNextPage
            endCursor
          }
          nodes {
            name
            description
            stargazerCount
            pushedAt
            url
            isArchived
            primaryLanguage {
              name
              color
            }
            languages(first: 10, orderBy: { field: SIZE, direction: DESC }) {
              edges {
                size
                node {
                  name
                  color
                }
              }
            }
          }
        }
      }
    }
  `;

  const windowQuery = `
    query ($login: String!, $from: DateTime!, $to: DateTime!) {
      user(login: $login) {
        contributionsCollection(from: $from, to: $to) {
          totalCommitContributions
          totalPullRequestContributions
          contributionCalendar {
            weeks {
              contributionDays {
                contributionCount
                date
                weekday
              }
            }
          }
        }
      }
    }
  `;

  try {
    const firstData = await graphqlRequest(baseQuery, {
      login: USERNAME,
      prQuery: `author:${USERNAME} type:pr`,
      cursor: null,
    });
    const user = firstData?.user;
    if (!user) throw new Error(`User "${USERNAME}" not found`);

    // Paginate all owned non-fork repositories (including archived)
    const repoNodes = [...(user.repositories?.nodes || [])];
    let pageInfo = user.repositories?.pageInfo;
    while (pageInfo?.hasNextPage && pageInfo?.endCursor) {
      const nextData = await graphqlRequest(repoPageQuery, {
        login: USERNAME,
        cursor: pageInfo.endCursor,
      });
      const nextRepos = nextData?.user?.repositories;
      repoNodes.push(...(nextRepos?.nodes || []));
      pageInfo = nextRepos?.pageInfo;
    }

    const totalStars = repoNodes.reduce((sum, r) => sum + (r.stargazerCount || 0), 0);
    const repoStarBreakdown = repoNodes.map((r) => ({ name: r.name, stars: r.stargazerCount || 0 }));
    const prSearchCount = firstData?.search?.issueCount ?? 0;

    // Fetch scoped contribution windows (year-by-year for all-time, or single 365d window)
    const windows = buildScopeWindows(user.createdAt, STATS_SCOPE);
    let totalCommits = 0;
    let totalPRs = 0;
    const commitsPerYear = [];
    const scopedDays = [];

    for (const w of windows) {
      const wData = await graphqlRequest(windowQuery, {
        login: USERNAME,
        from: w.from,
        to: w.to,
      });
      const ccW = wData?.user?.contributionsCollection;
      const cYear = ccW?.totalCommitContributions ?? 0;
      const pYear = ccW?.totalPullRequestContributions ?? 0;
      totalCommits += cYear;
      totalPRs += pYear;
      commitsPerYear.push({ year: w.year, commits: cYear });
      const wDays = (ccW?.contributionCalendar?.weeks || []).flatMap(
        (wk) => wk.contributionDays || []
      );
      scopedDays.push(...wDays);
    }

    const streaks = computeStreaks(scopedDays);

    const singleRepoQuery = `
      query ($login: String!, $name: String!) {
        repository(owner: $login, name: $name) {
          name
          description
          stargazerCount
          pushedAt
          url
          primaryLanguage {
            name
            color
          }
        }
      }
    `;

    const fetchSingleRepo = async (repoName) => {
      try {
        const resSingle = await graphqlRequest(singleRepoQuery, { login: USERNAME, name: repoName });
        return resSingle?.repository || null;
      } catch {
        return null;
      }
    };

    const repos = await resolveSelectedProjects({
      config: projectsConfig,
      repoNodes,
      fetchSingleRepo,
    });

    const byteTotals = new Map();
    for (const r of repoNodes) {
      for (const edge of r.languages?.edges || []) {
        const name = edge.node?.name;
        if (!name) continue;
        const prev = byteTotals.get(name) || { bytes: 0, color: edge.node?.color };
        byteTotals.set(name, {
          bytes: prev.bytes + (edge.size || 0),
          color: prev.color || edge.node?.color,
        });
      }
    }

    const topLanguages = Array.from(byteTotals.entries())
      .sort((a, b) => b[1].bytes - a[1].bytes)
      .slice(0, 6)
      .map(([name, info]) => ({
        name,
        color: langColor(name, info.color),
      }));

    const languageByteMap = new Map();
    for (const [name, info] of byteTotals.entries()) {
      languageByteMap.set(name, info.bytes);
    }
    const techStackGroups = resolveTechStack({
      config: techStackConfig,
      languageByteMap,
    });

    const cal = user.contributionsCollection?.contributionCalendar;
    const rawWeeks = cal?.weeks || [];
    const calendarWeeks = rawWeeks.slice(-52);

    const result = {
      username: USERNAME,
      name: user.name || USERNAME,
      bio: user.bio || SAMPLE_DATA.bio,
      location: user.location || '',
      company: user.company || '',
      followers: user.followers?.totalCount ?? 0,
      publicRepos: user.repositories?.totalCount ?? repoNodes.length,
      totalCommits,
      totalPRs,
      prSearchCount,
      commitsPerYear,
      totalStars,
      repoStarBreakdown,
      currentStreak: streaks.currentStreak,
      longestStreak: streaks.longestStreak,
      longestStart: streaks.longestStart,
      longestEnd: streaks.longestEnd,
      totalContributions: cal?.totalContributions ?? 0,
      weatherScene,
      avatarDataUri,
      commits,
      topLanguages: topLanguages.length ? topLanguages : SAMPLE_DATA.topLanguages,
      repos: repos.length ? repos : SAMPLE_DATA.repos,
      techStackGroups,
      calendarWeeks: calendarWeeks.length ? calendarWeeks : SAMPLE_DATA.calendarWeeks,
    };
    printVerificationTable(result);
    return result;
  } catch (err) {
    console.error(`STATS: real data fetch FAILED: ${err.message}`);
    console.error(`ACTIVITY: real data fetch FAILED: ${err.message}`);
    process.exit(1);
  }
}

function renderWeatherScene(scene) {
  const isNight = scene === 'clear_night' || scene === 'partly_cloudy_night';
  const isOvercast = scene === 'cloudy' || scene === 'rain' || scene === 'thunderstorm' || scene === 'fog';

  let skyColors = ['#58a6ff', '#79c0ff', '#a5d6ff'];
  if (isNight) skyColors = ['#091224', '#101d38', '#18294c'];
  else if (scene === 'thunderstorm') skyColors = ['#1d2636', '#283347', '#334157'];
  else if (scene === 'rain' || scene === 'cloudy') skyColors = ['#3c4e68', '#4e6380', '#637a99'];
  else if (scene === 'fog') skyColors = ['#5a687a', '#708094', '#8998ab'];

  const skyBands = `
    <rect x="50" y="70" width="180" height="52" fill="${skyColors[0]}" />
    <rect x="50" y="122" width="180" height="52" fill="${skyColors[1]}" />
    <rect x="50" y="174" width="180" height="52" fill="${skyColors[2]}" />`;

  let celestial = '';
  if (isNight) {
    // Pixel moon + twinkling stars
    const stars = [
      [66, 86, '2.4s', '0s'],
      [104, 110, '3.1s', '0.5s'],
      [162, 92, '2.7s', '1.1s'],
      [82, 166, '2.9s', '0.3s'],
      [204, 158, '2.2s', '0.9s'],
    ]
      .map(
        ([sx, sy, dur, begin]) =>
          `<rect x="${sx}" y="${sy}" width="4" height="4" fill="#f8fafc">
            <animate attributeName="opacity" values="0.25;1;0.25" dur="${dur}" begin="${begin}" repeatCount="indefinite" />
          </rect>`
      )
      .join('');
    celestial = `
      ${stars}
      <g shape-rendering="crispEdges">
        <rect x="176" y="84" width="24" height="24" fill="#f6e9b2" />
        <rect x="180" y="80" width="16" height="4" fill="#f6e9b2" />
        <rect x="180" y="108" width="16" height="4" fill="#f6e9b2" />
        <rect x="188" y="84" width="12" height="16" fill="${skyColors[0]}" />
      </g>`;
  } else if (!isOvercast) {
    // Pixel sun on top right pane
    celestial = `
      <g shape-rendering="crispEdges">
        <rect x="172" y="86" width="28" height="28" fill="#ffd43b" />
        <rect x="176" y="82" width="20" height="4" fill="#ffe066" />
        <rect x="176" y="114" width="20" height="4" fill="#fcc419" />
        <rect x="168" y="90" width="4" height="20" fill="#ffe066" />
        <rect x="200" y="90" width="4" height="20" fill="#fcc419" />
      </g>`;
  }

  let cloudMarkup = '';
  if (scene !== 'clear_night') {
    const cloudColor = isOvercast ? '#94a3b8' : '#f8fafc';
    const cloudShadow = isOvercast ? '#64748b' : '#cbd5e1';
    cloudMarkup = `
      <g shape-rendering="crispEdges">
        <rect x="54" y="100" width="44" height="12" fill="${cloudColor}" />
        <rect x="62" y="92" width="24" height="8" fill="${cloudColor}" />
        <rect x="54" y="112" width="44" height="4" fill="${cloudShadow}" />
        <animateTransform attributeName="transform" type="translate" values="-20 0;160 0;-20 0" dur="28s" repeatCount="indefinite" />
      </g>`;
    if (scene === 'partly_cloudy_day' || scene === 'cloudy' || scene === 'rain' || scene === 'thunderstorm') {
      cloudMarkup += `
      <g shape-rendering="crispEdges">
        <rect x="128" y="122" width="52" height="14" fill="${cloudColor}" />
        <rect x="138" y="114" width="28" height="8" fill="${cloudColor}" />
        <rect x="128" y="136" width="52" height="4" fill="${cloudShadow}" />
        <animateTransform attributeName="transform" type="translate" values="30 0;-110 0;30 0" dur="34s" repeatCount="indefinite" />
      </g>`;
    }
  }

  let precip = '';
  if (scene === 'rain' || scene === 'thunderstorm') {
    const drops = [66, 94, 122, 156, 184, 210]
      .map(
        (dx, idx) => `
        <rect x="${dx}" y="110" width="3" height="10" fill="#93c5fd">
          <animate attributeName="y" values="80;224" dur="${(0.8 + (idx % 3) * 0.2).toFixed(1)}s" begin="-${(idx * 0.21).toFixed(2)}s" repeatCount="indefinite" />
          <animate attributeName="opacity" values="0;0.9;0.9;0" dur="${(0.8 + (idx % 3) * 0.2).toFixed(1)}s" begin="-${(idx * 0.21).toFixed(2)}s" repeatCount="indefinite" />
        </rect>`
      )
      .join('');
    precip = drops;
    if (scene === 'thunderstorm') {
      precip += `<rect x="50" y="70" width="180" height="156" fill="#fef08a" opacity="0">
        <animate attributeName="opacity" values="0;0;0.35;0;0;0" keyTimes="0;0.82;0.85;0.88;0.9;1" dur="5s" repeatCount="indefinite" />
      </rect>`;
    }
  } else if (scene === 'fog') {
    precip = `
      <rect x="50" y="160" width="180" height="16" fill="#cbd5e1" opacity="0.28">
        <animate attributeName="opacity" values="0.2;0.38;0.2" dur="6s" repeatCount="indefinite" />
      </rect>
      <rect x="50" y="192" width="180" height="20" fill="#cbd5e1" opacity="0.35" />`;
  }

  return `${skyBands}${celestial}${cloudMarkup}${precip}`;
}

function renderPixelRoomSvg(data) {
  const width = 860;
  const height = 480;

  // Vertical striped navy wall
  const stripeW = 34;
  const wallStripes = Array.from({ length: Math.ceil(width / stripeW) }, (_, i) => {
    const fill = i % 2 === 0 ? '#131b2b' : '#182236';
    return `<rect x="${i * stripeW}" y="0" width="${stripeW}" height="380" fill="${fill}" />`;
  }).join('');

  // Horizontal wooden floor planks
  const plankColors = ['#3a2518', '#332014', '#40291b', '#2e1c11', '#382417'];
  const floorPlanks = plankColors
    .map((col, idx) => {
      const py = 386 + idx * 19;
      const seamX = ((idx * 173 + 90) % 400) + 60;
      return `
        <rect x="0" y="${py}" width="${width}" height="19" fill="${col}" />
        <line x1="0" y1="${py}" x2="${width}" y2="${py}" stroke="#23140c" stroke-width="2" />
        <line x1="${seamX}" y1="${py}" x2="${seamX}" y2="${py + 19}" stroke="#23140c" stroke-width="2" />
        <line x1="${seamX + 380}" y1="${py}" x2="${seamX + 380}" y2="${py + 19}" stroke="#23140c" stroke-width="2" />`;
    })
    .join('');

  // Full name sign at top centre — auto-shrink pixelSize so full name fits without truncation
  const signX = 236;
  const signW = 388;
  const signY = 26;
  const signH = 54;
  const fullName = data.name || data.username;
  const nameCols = measurePixelTextCols(fullName);
  let namePx = 3;
  for (const candidate of [4, 3, 2.5, 2, 1.5]) {
    if (nameCols * candidate <= signW - 28) {
      namePx = candidate;
      break;
    }
  }
  const nameY = signY + Math.round((signH - 7 * namePx) / 2);

  // Upper shelf books (1 per top language, up to 6)
  const books = data.topLanguages.slice(0, 6);
  const bookHeights = [40, 34, 44, 36, 42, 32];
  const bookEls = books
    .map((lang, i) => {
      const bw = 16;
      const bh = bookHeights[i % bookHeights.length];
      const bx = 646 + i * 20;
      const by = 192 - bh;
      const hi = shadeHex(lang.color, 0.25);
      const sh = shadeHex(lang.color, -0.25);
      return `
        <rect x="${bx}" y="${by}" width="${bw}" height="${bh}" fill="${escapeXml(lang.color)}" />
        <rect x="${bx}" y="${by}" width="4" height="${bh}" fill="${hi}" />
        <rect x="${bx + 12}" y="${by}" width="4" height="${bh}" fill="${sh}" />
        <rect x="${bx + 2}" y="${by + 6}" width="12" height="3" fill="#f0e8d4" opacity="0.65" />`;
    })
    .join('');

  // Scrolling monitor commits (duplicated seamlessly inside clipped screen)
  const commitLines = (data.commits.length ? data.commits : SAMPLE_DATA.commits).slice(0, 8);
  const lineH = 14;
  const listHeight = commitLines.length * lineH;
  const allMonitorLines = [...commitLines, ...commitLines]
    .map((line, i) => {
      const ly = 150 + i * lineH;
      return `<text x="330" y="${ly}" fill="#4ade80" font-family="${FONT_MONO}" font-size="9.5">${escapeXml(truncate(line, 33))}</text>`;
    })
    .join('');

  // Potted plant pixel leaves
  const plantLeaves = `
    <g>
      <!-- Center stem -->
      <rect x="156" y="302" width="6" height="54" fill="#238636" />
      <!-- Left & right pixel leaves -->
      <rect x="132" y="318" width="24" height="10" fill="#2ea043" />
      <rect x="128" y="314" width="12" height="6" fill="#3fb950" />
      <rect x="162" y="308" width="26" height="10" fill="#2ea043" />
      <rect x="174" y="304" width="14" height="6" fill="#3fb950" />
      <rect x="138" y="294" width="18" height="10" fill="#3fb950" />
      <rect x="162" y="330" width="20" height="8" fill="#238636" />
      <rect x="134" y="336" width="22" height="8" fill="#238636" />
      <animateTransform attributeName="transform" type="rotate" values="-2.2 159 356;2.2 159 356;-2.2 159 356" dur="4.2s" repeatCount="indefinite" calcMode="spline" keyTimes="0;0.5;1" keySplines="0.45 0 0.55 1;0.45 0 0.55 1" />
    </g>`;

  // White mug steam wisps (3 animated puffs)
  const steam = [0, 1, 2]
    .map((idx) => {
      const sx = 538 + idx * 6;
      const begin = `${-(idx * 0.8).toFixed(1)}s`;
      return `
        <rect x="${sx}" y="266" width="4" height="4" fill="#e2e8f0">
          <animate attributeName="y" values="268;242" dur="2.4s" begin="${begin}" repeatCount="indefinite" />
          <animate attributeName="opacity" values="0;0.7;0" dur="2.4s" begin="${begin}" repeatCount="indefinite" />
        </rect>`;
    })
    .join('');

  // Sleeping cat floating pixel "z"s (3 staggered loops)
  const floatingZs = [0, 1, 2]
    .map((idx) => {
      const zx = 738 + idx * 10;
      const begin = `${-(idx * 1.0).toFixed(1)}s`;
      const dur = '3.0s';
      return `
        <text x="${zx}" y="346" fill="#94a3b8" font-family="${FONT_MONO}" font-size="${10 + idx * 2}" font-weight="700">z
          <animate attributeName="y" values="352;308" dur="${dur}" begin="${begin}" repeatCount="indefinite" />
          <animate attributeName="opacity" values="0;0.85;0" dur="${dur}" begin="${begin}" repeatCount="indefinite" />
        </text>`;
    })
    .join('');

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" role="img" aria-label="Pixel Room GitHub Hero for ${escapeXml(fullName)}">
  <defs>
    <clipPath id="pr-card-clip">
      <rect x="1" y="1" width="${width - 2}" height="${height - 2}" rx="10" />
    </clipPath>
    <clipPath id="pr-win-clip">
      <rect x="50" y="70" width="180" height="156" />
    </clipPath>
    <clipPath id="pr-screen-clip">
      <rect x="322" y="136" width="214" height="106" />
    </clipPath>
    <radialGradient id="pr-lamp-glow" cx="272" cy="248" r="145" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#ffd466" stop-opacity="0.22" />
      <stop offset="55%" stop-color="#f59e0b" stop-opacity="0.08" />
      <stop offset="100%" stop-color="#f59e0b" stop-opacity="0" />
    </radialGradient>
    <radialGradient id="pr-vignette" cx="50%" cy="48%" r="68%">
      <stop offset="55%" stop-color="#000000" stop-opacity="0" />
      <stop offset="100%" stop-color="#05070b" stop-opacity="0.42" />
    </radialGradient>
  </defs>

  <g clip-path="url(#pr-card-clip)">
    <!-- Striped Navy Wall & Baseboard & Wooden Floor -->
    <g shape-rendering="crispEdges">
      ${wallStripes}
      <rect x="0" y="372" width="${width}" height="14" fill="#4e3322" />
      <rect x="0" y="372" width="${width}" height="3" fill="#68452f" />
      <rect x="0" y="384" width="${width}" height="2" fill="#2a1a10" />
      ${floorPlanks}
    </g>

    <!-- LEFT: Window with Live Open-Meteo Weather -->
    <g shape-rendering="crispEdges">
      <!-- Outer wooden frame -->
      <rect x="36" y="56" width="208" height="184" fill="#5c3c28" />
      <rect x="42" y="62" width="196" height="172" fill="#3a2518" />
      <!-- Weather inside glass -->
      <g clip-path="url(#pr-win-clip)">
        ${renderWeatherScene(data.weatherScene)}
        <polygon points="58,76 86,76 58,108" fill="#ffffff" opacity="0.1" />
        <polygon points="154,160 182,160 154,192" fill="#ffffff" opacity="0.08" />
      </g>
      <!-- Window 2x2 mullions -->
      <rect x="137" y="70" width="6" height="156" fill="#111722" />
      <rect x="50" y="145" width="180" height="6" fill="#111722" />
      <!-- Windowsill -->
      <rect x="26" y="236" width="228" height="12" fill="#6d4831" />
      <rect x="26" y="246" width="228" height="4" fill="#3b2619" />
      <!-- Small wall shelf under window -->
      <rect x="74" y="268" width="132" height="10" fill="#5c3c28" />
      <rect x="86" y="278" width="8" height="8" fill="#3b2619" />
      <rect x="186" y="278" width="8" height="8" fill="#3b2619" />
    </g>

    <!-- LEFT FLOOR: Potted Green Plant -->
    <g shape-rendering="crispEdges">
      ${plantLeaves}
      <!-- Pot -->
      <rect x="136" y="354" width="46" height="8" fill="#b06136" />
      <rect x="140" y="362" width="38" height="40" fill="#8c4a27" />
      <rect x="140" y="362" width="8" height="40" fill="#a2572e" />
      <rect x="170" y="362" width="8" height="40" fill="#6e391c" />
      <rect x="136" y="400" width="46" height="4" fill="#23140c" opacity="0.45" />
    </g>

    <!-- TOP CENTRE: Cream Pixel Name Sign -->
    <g shape-rendering="crispEdges">
      <rect x="${signX + 36}" y="0" width="4" height="${signY}" fill="#2b3340" />
      <rect x="${signX + signW - 40}" y="0" width="4" height="${signY}" fill="#2b3340" />
      <rect x="${signX}" y="${signY}" width="${signW}" height="${signH}" fill="#171c24" />
      <rect x="${signX + 4}" y="${signY + 4}" width="${signW - 8}" height="${signH - 8}" fill="${COLORS.cream}" />
      <rect x="${signX + 4}" y="${signY + signH - 8}" width="${signW - 8}" height="4" fill="#d5cbb2" />
      ${renderPixelText({
        text: fullName,
        x: signX + signW / 2,
        y: nameY,
        pixelSize: namePx,
        fill: '#181c22',
        align: 'center',
      })}
    </g>

    <!-- RIGHT: Round Wall Clock with Animated Hands -->
    <g>
      <circle cx="718" cy="76" r="32" fill="#181f2c" stroke="#2d3748" stroke-width="3" />
      <circle cx="718" cy="76" r="25" fill="${COLORS.cream}" />
      <!-- Clock hour markers -->
      <rect x="716.5" y="54" width="3" height="5" fill="#4b5563" />
      <rect x="716.5" y="93" width="3" height="5" fill="#4b5563" />
      <rect x="696" y="74.5" width="5" height="3" fill="#4b5563" />
      <rect x="735" y="74.5" width="5" height="3" fill="#4b5563" />
      <!-- Hour hand -->
      <line x1="718" y1="76" x2="718" y2="61" stroke="#181c22" stroke-width="3" stroke-linecap="square">
        <animateTransform attributeName="transform" type="rotate" from="310 718 76" to="670 718 76" dur="720s" repeatCount="indefinite" />
      </line>
      <!-- Minute hand -->
      <line x1="718" y1="76" x2="718" y2="55" stroke="#2f74c0" stroke-width="2.2" stroke-linecap="square">
        <animateTransform attributeName="transform" type="rotate" from="50 718 76" to="410 718 76" dur="60s" repeatCount="indefinite" />
      </line>
      <circle cx="718" cy="76" r="3" fill="#181c22" />
    </g>

    <!-- RIGHT: Two Wall Shelves + Top Language Books -->
    <g shape-rendering="crispEdges">
      <!-- Upper shelf + books -->
      ${bookEls}
      <!-- Small framed/stacked pixel item on right end of upper shelf -->
      <rect x="776" y="168" width="24" height="24" fill="#2d3748" />
      <rect x="780" y="172" width="16" height="16" fill="#3fb950" />
      <rect x="784" y="176" width="8" height="8" fill="#f0e8d4" />

      <rect x="632" y="192" width="184" height="10" fill="#68452f" />
      <rect x="632" y="200" width="184" height="4" fill="#3e2719" />
      <rect x="648" y="204" width="8" height="8" fill="#2b1b11" />
      <rect x="792" y="204" width="8" height="8" fill="#2b1b11" />

      <!-- Lower shelf -->
      <rect x="632" y="286" width="184" height="10" fill="#68452f" />
      <rect x="632" y="294" width="184" height="4" fill="#3e2719" />
      <rect x="648" y="298" width="8" height="8" fill="#2b1b11" />
      <rect x="792" y="298" width="8" height="8" fill="#2b1b11" />
    </g>

    <!-- CENTRE: Warm Lamp Glow -->
    <circle cx="272" cy="248" r="145" fill="url(#pr-lamp-glow)" />

    <!-- CENTRE: Wooden Desk, Lamp, Monitor, Mug -->
    <g shape-rendering="crispEdges">
      <!-- Desk legs & frame -->
      <rect x="262" y="312" width="18" height="96" fill="#4b3121" />
      <rect x="572" y="312" width="18" height="96" fill="#4b3121" />
      <rect x="280" y="312" width="292" height="12" fill="#3d271a" />
      <!-- Desktop -->
      <rect x="244" y="296" width="364" height="16" fill="#6d4831" />
      <rect x="244" y="296" width="364" height="4" fill="#82573d" />
      <rect x="244" y="310" width="364" height="4" fill="#4b3121" />

      <!-- Desk Lamp -->
      <rect x="256" y="290" width="28" height="6" fill="#2b3340" />
      <rect x="266" y="254" width="6" height="36" fill="#4b5563" />
      <rect x="266" y="248" width="16" height="6" fill="#4b5563" />
      <rect x="272" y="238" width="22" height="14" fill="#ffd466" />
      <rect x="276" y="234" width="14" height="4" fill="#e5a93b" />

      <!-- Monitor Stand & Bezel -->
      <rect x="386" y="288" width="86" height="8" fill="#2d3646" />
      <rect x="418" y="268" width="22" height="20" fill="#232b38" />
      <rect x="312" y="126" width="234" height="142" fill="#242d3b" />
      <rect x="316" y="130" width="226" height="134" fill="#18202c" />
      <rect x="322" y="136" width="214" height="122" fill="#090f16" />
    </g>

    <!-- Monitor Scrolling Commit Feed (clipped to screen) -->
    <g clip-path="url(#pr-screen-clip)">
      <g>
        ${allMonitorLines}
        <animateTransform attributeName="transform" type="translate" from="0 0" to="0 -${listHeight}" dur="16s" repeatCount="indefinite" />
      </g>
    </g>
    <!-- Blinking terminal cursor on prompt line below scroll -->
    <text x="328" y="253" fill="#3fb950" font-family="${FONT_MONO}" font-size="9.5" font-weight="700">&gt;</text>
    <rect x="338" y="245" width="6" height="8" fill="#56d364">
      <animate attributeName="opacity" values="1;1;0;0;1" dur="1s" repeatCount="indefinite" />
    </rect>

    <!-- White Mug + Animated Steam -->
    <g shape-rendering="crispEdges">
      <rect x="536" y="274" width="22" height="22" fill="#e6edf3" />
      <rect x="558" y="279" width="6" height="12" fill="#cbd5e1" />
      <rect x="558" y="282" width="3" height="6" fill="#182236" />
      <rect x="539" y="274" width="16" height="3" fill="#6f4e37" />
      ${steam}
    </g>

    <!-- Office Chair (tucked below monitor screen) -->
    <g shape-rendering="crispEdges">
      <rect x="404" y="274" width="52" height="38" fill="#252c37" />
      <rect x="408" y="278" width="44" height="30" fill="#303947" />
      <rect x="394" y="314" width="72" height="12" fill="#1e242e" />
      <rect x="424" y="326" width="12" height="62" fill="#2b3340" />
      <rect x="398" y="388" width="64" height="8" fill="#1f2630" />
      <rect x="394" y="396" width="8" height="8" fill="#11161d" />
      <rect x="426" y="396" width="8" height="8" fill="#11161d" />
      <rect x="458" y="396" width="8" height="8" fill="#11161d" />
    </g>

    <!-- RIGHT FLOOR: Sleeping Orange Pixel Cat + Floating "z"s -->
    <g shape-rendering="crispEdges">
      <!-- Curled tail -->
      <rect x="646" y="384" width="18" height="8" fill="#d97724" />
      <rect x="640" y="376" width="10" height="8" fill="#eb9439" />
      <!-- Cat body -->
      <rect x="664" y="372" width="50" height="22" fill="#eb9439" />
      <rect x="674" y="372" width="6" height="12" fill="#bf6b1d" />
      <rect x="688" y="372" width="6" height="12" fill="#bf6b1d" />
      <rect x="702" y="372" width="6" height="12" fill="#bf6b1d" />
      <!-- Cat head & ears -->
      <rect x="706" y="362" width="26" height="24" fill="#f0a34b" />
      <rect x="708" y="354" width="6" height="8" fill="#eb9439" />
      <rect x="724" y="354" width="6" height="8" fill="#eb9439" />
      <!-- Closed sleeping eyes & nose -->
      <rect x="712" y="372" width="5" height="2" fill="#3a2110" />
      <rect x="723" y="372" width="5" height="2" fill="#3a2110" />
      <rect x="719" y="378" width="3" height="3" fill="#e06c75" />
    </g>
    ${floatingZs}

    <!-- Soft Dark Vignette -->
    <rect x="0" y="0" width="${width}" height="${height}" fill="url(#pr-vignette)" />
  </g>

  <!-- Crisp outer dark card border -->
  <rect x="1" y="1" width="${width - 2}" height="${height - 2}" rx="10" fill="none" stroke="${COLORS.border}" stroke-width="1.5" />
</svg>`;
}

function renderAboutSvg(data) {
  const width = 860;
  const height = 154;
  const [bio1, bio2] = wrapLines(data.bio, 64, 2);

  const footerParts = [];
  if (data.location) footerParts.push(data.location);
  if (data.company) footerParts.push(truncate(data.company, 28));
  footerParts.push(`${data.followers} followers`);
  footerParts.push(`${data.publicRepos} repositories`);
  const footerLine = footerParts.join(' · ');

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" role="img" aria-label="About ${escapeXml(data.name)}">
  <rect x="1" y="1" width="${width - 2}" height="${height - 2}" rx="10" fill="${COLORS.bgCard}" stroke="${COLORS.border}" stroke-width="1.5" />

  <text x="26" y="32" fill="${COLORS.green}" font-family="${FONT_MONO}" font-size="11.5" font-weight="700" letter-spacing="1.4">&gt; ABOUT</text>
  <text x="26" y="64" fill="${COLORS.textPrimary}" font-family="${FONT_MONO}" font-size="22" font-weight="700">${escapeXml(truncate(data.name, 34))}</text>
  <text x="26" y="89" fill="${COLORS.textSecondary}" font-family="${FONT_MONO}" font-size="12.5">${escapeXml(bio1)}</text>
  <text x="26" y="108" fill="${COLORS.textSecondary}" font-family="${FONT_MONO}" font-size="12.5">${escapeXml(bio2 || '')}</text>
  <text x="26" y="133" fill="${COLORS.textMuted}" font-family="${FONT_MONO}" font-size="11.5">${escapeXml(footerLine)}</text>

  <!-- Pixel-art square avatar with crisp white pixel border -->
  <g shape-rendering="crispEdges">
    <rect x="742" y="28" width="94" height="94" fill="#f0f6fc" />
    <rect x="746" y="32" width="86" height="86" fill="#0d1117" />
  </g>
  <image href="${data.avatarDataUri}" x="748" y="34" width="82" height="82" image-rendering="pixelated" preserveAspectRatio="xMidYMid slice" />
</svg>`;
}

function formatStatNumber(num, suffix = '', maxColWidth = 186) {
  const plain = `${Math.trunc(num)}${suffix}`;
  if (measurePixelTextCols(plain) * 3.5 <= maxColWidth) {
    return plain;
  }
  if (num >= 1000) {
    const kVal = `${(num / 1000).toFixed(1).replace(/\.0$/, '')}K${suffix}`;
    if (measurePixelTextCols(kVal) * 3.5 <= maxColWidth) return kVal;
  }
  return plain;
}

function renderStatsSvg(data) {
  const width = 860;
  const height = 112;
  const scopeText = STATS_SCOPE === 'all-time' ? 'all time' : 'last 12 months';
  const items = [
    { value: formatStatNumber(data.totalCommits), label: 'COMMITS' },
    { value: formatStatNumber(data.totalPRs), label: 'PULL REQS' },
    { value: formatStatNumber(data.totalStars), label: 'STARS' },
    { value: formatStatNumber(data.longestStreak, 'D'), label: 'BEST STREAK' },
  ];

  const cols = items
    .map((item, idx) => {
      const cx = 28 + idx * 208;
      const pxSize = measurePixelTextCols(item.value) * 3.5 <= 186 ? 3.5 : 2.5;
      return `
      <g>
        ${renderPixelText({ text: item.value, x: cx, y: 18, pixelSize: pxSize, fill: COLORS.textPrimary })}
        ${renderPixelText({ text: item.label, x: cx, y: 54, pixelSize: 2, fill: COLORS.textMuted })}
      </g>`;
    })
    .join('');

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" role="img" aria-label="GitHub Stats">
  <rect x="1" y="1" width="${width - 2}" height="${height - 2}" rx="10" fill="${COLORS.bgCard}" stroke="${COLORS.border}" stroke-width="1.5" />
  ${cols}
  <text x="28" y="96" fill="${COLORS.textMuted}" font-family="${FONT_MONO}" font-size="10.5">commits and pull requests: ${scopeText}</text>
</svg>`;
}

function renderProjectsHeadingSvg() {
  const width = 860;
  const height = 46;
  // Green pixel ">" chevron + pixel text "PROJECTS" + dashed trailing line
  const chevron = `
    <g shape-rendering="crispEdges" fill="${COLORS.green}">
      <rect x="4" y="13" width="3" height="3" />
      <rect x="7" y="16" width="3" height="3" />
      <rect x="10" y="19" width="3" height="3" />
      <rect x="13" y="22" width="3" height="3" />
      <rect x="10" y="25" width="3" height="3" />
      <rect x="7" y="28" width="3" height="3" />
      <rect x="4" y="31" width="3" height="3" />
    </g>`;

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" role="img" aria-label="Projects Heading">
  ${chevron}
  ${renderPixelText({ text: 'PROJECTS', x: 28, y: 13, pixelSize: 3, fill: COLORS.green })}
  <line x1="186" y1="24" x2="856" y2="24" stroke="#263140" stroke-width="2" stroke-dasharray="5 5" />
</svg>`;
}

/**
 * Procedurally generates a symmetric 8x8 "space-invader" sprite from a seeded hash
 * of the repo name so every repository has a unique, recognizable pixel avatar.
 */
function renderSpaceInvaderSprite(repoName, baseColor) {
  let seed = hashSeed(repoName);
  const nextBit = () => {
    seed = (seed ^ (seed << 13)) >>> 0;
    seed = (seed ^ (seed >>> 17)) >>> 0;
    seed = (seed ^ (seed << 5)) >>> 0;
    return (seed & 0xffff) / 0xffff;
  };

  const light = shadeHex(baseColor, 0.36);
  const dark = shadeHex(baseColor, -0.22);
  const px = 7;
  const startX = 20;
  const startY = 47;
  const rects = [];

  for (let row = 0; row < 8; row++) {
    for (let col = 0; col < 4; col++) {
      // Higher density in middle rows so the sprite forms a cohesive creature
      const edgeBias = row === 0 || row === 7 ? 0.35 : col === 0 ? 0.42 : 0.68;
      const on = nextBit() < edgeBias;
      if (!on) continue;

      const tone = row <= 1 ? light : row >= 6 ? dark : baseColor;
      const lx = startX + col * px;
      const rx = startX + (7 - col) * px;
      const py = startY + row * px;

      rects.push(`<rect x="${lx}" y="${py}" width="${px}" height="${px}" fill="${tone}" />`);
      rects.push(`<rect x="${rx}" y="${py}" width="${px}" height="${px}" fill="${tone}" />`);
    }
  }

  // Add bright pixel eyes on row 2 for personality
  rects.push(`<rect x="${startX + 2 * px}" y="${startY + 2 * px}" width="${px}" height="${px}" fill="#f0f6fc" />`);
  rects.push(`<rect x="${startX + 5 * px}" y="${startY + 2 * px}" width="${px}" height="${px}" fill="#f0f6fc" />`);

  return rects.join('');
}

function renderProjectCardSvg(repo, index) {
  const width = 420;
  const height = 152;
  const lines = wrapLines(repo.description, 36, 3);
  const tileBg = shadeHex(repo.languageColor, -0.72);
  const tileBorder = shadeHex(repo.languageColor, -0.35);
  const spriteRects = renderSpaceInvaderSprite(repo.name, repo.languageColor);
  const bobBegin = `-${(index * 0.45).toFixed(2)}s`;

  const descMarkup = lines
    .map(
      (line, i) =>
        `<text x="114" y="${62 + i * 17}" fill="${COLORS.textMuted}" font-family="${FONT_MONO}" font-size="11.5">${escapeXml(line)}</text>`
    )
    .join('');

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" role="img" aria-label="Project ${escapeXml(repo.name)}">
  <!-- Card background with subtle breathing border -->
  <rect x="1" y="1" width="${width - 2}" height="${height - 2}" rx="10" fill="${COLORS.bgCard}" stroke="${COLORS.borderBright}" stroke-width="1.5">
    <animate attributeName="stroke-opacity" values="0.55;1;0.55" dur="3.6s" begin="${bobBegin}" repeatCount="indefinite" />
  </rect>

  <!-- Left: 64x64-style procedural pixel sprite on tinted tile -->
  <rect x="14" y="40" width="76" height="76" rx="8" fill="${tileBg}" stroke="${tileBorder}" stroke-width="1.5" />
  <g shape-rendering="crispEdges">
    ${spriteRects}
    <animateTransform attributeName="transform" type="translate" values="0 0;0 -1.5;0 0" dur="2.2s" begin="${bobBegin}" repeatCount="indefinite" />
  </g>

  <!-- Right: Repo Name, 3-line Description, Footer -->
  <text x="114" y="38" fill="${COLORS.textPrimary}" font-family="${FONT_MONO}" font-size="14" font-weight="700">${escapeXml(truncate(repo.name, 28))}</text>
  ${descMarkup}

  <!-- Bottom Left: Green Star Count -->
  <text x="114" y="132" fill="${COLORS.green}" font-family="${FONT_MONO}" font-size="12" font-weight="700">★ ${repo.stars}</text>

  <!-- Bottom Right: Language Dot + Name -->
  <circle cx="322" cy="128" r="4.5" fill="${escapeXml(repo.languageColor)}" />
  <text x="402" y="132" text-anchor="end" fill="${COLORS.textMuted}" font-family="${FONT_MONO}" font-size="11.5">${escapeXml(truncate(repo.language, 12))}</text>
</svg>`;
}

const STEP_SECONDS = 0.12;
const STEP_MS = Math.round(STEP_SECONDS * 1000);
const END_PAUSE_SECONDS = 2.0;
const END_PAUSE_STEPS = Math.round((END_PAUSE_SECONDS * 1000) / STEP_MS);

/**
 * Builds a deterministic Hamiltonian cycle over a (cols x rows) grid when cols is even.
 * Row 0 returns from col cols-1 back to col 0; col 0 descends from (0,0) to (0,rows-1);
 * cols 1..cols-1 zig-zag across rows 1..rows-1.
 */
function buildHamiltonianCycle(cols, rows) {
  if (cols % 2 !== 0 || cols < 2 || rows < 2) {
    throw new Error(`Hamiltonian cycle requires even cols >= 2 and rows >= 2 (got ${cols}x${rows})`);
  }

  const cycle = [];
  const cycleIndex = Array.from({ length: cols }, () => new Int32Array(rows).fill(-1));
  const pushCell = (c, r) => {
    cycleIndex[c][r] = cycle.length;
    cycle.push([c, r]);
  };

  for (let r = 0; r < rows; r++) {
    pushCell(0, r);
  }
  for (let c = 1; c < cols; c++) {
    if (c % 2 === 1) {
      for (let r = rows - 1; r >= 1; r--) pushCell(c, r);
    } else {
      for (let r = 1; r < rows; r++) pushCell(c, r);
    }
  }
  for (let c = cols - 1; c >= 1; c--) {
    pushCell(c, 0);
  }

  if (cycle.length !== cols * rows) {
    throw new Error(`Hamiltonian cycle length mismatch: ${cycle.length} !== ${cols * rows}`);
  }
  for (let i = 0; i < cycle.length; i++) {
    const [c1, r1] = cycle[i];
    const [c2, r2] = cycle[(i + 1) % cycle.length];
    if (Math.abs(c1 - c2) + Math.abs(r1 - r2) !== 1) {
      throw new Error(`Broken Hamiltonian cycle edge at ${i}: (${c1},${r1}) -> (${c2},${r2})`);
    }
  }

  return { cycle, cycleIndex };
}

/**
 * Finds shortest orthogonal path inside [0..cols-1] x [0..rows-1] from head to target
 * (or any free cell on col === cols - 1 when target.anyExitCol is true),
 * treating all occupied snake cells (including tail) as blocked.
 * Optional monotoneCycleConstraint restricts visited cells to strictly increasing
 * cycle offsets (0 < rel(next) <= maxRel) relative to head's cycle index.
 */
function findBfsGridPath({
  cols,
  rows,
  snake,
  initDir,
  target,
  extraBlocked = new Set(),
  monotoneCycle = null,
}) {
  // Priority order: 0=Right, 1=Down, 2=Up, 3=Left
  const DIRS = [
    [1, 0],
    [0, 1],
    [0, -1],
    [-1, 0],
  ];

  const blocked = new Set(extraBlocked);
  for (const [sc, sr] of snake) {
    if (sc >= 0 && sc < cols && sr >= 0 && sr < rows) {
      blocked.add(`${sc},${sr}`);
    }
  }

  const [headC, headR] = snake[0];
  const isGoal = (c, r) =>
    target.anyExitCol ? c === cols - 1 : c === target.col && r === target.row;

  if (headC >= 0 && headC < cols && isGoal(headC, headR)) {
    return [];
  }

  const totalStates = cols * rows * 4;
  const bestCost = new Float64Array(totalStates).fill(Infinity);
  const parentState = new Int32Array(totalStates).fill(-1);
  const stateCol = new Int16Array(totalStates);
  const stateRow = new Int16Array(totalStates);
  const stateDir = new Int8Array(totalStates);

  const stateId = (c, r, d) => (c * rows + r) * 4 + d;
  const queue = [];

  const canStepMonotone = (fromC, fromR, toC, toR) => {
    if (!monotoneCycle) return true;
    const { cycleIndex, headIdx, maxRel, N } = monotoneCycle;
    const fromRel = fromC >= 0 && fromC < cols ? (cycleIndex[fromC][fromR] - headIdx + N) % N : 0;
    const toRel = (cycleIndex[toC][toR] - headIdx + N) % N;
    return toRel > fromRel && toRel <= maxRel;
  };

  for (let d = 0; d < 4; d++) {
    const nc = headC + DIRS[d][0];
    const nr = headR + DIRS[d][1];
    if (nc < 0 || nc >= cols || nr < 0 || nr >= rows) continue;
    if (headC < 0 && nc !== 0) continue;
    if (blocked.has(`${nc},${nr}`)) continue;
    if (!canStepMonotone(headC, headR, nc, nr)) continue;

    const turns = d === initDir ? 0 : 1;
    const cost = 1 * 1e6 + turns * 100 + d;
    const id = stateId(nc, nr, d);
    if (cost < bestCost[id]) {
      bestCost[id] = cost;
      parentState[id] = -1;
      stateCol[id] = nc;
      stateRow[id] = nr;
      stateDir[id] = d;
      queue.push({ id, cost });
    }
  }

  let goalId = -1;
  let goalCost = Infinity;

  while (queue.length > 0) {
    let minIdx = 0;
    for (let i = 1; i < queue.length; i++) {
      if (queue[i].cost < queue[minIdx].cost) minIdx = i;
    }
    const cur = queue[minIdx];
    queue[minIdx] = queue[queue.length - 1];
    queue.pop();

    if (cur.cost > bestCost[cur.id]) continue;
    if (cur.cost >= goalCost) break;

    const c = stateCol[cur.id];
    const r = stateRow[cur.id];
    const d = stateDir[cur.id];
    const dist = Math.floor(cur.cost / 1e6);
    const turns = Math.floor((cur.cost % 1e6) / 100);

    if (isGoal(c, r)) {
      goalId = cur.id;
      goalCost = cur.cost;
      break;
    }

    for (let nd = 0; nd < 4; nd++) {
      const nc = c + DIRS[nd][0];
      const nr = r + DIRS[nd][1];
      if (nc < 0 || nc >= cols || nr < 0 || nr >= rows) continue;
      if (blocked.has(`${nc},${nr}`)) continue;
      if (!canStepMonotone(c, r, nc, nr)) continue;

      const nTurns = turns + (nd === d ? 0 : 1);
      const nCost = (dist + 1) * 1e6 + nTurns * 100 + nd;
      const nid = stateId(nc, nr, nd);
      if (nCost < bestCost[nid]) {
        bestCost[nid] = nCost;
        parentState[nid] = cur.id;
        stateCol[nid] = nc;
        stateRow[nid] = nr;
        stateDir[nid] = nd;
        queue.push({ id: nid, cost: nCost });
      }
    }
  }

  if (goalId === -1) return null;

  const path = [];
  let trace = goalId;
  while (trace !== -1) {
    path.push([stateCol[trace], stateRow[trace]]);
    trace = parentState[trace];
  }
  path.reverse();
  return path;
}

/**
 * Runs a single authoritative simulation of the snake game using a Hamiltonian cycle
 * with cycle-safe shortcuts toward lowest-count targets, eating any lit cell immediately
 * on entry. Returns the complete step-by-step timeline.
 */
function simulateSnakeTimeline({ cols, rows, foods }) {
  const N = cols * rows;
  const { cycle, cycleIndex } = buildHamiltonianCycle(cols, rows);
  const DIRS = [
    [1, 0],
    [0, 1],
    [0, -1],
    [-1, 0],
  ];

  const directionFrom = (from, to) => {
    const dc = to[0] - from[0];
    const dr = to[1] - from[1];
    if (dc === 1 && dr === 0) return 0;
    if (dc === 0 && dr === 1) return 1;
    if (dc === 0 && dr === -1) return 2;
    return 3;
  };

  const uneatenMap = new Map();
  for (const f of foods) {
    uneatenMap.set(`${f.col},${f.row}`, f);
  }

  const startRow = foods.length ? foods[0].row : 3;
  let snake = [
    [-3, startRow],
    [-4, startRow],
    [-5, startRow],
  ];
  let curDir = 0;

  const timeline = [
    {
      step: 0,
      headX: -3,
      headY: startRow,
      bodyCells: [
        [-4, startRow],
        [-5, startRow],
      ],
      eatenCell: null,
      length: 3,
    },
  ];

  const advanceToCell = (nc, nr, currentTarget) => {
    const prevHead = snake[0];
    const key = `${nc},${nr}`;
    let eatenCell = null;

    if (uneatenMap.has(key)) {
      const food = uneatenMap.get(key);
      uneatenMap.delete(key);
      const role =
        currentTarget && currentTarget.col === nc && currentTarget.row === nr
          ? 'target'
          : 'en route';
      snake = [[nc, nr], ...snake];
      eatenCell = {
        col: food.col,
        row: food.row,
        count: food.count,
        date: food.date,
        lvl: food.lvl,
        role,
      };
    } else {
      snake = [[nc, nr], ...snake.slice(0, -1)];
    }

    curDir = directionFrom(prevHead, [nc, nr]);
    timeline.push({
      step: timeline.length,
      headX: nc,
      headY: nr,
      bodyCells: snake.slice(1).map(([c, r]) => [c, r]),
      eatenCell,
      length: snake.length,
    });
  };

  // Initial off-grid entry steps (-2, startRow) and (-1, startRow)
  advanceToCell(-2, startRow, null);
  advanceToCell(-1, startRow, null);

  // Enter the grid at (0, startRow)
  const firstTarget = foods.length ? foods[0] : null;
  advanceToCell(0, startRow, firstTarget);

  const getTailOnGridIndex = (snakeArr) => {
    for (let i = snakeArr.length - 1; i >= 0; i--) {
      const [sc, sr] = snakeArr[i];
      if (sc >= 0 && sc < cols && sr >= 0 && sr < rows) {
        return cycleIndex[sc][sr];
      }
    }
    return -1;
  };

  const isCycleSafeStep = (snakeArr, foodMap, nc, nr, targetDist, distToTail) => {
    if (nc < 0 || nc >= cols || nr < 0 || nr >= rows) return { ok: false };
    for (const [sc, sr] of snakeArr) {
      if (sc === nc && sr === nr) return { ok: false };
    }

    const [hc, hr] = snakeArr[0];
    const hIdx = cycleIndex[hc][hr];
    const nIdx = cycleIndex[nc][nr];
    const delta = (nIdx - hIdx + N) % N;
    if (delta === 0) return { ok: false };

    // Following the Hamiltonian cycle (delta === 1) is unconditionally safe
    if (delta === 1) {
      return { ok: true, delta };
    }

    // Shortcuts must never overtake the tail and must not overshoot a reachable target
    if (delta >= distToTail) return { ok: false };
    if (targetDist < distToTail && delta > targetDist) return { ok: false };

    const key = `${nc},${nr}`;
    const willEat = foodMap.has(key);
    const nextSnake = willEat ? [[nc, nr], ...snakeArr] : [[nc, nr], ...snakeArr.slice(0, -1)];
    const newTailIdx = getTailOnGridIndex(nextSnake);
    const newGap = (newTailIdx - nIdx + N) % N;
    let offGridCount = 0;
    for (let i = nextSnake.length - 1; i >= 0; i--) {
      if (nextSnake[i][0] < 0) offGridCount++;
      else break;
    }
    if (newGap < 2 + offGridCount) return { ok: false };

    // Count uneaten foods strictly in (nIdx .. newTailIdx) along the cycle
    let foodsInGap = 0;
    for (const [fKey, fObj] of foodMap.entries()) {
      if (willEat && fKey === key) continue;
      const fIdx = cycleIndex[fObj.col][fObj.row];
      const rel = (fIdx - nIdx + N) % N;
      if (rel > 0 && rel < newGap) foodsInGap++;
    }

    return { ok: newGap >= foodsInGap + 2 + offGridCount, delta };
  };

  const isPathSafe = (path) => {
    let simSnake = snake.map((p) => [p[0], p[1]]);
    const simFood = new Map(uneatenMap);
    for (const [nc, nr] of path) {
      const hIdx = cycleIndex[simSnake[0][0]][simSnake[0][1]];
      const tailIdx = getTailOnGridIndex(simSnake);
      const distToTail = tailIdx === hIdx ? N : (tailIdx - hIdx + N) % N;
      const check = isCycleSafeStep(simSnake, simFood, nc, nr, distToTail, distToTail);
      if (!check.ok) return false;
      const key = `${nc},${nr}`;
      if (simFood.has(key)) {
        simFood.delete(key);
        simSnake = [[nc, nr], ...simSnake];
      } else {
        simSnake = [[nc, nr], ...simSnake.slice(0, -1)];
      }
    }
    return true;
  };

  // Play until EVERY active day has been eaten
  let foodIdxHint = 0;
  const maxFoodSteps = N * (foods.length + 2) + 500;
  let foodLoopGuard = 0;

  while (uneatenMap.size > 0) {
    foodLoopGuard++;
    if (foodLoopGuard > maxFoodSteps) {
      throw new Error(`Snake planner exceeded step guard (${maxFoodSteps}) with ${uneatenMap.size} uneaten`);
    }

    while (
      foodIdxHint < foods.length &&
      !uneatenMap.has(`${foods[foodIdxHint].col},${foods[foodIdxHint].row}`)
    ) {
      foodIdxHint++;
    }
    const currentTarget = foods[foodIdxHint];

    const [hc, hr] = snake[0];
    const hIdx = cycleIndex[hc][hr];
    const tailIdx = getTailOnGridIndex(snake);
    const distToTail = tailIdx === hIdx ? N : (tailIdx - hIdx + N) % N;
    const tIdx = cycleIndex[currentTarget.col][currentTarget.row];
    const targetDist = (tIdx - hIdx + N) % N;

    let chosenStep = null;

    // Try a monotone cycle-respecting BFS shortcut path directly to the lowest-count target
    if (targetDist < distToTail) {
      const bfsPath = findBfsGridPath({
        cols,
        rows,
        snake,
        initDir: curDir,
        target: { col: currentTarget.col, row: currentTarget.row },
        monotoneCycle: {
          cycleIndex,
          headIdx: hIdx,
          maxRel: targetDist,
          N,
        },
      });
      if (bfsPath && bfsPath.length > 0 && isPathSafe(bfsPath)) {
        chosenStep = bfsPath[0];
      }
    }

    // Fallback: pick the best cycle-safe neighbor (largest safe shortcut, or cycle step delta=1)
    if (!chosenStep) {
      let bestScore = -Infinity;
      for (let d = 0; d < 4; d++) {
        const nc = hc + DIRS[d][0];
        const nr = hr + DIRS[d][1];
        const check = isCycleSafeStep(snake, uneatenMap, nc, nr, targetDist, distToTail);
        if (!check.ok) continue;

        const manhattan = Math.abs(nc - currentTarget.col) + Math.abs(nr - currentTarget.row);
        const straightBonus = d === curDir ? 1 : 0;
        const score = check.delta * 10000 - manhattan * 10 + straightBonus;
        if (score > bestScore) {
          bestScore = score;
          chosenStep = [nc, nr];
        }
      }
    }

    // Ultimate guarantee: step along the Hamiltonian cycle
    if (!chosenStep) {
      chosenStep = cycle[(hIdx + 1) % N];
    }

    advanceToCell(chosenStep[0], chosenStep[1], currentTarget);
  }

  // Exit safely to column cols - 1 without hitting the body, then slide out past the right edge
  let exitGuard = 0;
  while (snake[0][0] < cols - 1 && exitGuard < N * 2) {
    exitGuard++;
    const exitPath = findBfsGridPath({
      cols,
      rows,
      snake,
      initDir: curDir,
      target: { anyExitCol: true },
    });
    if (exitPath && exitPath.length > 0) {
      for (const [nc, nr] of exitPath) {
        advanceToCell(nc, nr, null);
      }
      break;
    }
    const hIdx = cycleIndex[snake[0][0]][snake[0][1]];
    const [nc, nr] = cycle[(hIdx + 1) % N];
    advanceToCell(nc, nr, null);
  }

  // Advance straight right outside the grid until the entire grown snake clears col 51
  const maxLen = snake.length;
  const exitEndCol = cols + maxLen + 1;
  while (snake[0][0] < exitEndCol) {
    advanceToCell(snake[0][0] + 1, snake[0][1], null);
  }

  const movementSteps = timeline.length - 1;
  for (let i = 0; i < END_PAUSE_STEPS; i++) {
    const last = timeline[timeline.length - 1];
    timeline.push({
      step: timeline.length,
      headX: last.headX,
      headY: last.headY,
      bodyCells: last.bodyCells.map(([c, r]) => [c, r]),
      eatenCell: null,
      length: last.length,
      hold: true,
    });
  }

  return { timeline, movementSteps };
}

/**
 * Verifies the simulated timeline and the rendered SVG markup against all game invariants.
 * Throws if any invariant fails so the build exits non-zero without overwriting activity.svg.
 */
function verifyTimelineAndSvg({
  timeline,
  movementSteps,
  svg,
  cols,
  rows,
  gridCounts,
  stepMs,
  durationMs,
  emptyColor,
}) {
  const remainingFood = new Set();
  for (let c = 0; c < cols; c++) {
    for (let r = 0; r < rows; r++) {
      if (gridCounts[c][r] > 0) remainingFood.add(`${c},${r}`);
    }
  }
  const activeDays = remainingFood.size;
  const eatenCounts = new Map();
  let eatenSoFar = 0;

  for (let i = 0; i < timeline.length; i++) {
    const entry = timeline[i];
    if (entry.step !== i) {
      throw new Error(`Timeline step index mismatch at ${i}: got ${entry.step}`);
    }
    if (i > 0) {
      const prev = timeline[i - 1];
      const manhattan = Math.abs(entry.headX - prev.headX) + Math.abs(entry.headY - prev.headY);
      if (entry.hold ? manhattan !== 0 : manhattan !== 1) {
        throw new Error(
          `SELF-COLLISION / non-orthogonal jump at step ${i}: (${prev.headX},${prev.headY}) -> (${entry.headX},${entry.headY})`
        );
      }
    }

    const headKey = `${entry.headX},${entry.headY}`;
    if (remainingFood.has(headKey)) {
      if (!entry.eatenCell || entry.eatenCell.col !== entry.headX || entry.eatenCell.row !== entry.headY) {
        throw new Error(`PASS-OVER WITHOUT EATING at step ${i} (${headKey})`);
      }
      remainingFood.delete(headKey);
      eatenCounts.set(headKey, (eatenCounts.get(headKey) || 0) + 1);
      eatenSoFar++;
    } else if (entry.eatenCell !== null) {
      throw new Error(
        `Invalid eatenCell at step ${i} (${headKey}): cell has no uneaten food`
      );
    }

    // Check (b): No self-collision and exact length invariant at every step
    if (entry.length !== 3 + eatenSoFar) {
      throw new Error(
        `Length invariant failed at step ${i}: length=${entry.length}, expected=${3 + eatenSoFar}`
      );
    }
    if (entry.bodyCells.length !== entry.length - 1) {
      throw new Error(
        `bodyCells count mismatch at step ${i}: ${entry.bodyCells.length} !== ${entry.length - 1}`
      );
    }
    const bodySet = new Set();
    for (const [bc, br] of entry.bodyCells) {
      const bKey = `${bc},${br}`;
      if (bodySet.has(bKey)) {
        throw new Error(`SELF-COLLISION (duplicate body cell) at step ${i}: (${bKey})`);
      }
      bodySet.add(bKey);
    }
    if (bodySet.has(headKey)) {
      throw new Error(`SELF-COLLISION (head inside body) at step ${i}: (${headKey})`);
    }
    if (i > 0) {
      const prev = timeline[i - 1];
      const expectedBody = entry.hold
        ? prev.bodyCells
        : entry.eatenCell
          ? [[prev.headX, prev.headY], ...prev.bodyCells]
          : [[prev.headX, prev.headY], ...prev.bodyCells.slice(0, -1)];
      for (let k = 0; k < expectedBody.length; k++) {
        if (
          entry.bodyCells[k][0] !== expectedBody[k][0] ||
          entry.bodyCells[k][1] !== expectedBody[k][1]
        ) {
          throw new Error(`Body continuity desync at step ${i}, segment ${k}`);
        }
      }
    }
  }

  if (remainingFood.size !== 0 || eatenCounts.size !== activeDays) {
    throw new Error(
      `UNEATEN CELLS: ${remainingFood.size} remaining (eaten ${eatenCounts.size} / ${activeDays})`
    );
  }
  for (const [k, cnt] of eatenCounts.entries()) {
    if (cnt !== 1) {
      throw new Error(`Food cell ${k} eaten ${cnt} times (expected 1)`);
    }
  }

  const pathMatch = svg.match(/<path id="snakePath" d="([^"]+)"\/>/);
  if (!pathMatch) {
    throw new Error('SVG verification failed: missing #snakePath');
  }
  const dStr = pathMatch[1];
  const mStart = dStr.match(/^M(-?\d+),(-?\d+)/);
  if (!mStart) {
    throw new Error(`SVG verification failed: malformed #snakePath start (${dStr.slice(0, 40)})`);
  }
  let curX = Number(mStart[1]);
  let curY = Number(mStart[2]);
  const parsedPathCells = [[curX, curY]];
  const cmdRe = /([hv])(-?\d+)/g;
  let restIdx = mStart[0].length;
  let cmdMatch;
  while ((cmdMatch = cmdRe.exec(dStr)) !== null) {
    if (cmdMatch.index !== restIdx) {
      throw new Error(`SVG verification failed: unexpected token in #snakePath at ${restIdx}`);
    }
    restIdx = cmdMatch.index + cmdMatch[0].length;
    const op = cmdMatch[1];
    const delta = Number(cmdMatch[2]);
    const stepsCount = Math.abs(delta);
    if (stepsCount === 0) throw new Error('SVG verification failed: zero-length move in #snakePath');
    const sign = delta > 0 ? 1 : -1;
    for (let s = 0; s < stepsCount; s++) {
      if (op === 'h') curX += sign;
      else curY += sign;
      parsedPathCells.push([curX, curY]);
    }
  }
  if (restIdx !== dStr.length) {
    throw new Error('SVG verification failed: trailing characters in #snakePath');
  }

  const totalSteps = timeline.length - 1;
  const prefixSteps = timeline[timeline.length - 1].length - 1;
  const expectedPath = [];
  for (let k = prefixSteps; k > 0; k--) {
    expectedPath.push([timeline[0].headX - k, timeline[0].headY]);
  }
  for (let s = 0; s <= movementSteps; s++) {
    expectedPath.push([timeline[s].headX, timeline[s].headY]);
  }
  if (
    parsedPathCells.length !== expectedPath.length ||
    parsedPathCells.some(([x, y], i) => x !== expectedPath[i][0] || y !== expectedPath[i][1])
  ) {
    throw new Error('SVG verification failed: #snakePath does not match the timeline');
  }

  const keyTime = (s) => (s / totalSteps).toFixed(6);
  const firstArrivalStep = new Map();
  for (let s = 0; s < movementSteps; s++) {
    const key = `${timeline[s].headX},${timeline[s].headY}`;
    if (!firstArrivalStep.has(key)) firstArrivalStep.set(key, s);
  }

  const motionMatch = svg.match(
    /<rect id="snake-head"[^>]*><animateMotion dur="(\d+)ms" begin="0ms" repeatCount="indefinite" calcMode="discrete" keyTimes="([^"]+)" keyPoints="([^"]+)"><mpath href="#snakePath"\/><\/animateMotion><\/rect>/
  );
  if (!motionMatch) {
    throw new Error('SVG verification failed: missing head <animateMotion>');
  }
  if (Number(motionMatch[1]) !== durationMs) {
    throw new Error(`SVG verification failed: head dur ${motionMatch[1]}ms !== ${durationMs}ms`);
  }
  const expectedKeyTimes = Array.from({ length: totalSteps + 1 }, (_, s) => keyTime(s)).join(';');
  if (motionMatch[2] !== expectedKeyTimes) {
    throw new Error('SVG verification failed: head keyTimes do not match the integer step clock');
  }
  const motionTags = [...svg.matchAll(/<animateMotion\b([^>]*)>/g)];
  if (motionTags.length !== timeline[timeline.length - 1].length) {
    throw new Error('SVG verification failed: body motion segment count does not match maximum length');
  }
  for (const [, attrs] of motionTags) {
    const keyTimesAttr = attrs.match(/\bkeyTimes="([^"]+)"/)?.[1];
    const keyPointsAttr = attrs.match(/\bkeyPoints="([^"]+)"/)?.[1];
    if (
      !attrs.includes(`dur="${durationMs}ms"`) ||
      !attrs.includes('begin="0ms"') ||
      !attrs.includes('repeatCount="indefinite"') ||
      !attrs.includes('calcMode="discrete"') ||
      keyTimesAttr !== expectedKeyTimes ||
      !keyPointsAttr ||
      keyPointsAttr.split(';').length !== totalSteps + 1
    ) {
      throw new Error('SVG verification failed: a snake segment is not on the shared step clock');
    }
  }
  const animationTags = [...svg.matchAll(/<(?:animate|animateMotion)\b([^>]*)>/g)];
  for (const [, attrs] of animationTags) {
    const times = attrs.match(/\bkeyTimes="([^"]+)"/)?.[1];
    if (
      !attrs.includes(`dur="${durationMs}ms"`) ||
      !attrs.includes('begin="0ms"') ||
      !attrs.includes('repeatCount="indefinite"') ||
      !attrs.includes('calcMode="discrete"') ||
      !times ||
      times.split(';').some((time) => !/^\d+\.\d{6}$/.test(time))
    ) {
      throw new Error('SVG verification failed: an animation is not on the integer step clock');
    }
  }

  const playfieldMatch = svg.match(
    /<g clip-path="url\(#act-playfield\)"[^>]*>([\s\S]*?)<\/g>\s*<text/
  );
  if (!playfieldMatch) {
    throw new Error('SVG verification failed: missing #act-playfield group');
  }
  const playfieldBody = playfieldMatch[1];
  const cellRectRe =
    /<rect data-col="(\d+)" data-row="(\d+)" data-count="(\d+)"[^>]* fill="(#[0-9a-f]+)"(?:\/>|>(.*?)<\/rect>)/g;
  let cellCount = 0;
  let animatedFoodCount = 0;
  let rectMatch;
  while ((rectMatch = cellRectRe.exec(playfieldBody)) !== null) {
    const c = Number(rectMatch[1]);
    const r = Number(rectMatch[2]);
    cellCount++;
    const count = Number(rectMatch[3]);
    if (count !== gridCounts[c][r]) {
      throw new Error(`SVG verification failed: cell (${c},${r}) count does not match source data`);
    }
    const inner = rectMatch[5] || '';
    if (count > 0) {
      const animMatch = inner.match(
        /<animate attributeName="fill" calcMode="discrete" dur="(\d+)ms" begin="0ms" repeatCount="indefinite" values="(#[0-9a-f]+);(#[0-9a-f]+)" keyTimes="([^"]+)"\/>/
      );
      if (!animMatch) {
        throw new Error(`SVG verification failed: lit cell (${c},${r}) has no fill <animate>`);
      }
      if (
        Number(animMatch[1]) !== durationMs ||
        animMatch[2] !== rectMatch[4] ||
        animMatch[3] !== emptyColor
      ) {
        throw new Error(`SVG verification failed: cell (${c},${r}) has incorrect duration or empty fill`);
      }
      const arrivalStep = firstArrivalStep.get(`${c},${r}`);
      if (arrivalStep === undefined) {
        throw new Error(`SVG verification failed: food cell (${c},${r}) never visited by #snakePath`);
      }
      const expectedTimes = `0.000000;${keyTime(arrivalStep)}`;
      if (animMatch[4] !== expectedTimes) {
        throw new Error(
          `SVG verification failed: cell (${c},${r}) keyTimes=${animMatch[4]} !== ${expectedTimes}`
        );
      }
      animatedFoodCount++;
    } else if (inner.includes('<animate')) {
      throw new Error(`SVG verification failed: empty cell (${c},${r}) has unexpected <animate>`);
    }
  }
  if (cellCount !== cols * rows || animatedFoodCount !== activeDays) {
    throw new Error(
      `SVG verification failed: cellCount=${cellCount} (expected ${cols * rows}), animatedFoodCount=${animatedFoodCount} (expected ${activeDays})`
    );
  }

  const eatenEvents = timeline.filter((e) => e.eatenCell !== null);
  console.log('self-collision check: PASSED');
  console.log('EAT TIMES MATCH PATH: PASSED');
  console.log(`active days: ${activeDays}`);
  console.log(`eaten cells: ${eatenCounts.size}`);
  console.log(`N steps: ${totalSteps}`);
  console.log(`STEP_MS: ${stepMs}`);
  console.log(`D_MS: ${durationMs}`);
  console.log('UNEATEN: 0');
  console.log('PASS-OVER WITHOUT EATING: 0');
}

function renderActivitySvg(data) {
  const width = 860;
  const height = 230;
  const cols = 52;
  const rows = 7;
  const cell = 10;
  const gap = 2;
  const step = cell + gap; // 12px
  const gridX = 28;
  const gridY = 62;

  // Normalize to exactly 52 columns x 7 rows (Sun=0..Sat=6)
  const rawWeeks = (data.calendarWeeks || []).slice(-cols);
  const paddedWeeks = [...rawWeeks];
  while (paddedWeeks.length < cols) {
    paddedWeeks.unshift({ contributionDays: [] });
  }

  const gridCounts = Array.from({ length: cols }, () => new Array(rows).fill(0));
  const gridDates = Array.from({ length: cols }, (_, c) =>
    Array.from({ length: rows }, (__, r) => `w${String(c).padStart(2, '0')}d${r}`)
  );

  for (let c = 0; c < cols; c++) {
    const days = paddedWeeks[c]?.contributionDays || [];
    days.forEach((day, idx) => {
      const r = typeof day.weekday === 'number' ? day.weekday : idx;
      if (r >= 0 && r < rows) {
        gridCounts[c][r] = day.contributionCount || 0;
        if (day.date) gridDates[c][r] = day.date;
      }
    });
  }

  // Compute quartile thresholds over non-zero counts for levels 1..4
  const nonZero = gridCounts.flat().filter((c) => c > 0).sort((a, b) => a - b);
  const n = nonZero.length;
  const q1 = n ? nonZero[Math.floor(0.25 * (n - 1))] : 0;
  const q2 = n ? nonZero[Math.floor(0.5 * (n - 1))] : 0;
  const q3 = n ? nonZero[Math.floor(0.75 * (n - 1))] : 0;
  const uniformNonZero = n > 0 && nonZero[0] === nonZero[n - 1];

  const levelFor = (count) => {
    if (count <= 0) return 0;
    if (uniformNonZero) return 3;
    if (count <= q1) return 1;
    if (count <= q2) return 2;
    if (count <= q3) return 3;
    return 4;
  };

  const levelColors = ['#161b22', '#0e4429', '#006d32', '#26a641', '#39d353'];

  // Collect all food cells and sort by count ASCENDING, tie-breaking by oldest date first
  const foods = [];
  for (let c = 0; c < cols; c++) {
    for (let r = 0; r < rows; r++) {
      const count = gridCounts[c][r];
      if (count > 0) {
        foods.push({
          col: c,
          row: r,
          count,
          date: gridDates[c][r],
          lvl: levelFor(count),
        });
      }
    }
  }
  foods.sort((a, b) => {
    if (a.count !== b.count) return a.count - b.count;
    const dCmp = a.date.localeCompare(b.date);
    if (dCmp !== 0) return dCmp;
    return a.col - b.col || a.row - b.row;
  });

  // Single authoritative simulation -> timeline
  const { timeline, movementSteps } = simulateSnakeTimeline({ cols, rows, foods });

  const totalSteps = timeline.length - 1;
  const durationMs = totalSteps * STEP_MS;
  const maxLen = Math.max(...timeline.map((entry) => entry.length));
  const prefixSteps = maxLen - 1;
  const keyTime = (stepIndex) => (stepIndex / totalSteps).toFixed(6);
  const coord = (value) => Number(value.toFixed(6)).toString();
  const pathPoint = (stepIndex) =>
    Number(
      (
        (prefixSteps + Math.max(-prefixSteps, Math.min(stepIndex, movementSteps))) /
        (prefixSteps + movementSteps)
      ).toFixed(6)
    ).toString();
  const keyTimes = Array.from({ length: totalSteps + 1 }, (_, s) => keyTime(s)).join(';');
  const pathPointsFor = (segment) =>
    Array.from({ length: totalSteps + 1 }, (_, s) => {
      if (segment === 0) return pathPoint(s);
      const sourceStep = Math.max(-prefixSteps, Math.min(s - segment, movementSteps - segment));
      return pathPoint(sourceStep);
    }).join(';');

  // The shared path uses integer cell indices; the playfield group scales it to pixels.
  const pathCells = [];
  for (let k = prefixSteps; k > 0; k--) {
    pathCells.push([timeline[0].headX - k, timeline[0].headY]);
  }
  for (let s = 0; s <= movementSteps; s++) {
    pathCells.push([timeline[s].headX, timeline[s].headY]);
  }
  const pathParts = [`M${pathCells[0][0]},${pathCells[0][1]}`];
  let idxP = 1;
  while (idxP < pathCells.length) {
    const dc = pathCells[idxP][0] - pathCells[idxP - 1][0];
    const dr = pathCells[idxP][1] - pathCells[idxP - 1][1];
    let run = 1;
    while (
      idxP + run < pathCells.length &&
      pathCells[idxP + run][0] - pathCells[idxP + run - 1][0] === dc &&
      pathCells[idxP + run][1] - pathCells[idxP + run - 1][1] === dr
    ) {
      run++;
    }
    if (dc !== 0) pathParts.push(`h${dc * run}`);
    else pathParts.push(`v${dr * run}`);
    idxP += run;
  }
  const pathStr = pathParts.join('');

  // Map eaten food cells & meal order strictly from timeline
  const eatStepMap = new Map();
  for (const entry of timeline) {
    if (entry.eatenCell) {
      eatStepMap.set(`${entry.eatenCell.col},${entry.eatenCell.row}`, entry.step);
    }
  }

  // Render 52x7 grid cells first (snake renders on top).
  const cellMarkup = [];
  for (let c = 0; c < cols; c++) {
    for (let r = 0; r < rows; r++) {
      const count = gridCounts[c][r];
      const lvl = levelFor(count);
      const x = coord(c - cell / (2 * step));
      const y = coord(r - cell / (2 * step));
      const attrs = `data-col="${c}" data-row="${r}" data-count="${count}"`;

      if (lvl === 0) {
        cellMarkup.push(
          `<rect ${attrs} x="${x}" y="${y}" width="${coord(cell / step)}" height="${coord(cell / step)}" rx="${coord(2 / step)}" fill="${levelColors[0]}"/>`
        );
      } else {
        const colColor = levelColors[lvl];
        const eatStep = eatStepMap.get(`${c},${r}`);
        if (eatStep === undefined) {
          throw new Error(`Internal error: lit cell (${c},${r}) missing from timeline eatStepMap`);
        }
        const t = keyTime(eatStep);
        cellMarkup.push(
          `<rect ${attrs} x="${x}" y="${y}" width="${coord(cell / step)}" height="${coord(cell / step)}" rx="${coord(2 / step)}" fill="${colColor}"><animate attributeName="fill" calcMode="discrete" dur="${durationMs}ms" begin="0ms" repeatCount="indefinite" values="${colColor};${levelColors[0]}" keyTimes="0.000000;${t}"/></rect>`
        );
      }
    }
  }

  // Render tail-to-head so the bright head draws on top.
  const snakeMarkup = [];
  for (let k = maxLen - 1; k >= 0; k--) {
    const isHead = k === 0;
    const isTail = k === maxLen - 1;
    const fill = isHead ? '#39d353' : isTail ? '#006d32' : '#26a641';
    const eyes = isHead
      ? `<rect x="0.083333" y="-0.25" width="0.166667" height="0.166667" fill="#0d1117"/><rect x="0.083333" y="0.083333" width="0.166667" height="0.166667" fill="#0d1117"/>`
      : '';
    const visibilityAttrs = k >= 3 ? ' opacity="0"' : '';
    let opacityAnim = '';
    if (k >= 3) {
      const unlockStep = timeline.find((entry) => entry.length > k)?.step;
      if (unlockStep === undefined) {
        throw new Error(`Internal error: segment ${k} never becomes part of the snake`);
      }
      opacityAnim = `<animate attributeName="opacity" calcMode="discrete" dur="${durationMs}ms" begin="0ms" repeatCount="indefinite" values="0;1;1" keyTimes="0.000000;${keyTime(unlockStep)};1.000000"/>`;
    }

    snakeMarkup.push(
      `<g${visibilityAttrs}>${opacityAnim}<rect${isHead ? ' id="snake-head"' : ''} x="${coord(-cell / (2 * step))}" y="${coord(-cell / (2 * step))}" width="${coord(cell / step)}" height="${coord(cell / step)}" rx="${coord(2 / step)}" fill="${fill}"><animateMotion dur="${durationMs}ms" begin="0ms" repeatCount="indefinite" calcMode="discrete" keyTimes="${keyTimes}" keyPoints="${pathPointsFor(k)}"><mpath href="#snakePath"/></animateMotion></rect>${eyes}</g>`
    );
  }

  const gridWidth = cols * step - gap; // 622
  const gridHeight = rows * step - gap; // 82

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" role="img" aria-label="52 Week GitHub Contribution Snake" data-steps="${totalSteps}" data-movement-steps="${movementSteps}" data-path-prefix="${prefixSteps}" data-step-ms="${STEP_MS}" data-grid-x="${gridX}" data-grid-y="${gridY}" data-cell-step="${step}" data-cell-size="${cell}" data-empty-color="${levelColors[0]}">
  <defs>
    <path id="snakePath" d="${pathStr}"/>
    <clipPath id="act-playfield">
      <rect x="${gridX - 2}" y="${gridY - 4}" width="${gridWidth + 4}" height="${gridHeight + 8}" rx="3"/>
    </clipPath>
  </defs>

  <rect x="1" y="1" width="${width - 2}" height="${height - 2}" rx="10" fill="${COLORS.bgCard}" stroke="${COLORS.border}" stroke-width="1.5"/>
  <text x="28" y="34" fill="${COLORS.green}" font-family="${FONT_MONO}" font-size="11.5" font-weight="700" letter-spacing="1.4">&gt; ACTIVITY</text>

  <!-- Playfield: 52x7 grid + snake above grid -->
  <g clip-path="url(#act-playfield)" shape-rendering="crispEdges" transform="translate(${gridX + cell / 2} ${gridY + cell / 2}) scale(${step})">
    ${cellMarkup.join('')}
    ${snakeMarkup.join('')}
  </g>

  <text x="28" y="176" fill="${COLORS.textMuted}" font-family="${FONT_MONO}" font-size="10.5">snake eats my contributions · 52 weeks</text>

  <!-- Right: 3 Evenly Spaced Stats Vertically Centered Next to Grid -->
  <g>
    <text x="684" y="60" fill="${COLORS.textMuted}" font-family="${FONT_MONO}" font-size="10" font-weight="700" letter-spacing="1">CURRENT STREAK</text>
    <text x="684" y="80" fill="${COLORS.textPrimary}" font-family="${FONT_MONO}" font-size="17" font-weight="700">${data.currentStreak} ${data.currentStreak === 1 ? 'day' : 'days'}</text>

    <text x="684" y="106" fill="${COLORS.textMuted}" font-family="${FONT_MONO}" font-size="10" font-weight="700" letter-spacing="1">BEST STREAK</text>
    <text x="684" y="126" fill="${COLORS.textPrimary}" font-family="${FONT_MONO}" font-size="17" font-weight="700">${data.longestStreak} ${data.longestStreak === 1 ? 'day' : 'days'}</text>

    <text x="684" y="152" fill="${COLORS.textMuted}" font-family="${FONT_MONO}" font-size="10" font-weight="700" letter-spacing="1">THIS YEAR</text>
    <text x="684" y="172" fill="${COLORS.textPrimary}" font-family="${FONT_MONO}" font-size="17" font-weight="700">${data.totalContributions}</text>
  </g>
</svg>`;

  // Verify before returning so activity.svg is never overwritten if any check fails
  verifyTimelineAndSvg({
    timeline,
    movementSteps,
    svg,
    cols,
    rows,
    gridCounts,
    stepMs: STEP_MS,
    durationMs,
    emptyColor: levelColors[0],
  });

  return svg;
}

function getTechMonogram(name = '') {
  const map = {
    Dart: 'DA',
    TypeScript: 'TS',
    Python: 'PY',
    'C++': 'C++',
    'C#': 'C#',
    Flutter: 'FL',
    React: 'RE',
    FastAPI: 'FA',
    MongoDB: 'MO',
    Firebase: 'FI',
    Docker: 'DO',
    ESP32: 'ESP',
    Arduino: 'AR',
    JavaScript: 'JS',
    HTML: 'HTM',
    CSS: 'CSS',
    'Next.js': 'NX',
  };
  if (map[name]) return map[name];
  const cleaned = String(name).toUpperCase().replace(/[^A-Z0-9+#]/g, '');
  return cleaned.slice(0, Math.min(3, Math.max(2, cleaned.length))) || 'TX';
}

function isBrightColor(hex) {
  const [r, g, b] = hexToRgb(hex);
  return 0.299 * r + 0.587 * g + 0.114 * b > 170;
}

function renderTechStackSvg(groups = []) {
  const width = 860;
  const padX = 26;
  const maxPerRow = 9;
  const slotW = 72;
  const slotH = 84;
  const slotGap = 12;
  const rowGap = 12;
  const groupHeaderH = 18;
  const groupGap = 18;

  // Compute dynamic height from number of groups and wrapped rows
  let curY = 54;
  const layoutGroups = groups.map((g) => {
    const items = g.items || [];
    const numRows = Math.max(1, Math.ceil(items.length / maxPerRow));
    const groupStartY = curY;
    const rowsHeight = numRows * slotH + (numRows - 1) * rowGap;
    curY += groupHeaderH + rowsHeight + groupGap;
    return { name: g.name, items, y: groupStartY, numRows };
  });
  const height = Math.max(120, curY - groupGap + 22);

  const flatTitleEntries = [];
  const bodyParts = [];
  let globalSlotIdx = 0;

  for (const group of layoutGroups) {
    bodyParts.push(
      `<text x="${padX}" y="${group.y + 11}" fill="${COLORS.textMuted}" font-family="${FONT_MONO}" font-size="10.5" font-weight="700" letter-spacing="1.1">${escapeXml(group.name.toUpperCase())}</text>`
    );

    const slotsStartY = group.y + groupHeaderH;
    group.items.forEach((item, idx) => {
      flatTitleEntries.push(`${item.name}=${item.level}`);
      const rowIdx = Math.floor(idx / maxPerRow);
      const colIdx = idx % maxPerRow;
      const sx = padX + colIdx * (slotW + slotGap);
      const sy = slotsStartY + rowIdx * (slotH + rowGap);

      const bx = sx + 16; // 40x40 badge centered in 72px slot
      const by = sy + 8;
      const badgeBorder = shadeHex(item.color, -0.38);
      const badgeHi = shadeHex(item.color, 0.28);
      const monogram = getTechMonogram(item.name);
      const monoCols = measurePixelTextCols(monogram);
      const monoPx = monoCols <= 11 ? 2 : 1.7;
      const monoY = by + Math.round((40 - 7 * monoPx) / 2);
      const monoFill = isBrightColor(item.color) ? '#0d1117' : '#f0f6fc';

      // Truncate long names so they never overflow the 72px slot
      const displayName = truncate(item.name, 10);
      const nameFontSize = displayName.length > 8 ? 9 : 10;

      // 5-segment XP bar centered in 72px slot (5*9 + 4*2 = 53px)
      const xpStartX = sx + 9.5;
      const xpY = sy + 70;
      const xpSegs = Array.from({ length: 5 }, (_, seg) => {
        const segX = xpStartX + seg * 11;
        if (seg < item.level) {
          const begin = `${(seg * 0.2 + globalSlotIdx * 0.11).toFixed(2)}s`;
          return `<rect x="${segX}" y="${xpY}" width="9" height="5" rx="1" fill="${escapeXml(item.color)}"><animate attributeName="opacity" values="0.72;1;0.72" dur="2.0s" begin="${begin}" repeatCount="indefinite"/></rect>`;
        }
        return `<rect x="${segX}" y="${xpY}" width="9" height="5" rx="1" fill="#161b22" stroke="#212a38" stroke-width="0.6"/>`;
      }).join('');

      // Level-5 top-right pixel sparkle
      let sparkle = '';
      if (item.level >= 5) {
        const spX = bx + 31;
        const spY = by + 3;
        const spBegin = `${(globalSlotIdx * 0.37).toFixed(2)}s`;
        sparkle = `<g shape-rendering="crispEdges" fill="#fffbeb">
          <rect x="${spX + 2}" y="${spY}" width="2" height="6"/>
          <rect x="${spX}" y="${spY + 2}" width="6" height="2"/>
          <animate attributeName="opacity" values="0.2;1;0.2" dur="2.6s" begin="${spBegin}" repeatCount="indefinite"/>
        </g>`;
      }

      bodyParts.push(`
      <g>
        <rect x="${sx}" y="${sy}" width="${slotW}" height="${slotH}" rx="8" fill="#0d131c" stroke="#1e2736" stroke-width="1.2"/>
        <g shape-rendering="crispEdges">
          <rect x="${bx}" y="${by}" width="40" height="40" rx="5" fill="${escapeXml(item.color)}" stroke="${badgeBorder}" stroke-width="2"/>
          <rect x="${bx + 2}" y="${by + 2}" width="36" height="2" fill="${badgeHi}" opacity="0.55"/>
          ${renderPixelText({ text: monogram, x: bx + 20, y: monoY, pixelSize: monoPx, fill: monoFill, align: 'center' })}
          ${sparkle}
        </g>
        <text x="${sx + slotW / 2}" y="${sy + 62}" text-anchor="middle" fill="${COLORS.textSecondary}" font-family="${FONT_MONO}" font-size="${nameFontSize}">${escapeXml(displayName)}</text>
        <g shape-rendering="crispEdges">${xpSegs}</g>
      </g>`);

      globalSlotIdx++;
    });
  }

  const titleText = `techstack: ${flatTitleEntries.join(', ')}`;

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" role="img" aria-label="Tech Stack Inventory">
  <title>${escapeXml(titleText)}</title>
  <rect x="1" y="1" width="${width - 2}" height="${height - 2}" rx="10" fill="${COLORS.bgCard}" stroke="${COLORS.border}" stroke-width="1.5"/>
  <text x="26" y="32" fill="${COLORS.green}" font-family="${FONT_MONO}" font-size="11.5" font-weight="700" letter-spacing="1.4">&gt; TECH STACK</text>
  ${bodyParts.join('')}
</svg>`;
}

function buildProjectsTableHtml(repos) {
  const rows = [];
  for (let i = 0; i < repos.length; i += 2) {
    const left = repos[i];
    const right = repos[i + 1];
    const leftCell = `    <td width="50%">
      <a href="${escapeXml(left.url)}">
        <img src="./assets/card-${i}.svg" width="100%" alt="${escapeXml(left.name)}" />
      </a>
    </td>`;
    const rightCell = right
      ? `    <td width="50%">
      <a href="${escapeXml(right.url)}">
        <img src="./assets/card-${i + 1}.svg" width="100%" alt="${escapeXml(right.name)}" />
      </a>
    </td>`
      : `    <td width="50%"></td>`;
    rows.push(`  <tr>\n${leftCell}\n${rightCell}\n  </tr>`);
  }
  return `<table width="100%" border="0" cellspacing="0" cellpadding="6">\n${rows.join('\n')}\n</table>`;
}

async function updateReadmeProjectsTable(repos) {
  const startMarker = '<!-- PROJECTS:START -->';
  const endMarker = '<!-- PROJECTS:END -->';
  const block = `${startMarker}\n${buildProjectsTableHtml(repos)}\n${endMarker}`;

  let readme = await fs.readFile(README_PATH, 'utf8');
  const eol = readme.includes('\r\n') ? '\r\n' : '\n';
  const normalizedBlock = block.replace(/\n/g, eol);

  const startIdx = readme.indexOf(startMarker);
  const endIdx = readme.indexOf(endMarker);

  if (startIdx !== -1 && endIdx !== -1 && endIdx >= startIdx) {
    const updated =
      readme.slice(0, startIdx) + normalizedBlock + readme.slice(endIdx + endMarker.length);
    if (updated !== readme) {
      await fs.writeFile(README_PATH, updated, 'utf8');
      console.log(`[ok] Updated README.md project table (${repos.length} cards).`);
    }
    return;
  }

  // Add markers around existing projects table or append if missing
  const tableMatch = readme.match(/<table\b[^>]*>[\s\S]*?<\/table>/i);
  if (tableMatch && tableMatch.index !== undefined) {
    const updated =
      readme.slice(0, tableMatch.index) +
      normalizedBlock +
      readme.slice(tableMatch.index + tableMatch[0].length);
    await fs.writeFile(README_PATH, updated, 'utf8');
    console.log(`[ok] Inserted markers and updated README.md (${repos.length} cards).`);
  } else {
    const updated = readme.trimEnd() + eol + eol + normalizedBlock + eol;
    await fs.writeFile(README_PATH, updated, 'utf8');
    console.log(`[ok] Appended projects markers to README.md (${repos.length} cards).`);
  }
}

async function updateReadmeTechStack() {
  const startMarker = '<!-- TECHSTACK:START -->';
  const endMarker = '<!-- TECHSTACK:END -->';
  const block = `${startMarker}\n<img src="./assets/techstack.svg" width="100%" alt="Tech stack">\n${endMarker}`;

  let readme = await fs.readFile(README_PATH, 'utf8');
  const eol = readme.includes('\r\n') ? '\r\n' : '\n';
  const normalizedBlock = block.replace(/\n/g, eol);

  const startIdx = readme.indexOf(startMarker);
  const endIdx = readme.indexOf(endMarker);

  if (startIdx !== -1 && endIdx !== -1 && endIdx >= startIdx) {
    const updated =
      readme.slice(0, startIdx) + normalizedBlock + readme.slice(endIdx + endMarker.length);
    if (updated !== readme) {
      await fs.writeFile(README_PATH, updated, 'utf8');
      console.log('[ok] Updated README.md techstack block.');
    }
    return;
  }

  const projectsEnd = '<!-- PROJECTS:END -->';
  const pIdx = readme.indexOf(projectsEnd);
  if (pIdx !== -1) {
    const insertAt = pIdx + projectsEnd.length;
    const updated =
      readme.slice(0, insertAt) + eol + eol + normalizedBlock + readme.slice(insertAt);
    await fs.writeFile(README_PATH, updated, 'utf8');
    console.log('[ok] Inserted TECHSTACK markers into README.md.');
  } else {
    const updated = readme.trimEnd() + eol + eol + normalizedBlock + eol;
    await fs.writeFile(README_PATH, updated, 'utf8');
    console.log('[ok] Appended TECHSTACK markers to README.md.');
  }
}

async function main() {
  await fs.mkdir(ASSETS_DIR, { recursive: true });
  const data = await fetchGitHubData();

  const files = {
    'pixel-room.svg': renderPixelRoomSvg(data),
    'about.svg': renderAboutSvg(data),
    'stats.svg': renderStatsSvg(data),
    'projects-heading.svg': renderProjectsHeadingSvg(),
    'techstack.svg': renderTechStackSvg(data.techStackGroups),
    'activity.svg': renderActivitySvg(data),
  };

  data.repos.forEach((repo, i) => {
    files[`card-${i}.svg`] = renderProjectCardSvg(repo, i);
  });

  // Delete any stale card-*.svg files beyond the current N projects
  const existing = await fs.readdir(ASSETS_DIR);
  for (const name of existing) {
    const m = name.match(/^card-(\d+)\.svg$/);
    if (m && Number(m[1]) >= data.repos.length) {
      await fs.unlink(path.join(ASSETS_DIR, name));
      console.log(`[ok] Removed stale ${path.join('assets', name)}`);
    }
  }

  for (const [name, content] of Object.entries(files)) {
    const outPath = path.join(ASSETS_DIR, name);
    await fs.writeFile(outPath, content.trim() + '\n', 'utf8');
    console.log(`[ok] Wrote ${path.relative(ROOT_DIR, outPath)}`);
  }

  await updateReadmeProjectsTable(data.repos);
  await updateReadmeTechStack();
}

main().catch((err) => {
  console.error('[error]', err);
  process.exit(1);
});
