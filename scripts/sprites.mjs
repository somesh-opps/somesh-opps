// scripts/sprites.mjs
// Turns any tech name into a pixel-art sprite. No network, no manual drawing.
//
//   import { getSprite } from "./sprites.mjs";
//   const s = await getSprite("React");          // { size, palette, rows, source }
//
// Order of priority for every tech:
//   1. scripts/pixel-icons.manual.json   (hand-drawn or hand-edited sprites always win)
//   2. generated from the real logo path in the "simple-icons" package
//   3. error (never letters, never a wrong badge)
//
// CLI:
//   node scripts/sprites.mjs preview React Docker Rust    -> ASCII + preview/sprites.svg
//   node scripts/sprites.mjs check                         -> checks every tech in techstack.config.json
//
// Needs (only when a sprite is generated): npm i simple-icons @resvg/resvg-js

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const MANUAL_FILE = path.join(__dirname, "pixel-icons.manual.json");
const DEFAULT_SIZE = 24; // grid cells per side. 16 = chunky, 24 = balanced, 32 = detailed. Per-item "size" overrides this.

// Names that do not map to a simple-icons slug by simple lowercasing.
const ALIASES = {
  "c++": "cplusplus", "c#": "csharp", "f#": "fsharp", ".net": "dotnet",
  "node.js": "nodedotjs", "nodejs": "nodedotjs", "node": "nodedotjs",
  "vue.js": "vuedotjs", "vue": "vuedotjs", "next.js": "nextdotjs", "nextjs": "nextdotjs",
  "express": "express", "esp32": "espressif", "esp8266": "espressif",
  "k8s": "kubernetes", "postgres": "postgresql", "mongo": "mongodb",
  "js": "javascript", "ts": "typescript", "aws": "amazonwebservices",
  "gcp": "googlecloud", "html": "html5", "css": "css3", "tailwind": "tailwindcss",
  "raspberry pi": "raspberrypi", "vs code": "visualstudiocode", "vscode": "visualstudiocode",
  "ml": "tensorflow", "opencv": "opencv", "scikit-learn": "scikitlearn",
};

export function slugify(name, override) {
  if (override) return String(override).toLowerCase();
  const key = String(name).trim().toLowerCase();
  if (ALIASES[key]) return ALIASES[key];
  return key.replace(/\+/g, "plus").replace(/#/g, "sharp").replace(/\./g, "dot").replace(/[^a-z0-9]/g, "");
}

function loadManual() {
  try { return JSON.parse(fs.readFileSync(MANUAL_FILE, "utf8")); } catch { return {}; }
}

// ---------- colour helpers ----------
const hex2rgb = (h) => { h = h.replace("#", ""); return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)); };
const rgb2hex = (c) => "#" + c.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0")).join("");
const lum = ([r, g, b]) => {
  const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
};
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const lighten = (c, t) => mix(c, [255, 255, 255], t);
const darken = (c, t) => mix(c, [0, 0, 0], t);

function readableBase(hex) {
  let c = hex2rgb(hex);
  // very dark brand colours disappear on the dark tile: lift them
  let guard = 0;
  while (lum(c) < 0.12 && guard++ < 12) c = lighten(c, 0.18);
  return c;
}

// ---------- rasterise ----------
async function loadIcon(slug) {
  let si;
  try { si = await import("simple-icons"); } catch {
    throw new Error('package "simple-icons" is not installed (npm i simple-icons @resvg/resvg-js)');
  }
  const icon = Object.values(si).find((v) => v && typeof v === "object" && v.slug === slug);
  if (!icon) return null;
  return { path: icon.path, hex: icon.hex, title: icon.title };
}

async function rasterise(svgPath, px = 256) {
  let Resvg;
  try { ({ Resvg } = await import("@resvg/resvg-js")); } catch {
    throw new Error('package "@resvg/resvg-js" is not installed (npm i simple-icons @resvg/resvg-js)');
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="${svgPath}" fill="#fff"/></svg>`;
  const r = new Resvg(svg, { fitTo: { mode: "width", value: px }, background: "rgba(0,0,0,0)" });
  const img = r.render();
  return { w: img.width, h: img.height, data: img.pixels }; // RGBA
}

function alphaAt(img, x, y) { return img.data[(y * img.w + x) * 4 + 3] / 255; }

// crop to bounding box, pad to square, return coverage grid size x size (0..1 per cell)
function toCoverage(img, size, margin) {
  let x0 = img.w, y0 = img.h, x1 = -1, y1 = -1;
  for (let y = 0; y < img.h; y++) for (let x = 0; x < img.w; x++) {
    if (alphaAt(img, x, y) > 0.5) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  }
  if (x1 < 0) throw new Error("empty logo");
  const bw = x1 - x0 + 1, bh = y1 - y0 + 1, side = Math.max(bw, bh);
  const ox = x0 - (side - bw) / 2, oy = y0 - (side - bh) / 2;
  const inner = size - 2 * margin;
  const cell = side / inner;
  const cov = Array.from({ length: size }, () => new Array(size).fill(0));
  let totalOn = 0;
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (alphaAt(img, x, y) > 0.5) totalOn++;
  const targetRatio = totalOn / (side * side); // how much of the square the logo really covers
  for (let gy = 0; gy < inner; gy++) for (let gx = 0; gx < inner; gx++) {
    const sx0 = Math.max(0, Math.floor(ox + gx * cell)), sx1 = Math.min(img.w, Math.ceil(ox + (gx + 1) * cell));
    const sy0 = Math.max(0, Math.floor(oy + gy * cell)), sy1 = Math.min(img.h, Math.ceil(oy + (gy + 1) * cell));
    let sum = 0, n = 0;
    for (let y = sy0; y < sy1; y++) for (let x = sx0; x < sx1; x++) { sum += alphaAt(img, x, y); n++; }
    cov[gy + margin][gx + margin] = n ? sum / n : 0;
  }
  return { cov, targetRatio, inner };
}

// pick the threshold whose ON-cell ratio best matches the real logo's ink ratio
function binarise(cov, size, margin, targetRatio, inner) {
  let best = 0.5, bestErr = Infinity;
  for (let t = 0.2; t <= 0.8; t += 0.02) {
    let on = 0;
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if (cov[y][x] >= t) on++;
    const err = Math.abs(on / (inner * inner) - targetRatio);
    if (err < bestErr) { bestErr = err; best = t; }
  }
  return cov.map((row) => row.map((v) => (v >= best ? 1 : 0)));
}

function removeNoise(g, size) {
  const n = (x, y) => (x >= 0 && y >= 0 && x < size && y < size ? g[y][x] : 0);
  const out = g.map((r) => r.slice());
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    if (g[y][x] && !(n(x - 1, y) || n(x + 1, y) || n(x, y - 1) || n(x, y + 1))) out[y][x] = 0;
  }
  return out;
}

function recentre(g, size) {
  let x0 = size, y0 = size, x1 = -1, y1 = -1;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if (g[y][x]) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  if (x1 < 0) return g;
  const dx = Math.floor((size - (x1 - x0 + 1)) / 2) - x0, dy = Math.floor((size - (y1 - y0 + 1)) / 2) - y0;
  const out = Array.from({ length: size }, () => new Array(size).fill(0));
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if (g[y][x]) out[y + dy][x + dx] = 1;
  return out;
}

// 3-tone pixel-art shading: light on top/left edges, dark on bottom/right edges
function shade(g, size, hex) {
  const base = readableBase(hex);
  const palette = { b: rgb2hex(base), l: rgb2hex(lighten(base, 0.38)), d: rgb2hex(darken(base, 0.32)) };
  const n = (x, y) => (x >= 0 && y >= 0 && x < size && y < size ? g[y][x] : 0);
  const rows = [];
  for (let y = 0; y < size; y++) {
    let s = "";
    for (let x = 0; x < size; x++) {
      if (!g[y][x]) { s += "."; continue; }
      const dark = !n(x, y + 1) || !n(x + 1, y);
      const light = !n(x, y - 1) || !n(x - 1, y);
      s += dark && !light ? "d" : light && !dark ? "l" : "b";
    }
    rows.push(s);
  }
  return { palette, rows };
}

async function generate(slug, size) {
  const icon = await loadIcon(slug);
  if (!icon) return null;
  const margin = size >= 20 ? 1 : 1;
  const img = await rasterise(icon.path, 256);
  const { cov, targetRatio, inner } = toCoverage(img, size, margin);
  let g = binarise(cov, size, margin, targetRatio, inner);
  g = removeNoise(g, size);
  g = recentre(g, size);
  const { palette, rows } = shade(g, size, icon.hex);
  return { size, palette, rows, title: icon.title };
}

function validate(slug, s) {
  if (!s || !Array.isArray(s.rows) || !s.palette) throw new Error(`sprite "${slug}" is malformed`);
  const size = s.size || s.rows.length;
  if (s.rows.length !== size) throw new Error(`sprite "${slug}": ${s.rows.length} rows, expected ${size}`);
  for (const r of s.rows) {
    if (r.length !== size) throw new Error(`sprite "${slug}": a row has ${r.length} chars, expected ${size}`);
    for (const ch of r) if (ch !== "." && !s.palette[ch]) throw new Error(`sprite "${slug}": palette key "${ch}" is undefined`);
  }
  return { ...s, size };
}

/**
 * @param {string|{name:string, icon?:string, size?:number}} item  tech name or config item
 * @returns {Promise<{size:number,palette:Object,rows:string[],source:string,slug:string}>}
 */
export async function getSprite(item) {
  const name = typeof item === "string" ? item : item.name;
  const slug = slugify(name, typeof item === "object" ? item.icon : undefined);
  const size = (typeof item === "object" && item.size) || DEFAULT_SIZE;
  const manual = loadManual();
  if (manual[slug]) return { ...validate(slug, manual[slug]), source: "manual", slug };
  const gen = await generate(slug, size);
  if (!gen) throw new Error(`SPRITE MISSING: "${name}" (tried slug "${slug}"). Set "icon": "<simple-icons slug>" on that item in techstack.config.json or add a hand-drawn sprite to scripts/pixel-icons.manual.json`);
  return { ...validate(slug, gen), source: "generated", slug };
}

export function spriteToRects(s, cellPx, ox = 0, oy = 0) {
  // merges horizontal runs of the same colour into one <rect>
  const out = [];
  s.rows.forEach((row, y) => {
    let x = 0;
    while (x < row.length) {
      const ch = row[x];
      if (ch === ".") { x++; continue; }
      let e = x; while (e + 1 < row.length && row[e + 1] === ch) e++;
      out.push(`<rect x="${ox + x * cellPx}" y="${oy + y * cellPx}" width="${(e - x + 1) * cellPx}" height="${cellPx}" fill="${s.palette[ch]}"/>`);
      x = e + 1;
    }
  });
  return out.join("");
}

// ---------- CLI ----------
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [cmd, ...rest] = process.argv.slice(2);
  let names = rest;
  if (cmd === "check") {
    const cfg = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "techstack.config.json"), "utf8"));
    names = cfg.groups.flatMap((g) => g.items);
  } else if (cmd !== "preview") {
    console.log("usage: node scripts/sprites.mjs preview <Tech> [<Tech> ...]\n       node scripts/sprites.mjs check");
    process.exit(0);
  }
  let fail = 0; const sheet = [];
  for (const it of names) {
    const label = typeof it === "string" ? it : it.name;
    try {
      const s = await getSprite(it);
      const colours = new Set(s.rows.join("").replace(/\./g, "")).size;
      console.log(`\n${label}  slug=${s.slug}  source=${s.source}  size=${s.size}  colours=${colours}`);
      console.log(s.rows.map((r) => r.replace(/\./g, " ").replace(/[^ ]/g, "#")).join("\n"));
      sheet.push({ label, s });
    } catch (e) { fail++; console.error(`\n${label}: ${e.message}`); }
  }
  fs.mkdirSync(path.join(__dirname, "..", "preview"), { recursive: true });
  const cols = 6, cell = 8, pad = 14, W = cols * (16 * cell + pad) + pad;
  const rowsN = Math.ceil(sheet.length / cols) || 1, H = rowsN * (16 * cell + pad + 16) + pad;
  const body = sheet.map(({ label, s }, i) => {
    const x = pad + (i % cols) * (16 * cell + pad), y = pad + Math.floor(i / cols) * (16 * cell + pad + 16);
    const px = (16 * cell) / s.size;
    return `<g><rect x="${x - 2}" y="${y - 2}" width="${16 * cell + 4}" height="${16 * cell + 4}" fill="#0d1117" stroke="#30363d"/>${spriteToRects(s, px, x, y)}<text x="${x}" y="${y + 16 * cell + 14}" font-family="monospace" font-size="11" fill="#9da7b3">${label}</text></g>`;
  }).join("");
  fs.writeFileSync(path.join(__dirname, "..", "preview", "sprites.svg"), `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" shape-rendering="crispEdges"><rect width="100%" height="100%" fill="#0a0f14"/>${body}</svg>`);
  console.log("\nwrote preview/sprites.svg (open it in a browser)");
  process.exit(fail ? 1 : 0);
}
