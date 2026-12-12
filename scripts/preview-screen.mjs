#!/usr/bin/env node
// Renders each monitor screen page as a static 214x122 SVG and PNG preview.
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Resvg } from '@resvg/resvg-js';
import { getSprite } from './sprites.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const PREVIEW_DIR = path.join(ROOT_DIR, 'preview');

const mod = await import('./generate.mjs');

// Reuse the 64x64 avatar already embedded in about.svg, so the preview does not
// depend on profileimage.jpeg or on the slow pure-JS JPEG fallback decoder.
let avatarDataUri = mod.generatePixelPlaceholderAvatar64();
try {
  const about = await fs.readFile(path.join(ROOT_DIR, 'assets', 'about.svg'), 'utf8');
  const match = about.match(/href="(data:image\/png;base64,[^"]+)"/);
  if (match) avatarDataUri = match[1];
} catch {}

const projectsConfig = await mod.loadProjectsConfig();
const repos = await mod.resolveSelectedProjects({
  config: projectsConfig,
  repoNodes: mod.SAMPLE_DATA.repos,
  fetchSingleRepo: null,
});

const techStackConfig = await mod.loadTechStackConfig();
const techStackGroups = mod.resolveTechStack({
  config: techStackConfig,
  languageByteMap: new Map(Object.entries(mod.SAMPLE_DATA.languageBytes)),
});

const sprites = new Map(
  await Promise.all(
    (techStackConfig.groups || [])
      .flatMap((group) => group.items || [])
      .map(async (item) => [String(item.name), await getSprite(item)])
  )
);

// Prefer the real counts/grid already in assets/activity.svg so the preview
// matches the cards on the profile.
async function loadActivityFromAsset() {
  try {
    const svg = await fs.readFile(path.join(ROOT_DIR, 'assets', 'activity.svg'), 'utf8');
    const rects = [...svg.matchAll(/data-col="(\d+)" data-row="(\d+)" data-count="(\d+)" data-date="([^"]*)"/g)];
    if (!rects.length) return null;
    const weeks = Array.from({ length: 52 }, () => ({
      contributionDays: Array.from({ length: 7 }, () => ({ contributionCount: 0, weekday: 0, date: '' })),
    }));
    for (const [, col, row, count, date] of rects) {
      weeks[Number(col)].contributionDays[Number(row)] = {
        contributionCount: Number(count),
        weekday: Number(row),
        date,
      };
    }
    const labelValue = (label) => {
      const match = svg.match(new RegExp(`${label}</text>\\s*<text[^>]*>([^<]+)`));
      return match ? match[1].trim() : null;
    };
    const current = labelValue('CURRENT STREAK');
    const best = labelValue('BEST STREAK');
    const year = labelValue('THIS YEAR');
    if (!current || !best || !year) return null;
    return {
      currentStreak: parseInt(current, 10),
      longestStreak: parseInt(best, 10),
      totalContributions: parseInt(year, 10),
      calendarWeeks: weeks,
    };
  } catch {
    return null;
  }
}

const activity = await loadActivityFromAsset();

const data = {
  ...mod.SAMPLE_DATA,
  ...(activity || {}),
  repos,
  techStackGroups,
  avatarDataUri,
  weatherScene: 'clear_day',
};

const pages = mod.buildScreenPages(data, sprites);
const { x, y, w, h } = mod.SCREEN_GEOMETRY;

await fs.mkdir(PREVIEW_DIR, { recursive: true });

const written = [];
for (let i = 0; i < pages.length; i++) {
  const page = pages[i];
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${x} ${y} ${w} ${h}" width="${w}" height="${h}">
  <defs>
    <pattern id="scan" width="4" height="3" patternUnits="userSpaceOnUse">
      <rect width="4" height="1" fill="#000000" />
    </pattern>
  </defs>
  <rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#090f16" />
  ${page.body}
  <rect x="${x}" y="${y}" width="${w}" height="${h}" fill="url(#scan)" opacity="0.06" />
</svg>`;

  const n = i + 1;
  const svgPath = path.join(PREVIEW_DIR, `screen-${n}.svg`);
  const pngPath = path.join(PREVIEW_DIR, `screen-${n}.png`);
  await fs.writeFile(svgPath, `${svg.trim()}\n`, 'utf8');
  const png = new Resvg(svg, { fitTo: { mode: 'width', value: w * 2 } }).render().asPng();
  await fs.writeFile(pngPath, png);
  written.push(path.relative(ROOT_DIR, svgPath), path.relative(ROOT_DIR, pngPath));
  console.log(`[preview] ${page.name} -> preview/screen-${n}.svg + preview/screen-${n}.png`);
}

console.log(written.join('\n'));
