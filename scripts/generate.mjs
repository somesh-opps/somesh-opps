#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const ASSETS_DIR = path.join(ROOT_DIR, 'assets');
const PROFILE_IMAGE_PATH = path.join(ROOT_DIR, 'profileimage.jpeg');
const MAX_AVATAR_BYTES = 150 * 1024;

const USERNAME = process.env.GITHUB_USERNAME || 'somesh-opps';
const TOKEN = process.env.GITHUB_TOKEN || process.env.GH_TOKEN || '';
const FORCE_SAMPLE = process.argv.includes('--sample');

const FONT_MONO =
  "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, 'Liberation Mono', 'Courier New', monospace";
const FONT_SANS =
  "-apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif";

const COLORS = {
  bgDark: '#0d1117',
  bgDeep: '#0a0f14',
  deckSurface: '#131922',
  deckBorder: '#242e3d',
  cassetteBody: '#18202b',
  cassetteBorder: '#2c384a',
  cream: '#f0e9d8',
  beige: '#ddd5c0',
  creamBorder: '#c8bfa8',
  blue: '#2f74c0',
  darkBlue: '#1f4e8c',
  lightBlue: '#8fb8e8',
  inkDark: '#181c22',
  inkMuted: '#4b5563',
  textLight: '#f0f6fc',
  textMuted: '#8b949e',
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

// 52 weeks summing to 190 contributions (last 26 weeks show peaks and valleys)
const SAMPLE_WEEKS = [
  0, 2, 1, 0, 3, 5, 2, 0, 1, 4, 6, 3, 0,
  1, 2, 0, 4, 8, 5, 2, 1, 0, 3, 6, 4, 2,
  1, 3, 7, 11, 6, 2, 0, 4, 9, 13, 8, 3, 1,
  0, 5, 10, 14, 7, 4, 2, 6, 12, 8, 5, 4, 2,
];

const SAMPLE_DATA = {
  username: 'somesh-opps',
  name: 'Somesh Kumar Sahoo',
  bio: 'Flutter & Full-Stack Developer | IoT & Embedded Systems | Cloud & Edge AI | React • FastAPI • MongoDB',
  location: 'India',
  company: 'University of Engineering and Management',
  followers: 8,
  publicRepos: 13,
  year: 2026,
  avatarDataUri: null,
  totalContributions: 190,
  currentStreak: 0,
  longestStreak: 6,
  weeklyContributions: SAMPLE_WEEKS,
  repos: [
    {
      name: 'someshkumarsahoo.github.io',
      description: 'Personal website and developer portfolio hosted on GitHub Pages',
      stars: 4,
      language: 'HTML',
      languageColor: LANG_COLORS.HTML,
      url: 'https://github.com/somesh-opps/someshkumarsahoo.github.io',
    },
    {
      name: 'a-larm',
      description: 'A-LARM converts raw spacecraft observations into understandable alerts and telemetry',
      stars: 3,
      language: 'Python',
      languageColor: LANG_COLORS.Python,
      url: 'https://github.com/somesh-opps/a-larm',
    },
    {
      name: 'AEGIS-Guardian',
      description: 'AEGIS Mission Control (also referred to as AEGIS Guardian) emergency detection platform',
      stars: 3,
      language: 'TypeScript',
      languageColor: LANG_COLORS.TypeScript,
      url: 'https://github.com/somesh-opps/AEGIS-Guardian',
    },
    {
      name: 'SmartPark',
      description: 'SmartPark is an end-to-end smart parking system designed for real-time slot tracking',
      stars: 3,
      language: 'Dart',
      languageColor: LANG_COLORS.Dart,
      url: 'https://github.com/somesh-opps/SmartPark',
    },
    {
      name: 'portal',
      description: 'Interactive contest and project portal built with modern web animations',
      stars: 3,
      language: 'TypeScript',
      languageColor: LANG_COLORS.TypeScript,
      url: 'https://github.com/somesh-opps/portal',
    },
    {
      name: 'portfolio',
      description: 'My personal portfolio website',
      stars: 3,
      language: 'TypeScript',
      languageColor: LANG_COLORS.TypeScript,
      url: 'https://github.com/somesh-opps/portfolio',
    },
    {
      name: 'CropIntel',
      description: 'AI-powered smart farm assistant with crop health analysis and voice guidance',
      stars: 2,
      language: 'Dart',
      languageColor: LANG_COLORS.Dart,
      url: 'https://github.com/somesh-opps/CropIntel',
    },
    {
      name: 'MoneyMirrorAI',
      description: 'Intelligent personal financial twin and analytics platform powered by AI',
      stars: 2,
      language: 'TypeScript',
      languageColor: LANG_COLORS.TypeScript,
      url: 'https://github.com/somesh-opps/MoneyMirrorAI',
    },
  ],
  languages: [
    { name: 'TypeScript', percent: 45, color: LANG_COLORS.TypeScript },
    { name: 'Dart', percent: 26, color: LANG_COLORS.Dart },
    { name: 'Python', percent: 16, color: LANG_COLORS.Python },
    { name: 'HTML', percent: 5, color: LANG_COLORS.HTML },
    { name: 'C++', percent: 3, color: LANG_COLORS['C++'] },
  ],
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

function wrapTwoLines(text = '', maxPerLine = 66) {
  const words = String(text).replace(/\s+/g, ' ').trim().split(' ');
  const lines = ['', ''];
  let idx = 0;
  for (const word of words) {
    if (idx === 0) {
      const candidate = lines[0] ? `${lines[0]} ${word}` : word;
      if (candidate.length <= maxPerLine) {
        lines[0] = candidate;
      } else {
        idx = 1;
        lines[1] = word;
      }
    } else {
      const candidate = lines[1] ? `${lines[1]} ${word}` : word;
      if (candidate.length <= maxPerLine) {
        lines[1] = candidate;
      } else {
        lines[1] = truncate(candidate, maxPerLine);
        break;
      }
    }
  }
  return lines;
}

function langColor(name, apiColor) {
  return LANG_COLORS[name] || apiColor || '#8b949e';
}

/**
 * Generates a crisp 128x128 PNG data URI in pure Node (zero dependencies)
 * as an offline fallback avatar so <image href="data:image/png;base64,..."> always renders.
 */
function generateFallbackAvatarPngDataUri() {
  const size = 128;
  const raw = Buffer.alloc((size * 4 + 1) * size);
  const cx = size / 2;
  const cy = size / 2;

  // Simple 5x7 pixel bitmap for "S"
  const glyphS = [
    '01110',
    '10001',
    '10000',
    '01110',
    '00001',
    '10001',
    '01110',
  ];

  for (let y = 0; y < size; y++) {
    const rowStart = y * (size * 4 + 1);
    raw[rowStart] = 0; // filter type 0
    for (let x = 0; x < size; x++) {
      const dx = x - cx;
      const dy = y - cy;
      const dist = Math.hypot(dx, dy);

      // Gradient deep-blue/slate background with subtle vinyl grooves
      const t = y / size;
      let r = Math.round(16 + t * 18);
      let g = Math.round(32 + t * 42);
      let b = Math.round(58 + t * 72);

      // Subtle concentric cassette/vinyl rings
      if (dist > 24 && dist < 56 && Math.round(dist) % 6 === 0) {
        r += 10;
        g += 16;
        b += 26;
      }

      // Inner cream badge circle
      if (dist <= 30) {
        r = 240;
        g = 233;
        b = 216;
      }

      // Draw crisp centered "S" monogram in primary blue inside cream badge
      const gx = Math.floor((x - (cx - 15)) / 6);
      const gy = Math.floor((y - (cy - 21)) / 6);
      if (gy >= 0 && gy < 7 && gx >= 0 && gx < 5 && glyphS[gy][gx] === '1') {
        r = 47;
        g = 116;
        b = 192;
      }

      const px = rowStart + 1 + x * 4;
      raw[px] = r;
      raw[px + 1] = g;
      raw[px + 2] = b;
      raw[px + 3] = 255;
    }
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
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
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

async function loadAvatarDataUri() {
  try {
    let buf = await fs.readFile(PROFILE_IMAGE_PATH);
    if (buf.length > MAX_AVATAR_BYTES) {
      try {
        const { default: sharp } = await import('sharp');
        buf = await sharp(buf)
          .resize(256, 256, { fit: 'cover', position: 'centre' })
          .jpeg({ quality: 84 })
          .toBuffer();
      } catch (resizeErr) {
        console.warn(
          `[warn] profileimage.jpeg is ${(buf.length / 1024).toFixed(1)} KB (> 150 KB) and sharp is unavailable (${resizeErr.message}); embedding original image.`
        );
      }
    }
    console.log(`[ok] Loaded local avatar (${(buf.length / 1024).toFixed(1)} KB) from profileimage.jpeg.`);
    return `data:image/jpeg;base64,${buf.toString('base64')}`;
  } catch (err) {
    console.warn(`[warn] Could not read profileimage.jpeg (${err.message}); using fallback placeholder avatar.`);
    return generateFallbackAvatarPngDataUri();
  }
}

function computeStreaks(days) {
  let longest = 0;
  let running = 0;
  for (const d of days) {
    if (d.contributionCount > 0) {
      running += 1;
      if (running > longest) longest = running;
    } else {
      running = 0;
    }
  }

  let current = 0;
  if (days.length > 0) {
    let idx = days.length - 1;
    // If today has 0 contributions so far, allow yesterday's active streak
    if (days[idx].contributionCount === 0 && idx > 0 && days[idx - 1].contributionCount > 0) {
      idx -= 1;
    }
    while (idx >= 0 && days[idx].contributionCount > 0) {
      current += 1;
      idx -= 1;
    }
  }
  return { currentStreak: current, longestStreak: longest };
}

async function fetchGitHubData() {
  const avatarDataUri = await loadAvatarDataUri();

  if (FORCE_SAMPLE) {
    console.log('[info] --sample flag set; using hardcoded sample data.');
    return {
      ...SAMPLE_DATA,
      avatarDataUri,
    };
  }

  if (!TOKEN) {
    console.log('[info] GITHUB_TOKEN not set; using hardcoded sample data.');
    return {
      ...SAMPLE_DATA,
      avatarDataUri,
    };
  }

  const query = `
    query ($login: String!) {
      user(login: $login) {
        name
        bio
        location
        company
        followers {
          totalCount
        }
        repositories(
          first: 100
          ownerAffiliations: OWNER
          isFork: false
          privacy: PUBLIC
          orderBy: { field: STARGAZERS, direction: DESC }
        ) {
          totalCount
          nodes {
            name
            description
            stargazerCount
            url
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
              }
            }
          }
        }
      }
    }
  `;

  try {
    const res = await fetch('https://api.github.com/graphql', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${TOKEN}`,
        'Content-Type': 'application/json',
        'User-Agent': 'somesh-opps-mixtape-generator',
      },
      body: JSON.stringify({ query, variables: { login: USERNAME } }),
    });

    if (!res.ok) {
      throw new Error(`GitHub GraphQL HTTP ${res.status}`);
    }

    const json = await res.json();
    if (json.errors?.length) {
      throw new Error(json.errors.map((e) => e.message).join('; '));
    }

    const user = json.data?.user;
    if (!user) {
      throw new Error(`User "${USERNAME}" not found`);
    }

    const repoNodes = user.repositories?.nodes || [];
    const repos = repoNodes.slice(0, 8).map((r) => ({
      name: r.name,
      description: r.description || 'No description provided',
      stars: r.stargazerCount ?? 0,
      language: r.primaryLanguage?.name || 'Code',
      languageColor: langColor(r.primaryLanguage?.name, r.primaryLanguage?.color),
      url: r.url || `https://github.com/${USERNAME}/${r.name}`,
    }));

    // Aggregate real language bytes across all owned non-fork public repos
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

    const totalBytes = Array.from(byteTotals.values()).reduce((s, v) => s + v.bytes, 0);
    const languages = Array.from(byteTotals.entries())
      .sort((a, b) => b[1].bytes - a[1].bytes)
      .slice(0, 5)
      .map(([name, info]) => ({
        name,
        percent: totalBytes > 0 ? Math.max(1, Math.round((info.bytes / totalBytes) * 100)) : 0,
        color: langColor(name, info.color),
      }));

    const cal = user.contributionsCollection?.contributionCalendar;
    const rawWeeks = cal?.weeks || [];
    const weeklyTotals = rawWeeks.map((w) =>
      (w.contributionDays || []).reduce((sum, d) => sum + (d.contributionCount || 0), 0)
    );
    const weeklyContributions = weeklyTotals.slice(-52);
    while (weeklyContributions.length < 52) {
      weeklyContributions.unshift(0);
    }

    const allDays = rawWeeks.flatMap((w) => w.contributionDays || []);
    const { currentStreak, longestStreak } = computeStreaks(allDays);

    console.log(`[ok] Fetched live GitHub data for @${USERNAME}.`);
    return {
      username: USERNAME,
      name: user.name || USERNAME,
      bio: user.bio || SAMPLE_DATA.bio,
      location: user.location || '',
      company: user.company || '',
      followers: user.followers?.totalCount ?? 0,
      publicRepos: user.repositories?.totalCount ?? repoNodes.length,
      year: new Date().getFullYear(),
      avatarDataUri,
      totalContributions: cal?.totalContributions ?? 0,
      currentStreak,
      longestStreak,
      weeklyContributions,
      repos: repos.length ? repos : SAMPLE_DATA.repos,
      languages: languages.length ? languages : SAMPLE_DATA.languages,
    };
  } catch (err) {
    console.warn(`[warn] GitHub API failed (${err.message}); falling back to sample data.`);
    return {
      ...SAMPLE_DATA,
      avatarDataUri,
    };
  }
}

function renderEqualizerBar({ x, width, baseY, height, rx, fill, idx, animated, minBounceHeight = 3 }) {
  const y = baseY - height;
  if (!animated) {
    return `<rect x="${x}" y="${y}" width="${width}" height="${height}" rx="${rx}" fill="${fill}" />`;
  }
  const lowH = Number(Math.max(minBounceHeight, height * 0.65).toFixed(1));
  const lowY = Number((baseY - lowH).toFixed(1));
  const dur = (1.0 + ((idx * 37) % 9) / 10).toFixed(1);
  const begin = `-${(idx * 0.17).toFixed(2)}s`;
  return `<rect x="${x}" y="${y}" width="${width}" height="${height}" rx="${rx}" fill="${fill}">
      <animate attributeName="height" values="${height};${lowH};${height}" dur="${dur}s" begin="${begin}" repeatCount="indefinite" calcMode="spline" keyTimes="0;0.5;1" keySplines="0.45 0 0.55 1;0.45 0 0.55 1" />
      <animate attributeName="y" values="${y};${lowY};${y}" dur="${dur}s" begin="${begin}" repeatCount="indefinite" calcMode="spline" keyTimes="0;0.5;1" keySplines="0.45 0 0.55 1;0.45 0 0.55 1" />
    </rect>`;
}

function renderCreamCardChrome({ id, width = 860, height, title }) {
  return `
  <defs>
    <clipPath id="${id}-card-clip">
      <rect x="1" y="1" width="${width - 2}" height="${height - 2}" rx="10" />
    </clipPath>
    <linearGradient id="${id}-header-grad" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="${COLORS.blue}" />
      <stop offset="100%" stop-color="${COLORS.darkBlue}" />
    </linearGradient>
    <filter id="${id}-inner-shadow" x="-5%" y="-5%" width="110%" height="110%">
      <feDropShadow dx="0" dy="2" stdDeviation="3" flood-color="#000000" flood-opacity="0.18" />
    </filter>
  </defs>
  <rect x="1" y="1" width="${width - 2}" height="${height - 2}" rx="10" fill="${COLORS.cream}" stroke="${COLORS.creamBorder}" stroke-width="1.5" />
  <g clip-path="url(#${id}-card-clip)">
    <rect x="1" y="1" width="${width - 2}" height="32" fill="url(#${id}-header-grad)" />
    <line x1="1" y1="33" x2="${width - 1}" y2="33" stroke="${COLORS.darkBlue}" stroke-width="1" />
    <text x="20" y="21" fill="#ffffff" font-family="${FONT_MONO}" font-size="11" font-weight="700" letter-spacing="1.8">${escapeXml(title)}</text>
    <!-- Subtle inner highlight -->
    <rect x="1.5" y="33.5" width="${width - 3}" height="${height - 35}" fill="none" stroke="#ffffff" stroke-opacity="0.35" stroke-width="1" />
  </g>`;
}

function renderCassetteReel(cx, cy, dur, reverse = false) {
  const fromAngle = reverse ? 360 : 0;
  const toAngle = reverse ? 0 : 360;
  const teeth = [0, 60, 120, 180, 240, 300]
    .map((deg) => {
      const rad = (deg * Math.PI) / 180;
      const x1 = (cx + Math.cos(rad) * 8).toFixed(2);
      const y1 = (cy + Math.sin(rad) * 8).toFixed(2);
      const x2 = (cx + Math.cos(rad) * 16).toFixed(2);
      const y2 = (cy + Math.sin(rad) * 16).toFixed(2);
      return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#161d26" stroke-width="2.6" stroke-linecap="round" />`;
    })
    .join('');

  return `
    <g>
      <circle cx="${cx}" cy="${cy}" r="24" fill="#1b232e" stroke="#2d3a4c" stroke-width="1.2" />
      <circle cx="${cx}" cy="${cy}" r="20" fill="#10151c" stroke="#232d3b" stroke-width="1" stroke-dasharray="3 2" />
      <g>
        <circle cx="${cx}" cy="${cy}" r="16.5" fill="#f0e9d8" stroke="#c8bfa8" stroke-width="1.2" />
        ${teeth}
        <circle cx="${cx}" cy="${cy}" r="7.5" fill="#0d1117" stroke="#2f74c0" stroke-width="1.5" />
        <circle cx="${cx}" cy="${cy}" r="2.5" fill="#8fb8e8" />
        <animateTransform
          attributeName="transform"
          type="rotate"
          from="${fromAngle} ${cx} ${cy}"
          to="${toAngle} ${cx} ${cy}"
          dur="${dur}"
          repeatCount="indefinite"
        />
      </g>
    </g>`;
}

function renderMixtapeSvg(data) {
  const width = 860;
  const height = 506;
  const topLang = (data.languages[0]?.name || 'TypeScript').toUpperCase();
  const topRepo = data.repos[0] || SAMPLE_DATA.repos[0];
  const tracks = data.repos.slice(0, 8);
  const weeks = data.weeklyContributions.slice(-52);
  const maxWeek = Math.max(1, ...weeks);

  // Cassette coordinates (Left card area: x=24..424, y=24..280)
  const screwPositions = [
    [36, 36],
    [412, 36],
    [36, 268],
    [412, 268],
  ];
  const screws = screwPositions
    .map(
      ([sx, sy]) => `
      <circle cx="${sx}" cy="${sy}" r="4.5" fill="#10151c" stroke="#303d4f" stroke-width="1" />
      <line x1="${sx - 2.3}" y1="${sy}" x2="${sx + 2.3}" y2="${sy}" stroke="#4b5a70" stroke-width="1" />
      <line x1="${sx}" y1="${sy - 2.3}" x2="${sx}" y2="${sy + 2.3}" stroke="#4b5a70" stroke-width="1" />`
    )
    .join('');

  // Tracklist rows (Right area: x=452..836)
  const trackRows = tracks
    .map((repo, i) => {
      const y = 60 + i * 36;
      const num = String(i + 1).padStart(2, '0');
      const isFirst = i === 0;
      const rowBg = isFirst
        ? `<rect x="452" y="${y}" width="384" height="31" rx="6" fill="#162233" stroke="${COLORS.blue}" stroke-opacity="0.7" stroke-width="1" />
           <rect x="452" y="${y + 5}" width="3" height="21" rx="1.5" fill="${COLORS.lightBlue}" />`
        : `<rect x="452" y="${y}" width="384" height="31" rx="6" fill="#111720" fill-opacity="0.55" />`;

      return `
      <g>
        ${rowBg}
        <text x="466" y="${y + 20}" fill="${isFirst ? COLORS.lightBlue : '#6e7681'}" font-family="${FONT_MONO}" font-size="11.5" font-weight="${isFirst ? '700' : '500'}">${num}</text>
        <rect x="492" y="${y + 10.5}" width="10" height="10" rx="2.2" fill="${escapeXml(repo.languageColor)}" />
        <text x="510" y="${y + 20}" fill="${isFirst ? COLORS.textLight : '#c9d1d9'}" font-family="${FONT_SANS}" font-size="12.5" font-weight="${isFirst ? '700' : '500'}">${escapeXml(truncate(repo.name, 26))}</text>
        <text x="824" y="${y + 20}" text-anchor="end" fill="${isFirst ? COLORS.cream : COLORS.lightBlue}" font-family="${FONT_MONO}" font-size="11.5" font-weight="600">★ ${repo.stars}</text>
      </g>`;
    })
    .join('');

  // 52-week equalizer bars across x=24..836 (width 812)
  const eqBaseY = 478;
  const eqMaxH = 58;
  const barW = 11;
  const barGap = 4.7;
  const eqStartX = 24;

  const eqBars = weeks
    .map((val, idx) => {
      const bx = (eqStartX + idx * (barW + barGap)).toFixed(2);
      const ratio = val / maxWeek;
      const bh = val === 0 ? 4 : Math.max(7, Math.round(ratio * eqMaxH));
      let fill = '#1a2330';
      if (val > 0) {
        if (ratio >= 0.72) fill = COLORS.lightBlue;
        else if (ratio >= 0.35) fill = COLORS.blue;
        else fill = COLORS.darkBlue;
      }
      return renderEqualizerBar({
        x: bx,
        width: barW,
        baseY: eqBaseY,
        height: bh,
        rx: 2,
        fill,
        idx,
        animated: val > 0,
        minBounceHeight: 4,
      });
    })
    .join('');

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" role="img" aria-label="Mixtape GitHub Profile Hero for ${escapeXml(data.name)}">
  <defs>
    <linearGradient id="mx-bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#0f151e" />
      <stop offset="100%" stop-color="${COLORS.bgDeep}" />
    </linearGradient>
    <linearGradient id="mx-blue-strip" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="${COLORS.blue}" />
      <stop offset="100%" stop-color="${COLORS.darkBlue}" />
    </linearGradient>
    <clipPath id="mx-label-clip">
      <rect x="44" y="42" width="360" height="172" rx="8" />
    </clipPath>
    <clipPath id="mx-avatar-clip">
      <circle cx="369" cy="101" r="18.5" />
    </clipPath>
  </defs>

  <!-- Outer Dark Rounded Card -->
  <rect x="1" y="1" width="${width - 2}" height="${height - 2}" rx="12" fill="url(#mx-bg)" stroke="${COLORS.deckBorder}" stroke-width="1.5" />

  <!-- Subtle deck header indicator -->
  <circle cx="28" cy="14" r="2.2" fill="${COLORS.blue}" />
  <circle cx="38" cy="14" r="2.2" fill="#2a3546" />
  <circle cx="48" cy="14" r="2.2" fill="#2a3546" />

  <!-- LEFT: Cassette Tape Illustration -->
  <g>
    <!-- Cassette Outer Shell -->
    <rect x="24" y="24" width="400" height="256" rx="12" fill="${COLORS.cassetteBody}" stroke="${COLORS.cassetteBorder}" stroke-width="1.5" />
    <rect x="27" y="27" width="394" height="250" rx="10" fill="none" stroke="#ffffff" stroke-opacity="0.04" stroke-width="1" />
    ${screws}

    <!-- Cassette Cream & Blue Label -->
    <g clip-path="url(#mx-label-clip)">
      <rect x="44" y="42" width="360" height="172" fill="${COLORS.cream}" />
      <!-- Blue Top Label Strip -->
      <rect x="44" y="42" width="360" height="26" fill="url(#mx-blue-strip)" />
      <text x="58" y="59" fill="#ffffff" font-family="${FONT_MONO}" font-size="10.5" font-weight="700" letter-spacing="1.6">SIDE A • ${escapeXml(topLang)}</text>
      <text x="390" y="59" text-anchor="end" fill="#dcebff" font-family="${FONT_MONO}" font-size="9.5" font-weight="600" letter-spacing="1">C-90</text>

      <!-- Cream Label Ruled Lines -->
      <line x1="58" y1="102" x2="336" y2="102" stroke="${COLORS.beige}" stroke-width="1" />
      <line x1="58" y1="126" x2="336" y2="126" stroke="${COLORS.beige}" stroke-width="1" />

      <!-- Name & Subtitle -->
      <text x="58" y="95" fill="${COLORS.inkDark}" font-family="${FONT_SANS}" font-size="16.5" font-weight="700">${escapeXml(truncate(data.name, 24))}</text>
      <text x="58" y="119" fill="${COLORS.inkMuted}" font-family="${FONT_SANS}" font-size="12" font-weight="500">Greatest hits, ${data.year}</text>

      <!-- Small Circular Avatar with Blue Ring (42px outer diameter, inside cream label) -->
      <circle cx="369" cy="101" r="19.75" fill="${COLORS.cream}" stroke="${COLORS.blue}" stroke-width="2.5" />
      <image href="${data.avatarDataUri}" x="350.5" y="82.5" width="37" height="37" clip-path="url(#mx-avatar-clip)" preserveAspectRatio="xMidYMid slice" />
    </g>

    <!-- Label subtle border -->
    <rect x="44" y="42" width="360" height="172" rx="8" fill="none" stroke="${COLORS.creamBorder}" stroke-width="1" />

    <!-- Dark Tape Window with Two Spinning Reels -->
    <rect x="74" y="136" width="300" height="66" rx="33" fill="#0b0f15" stroke="#283344" stroke-width="1.5" />
    <!-- Center Magnetic Tape Viewing Window -->
    <rect x="168" y="150" width="112" height="38" rx="4" fill="#06090e" stroke="#212b3a" stroke-width="1" />
    <line x1="176" y1="169" x2="272" y2="169" stroke="#2f74c0" stroke-opacity="0.45" stroke-width="2" />
    <line x1="196" y1="154" x2="196" y2="160" stroke="#475569" stroke-width="1" />
    <line x1="224" y1="154" x2="224" y2="162" stroke="#64748b" stroke-width="1" />
    <line x1="252" y1="154" x2="252" y2="160" stroke="#475569" stroke-width="1" />
    <text x="224" y="182" text-anchor="middle" fill="#64748b" font-family="${FONT_MONO}" font-size="7.5" letter-spacing="1.2">100   50   0</text>

    ${renderCassetteReel(132, 169, '5.5s', false)}
    ${renderCassetteReel(316, 169, '5.5s', false)}

    <!-- Bottom Cassette Trapezoid Bridge -->
    <path d="M 94 280 L 110 236 L 338 236 L 354 280 Z" fill="#10151c" stroke="#293547" stroke-width="1.3" />
    <circle cx="140" cy="262" r="5" fill="#090d12" stroke="#2b3749" stroke-width="1" />
    <circle cx="308" cy="262" r="5" fill="#090d12" stroke="#2b3749" stroke-width="1" />
    <rect x="196" y="256" width="56" height="12" rx="3" fill="#090d12" stroke="#263142" stroke-width="1" />
    <circle cx="170" cy="264" r="2.5" fill="#475569" />
    <circle cx="278" cy="264" r="2.5" fill="#475569" />
  </g>

  <!-- NOW PLAYING Line & Progress Bar -->
  <g>
    <rect x="24" y="294" width="400" height="62" rx="8" fill="#111720" stroke="#1e2734" stroke-width="1" />
    <text x="38" y="313" fill="${COLORS.lightBlue}" font-family="${FONT_MONO}" font-size="10" font-weight="700" letter-spacing="1.4">▶ NOW PLAYING</text>

    <!-- Primary language + Star count on top-right of NOW PLAYING -->
    <circle cx="310" cy="309.5" r="4" fill="${escapeXml(topRepo.languageColor)}" />
    <text x="319" y="313" fill="#c9d1d9" font-family="${FONT_MONO}" font-size="10.5" font-weight="600">${escapeXml(topRepo.language)}</text>
    <text x="410" y="313" text-anchor="end" fill="${COLORS.cream}" font-family="${FONT_MONO}" font-size="11" font-weight="700">★ ${topRepo.stars}</text>

    <!-- Top Repo Name -->
    <text x="38" y="333" fill="${COLORS.textLight}" font-family="${FONT_SANS}" font-size="13.5" font-weight="700">${escapeXml(truncate(topRepo.name, 34))}</text>
    <text x="410" y="333" text-anchor="end" fill="#6e7681" font-family="${FONT_MONO}" font-size="10">01:24 / 03:45</text>

    <!-- Blue Progress Bar -->
    <rect x="38" y="342" width="372" height="5" rx="2.5" fill="#1c2634" />
    <rect x="38" y="342" width="236" height="5" rx="2.5" fill="${COLORS.blue}" />
    <circle cx="274" cy="344.5" r="3.5" fill="${COLORS.lightBlue}" />
  </g>

  <!-- RIGHT: TRACKLIST 01..08 -->
  <g>
    <text x="454" y="39" fill="${COLORS.lightBlue}" font-family="${FONT_MONO}" font-size="11" font-weight="700" letter-spacing="1.8">TRACKLIST</text>
    <text x="834" y="39" text-anchor="end" fill="#6e7681" font-family="${FONT_MONO}" font-size="10" letter-spacing="1">01–08 • BY STARS</text>
    <line x1="452" y1="49" x2="836" y2="49" stroke="#212a38" stroke-width="1" />
    ${trackRows}
  </g>

  <!-- BOTTOM: Full-Width 52-Week Equalizer -->
  <g>
    <line x1="24" y1="374" x2="836" y2="374" stroke="#1e2634" stroke-width="1" />
    <text x="24" y="397" fill="${COLORS.textMuted}" font-family="${FONT_MONO}" font-size="11">equalizer: 52 weeks of contributions • <tspan fill="${COLORS.lightBlue}" font-weight="700">${data.totalContributions} total</tspan></text>
    <text x="836" y="397" text-anchor="end" fill="#6e7681" font-family="${FONT_MONO}" font-size="10">52W SPECTRUM</text>
    ${eqBars}
    <line x1="24" y1="482" x2="836" y2="482" stroke="#1b2432" stroke-width="1" />
  </g>
</svg>`;
}

function renderLinerNotesSvg(data) {
  const width = 860;
  const height = 194;
  const [bioLine1, bioLine2] = wrapTwoLines(data.bio, 66);

  const footerParts = [];
  if (data.location) footerParts.push(data.location);
  if (data.company) footerParts.push(truncate(data.company, 28));
  footerParts.push(`${data.followers} followers`);
  footerParts.push(`${data.publicRepos} repositories`);
  const footerLine = footerParts.join(' · ');

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" role="img" aria-label="Liner Notes for ${escapeXml(data.name)}">
  ${renderCreamCardChrome({ id: 'ln', width, height, title: 'LINER NOTES' })}
  <defs>
    <clipPath id="ln-avatar-clip">
      <circle cx="766" cy="112" r="46" />
    </clipPath>
  </defs>

  <!-- Large Bold Name -->
  <text x="26" y="74" fill="${COLORS.inkDark}" font-family="${FONT_SANS}" font-size="25" font-weight="700">${escapeXml(truncate(data.name, 36))}</text>

  <!-- Two-line Bio -->
  <text x="26" y="102" fill="#2d333b" font-family="${FONT_SANS}" font-size="13.5" font-weight="400">${escapeXml(bioLine1)}</text>
  <text x="26" y="123" fill="#2d333b" font-family="${FONT_SANS}" font-size="13.5" font-weight="400">${escapeXml(bioLine2)}</text>

  <!-- Divider & Footer Line -->
  <line x1="26" y1="143" x2="684" y2="143" stroke="${COLORS.beige}" stroke-width="1.2" />
  <text x="26" y="166" fill="${COLORS.inkMuted}" font-family="${FONT_SANS}" font-size="12.5" font-weight="500">${escapeXml(footerLine)}</text>

  <!-- Circular Avatar on Right with Blue Border -->
  <circle cx="766" cy="112" r="50" fill="${COLORS.beige}" stroke="${COLORS.blue}" stroke-width="3.5" />
  <image href="${data.avatarDataUri}" x="720" y="66" width="92" height="92" clip-path="url(#ln-avatar-clip)" preserveAspectRatio="xMidYMid slice" />
</svg>`;
}

function renderSideBSvg(data) {
  const width = 860;
  const tracks = data.repos.slice(0, 6);
  const rowH = 46;
  const startY = 40;
  const height = startY + tracks.length * rowH + 10;

  const rows = tracks
    .map((repo, i) => {
      const y = startY + i * rowH;
      const num = String(i + 1).padStart(2, '0');
      const divider =
        i < tracks.length - 1
          ? `<line x1="22" y1="${y + rowH}" x2="838" y2="${y + rowH}" stroke="${COLORS.beige}" stroke-width="1" />`
          : '';
      return `
      <g>
        <text x="24" y="${y + 28}" fill="${COLORS.darkBlue}" font-family="${FONT_MONO}" font-size="12" font-weight="700">${num}</text>
        <rect x="54" y="${y + 18}" width="11" height="11" rx="2.5" fill="${escapeXml(repo.languageColor)}" />
        <text x="76" y="${y + 28}" fill="${COLORS.inkDark}" font-family="${FONT_SANS}" font-size="13.5" font-weight="700">${escapeXml(truncate(repo.name, 26))}</text>
        <text x="286" y="${y + 28}" fill="${COLORS.inkMuted}" font-family="${FONT_SANS}" font-size="12.5">${escapeXml(truncate(repo.description, 53))}</text>
        <text x="834" y="${y + 28}" text-anchor="end" fill="${COLORS.darkBlue}" font-family="${FONT_MONO}" font-size="12.5" font-weight="700">★ ${repo.stars}</text>
        ${divider}
      </g>`;
    })
    .join('');

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" role="img" aria-label="Side B Top Tracks">
  ${renderCreamCardChrome({ id: 'sb', width, height, title: 'SIDE B • THE TRACKS' })}
  ${rows}
</svg>`;
}

function renderGenresSvg(data) {
  const width = 860;
  const langs = data.languages.slice(0, 5);
  const rowH = 38;
  const startY = 48;
  const height = startY + langs.length * rowH + 14;

  const totalSquares = 25;
  const sqSize = 17;
  const sqGap = 7;
  const barStartX = 176;

  const rows = langs
    .map((lang, i) => {
      const y = startY + i * rowH;
      const filledCount =
        lang.percent > 0 ? Math.max(1, Math.min(totalSquares, Math.round((lang.percent / 100) * totalSquares))) : 0;

      const squares = Array.from({ length: totalSquares }, (_, idx) => {
        const sx = barStartX + idx * (sqSize + sqGap);
        const fill = idx < filledCount ? lang.color : COLORS.beige;
        return `<rect x="${sx}" y="${y + 6}" width="${sqSize}" height="${sqSize}" rx="2.5" fill="${escapeXml(fill)}" />`;
      }).join('');

      return `
      <g>
        <rect x="26" y="${y + 8.5}" width="12" height="12" rx="2.5" fill="${escapeXml(lang.color)}" />
        <text x="48" y="${y + 19}" fill="${COLORS.inkDark}" font-family="${FONT_SANS}" font-size="13.5" font-weight="700">${escapeXml(truncate(lang.name, 14))}</text>
        ${squares}
        <text x="834" y="${y + 19}" text-anchor="end" fill="${COLORS.inkDark}" font-family="${FONT_MONO}" font-size="13" font-weight="700">${lang.percent}%</text>
      </g>`;
    })
    .join('');

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" role="img" aria-label="Language Genres Breakdown">
  ${renderCreamCardChrome({ id: 'gn', width, height, title: 'GENRES' })}
  ${rows}
</svg>`;
}

function renderEqualizerSvg(data) {
  const width = 860;
  const height = 220;
  const weeks = data.weeklyContributions.slice(-26);
  const maxWeek = Math.max(1, ...weeks);

  const baseY = 176;
  const maxH = 108;
  const barW = 14;
  const barGap = 6;
  const startX = 28;

  // Subtle horizontal gridlines behind 26-bar chart
  const gridLines = [0.25, 0.5, 0.75, 1]
    .map((f) => {
      const gy = (baseY - f * maxH).toFixed(1);
      return `<line x1="${startX}" y1="${gy}" x2="${startX + 26 * barW + 25 * barGap}" y2="${gy}" stroke="#e3dac5" stroke-width="1" />`;
    })
    .join('');

  const bars = weeks
    .map((val, idx) => {
      const bx = startX + idx * (barW + barGap);
      const ratio = val / maxWeek;
      const bh = val === 0 ? 5 : Math.max(10, Math.round(ratio * maxH));
      let fill = COLORS.beige;
      if (val > 0) {
        if (ratio >= 0.72) fill = COLORS.darkBlue;
        else if (ratio >= 0.36) fill = COLORS.blue;
        else fill = COLORS.lightBlue;
      }
      return renderEqualizerBar({
        x: bx,
        width: barW,
        baseY,
        height: bh,
        rx: 2.5,
        fill,
        idx,
        animated: val > 0,
        minBounceHeight: 6,
      });
    })
    .join('');

  const chartRightX = startX + 26 * barW + 25 * barGap;

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" role="img" aria-label="26 Week Equalizer and Streaks">
  ${renderCreamCardChrome({ id: 'eq', width, height, title: 'EQUALIZER • 26 WEEKS' })}

  <!-- Left: 26-bar weekly contribution chart -->
  ${gridLines}
  ${bars}
  <line x1="${startX}" y1="${baseY + 2}" x2="${chartRightX}" y2="${baseY + 2}" stroke="${COLORS.creamBorder}" stroke-width="1.2" />
  <text x="${startX}" y="197" fill="${COLORS.inkMuted}" font-family="${FONT_MONO}" font-size="10">26 weeks ago</text>
  <text x="${chartRightX}" y="197" text-anchor="end" fill="${COLORS.inkMuted}" font-family="${FONT_MONO}" font-size="10">this week</text>

  <!-- Vertical divider -->
  <line x1="572" y1="50" x2="572" y2="198" stroke="${COLORS.beige}" stroke-width="1.5" />

  <!-- Right: Three stats -->
  <g>
    <text x="598" y="68" fill="${COLORS.inkMuted}" font-family="${FONT_MONO}" font-size="10.5" font-weight="700" letter-spacing="1.2">ON REPEAT</text>
    <text x="598" y="90" fill="${COLORS.inkDark}" font-family="${FONT_SANS}" font-size="20" font-weight="700">${data.currentStreak} days</text>
    <line x1="598" y1="102" x2="834" y2="102" stroke="${COLORS.beige}" stroke-width="1" />

    <text x="598" y="121" fill="${COLORS.inkMuted}" font-family="${FONT_MONO}" font-size="10.5" font-weight="700" letter-spacing="1.2">LONGEST PLAY</text>
    <text x="598" y="143" fill="${COLORS.darkBlue}" font-family="${FONT_SANS}" font-size="20" font-weight="700">${data.longestStreak} days</text>
    <line x1="598" y1="155" x2="834" y2="155" stroke="${COLORS.beige}" stroke-width="1" />

    <text x="598" y="174" fill="${COLORS.inkMuted}" font-family="${FONT_MONO}" font-size="10.5" font-weight="700" letter-spacing="1.2">PLAYS THIS YEAR</text>
    <text x="598" y="196" fill="${COLORS.blue}" font-family="${FONT_SANS}" font-size="20" font-weight="700">${data.totalContributions}</text>
  </g>
</svg>`;
}

async function main() {
  await fs.mkdir(ASSETS_DIR, { recursive: true });
  const data = await fetchGitHubData();

  const files = {
    'mixtape.svg': renderMixtapeSvg(data),
    'liner-notes.svg': renderLinerNotesSvg(data),
    'side-b.svg': renderSideBSvg(data),
    'genres.svg': renderGenresSvg(data),
    'equalizer.svg': renderEqualizerSvg(data),
  };

  for (const [name, content] of Object.entries(files)) {
    const outPath = path.join(ASSETS_DIR, name);
    await fs.writeFile(outPath, content.trim() + '\n', 'utf8');
    console.log(`[ok] Wrote ${path.relative(ROOT_DIR, outPath)}`);
  }
}

main().catch((err) => {
  console.error('[error]', err);
  process.exit(1);
});
