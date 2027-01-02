#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { getSprite, spriteToRects } from './sprites.mjs';
import { COLS, ROWS, STEP_MS, planSnake } from './snake.mjs';
import { verifySnakeFile } from './verify-snake.mjs';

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
const PROJECTS_ONLY = process.argv.includes('--projects-only');
const TECHSTACK_ONLY = process.argv.includes('--techstack-only');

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

export const SAMPLE_DATA = {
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
      name: 'ctrlplusz-for-bugs',
      description: 'Turn production bugs into replayable evidence packages. Capture what happened, correlate it with developer activity, and share it.',
      stars: 2,
      language: 'TypeScript',
      languageColor: LANG_COLORS.TypeScript,
      url: 'https://github.com/somesh-opps/ctrlplusz-for-bugs',
    },
    {
      name: 'Symtomate',
      description: 'Symtomate is a private, AI-powered health companion. Describe your symptoms in plain language and get clear next steps.',
      stars: 2,
      language: 'TypeScript',
      languageColor: LANG_COLORS.TypeScript,
      url: 'https://github.com/somesh-opps/Symtomate',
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

export function generatePixelPlaceholderAvatar64() {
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

export async function loadPixelAvatarDataUri() {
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
  // Open-Meteo code 1 is mainly clear. Keep the lamp off in bright daylight.
  if (weatherCode === 0 || (weatherCode === 1 && isDay)) return isDay ? 'clear_day' : 'clear_night';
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
    const code = json?.current?.weather_code;
    const daylight = json?.current?.is_day;
    if (!Number.isInteger(code) || ![0, 1].includes(daylight)) throw new Error('Missing weather data');
    const isDay = daylight === 1;
    const scene = mapOpenMeteoWeather(code, isDay);
    console.log(`[ok] Weather in Kolkata: code=${code}, is_day=${isDay} -> ${scene}`);
    return scene;
  } catch (err) {
    // Approximate daylight in Kolkata only when Open-Meteo is unavailable.
    const hour = Number(new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Kolkata', hour: '2-digit', hourCycle: 'h23',
    }).format(new Date()));
    const scene = hour >= 6 && hour < 18 ? 'clear_day' : 'clear_night';
    console.warn(`[warn] Weather fetch failed (${err.message}); using ${scene} based on Kolkata time.`);
    return scene;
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

export async function loadProjectsConfig() {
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

export async function resolveSelectedProjects({ config, repoNodes, fetchSingleRepo }) {
  const byExact = new Map(repoNodes.map((r) => [r.name, r]));
  const byLower = new Map(repoNodes.map((r) => [r.name.toLowerCase(), r]));
  const hiddenLower = new Set(config.hidden.map((name) => name.toLowerCase()));
  const pinnedLower = new Set(config.pinned.map((name) => name.toLowerCase()));
  const selfLower = USERNAME.toLowerCase();
  const seenLower = new Set();

  const selected = [];

  if (config.mode === 'manual') {
    for (const pinnedName of config.pinned) {
      if (selected.length >= config.maxProjects) break;
      const lower = pinnedName.toLowerCase();
      if (seenLower.has(lower)) continue;

      let node = byExact.get(pinnedName) || byLower.get(lower);
      if (!node && fetchSingleRepo) {
        node = await fetchSingleRepo(pinnedName);
      }
      if (!node) {
        console.log(`PROJECT NOT FOUND: ${pinnedName}`);
        continue;
      }
      seenLower.add(node.name.toLowerCase());
      selected.push({
        ...applyRepoOverride(normalizeRepoItem(node), config.overrides),
        source: 'pinned',
      });
    }
  }

  // In auto mode, or when manual mode has fewer than maxProjects entries resolved,
  // fill remaining slots with highest-starred owned, non-fork, non-archived repos
  // excluding hidden repos, already-pinned repos, and the profile repo itself.
  if (selected.length < config.maxProjects) {
    const candidates = [...repoNodes]
      .filter((r) => {
        if (!r || !r.name) return false;
        const lower = r.name.toLowerCase();
        if (r.isFork || r.isArchived) return false;
        if (seenLower.has(lower) || pinnedLower.has(lower)) return false;
        if (hiddenLower.has(lower)) return false;
        if (lower === selfLower) return false;
        return true;
      })
      .sort((a, b) => {
        const starDiff = (b.stargazerCount ?? b.stars ?? 0) - (a.stargazerCount ?? a.stars ?? 0);
        if (starDiff !== 0) return starDiff;
        const pushedDiff = new Date(b.pushedAt || 0).getTime() - new Date(a.pushedAt || 0).getTime();
        if (pushedDiff !== 0) return pushedDiff;
        return a.name.localeCompare(b.name);
      });

    for (const node of candidates) {
      if (selected.length >= config.maxProjects) break;
      seenLower.add(node.name.toLowerCase());
      selected.push({
        ...applyRepoOverride(normalizeRepoItem(node), config.overrides),
        source: 'auto-filled',
      });
    }
  }

  const pinnedCount = selected.filter((p) => p.source === 'pinned').length;
  const autoCount = selected.filter((p) => p.source === 'auto-filled').length;
  console.log(
    `[projects] mode=${config.mode} maxProjects=${config.maxProjects} count=${selected.length} (pinned=${pinnedCount}, auto-filled=${autoCount})`
  );
  selected.forEach((p, idx) => {
    console.log(`  ${idx + 1}. ${p.name} [${p.source}] (★ ${p.stars}, ${p.language})`);
  });
  return selected;
}

// Single source of truth for techstack.config.json. Reads the file fresh on every
// call, validates it, and exits before any SVG is written when it is invalid.
export async function loadTechStack() {
  const fail = (reason) => {
    console.error(`TECHSTACK CONFIG INVALID: ${reason}`);
    process.exit(1);
  };

  let parsed;
  try {
    const raw = (await fs.readFile(TECHSTACK_CONFIG_PATH, 'utf8')).replace(/^\uFEFF/, '');
    parsed = JSON.parse(raw);
  } catch (err) {
    fail(`cannot read techstack.config.json (${err.message})`);
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    fail('config must be a JSON object');
  }
  if (!Array.isArray(parsed.groups)) fail('"groups" must be an array');

  const seen = new Set();
  parsed.groups.forEach((group, groupIdx) => {
    if (!group || typeof group !== 'object') fail(`group ${groupIdx + 1} must be an object`);
    if (typeof group.name !== 'string' || group.name.trim() === '') {
      fail(`group ${groupIdx + 1} has no name`);
    }
    if (!Array.isArray(group.items)) fail(`group "${group.name}" must have an "items" array`);
    group.items.forEach((item, itemIdx) => {
      if (!item || typeof item !== 'object') {
        fail(`group "${group.name}" item ${itemIdx + 1} must be an object`);
      }
      if (typeof item.name !== 'string' || item.name.trim() === '') {
        fail(`group "${group.name}" item ${itemIdx + 1} has no name`);
      }
      const levelOk =
        item.level === 'auto' || (typeof item.level === 'number' && Number.isFinite(item.level));
      if (!levelOk) fail(`item "${item.name}" has no valid level`);
      if (seen.has(item.name)) fail(`duplicate item name "${item.name}"`);
      seen.add(item.name);
    });
  });

  return {
    groups: parsed.groups,
    colors: parsed.colors && typeof parsed.colors === 'object' ? parsed.colors : {},
  };
}

export function resolveTechStack({ config, languageByteMap }) {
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
      const configuredColor = config.colors?.[name];
      const gradientColors = Array.isArray(configuredColor)
        ? configuredColor.map((c) => String(c || '').trim()).filter(Boolean)
        : null;
      const color =
        gradientColors && gradientColors.length > 0
          ? gradientColors[0]
          : typeof configuredColor === 'string' && configuredColor.trim()
            ? configuredColor.trim()
            : LANG_COLORS[name] || '#8b949e';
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

      return {
        name,
        level,
        color,
        gradientColors: gradientColors && gradientColors.length > 1 ? gradientColors : null,
        source,
        pctUsed,
      };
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

export async function fetchGitHubData(techStackConfigOverride) {
  const [projectsConfig, techStackConfig] = await Promise.all([
    loadProjectsConfig(),
    techStackConfigOverride ? Promise.resolve(techStackConfigOverride) : loadTechStack(),
  ]);

  if (FORCE_SAMPLE) {
    console.log('USING SAMPLE DATA');
    const [avatarDataUri, weatherScene] = await Promise.all([
      loadPixelAvatarDataUri(),
      fetchWeatherScene(),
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
    };
    printVerificationTable(sampleResult);
    return sampleResult;
  }

  if (!TOKEN) {
    console.error('STATS: real data fetch FAILED: GITHUB_TOKEN and GH_PAT are not set');
    console.error('ACTIVITY: real data fetch FAILED: GITHUB_TOKEN and GH_PAT are not set');
    process.exit(1);
  }

  const [avatarDataUri, weatherScene] = await Promise.all([
    loadPixelAvatarDataUri(),
    fetchWeatherScene(),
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

// ---------- Monitor screen: paged terminal slideshow (SMIL only) ----------
const PAGE_HOLD_S = 3.5;
const PAGE_SCROLL_S = 0.6;
const PAGE_H = 122;
export const SCREEN_GEOMETRY = { x: 322, y: 136, w: 214, h: PAGE_H, pad: 8 };
const SCREEN_X = SCREEN_GEOMETRY.x + SCREEN_GEOMETRY.pad; // 330
const SCREEN_W = SCREEN_GEOMETRY.w - SCREEN_GEOMETRY.pad * 2; // 198
const CHAR_W = 0.6; // monospace advance width per px of font size
const SCREEN_COLORS = {
  green: '#4ade80',
  main: '#e6edf3',
  dim: '#7d8590',
  amber: '#fbbf24',
  cursor: '#56d364',
};

function measureScreenText(text, fontSize) {
  return String(text).length * CHAR_W * fontSize;
}

function fitScreenText(text, fontSize, maxWidth) {
  const value = String(text);
  if (maxWidth <= 0) return '';
  if (measureScreenText(value, fontSize) <= maxWidth) return value;
  const maxChars = Math.floor(maxWidth / (CHAR_W * fontSize));
  const keep = Math.max(0, Math.min(value.length, maxChars) - 1);
  return `${value.slice(0, keep).trimEnd()}…`;
}

function screenFit(ctx, text, fontSize, maxWidth) {
  const fitted = fitScreenText(text, fontSize, maxWidth);
  const width = measureScreenText(fitted, fontSize);
  if (width > maxWidth + 1e-6) {
    throw new Error(
      `Screen text overflow on page "${ctx.name}": "${fitted}" is ${width.toFixed(2)}px, limit ${maxWidth}px`
    );
  }
  ctx.longestTextWidth = Math.max(ctx.longestTextWidth, width);
  return fitted;
}

function screenTextMarkup(text, { x, y, size, fill, weight = null, anchor = null }) {
  const weightAttr = weight ? ` font-weight="${weight}"` : '';
  const anchorAttr = anchor ? ` text-anchor="${anchor}"` : '';
  return `<text x="${x}" y="${y}" fill="${fill}" font-family="${FONT_MONO}" font-size="${size}"${weightAttr}${anchorAttr}>${escapeXml(text)}</text>`;
}

function newScreenPage(name) {
  return { name, body: '', longestTextWidth: 0, elements: 0 };
}

function finalizeScreenPage(ctx) {
  if (Array.isArray(ctx.parts)) ctx.body = ctx.parts.join('');
  ctx.elements = (ctx.body.match(/<[a-zA-Z]/g) || []).length;
  return ctx;
}

function buildAboutScreenPage(data) {
  const name = String(data.name || data.username || '').trim();
  if (!name) return null;
  const ctx = newScreenPage('ABOUT');
  const top = SCREEN_GEOMETRY.y;
  const parts = [
    screenTextMarkup(screenFit(ctx, '$ cat about.txt', 8, SCREEN_W), {
      x: SCREEN_X,
      y: top + 12,
      size: 8,
      fill: SCREEN_COLORS.dim,
    }),
  ];

  const avatarX = SCREEN_X;
  const avatarY = top + 20;
  const avatarUri = data.avatarDataUri || generatePixelPlaceholderAvatar64();
  parts.push(
    `<g shape-rendering="crispEdges"><rect x="${avatarX - 2}" y="${avatarY - 2}" width="64" height="64" fill="#f0f6fc"/></g>`
  );
  parts.push(
    `<image href="${avatarUri}" x="${avatarX}" y="${avatarY}" width="60" height="60" image-rendering="pixelated"/>`
  );

  const textX = SCREEN_X + 70;
  const textW = SCREEN_GEOMETRY.x + SCREEN_GEOMETRY.w - SCREEN_GEOMETRY.pad - textX;
  const words = name.split(/\s+/);
  const line1 = words.slice(0, 2).join(' ').toUpperCase();
  const line2 = words.slice(2).join(' ').toUpperCase();

  parts.push(
    screenTextMarkup(screenFit(ctx, line1, 13, textW), {
      x: textX,
      y: top + 34,
      size: 13,
      fill: SCREEN_COLORS.main,
      weight: 700,
    })
  );
  if (line2) {
    parts.push(
      screenTextMarkup(screenFit(ctx, line2, 13, textW), {
        x: textX,
        y: top + 48,
        size: 13,
        fill: SCREEN_COLORS.main,
        weight: 700,
      })
    );
  }

  const bioParts = String(data.bio || '')
    .split('|')
    .map((s) => s.trim())
    .filter(Boolean);
  const bioLine = bioParts[0] || '';
  const iotLine = [bioParts[1] ? bioParts[1].split('&')[0].trim() : '', bioParts[2] || '']
    .filter(Boolean)
    .join(' · ');
  if (bioLine) {
    parts.push(
      screenTextMarkup(screenFit(ctx, bioLine, 8, textW), {
        x: textX,
        y: top + 62,
        size: 8,
        fill: SCREEN_COLORS.dim,
      })
    );
  }
  if (iotLine) {
    parts.push(
      screenTextMarkup(screenFit(ctx, iotLine, 8, textW), {
        x: textX,
        y: top + 74,
        size: 8,
        fill: SCREEN_COLORS.dim,
      })
    );
  }
  if (data.location) {
    parts.push(
      screenTextMarkup(screenFit(ctx, data.location, 8, textW), {
        x: textX,
        y: top + 86,
        size: 8,
        fill: SCREEN_COLORS.dim,
      })
    );
  }

  parts.push(
    `<rect x="${textX}" y="${top + 90}" width="6" height="8" fill="${SCREEN_COLORS.cursor}"><animate attributeName="opacity" calcMode="discrete" values="1;0" keyTimes="0;0.5" dur="1s" repeatCount="indefinite"/></rect>`
  );

  ctx.body = parts.join('');
  return finalizeScreenPage(ctx);
}

function buildTechStackScreenPages(groups) {
  const ROWS_PER_PAGE = 8;
  const ROW_PITCH = 11;
  const COL_W = 96;
  const COL_X = [SCREEN_X, 432];
  const ROW_TOP = 161;

  const pages = [];
  let ctx = null;
  let row = 0;

  const startPage = () => {
    ctx = newScreenPage(`TECH STACK ${pages.length + 1}`);
    ctx.rowsUsed = 0;
    ctx.names = [];
    ctx.parts = [
      screenTextMarkup(screenFit(ctx, '$ ls stack/', 8, SCREEN_W), {
        x: SCREEN_X,
        y: SCREEN_GEOMETRY.y + 12,
        size: 8,
        fill: SCREEN_COLORS.dim,
      }),
    ];
    pages.push(ctx);
    row = 0;
  };
  startPage();

  const placeRow = (cells) => {
    if (row >= ROWS_PER_PAGE) startPage();
    const y = ROW_TOP + row * ROW_PITCH;
    cells.forEach((cell) => {
      const maxWidth = cell.heading ? COL_W * 2 : COL_W;
      const text = screenFit(ctx, cell.text, 8, maxWidth);
      if (cell.truncate && text !== cell.text) console.log(`NAME TRUNCATED: ${cell.text}`);
      ctx.parts.push(
        screenTextMarkup(text, {
          x: cell.column === 1 ? COL_X[1] : COL_X[0],
          y,
          size: 8,
          fill: cell.heading ? SCREEN_COLORS.green : SCREEN_COLORS.main,
          weight: cell.heading ? 700 : null,
        })
      );
    });
    row += 1;
    ctx.rowsUsed = row;
  };

  for (const group of groups || []) {
    const groupName = String(group?.name || '');
    if (!groupName) continue;
    const items = (group.items || []).filter((item) => item && item.name);
    const itemRows = [];
    for (let i = 0; i < items.length; i += 2) {
      itemRows.push(
        items.slice(i, i + 2).map((item) => ({ text: String(item.name), truncate: true }))
      );
    }

    let first = true;
    let next = 0;
    while (first || next < itemRows.length) {
      const heading = first ? groupName : `${groupName} · cont.`;
      const remaining = itemRows.length - next;
      if (ROWS_PER_PAGE - row < 1 + (remaining > 0 ? 1 : 0)) startPage();
      placeRow([{ text: heading, heading: true }]);
      const capacity = ROWS_PER_PAGE - row;
      const take = Math.min(remaining, capacity);
      for (let k = 0; k < take; k++) {
        const cells = itemRows[next + k].map((cell, idx) => ({ ...cell, column: idx }));
        placeRow(cells);
        ctx.names.push(...cells.map((cell) => cell.text));
      }
      next += take;
      first = false;
      if (next < itemRows.length) startPage();
    }
  }

  return pages.map((page) => finalizeScreenPage(page));
}

function buildActivityScreenPage(data) {
  const weeks = (data.calendarWeeks || []).slice(-26);
  if (!weeks.length) return null;
  const stats = [data.currentStreak, data.longestStreak, data.totalContributions];
  if (!stats.every((v) => Number.isFinite(Number(v)))) return null;

  const ctx = newScreenPage('ACTIVITY');
  const top = SCREEN_GEOMETRY.y;
  const parts = [
    screenTextMarkup(screenFit(ctx, '$ git streak', 8, SCREEN_W), {
      x: SCREEN_X,
      y: top + 12,
      size: 8,
      fill: SCREEN_COLORS.dim,
    }),
  ];
  const rows = [
    ['CURRENT STREAK', `${data.currentStreak} ${Number(data.currentStreak) === 1 ? 'day' : 'days'}`],
    ['BEST STREAK', `${data.longestStreak} ${Number(data.longestStreak) === 1 ? 'day' : 'days'}`],
    ['THIS YEAR', `${data.totalContributions}`],
  ];
  rows.forEach(([label, value], idx) => {
    const y = top + 20 + idx * 22;
    parts.push(
      screenTextMarkup(screenFit(ctx, label, 7.5, SCREEN_W), {
        x: SCREEN_X,
        y,
        size: 7.5,
        fill: SCREEN_COLORS.dim,
        weight: 700,
      })
    );
    parts.push(
      screenTextMarkup(screenFit(ctx, value, 13, SCREEN_W), {
        x: SCREEN_X,
        y: y + 12,
        size: 13,
        fill: SCREEN_COLORS.main,
        weight: 700,
      })
    );
  });

  const sums = weeks.map((w) =>
    (w.contributionDays || []).reduce((sum, d) => sum + (d.contributionCount || 0), 0)
  );
  const max = Math.max(1, ...sums);
  const baseline = top + 108;
  const levelColors = ['#0e4429', '#006d32', '#26a641', '#39d353'];
  const bars = sums.map((count, idx) => {
    const x = SCREEN_X + idx * 6;
    if (count <= 0) return `<rect x="${x}" y="${baseline - 2}" width="5" height="2" fill="#21262d"/>`;
    const ratio = count / max;
    const h = Math.max(3, Math.round(ratio * 26));
    const color = levelColors[Math.min(3, Math.max(0, Math.ceil(ratio * 4) - 1))];
    return `<rect x="${x}" y="${baseline - h}" width="5" height="${h}" fill="${color}"/>`;
  });
  parts.push(`<g shape-rendering="crispEdges">${bars.join('')}</g>`);

  ctx.body = parts.join('');
  return finalizeScreenPage(ctx);
}

export function buildScreenPages(data) {
  const pages = [];

  const about = buildAboutScreenPage(data);
  if (about) pages.push(about);
  else console.log('SCREEN PAGE SKIPPED: ABOUT');

  const tech = buildTechStackScreenPages(data.techStackGroups || []);
  if (tech.length) pages.push(...tech);
  else console.log('SCREEN PAGE SKIPPED: TECH STACK');

  const activity = buildActivityScreenPage(data);
  if (activity) pages.push(activity);
  else console.log('SCREEN PAGE SKIPPED: ACTIVITY');

  return pages;
}

function renderDeskLamp(scene) {
  const lit = scene !== 'clear_day';
  return `<g id="pr-desk-lamp" data-state="${lit ? 'on' : 'off'}">
        ${lit ? `<radialGradient id="pr-lamp-glow">
          <stop offset="0%" stop-color="#ffe298" stop-opacity="0.36" />
          <stop offset="45%" stop-color="#ffbc51" stop-opacity="0.15" />
          <stop offset="100%" stop-color="#ffad39" stop-opacity="0" />
        </radialGradient>
        <circle cx="285" cy="218" r="106" fill="url(#pr-lamp-glow)" />
        <ellipse cx="285" cy="262" rx="42" ry="63" fill="url(#pr-lamp-glow)" opacity="0.6" />
        <ellipse cx="288" cy="298" rx="44" ry="5" fill="url(#pr-lamp-glow)" />` : ''}
        <!-- Foot, upright and shade bracket -->
        <rect x="254" y="290" width="30" height="6" fill="#333e50" />
        <rect x="258" y="288" width="22" height="4" fill="#637085" />
        <rect x="264" y="210" width="6" height="78" fill="#485669" />
        <rect x="268" y="212" width="2" height="76" fill="${lit ? '#c39b62' : '#8290a3'}" />
        <rect x="264" y="208" width="20" height="6" fill="#637085" />
        <!-- Stepped shade and lower rim -->
        <rect x="278" y="202" width="14" height="4" fill="${lit ? '#e5a93b' : '#79634c'}" />
        <rect x="274" y="206" width="22" height="12" fill="${lit ? '#ffd466' : '#a68b69'}" />
        <rect x="274" y="206" width="4" height="12" fill="${lit ? '#eeb24c' : '#80694f'}" />
        <rect x="272" y="216" width="26" height="4" fill="${lit ? '#ffe79b' : '#655344'}" />
        ${lit ? '<rect x="278" y="220" width="14" height="2" fill="#fff5cc" />' : ''}
      </g>`;
}

// Both ledges share a shallow viewing angle. Each puzzle rests inside the top plane.
function puzzleShelf(y) {
  const upper = y === 192;
  const id = 'pr-rack-' + y;
  const paint = name => 'url(#' + id + '-' + name + ')';
  const colors = {
    snow: ['#fffefa','#d3e1ef'], pearl: ['#f6f9ff','#b6c4dc'],
    red: ['#ed4b52','#a31c29'], coral: ['#ff656e','#cc233b'],
    green: ['#54ed99','#0ca460'], jade: ['#1bc071','#047946'],
    blue: ['#5680ee','#293fb3'], sky: ['#80bbff','#4071d5'],
    ice: ['#d0f0ff','#7eaff0'], violet: ['#e6acfb','#974dca'],
    lime: ['#9dec6a','#40ac3c'], orange: ['#ff9953','#d55219'],
    lemon: ['#e6f89a','#a0c753'], scarlet: ['#fb493f','#a51619'],
  };
  const defs = Object.entries(colors).map(([name,[light,dark]]) =>
    `<linearGradient id="${id}-${name}" x1="12%" y1="0%" x2="68%" y2="100%">
       <stop stop-color="${light}"/><stop offset="1" stop-color="${dark}"/>
     </linearGradient>`).join('') +
    `<radialGradient id="${id}-contact"><stop stop-color="#100b0a" stop-opacity=".98"/>
      <stop offset=".5" stop-color="#190f0b" stop-opacity=".72"/>
      <stop offset="1" stop-color="#1c110e" stop-opacity="0"/></radialGradient>`;
  const path = (d, name, attrs='') =>
    `<path d="${d}" fill="${name ? paint(name) : 'none'}" ${attrs}/>`;
  const seam = (d, w=1.7) => path(d,null,`stroke="#102033" stroke-width="${w}" opacity=".48"`);
  const glint = d => path(d,null,'stroke="#ffffff" stroke-width="1.6" opacity=".48"');
  const place = (name,x,s,art) =>
    `<g transform="translate(${x} 0)" shape-rendering="geometricPrecision">
      <title>${name}</title>
      <ellipse cx="1" cy="3.6" rx="${s*65}" ry="3.45" fill="${paint('contact')}"/>
      <g transform="translate(0 5.4) scale(${s})" stroke-linejoin="round" stroke-linecap="round">${art}</g>
    </g>`;

  // Face coordinates run from 0 to 60. Local axes follow the photographed edges.
  function face(c, n, origin, u, v, style='grid') {
    const matrix = [...u,...v].map(a=>+(a/60).toFixed(5)).concat(origin).join(' ');
    let art = `<rect width="60" height="60" rx="1.5" fill="${paint(c)}"/>`;
    if (style==='cuts') {
      art += seam('M0 15L45 60M15 0L60 45M0 45L45 0M15 60L60 15',2);
    } else if (style==='frame') {
      art += path('M0 0H60V60H0ZM0 30L30 0L60 30L30 60ZM11 11H49V49H11Z',
        null,'stroke="#0f1620" stroke-width="2.7"');
    } else {
      const grid = style==='fisher' ? [0,14,46,60] : Array.from({length:n+1},(_,i)=>60*i/n);
      const pitch = 60/n;
      for (let i=0;i<n;i++) {
        for (let j=0;j<n;j++) {
          const x=grid[i], y=j*pitch, w=grid[i+1]-x;
          art += `<rect x="${x+.32}" y="${y+.32}" width="${w-.64}" height="${pitch-.64}" rx="2.1"
            fill="none" stroke="#111c33" stroke-opacity=".33" stroke-width=".85"/>`;
          art += path(`M${x+2.1} ${y+1.1}h${w-4.2}`,null,
            'stroke="#ffffff" opacity=".38" stroke-width=".82"');
        }
      }
    }
    return `<g transform="matrix(${matrix})">${art}</g>`;
  }

  function cube(n, turn, top, left, right, style='grid') {
    const a=Math.round(68*Math.cos(turn)), b=Math.round(68*Math.sin(turn));
    const h=68, d=Math.round(b*.24), e=Math.round(a*.24), x=(a-b)/2;
    const corner=[x,-h], l=[-a,-d], r=[b,-e];
    return face(top,n,corner,l,r,style==='fisher'?'cuts':style)
      + face(left,n,corner,l,[0,h],style)
      + face(right,n,corner,r,[0,h],style);
  }

  function pyramid() {
    return path('M1 -101L-52 -23L-10 0Z','sky')+
      path('M1 -101L-10 0L52 -22Z','lime')+
      seam('M-16.67 -75L-2.67 -67.33L18 -74.67M-34.33 -49L-6.33 -33.67L35 -48.33'+
        'M-16.67 -75L-24 -7.67M-2.67 -67.33L-38 -15.33M-34.33 -49L-38 -15.33M-6.33 -33.67L-24 -7.67'+
        'M-2.67 -67.33L31.33 -14.67M18 -74.67L10.67 -7.33M35 -48.33L31.33 -14.67M-6.33 -33.67L10.67 -7.33')+
      glint('M1 -98L-10 -2M-50 -23L-10 -1L50 -22');
  }

  function penrose() {
    return path('M-46 -71L-7 -80Q44 -85 45 -55L46 -11L-4 0Q-15 1 -16 -12L-20 -52Q-21 -64 -46 -71Z','sky')+
      path('M-46 -71L-23 -64Q-12 -60 -12 -47V-14Q-12 -3 -4 0Q-17 0 -44 -18Z','red')+
      seam('M-45 -48L-20 -37Q-12 -34 -12 -29M-44 -30L-19 -20Q-13 -17 -11 -12'+
        'M-35 -67L-33 -12M-24 -64L-22 -6M-12 -42Q-10 -35 -3 -36L45 -43M-12 -22Q-10 -16 -3 -17L45 -25'+
        'M7 -2L6 -45Q5 -64 -32 -74M27 -7L26 -50Q23 -72 -16 -78M-23 -64L37 -73M-13 -52L44 -61')+
      glint('M-44 -70L-24 -64Q-13 -61 -12 -47M-9 -40L3 -41M9 -42L23 -44M29 -45L42 -47');
  }

  function twist() {
    return path('M-47 -82L-4 -87L46 -75L-18 -68Z','snow')+
      path('M-47 -82L-18 -68L39 -6L-30 0Q-25 -46 -47 -82Z','green')+
      path('M-18 -68L46 -75Q12 -42 39 -6Z','scarlet')+
      path('M-31 -34L-30 0L-49 -17Z','orange')+
      seam('M-37 -77L14 -83M-28 -72L30 -79M-33 -84L4 -70M-18 -86L25 -73'+
        'M-36 -56L1 -47L32 -55M-30 -31L20 -27L28 -33M-37 -77L-18 -53L-14 -30L-6 -2'+
        'M-28 -72L-7 -50L3 -28L17 -4M4 -70L14 -50L25 -21M25 -73L25 -53L30 -25')+
      glint('M-45 -81L-18 -68L44 -75M-28 -31L5 -28M-18 -67L37 -8');
  }

  function megaminx() {
    // Pentagons share their outer corners. The cuts meet around a smaller center.
    function facet(name,points) {
      const mid=points.reduce(([x,y],[u,v])=>[x+u/5,y+v/5],[0,0]);
      const mix=(a,b,t)=>a.map((v,i)=>+(v+t*(b[i]-v)).toFixed(2));
      const inner=points.map(v=>mix(mid,v,.427));
      const polygon=pts=>'M'+pts.join('L')+'Z';
      let cuts=polygon(inner);
      points.forEach((v,i)=>{
        const j=(i+1)%5, w=points[j];
        cuts+='M'+mix(v,w,.31)+'L'+inner[i]+'M'+mix(v,w,.69)+'L'+inner[j];
      });
      return path(polygon(points),name)+seam(cuts,1.25)+seam(polygon(points),1.8);
    }
    return facet('snow',[[-37,-85],[-20,-93],[13,-97],[35,-89],[6,-82]])+
      facet('pearl',[[-54,-46],[-30,-26],[-9,0],[-38,-11],[-50,-28]])+
      facet('jade',[[-37,-85],[6,-82],[8,-46],[-30,-26],[-54,-46]])+
      facet('ice',[[6,-82],[35,-89],[55,-60],[40,-32],[8,-46]])+
      facet('violet',[[-30,-26],[8,-46],[40,-32],[29,-5],[-9,0]])+
      glint('M-36 -84L6 -81L34 -88M-29 -25L8 -45L39 -31');
  }

  const puzzles = upper ? [
    place('4×4',659,.32,cube(4,1.15,'snow','red','blue')),
    place('Fisher Cube',702,.284,cube(3,.81,'pearl','green','coral','fisher')),
    place('Pyraminx',746,.302,pyramid()),
    place('3×3',789,.29,cube(3,.55,'jade','snow','orange')),
  ] : [
    place('Megaminx',659,.298,megaminx()),
    place('Penrose',702,.285,penrose()),
    place('Twisted cube',746,.29,twist()),
    place('Black-framed puzzle',789,.295,cube(3,.73,'lemon','scarlet','jade','frame')),
  ];
  return `<g transform="translate(0 ${y-3})" shape-rendering="crispEdges">
      <defs>${defs}</defs>
      <rect x="632" width="184" height="7" fill="#83583b"/>
      <rect x="632" y="1" width="184" height="2" fill="#70482e"/>
      ${puzzles.join('')}
      <rect x="632" y="7" width="184" height="6" fill="#68452f"/>
      <rect x="632" y="7" width="184" height="1" fill="#926043"/>
      <rect x="632" y="12" width="184" height="3" fill="#3e2719"/>
      <rect x="648" y="15" width="8" height="8" fill="#2b1b11"/>
      <rect x="792" y="15" width="8" height="8" fill="#2b1b11"/>
    </g>`;
}

export function renderPixelRoomSvg(data) {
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

  // Paged terminal slideshow on the monitor screen (SMIL only, deterministic)
  const screenPages = buildScreenPages(data);
  if (!screenPages.length) throw new Error('Monitor screen has no pages to show');

  screenPages.forEach((page, idx) => {
    console.log(
      `[screen] ${page.name}: y=${idx * PAGE_H} rows=${page.rowsUsed ?? 0} elements=${page.elements} longestText=${page.longestTextWidth.toFixed(1)}px / ${SCREEN_W}px`
    );
    if (page.names) console.log(`  names: ${page.names.join(', ')}`);
  });

  const shownNames = screenPages.flatMap((page) => page.names || []);
  const configNames = (data.techStackGroups || []).flatMap((group) => (group.items || []).map((item) => item.name));
  console.log(
    `[screen] tech names on monitor: ${shownNames.length} / config items: ${configNames.length}`
  );
  if (shownNames.length !== configNames.length || new Set(shownNames).size !== configNames.length) {
    throw new Error('Monitor tech page item count does not match techstack.config.json');
  }

  const n = screenPages.length;
  const T = Number((n * (PAGE_HOLD_S + PAGE_SCROLL_S)).toFixed(6));
  const animValues = ['0 0'];
  const animTimes = ['0'];
  const animSplines = [];
  const fmtTime = (v) => (v <= 1e-9 ? '0' : Math.abs(v - 1) <= 1e-9 ? '1' : v.toFixed(6));
  for (let i = 0; i < n; i++) {
    animValues.push(`0 ${-(i * PAGE_H)}`);
    animTimes.push(fmtTime((i * (PAGE_HOLD_S + PAGE_SCROLL_S) + PAGE_HOLD_S) / T));
    animSplines.push('0 0 1 1');
    animValues.push(`0 ${-((i + 1) * PAGE_H)}`);
    animTimes.push(fmtTime(((i + 1) * (PAGE_HOLD_S + PAGE_SCROLL_S)) / T));
    animSplines.push('0.45 0 0.55 1');
  }

  if (
    animValues.length !== 2 * n + 1 ||
    animTimes.length !== 2 * n + 1 ||
    animSplines.length !== 2 * n
  ) {
    throw new Error('Screen animation keyframe assertion failed');
  }

  const screenPageMarkup = screenPages
    .map(
      (page, idx) =>
        `<g${idx === 0 ? ' id="pr-page-1"' : ''} transform="translate(0 ${idx * PAGE_H})">${page.body}</g>`
    )
    .join('');
  const screenCloneMarkup = `<use href="#pr-page-1" x="0" y="${n * PAGE_H}" />`;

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
      <rect x="322" y="136" width="214" height="122" />
    </clipPath>
    <pattern id="pr-scanline" width="4" height="3" patternUnits="userSpaceOnUse">
      <rect width="4" height="1" fill="#000000" />
    </pattern>
    <radialGradient id="pr-screen-glow" cx="50%" cy="50%" r="72%">
      <stop offset="60%" stop-color="#56d364" stop-opacity="0" />
      <stop offset="100%" stop-color="#56d364" stop-opacity="0.12" />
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

    <!-- Twisty puzzle collection -->
    ${puzzleShelf(192)}
    ${puzzleShelf(286)}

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
      ${renderDeskLamp(data.weatherScene)}

      <!-- Monitor Stand & Bezel -->
      <rect x="386" y="288" width="86" height="8" fill="#2d3646" />
      <rect x="418" y="268" width="22" height="20" fill="#232b38" />
      <rect x="312" y="126" width="234" height="142" fill="#242d3b" />
      <rect x="316" y="130" width="226" height="134" fill="#18202c" />
      <rect x="322" y="136" width="214" height="122" fill="#090f16" />
    </g>

    <!-- Monitor screen: paged terminal slideshow (clipped) -->
    <g clip-path="url(#pr-screen-clip)">
      <g>
        <animateTransform attributeName="transform" type="translate" dur="${T}s" repeatCount="indefinite" calcMode="spline" keyTimes="${animTimes.join(';')}" keySplines="${animSplines.join(';')}" values="${animValues.join(';')}" />
        ${screenPageMarkup}
        ${screenCloneMarkup}
      </g>
      <rect x="${SCREEN_GEOMETRY.x}" y="${SCREEN_GEOMETRY.y}" width="${SCREEN_GEOMETRY.w}" height="${SCREEN_GEOMETRY.h}" fill="url(#pr-screen-glow)" />
      <rect x="${SCREEN_GEOMETRY.x}" y="${SCREEN_GEOMETRY.y}" width="${SCREEN_GEOMETRY.w}" height="${SCREEN_GEOMETRY.h}" fill="url(#pr-scanline)" opacity="0.06" />
    </g>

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

/**
 * Procedurally generates a symmetric 8x8 "space-invader" sprite from a seeded hash
 * of the repo name so every repository has a unique, recognizable pixel avatar.
 */
function renderSpaceInvaderSprite(repoName, baseColor, startX, startY, px) {
  let seed = hashSeed(repoName);
  const nextBit = () => {
    seed = (seed ^ (seed << 13)) >>> 0;
    seed = (seed ^ (seed >>> 17)) >>> 0;
    seed = (seed ^ (seed << 5)) >>> 0;
    return (seed & 0xffff) / 0xffff;
  };

  const light = shadeHex(baseColor, 0.36);
  const dark = shadeHex(baseColor, -0.22);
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

/**
 * One card, same box style as techstack.svg, holding a 3-per-row grid of small
 * project tiles. Height comes from the number of rows; no JavaScript, no links.
 */
function renderProjectsSvg(repos = []) {
  const width = 860;
  const padX = 26;
  const tileW = 261;
  const tileH = 92;
  const gap = 12;
  const perRow = 3;
  const gridTop = 52;
  const rows = Math.max(1, Math.ceil(repos.length / perRow));
  const height = gridTop + rows * tileH + (rows - 1) * gap + 22;

  const tiles = repos
    .map((repo, idx) => {
      const col = idx % perRow;
      const row = Math.floor(idx / perRow);
      const tx = padX + col * (tileW + gap);
      const ty = gridTop + row * (tileH + gap);
      const textX = tx + 66;

      const spriteTileX = tx + 12;
      const spriteTileY = ty + 10;
      const spriteRects = renderSpaceInvaderSprite(
        repo.name,
        repo.languageColor,
        spriteTileX + 4,
        spriteTileY + 4,
        4.5
      );
      const bobBegin = `-${(idx * 0.15).toFixed(2)}s`;

      const lines = wrapLines(repo.description, 30, 2);
      const descMarkup = lines
        .map(
          (line, i) =>
            `<text x="${textX}" y="${ty + 41 + i * 12}" fill="${COLORS.textMuted}" font-family="${FONT_MONO}" font-size="10">${escapeXml(line)}</text>`
        )
        .join('');

      const langLabel = truncate(repo.language || 'Code', 13);
      const dotCx = Number((tx + tileW - 12 - langLabel.length * 6 - 8).toFixed(1));

      return `
      <g>
        <rect x="${tx}" y="${ty}" width="${tileW}" height="${tileH}" rx="8" fill="#0d131c" stroke="#1e2736" stroke-width="1.2"/>
        <rect x="${spriteTileX}" y="${spriteTileY}" width="44" height="44" rx="8" fill="${shadeHex(repo.languageColor, -0.72)}" stroke="${shadeHex(repo.languageColor, -0.35)}" stroke-width="1.2"/>
        <g shape-rendering="crispEdges">
          <animateTransform attributeName="transform" type="translate" values="0 0;0 -1;0 0" dur="2s" begin="${bobBegin}" repeatCount="indefinite"/>
          ${spriteRects}
        </g>
        <text x="${textX}" y="${ty + 26}" fill="${COLORS.textPrimary}" font-family="${FONT_MONO}" font-size="13" font-weight="700">${escapeXml(truncate(repo.name, 22))}</text>
        ${descMarkup}
        <text x="${textX}" y="${ty + 80}" fill="${COLORS.green}" font-family="${FONT_MONO}" font-size="10" font-weight="700">★ ${Number(repo.stars) || 0}</text>
        <circle cx="${dotCx}" cy="${ty + 76.5}" r="3.2" fill="${escapeXml(repo.languageColor)}"/>
        <text x="${tx + tileW - 12}" y="${ty + 80}" text-anchor="end" fill="${COLORS.textMuted}" font-family="${FONT_MONO}" font-size="10">${escapeXml(langLabel)}</text>
      </g>`;
    })
    .join('');

  const titleText = `projects: ${repos.map((r) => r.name).join(', ')}`;

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" role="img" aria-label="Projects">
  <title>${escapeXml(titleText)}</title>
  <rect x="1" y="1" width="${width - 2}" height="${height - 2}" rx="10" fill="${COLORS.bgCard}" stroke="${COLORS.border}" stroke-width="1.5"/>
  <text x="26" y="32" fill="${COLORS.green}" font-family="${FONT_MONO}" font-size="11.5" font-weight="700" letter-spacing="1.4">&gt; PROJECTS</text>
  ${tiles}
</svg>`;
}

// Render the game with one discrete clock for the cells, score and sprites.
export function renderActivitySvg(data) {
  const weeks = (data.calendarWeeks || []).slice(-COLS);
  const cells = Array.from({length:COLS*ROWS}, (_,i) => {
    const col = Math.floor(i/ROWS), row = i%ROWS;
    const days = weeks[col+weeks.length-COLS]?.contributionDays ?? [];
    const day = days.find((d,j)=>(d.weekday ?? j)===row);
    return {col, row, date:day?.date || `w${col}d${row}`, count:day?.contributionCount || 0};
  });
  const counts = cells.map(c=>c.count).filter(Boolean).sort((a,b)=>a-b);
  const palette = ['#161b22','#0e4429','#006d32','#26a641','#39d353'];
  const limits = [.25,.5,.75].map(q=>counts[Math.floor((counts.length-1)*q)]);
  const color = n => !n ? palette[0] : counts[0] === counts.at(-1) ? palette[2]
    : palette[1 + limits.filter(limit=>n>limit).length];
  const frames = planSnake(cells);
  const duration = frames.length*STEP_MS;
  const time = i => (i/frames.length).toFixed(6);
  const meals = frames.flatMap((f,i)=>f.food ? [i] : []);
  const hits = new Map(meals.map(i=>[frames[i].food,i]));
  const changes = [0,...meals];
  const common = `calcMode="discrete" begin="0ms" dur="${duration}ms" repeatCount="indefinite"`;
  const motion = (values, times) => `<animateTransform attributeName="transform" type="translate" ${common} values="${values.join(';')}"${times ? ` keyTimes="${times.map(time).join(';')}"` : ''}/>`;
  const text = (x,y,content,size,fill,extra='') =>
    `<text x="${x}" y="${y}" font-size="${size}" fill="${fill}" ${extra}>${content}</text>`;
  const grid = cells.map(cell=>{
    const {col,row,date,count} = cell;
    const rect = `<rect data-col="${col}" data-row="${row}" data-count="${count}" data-date="${escapeXml(date)}" x="${12*col+1}" y="${12*row+1}" width="10" height="10" rx="2" fill="${color(count)}"`;
    return !count ? rect+'/>' : rect+`><animate attributeName="fill" ${common} values="${color(count)};${palette[0]}" keyTimes="0;${time(hits.get(cell))}"/></rect>`;
  }).join('\n');
  const translate = pos => pos ? `${12*pos[0]} ${12*pos[1]}` : '-360 0';
  // Move the head and neck individually. Store the rest by cell, recording
  // only arrival/departure times so a full calendar stays under 1 MiB.
  const shades = ['#ffffff','#ffffff','#ffffff','#ffffff','#ffffff','#ffffff'];
  const switches = new Map();
  function toggle([x,y], step) {
    if (x<0 || x>=COLS) return;
    const key = x*ROWS+y;
    if (!switches.has(key)) switches.set(key, {x,y,times:[0]});
    switches.get(key).times.push(step);
  }
  for (let step=1; step<frames.length; step++) {
    const now = frames[step], prev = frames[step-1];
    // On a meal the tail stays in place, increasing the length by one.
    if (!now.food && prev.body.length>shades.length) toggle(prev.body.at(-1),step);
    if (now.body.length>shades.length) toggle(now.body[shades.length],step);
  }
  const tail = Array.from(switches.values(),({x,y,times})=>{
    const values = times.map((_,i)=>i%2).join(';');
    return `<rect id="tail-${x}-${y}" x="${12*x+1}" y="${12*y+1}" width="10" height="10" rx="2" fill="#ffffff" opacity="0"><animate attributeName="opacity" ${common} values="${values}" keyTimes="${times.map(time).join(';')}"/></rect>`;
  }).join('\n');
  const body = shades.slice(0,frames.at(-1).body.length).map((fill,i)=>{
    const pad = i===0 ? .25 : 1;
    return `<g id="segment-${i}" transform="translate(-360 0)">
      ${motion(frames.map(f=>translate(f.body[i])))}
      <rect x="${pad}" y="${pad}" width="${12-2*pad}" height="${12-2*pad}" rx="2" fill="${fill}"/>
      <path d="M2.5 2.5h6" stroke="#ffffff" opacity=".32"/>
    </g>`;
  }).reverse().join('\n');
  const eyes = [0,1].map(i=>{
    const values = frames.map(({body:[[x,y],[u,v]]})=>{
      const dx=x-u, dy=y-v, offset = i ? 2.5 : -2.5;
      return `${x*12+6+dx*2+dy*offset} ${y*12+6+dy*2+dx*offset}`;
    });
    return `<g id="eye-${i}" transform="translate(-360 0)">${motion(values)}<rect x="-1.25" y="-1.25" width="2.5" height="2.5" fill="#0d1117"/></g>`;
  }).join('');
  const marker = f => f.target ? translate([f.target.col,f.target.row]) : '-360 0';
  const target = `<g id="target" transform="translate(${marker(frames[0])})">
    ${motion(changes.map(i=>marker(frames[i])),changes)}
    <path d="M4 0H0V4M8 0H12V4M0 8V12H4M12 8V12H8" fill="none" stroke="#f0f6fc" stroke-width="2"/>
  </g>`;

  // A clipped strip of pixel glyphs per digit works inside an SVG <img>.
  const digits = Array.from({length:10}, (_,i)=> {
    const pixels = PIXEL_FONT_5X7[i].flatMap((line,r)=>[...line].map((v,c)=>v==='1'?`M${c} ${r}h1v1h-1Z`:'')).join('');
    return `<path transform="translate(0 ${i*8})" d="${pixels}"/>`;
  }).join('');
  function counter(field, x, y, min, size, fill) {
    const width = Math.max(min,String(frames.at(-1)[field]).length);
    const scale = Math.min(size, 122/(6*width));
    return `<g fill="${fill}" transform="translate(${x} ${y})" shape-rendering="crispEdges"><g transform="scale(${scale})" clip-path="url(#digits)">`+
      Array.from({length:width},(_,i)=>{
        const values = changes.map(step=>{
          const digit=String(frames[step][field]).padStart(width,'0')[i];
          return `${i*6} ${-8*digit}`;
        });
        return `<g id="${field}-${i}" transform="translate(${i*6} 0)">${motion(values,changes)}${digits}</g>`;
      }).join('')+'</g></g>';
  }
  const finish = frames.findIndex(f=>f.body.every(([x])=>x>=COLS));
  const banner = counts.length ? `<g id="finish" transform="translate(-800 0)">
    ${motion(['-800 0','0 0'],[0,finish])}
    <rect x="212" y="23" width="200" height="38" rx="4" fill="#0e131b" stroke="#39d353"/>
    <path d="M226 42h12m-6 -6v12m154 -6h12m-6 -6v12" stroke="#3fb950" stroke-width="3"/>
    ${renderPixelText({text:'BOARD CLEAR',x:312,y:35,pixelSize:2,fill:'#39d353',align:'center'})}
  </g>` : '';
  const progress = changes.map(i=>counts.length ? (frames[i].eaten*624/counts.length).toFixed(2) : '0');
  const stats = [
    ['CURRENT STREAK', data.currentStreak, '#f0f6fc'],
    ['BEST STREAK', data.longestStreak, '#f0f6fc'],
    ['PAST YEAR', data.totalContributions, '#f0f6fc'],
  ].map(([label,n,fill],i)=>{
    const y=104+43*i;
    return text(696,y,label,10.5,'#8b949e','letter-spacing="1"')+
      text(696,y+20,n+(i===2?'':n===1?' day':' days'),18,fill);
  }).join('');
  const legend = palette.slice(1).map((c,i)=>`<rect x="${549+i*15}" y="200" width="11" height="11" rx="2" fill="${c}"/>`).join('');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="860" height="244" viewBox="0 0 860 244" role="img" aria-label="Contribution Snake, 52 weeks, ${counts.length} active days, ${frames.at(-1).score} contributions" font-family="${FONT_MONO}" font-weight="700">
  <defs>
    <clipPath id="field"><rect x="-1" y="-1" width="626" height="86"/></clipPath>
    <clipPath id="digits"><rect width="60" height="7"/></clipPath>
    <linearGradient id="charge"><stop stop-color="#26a641"/><stop offset="1" stop-color="#39d353"/></linearGradient>
  </defs>
  <rect x="1" y="1" width="858" height="242" rx="11" fill="#111720" stroke="#222b38" stroke-width="2"/>
  <path d="M27 40H36V26H48V34H58" fill="none" stroke="#26a641" stroke-width="6"/>
  <rect x="54" y="29" width="10" height="10" rx="2" fill="#39d353"/><path d="M60 31h2v2h-2zm0 5h2v2h-2z"/>
  ${renderPixelText({text:'CONTRIBUTION SNAKE',x:76,y:26,pixelSize:2,fill:'#3fb950'})}
  ${text(651,38,'52 WEEKS',12,'#8b949e','text-anchor="end" letter-spacing="1.6"')}
  <rect x="18" y="59" width="644" height="104" rx="7" fill="#0d1117" stroke="#36465d"/>
  <path d="M18 73V59H32M648 59H662V73M18 149V163H32M648 163H662V149" fill="none" stroke="#36465d" stroke-width="2"/>
  <g transform="translate(28 69)"><g clip-path="url(#field)">
    ${grid}
    ${target}
    ${tail}
    ${body}
    ${eyes}
    ${banner}
  </g></g>
  ${text(28,211,'DAYS CLEARED',11.5,'#8b949e','letter-spacing="1"')}
  ${counter('eaten',139,198,3,2,'#f0f6fc')}
  ${text(180,211,'/ '+counts.length,14,'#8b949e')}
  <path d="M292 204v-4h4m5 0h4v4m0 5v4h-4m-5 0h-4v-4" fill="none" stroke="#f0f6fc" stroke-width="2"/>
  ${text(315,211,'NEXT TARGET',11,'#8b949e','letter-spacing="1"')}
  ${text(509,210,'LESS',10.5,'#8b949e')}${legend}${text(613,210,'MORE',10.5,'#8b949e')}
  <rect x="28" y="179" width="624" height="5" rx="2" fill="#36465d"/>
  <rect id="progress" x="28" y="179" width="0" height="5" rx="2" fill="url(#charge)"><animate attributeName="width" ${common} values="${progress.join(';')}" keyTimes="${changes.map(time).join(';')}"/></rect>
  <rect x="678" y="15" width="166" height="214" rx="8" fill="#0e131b" stroke="#222b38"/>
  <path d="M696 83H826" stroke="#222b38"/>
  <path fill="#3fb950" d="M699 29h7v2h2v8h-2v2h-7v-2h-2v-8h2z"/>
  <path fill="#0d1117" d="M702 31h2v8h-2z"/>
  ${text(717,40,'SCORE',12,'#3fb950','letter-spacing="2"')}
  ${counter('score',696,50,6,3,'#f0f6fc')}
  ${stats}
</svg>`;
  if (Buffer.byteLength(svg) >= 1024*1024) throw new Error('Snake card exceeds the 1 MiB limit');
  return {svg, snakeBuilt:true};
}

function spriteBaseColor(sprite) {
  if (sprite.palette.b) return sprite.palette.b;
  const counts = new Map();
  for (const row of sprite.rows) {
    for (const key of row) {
      if (key !== '.') counts.set(key, (counts.get(key) || 0) + 1);
    }
  }
  const [baseKey] = [...counts].sort((a, b) => b[1] - a[1])[0] || [];
  return sprite.palette[baseKey];
}

export function renderTechStackSvg(groups = [], sprites = new Map()) {
  const width = 860;
  const padX = 26;
  const maxPerRow = 9;
  const slotW = 72;
  const slotH = 96;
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
  const defsParts = [];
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

      const sprite = sprites.get(item.name);
      if (!sprite) throw new Error(`Missing resolved sprite for "${item.name}"`);
      const bx = sx + (slotW - 56) / 2;
      const by = sy + 5;
      const spriteMarkup = spriteToRects(sprite, 48 / sprite.size, bx + 4, by + 4);
      const badgeBorder = spriteBaseColor(sprite);

      const displayName = truncate(item.name, 10);
      const nameFontSize = displayName.length > 8 ? 9 : 10;

      const xpStartX = sx + 9.5;
      const xpY = sy + 84;
      let xpFill = escapeXml(item.color);
      if (Array.isArray(item.gradientColors) && item.gradientColors.length > 1) {
        const gradId = `ts-xp-grad-${globalSlotIdx}`;
        const filledWidth = Math.max(1, item.level) * 11 - 2;
        const stops = item.gradientColors
          .map((c, stopIdx, arr) => {
            const offset = ((stopIdx / (arr.length - 1)) * 100).toFixed(2).replace(/\.00$/, '');
            return `<stop offset="${offset}%" stop-color="${escapeXml(c)}"/>`;
          })
          .join('');
        defsParts.push(
          `<linearGradient id="${gradId}" x1="${xpStartX}" y1="${xpY}" x2="${xpStartX + filledWidth}" y2="${xpY}" gradientUnits="userSpaceOnUse">${stops}</linearGradient>`
        );
        xpFill = `url(#${gradId})`;
      }
      const xpSegs = Array.from({ length: 5 }, (_, seg) => {
        const segX = xpStartX + seg * 11;
        if (seg < item.level) {
          const begin = `${(seg * 0.2 + globalSlotIdx * 0.11).toFixed(2)}s`;
          return `<rect x="${segX}" y="${xpY}" width="9" height="5" rx="1" fill="${xpFill}"><animate attributeName="opacity" values="0.72;1;0.72" dur="2.0s" begin="${begin}" repeatCount="indefinite"/></rect>`;
        }
        return `<rect x="${segX}" y="${xpY}" width="9" height="5" rx="1" fill="#161b22" stroke="#212a38" stroke-width="0.6"/>`;
      }).join('');

      bodyParts.push(`
      <g>
        <rect x="${sx}" y="${sy}" width="${slotW}" height="${slotH}" rx="8" fill="#0d131c" stroke="#1e2736" stroke-width="1.2"/>
        <g shape-rendering="crispEdges">
          <rect x="${bx}" y="${by}" width="56" height="56" rx="8" fill="#0d1117" stroke="${escapeXml(badgeBorder)}" stroke-opacity="0.35" stroke-width="2"/>
          ${spriteMarkup}
        </g>
        <text x="${sx + slotW / 2}" y="${sy + 74}" text-anchor="middle" fill="${COLORS.textSecondary}" font-family="${FONT_MONO}" font-size="${nameFontSize}">${escapeXml(displayName)}</text>
        <g shape-rendering="crispEdges">${xpSegs}</g>
      </g>`);

      globalSlotIdx++;
    });
  }

  const titleText = `techstack: ${flatTitleEntries.join(', ')}`;
  const defsMarkup =
    defsParts.length > 0 ? `\n  <defs>\n    ${defsParts.join('\n    ')}\n  </defs>` : '';

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" role="img" aria-label="Tech Stack Inventory">
  <title>${escapeXml(titleText)}</title>${defsMarkup}
  <rect x="1" y="1" width="${width - 2}" height="${height - 2}" rx="10" fill="${COLORS.bgCard}" stroke="${COLORS.border}" stroke-width="1.5"/>
  <text x="26" y="32" fill="${COLORS.green}" font-family="${FONT_MONO}" font-size="11.5" font-weight="700" letter-spacing="1.4">&gt; TECH STACK</text>
  ${bodyParts.join('')}
</svg>`;
}

function buildProjectsReadmeBlock(repos) {
  const image = '<img src="./assets/projects.svg?v=1" width="100%" alt="Projects">';
  const links = repos.map((r) => `[${r.name}](${r.url})`).join(' · ');
  return `${image}\n\n${links}`;
}

async function updateReadmeProjectsBlock(repos) {
  const startMarker = '<!-- PROJECTS:START -->';
  const endMarker = '<!-- PROJECTS:END -->';
  const block = `${startMarker}\n${buildProjectsReadmeBlock(repos)}\n${endMarker}`;

  const original = await fs.readFile(README_PATH, 'utf8');
  const eol = original.includes('\r\n') ? '\r\n' : '\n';
  const normalizedBlock = block.replace(/\n/g, eol);

  // Drop the old separate PROJECTS heading image block when it is still present.
  let readme = original.replace(
    /[ \t]*<p align="center">\s*<img src="\.\/assets\/projects-heading\.svg"[^>]*\/?>\s*<\/p>[ \t]*\r?\n?/i,
    ''
  );

  const startIdx = readme.indexOf(startMarker);
  const endIdx = readme.indexOf(endMarker);

  if (startIdx !== -1 && endIdx !== -1 && endIdx >= startIdx) {
    const updated =
      readme.slice(0, startIdx) + normalizedBlock + readme.slice(endIdx + endMarker.length);
    if (updated !== original) {
      await fs.writeFile(README_PATH, updated, 'utf8');
      console.log(`[ok] Updated README.md projects block (${repos.length} tiles).`);
    }
    return;
  }

  // Add markers around an existing projects table or append if missing
  const tableMatch = readme.match(/<table\b[^>]*>[\s\S]*?<\/table>/i);
  if (tableMatch && tableMatch.index !== undefined) {
    const updated =
      readme.slice(0, tableMatch.index) +
      normalizedBlock +
      readme.slice(tableMatch.index + tableMatch[0].length);
    await fs.writeFile(README_PATH, updated, 'utf8');
    console.log(`[ok] Inserted markers and updated README.md (${repos.length} tiles).`);
  } else {
    const updated = readme.trimEnd() + eol + eol + normalizedBlock + eol;
    await fs.writeFile(README_PATH, updated, 'utf8');
    console.log(`[ok] Appended projects markers to README.md (${repos.length} tiles).`);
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

async function removeLegacyProjectFiles() {
  const existing = await fs.readdir(ASSETS_DIR);
  for (const name of existing) {
    if (/^card-\d+\.svg$/.test(name) || name === 'projects-heading.svg') {
      const stalePath = path.join(ASSETS_DIR, name);
      await fs.unlink(stalePath);
      console.log(`[ok] Removed ${path.relative(ROOT_DIR, stalePath)}`);
    }
  }
}

async function syncProjectAssetsAndReadme(repos) {
  await fs.mkdir(ASSETS_DIR, { recursive: true });
  const outPath = path.join(ASSETS_DIR, 'projects.svg');
  await fs.writeFile(outPath, renderProjectsSvg(repos).trim() + '\n', 'utf8');
  console.log(`[ok] Wrote ${path.relative(ROOT_DIR, outPath)}`);
  await removeLegacyProjectFiles();
  await updateReadmeProjectsBlock(repos);
}

async function fetchProjectsOnly() {
  const projectsConfig = await loadProjectsConfig();
  if (FORCE_SAMPLE) {
    console.log('USING SAMPLE DATA');
    return resolveSelectedProjects({
      config: projectsConfig,
      repoNodes: SAMPLE_DATA.repos,
      fetchSingleRepo: null,
    });
  }
  if (!TOKEN) {
    console.error('PROJECTS: real data fetch FAILED: GITHUB_TOKEN and GH_PAT are not set');
    process.exit(1);
  }
  const repoQuery = `
    query ($login: String!, $cursor: String) {
      user(login: $login) {
        repositories(
          first: 100
          after: $cursor
          ownerAffiliations: OWNER
          isFork: false
          orderBy: { field: STARGAZERS, direction: DESC }
        ) {
          pageInfo { hasNextPage endCursor }
          nodes {
            name
            description
            stargazerCount
            pushedAt
            url
            isArchived
            primaryLanguage { name color }
          }
        }
      }
    }
  `;
  const singleQuery = `
    query ($login: String!, $name: String!) {
      repository(owner: $login, name: $name) {
        name
        description
        stargazerCount
        pushedAt
        url
        isArchived
        primaryLanguage { name color }
      }
    }
  `;
  const repoNodes = [];
  let cursor = null;
  do {
    const res = await graphqlRequest(repoQuery, { login: USERNAME, cursor });
    const conn = res?.user?.repositories;
    if (!conn) throw new Error(`User "${USERNAME}" not found`);
    repoNodes.push(...(conn.nodes || []));
    cursor = conn.pageInfo?.hasNextPage ? conn.pageInfo.endCursor : null;
  } while (cursor);

  const fetchSingleRepo = async (repoName) => {
    try {
      const resSingle = await graphqlRequest(singleQuery, { login: USERNAME, name: repoName });
      return resSingle?.repository || null;
    } catch {
      return null;
    }
  };
  return resolveSelectedProjects({ config: projectsConfig, repoNodes, fetchSingleRepo });
}

async function loadTechStackSprites(techStackConfig) {
  const configuredItems = (techStackConfig.groups || []).flatMap((group) => group.items || []);
  const spriteEntries = await Promise.all(
    configuredItems.map(async (item) => [String(item.name || ''), await getSprite(item)])
  );
  return new Map(spriteEntries);
}

async function main() {
  if (PROJECTS_ONLY) {
    const repos = await fetchProjectsOnly();
    await syncProjectAssetsAndReadme(repos);
    return;
  }

  const techStackConfig = await loadTechStack();
  const sprites = await loadTechStackSprites(techStackConfig);

  await fs.mkdir(ASSETS_DIR, { recursive: true });
  if (TECHSTACK_ONLY) {
    const techStackGroups = resolveTechStack({
      config: techStackConfig,
      languageByteMap: new Map(),
    });
    const outPath = path.join(ASSETS_DIR, 'techstack.svg');
    await fs.writeFile(outPath, renderTechStackSvg(techStackGroups, sprites).trim() + '\n', 'utf8');
    console.log(`[ok] Wrote ${path.relative(ROOT_DIR, outPath)}`);
    await updateReadmeTechStack();
    return;
  }

  const data = await fetchGitHubData(techStackConfig);

  const activityResult = renderActivitySvg(data);

  const files = {
    'pixel-room.svg': renderPixelRoomSvg(data),
    'about.svg': renderAboutSvg(data),
    'stats.svg': renderStatsSvg(data),
    'projects.svg': renderProjectsSvg(data.repos),
    'techstack.svg': renderTechStackSvg(data.techStackGroups, sprites),
  };

  await removeLegacyProjectFiles();

  for (const [name, content] of Object.entries(files)) {
    const outPath = path.join(ASSETS_DIR, name);
    await fs.writeFile(outPath, content.trim() + '\n', 'utf8');
    console.log(`[ok] Wrote ${path.relative(ROOT_DIR, outPath)}`);
  }

  const activityOutPath = path.join(ASSETS_DIR, 'activity.svg');
  if (activityResult.snakeBuilt) {
    // Write to a staging file first so verify-snake.mjs inspects the file on disk
    // and never overwrites an existing valid activity.svg on verification failure.
    const tmpActivityPath = path.join(ASSETS_DIR, '.activity.verify.tmp.svg');
    await fs.writeFile(tmpActivityPath, activityResult.svg.trim() + '\n', 'utf8');
    const verifyRes = await verifySnakeFile(tmpActivityPath);
    if (!verifyRes.ok) {
      await fs.unlink(tmpActivityPath).catch(() => {});
      throw new Error('activity.svg snake verification failed; existing assets/activity.svg left untouched');
    }
    await fs.rename(tmpActivityPath, activityOutPath);
    console.log(`[ok] Wrote ${path.relative(ROOT_DIR, activityOutPath)}`);
  } else {
    await fs.writeFile(activityOutPath, activityResult.svg.trim() + '\n', 'utf8');
    console.log(`[ok] Wrote static ${path.relative(ROOT_DIR, activityOutPath)}`);
  }

  await updateReadmeProjectsBlock(data.repos);
  await updateReadmeTechStack();

  console.log('[tip] Open scripts/test-img.html in Chrome to inspect assets/activity.svg inside <img>.');
}

const isMainModule =
  process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url;

if (isMainModule) {
  main().catch((err) => {
    console.error('[error]', err);
    process.exit(1);
  });
}
