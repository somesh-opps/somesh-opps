#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_SVG_PATH = path.resolve(__dirname, '..', 'assets', 'activity.svg');

const COLS = 52;
const ROWS = 7;
const EMPTY_COLOR = '#161b22';
const ACTIVE_COLORS = new Set(['#0e4429', '#006d32', '#26a641', '#39d353']);
const MAX_SVG_BYTES = 1024 * 1024;

function parseAttrs(attrString) {
  const attrs = {};
  const attrRe = /([a-zA-Z_:][a-zA-Z0-9_.:-]*)="([^"]*)"/g;
  let m;
  while ((m = attrRe.exec(attrString)) !== null) {
    attrs[m[1]] = m[2];
  }
  return attrs;
}

function parseBodyPath(dStr) {
  if (dStr === 'M0 0') {
    return { isEmpty: true, cells: [] };
  }
  const startMatch = dStr.match(/^M(-?\d+(?:\.\d+)?) (-?\d+(?:\.\d+)?)(.*)$/);
  if (!startMatch) {
    return { error: `Malformed body path start: "${dStr.slice(0, 48)}"` };
  }

  let curX = Number(startMatch[1]);
  let curY = Number(startMatch[2]);
  if (
    !Number.isFinite(curX) ||
    !Number.isFinite(curY) ||
    Math.abs((curX - Math.floor(curX)) - 0.5) > 1e-4 ||
    Math.abs((curY - Math.floor(curY)) - 0.5) > 1e-4
  ) {
    return { error: `Path start (${curX}, ${curY}) is not on a +0.5 cell center` };
  }

  const cells = [[Math.floor(curX), Math.floor(curY)]];
  const rest = startMatch[3];
  const cmdRe = /(H|V)(-?\d+(?:\.\d+)?)/g;
  let lastIndex = 0;
  let cmdMatch;

  while ((cmdMatch = cmdRe.exec(rest)) !== null) {
    if (cmdMatch.index !== lastIndex) {
      return { error: `Unexpected command or spacing in body path near "${rest.slice(lastIndex, lastIndex + 24)}"` };
    }
    lastIndex = cmdMatch.index + cmdMatch[0].length;
    const op = cmdMatch[1];
    const targetCoord = Number(cmdMatch[2]);
    if (!Number.isFinite(targetCoord) || Math.abs((targetCoord - Math.floor(targetCoord)) - 0.5) > 1e-4) {
      return { error: `Command ${op}${targetCoord} target is not on a +0.5 cell center` };
    }

    if (op === 'H') {
      const targetCol = Math.floor(targetCoord);
      const startCol = Math.floor(curX);
      const step = targetCol >= startCol ? 1 : -1;
      if (targetCol === startCol) {
        return { error: `Zero-length H command at ${curX}` };
      }
      for (let c = startCol + step; step > 0 ? c <= targetCol : c >= targetCol; c += step) {
        cells.push([c, Math.floor(curY)]);
      }
      curX = targetCoord;
    } else {
      const targetRow = Math.floor(targetCoord);
      const startRow = Math.floor(curY);
      const step = targetRow >= startRow ? 1 : -1;
      if (targetRow === startRow) {
        return { error: `Zero-length V command at ${curY}` };
      }
      for (let r = startRow + step; step > 0 ? r <= targetRow : r >= targetRow; r += step) {
        cells.push([Math.floor(curX), r]);
      }
      curY = targetCoord;
    }
  }

  if (lastIndex !== rest.length) {
    return { error: `Unparsed trailing characters in body path: "${rest.slice(lastIndex, lastIndex + 32)}"` };
  }

  return { isEmpty: false, cells };
}

function compareTargetPriority(a, b) {
  if (a.count !== b.count) return a.count - b.count;
  const dateCmp = String(a.date).localeCompare(String(b.date));
  if (dateCmp !== 0) return dateCmp;
  return a.col - b.col || a.row - b.row;
}

// Independently replay the encoded positions. This checks the actual SMIL
// output, including target changes, score digits and first-contact timing.
function verifyArcade(svg, quiet, failures, byteSize) {
  const ensure = (ok, msg) => { if (!ok) throw Error(msg); };
  let step = -1;
  const stats = {byteSize};
  try {
    const animations = [...svg.matchAll(/<animate(?:Transform)?\b([^>]*)\/>/g)].map(m=>parseAttrs(m[1]));
    const durMs = parseInt(animations[0]?.dur,10);
    const tracks = new Map();
    for (const m of svg.matchAll(/<g id="([^"]+)"[^>]*>\s*<animateTransform ([^>]*)\/>/g)) {
      ensure(!tracks.has(m[1]), 'Duplicate track '+m[1]);
      const attrs = parseAttrs(m[2]);
      ensure(attrs.type==='translate' && attrs.attributeName==='transform', 'Invalid motion '+m[1]);
      tracks.set(m[1],{values:attrs.values.split(';'), times:attrs.keyTimes});
    }
    const N = tracks.get('segment-0')?.values.length;
    ensure(Number.isInteger(N) && N>COLS && durMs>0 && durMs%N===0, 'Invalid clock');
    const time = s => (s/N).toFixed(6);
    ensure(animations.every(a=>a.dur===durMs+'ms' && a.begin==='0ms' &&
      a.repeatCount==='indefinite' && a.calcMode==='discrete'), 'Unsynchronized SMIL clock');
    const cells = new Map();
    for (const m of svg.matchAll(/<rect (data-col="[^>]*?)(?:\/>|>([\s\S]*?)<\/rect>)/g)) {
      const a = parseAttrs(m[1]);
      const col=+a['data-col'], row=+a['data-row'], count=+a['data-count'];
      const key = col+','+row;
      ensure(Number.isInteger(col) && col>=0 && col<COLS && Number.isInteger(row) && row>=0 &&
        row<ROWS && Number.isInteger(count) && count>=0 && !cells.has(key), 'Bad grid cell '+key);
      ensure(+a.x===col*12+1 && +a.y===row*12+1, 'Misaligned cell '+key);
      if (!count) ensure(!m[2] && a.fill==='#161b22', 'Invalid empty cell '+key);
      const change = parseAttrs(m[2]||'');
      if (count) ensure(change.attributeName==='fill' && change.values===a.fill+';#161b22' &&
        a.fill!=='#161b22', 'Bad cell animation '+key);
      cells.set(key, {col,row,count,date:a['data-date'],at:change.keyTimes});
    }
    ensure(cells.size===COLS*ROWS,'Incomplete grid');
    const active = [...cells.values()].filter(c=>c.count).sort(compareTargetPriority);
    const pending = new Set(active);
    const total = active.reduce((n,c)=>n+c.count,0);
    const length = n=>3+n;
    const parts = Array.from({length:Math.min(6,length(active.length))},(_,i)=>tracks.get('segment-'+i));
    const eyes = [tracks.get('eye-0'),tracks.get('eye-1')];
    ensure([...parts,...eyes].every(t=>t && !t.times && t.values.length===N),'Segment or eye timing mismatch');
    ensure([...tracks.keys()].filter(k=>k.startsWith('segment-')).length===parts.length,'Unexpected segments');
    const tailEvents = new Map();
    const tracked = new Set();
    for (const m of svg.matchAll(/<rect id="tail-(\d+)-(\d+)"([^>]*)><animate ([^>]*)\/><\/rect>/g)) {
      const x=+m[1], y=+m[2], id=x+','+y;
      const rect=parseAttrs(m[3]), anim=parseAttrs(m[4]);
      ensure(cells.has(id) && !tracked.has(id) && +rect.x===12*x+1 && +rect.y===12*y+1 &&
        rect.opacity==='0' && anim.attributeName==='opacity','Bad tail cell '+id);
      tracked.add(id);
      const times=anim.keyTimes.split(';'), values=anim.values.split(';');
      ensure(times[0]==='0.000000' && times.length===values.length && times.length%2===1,
        'Incomplete tail track '+id);
      let last=-1;
      for (let i=0;i<times.length;i++) {
        const at=Math.round(+times[i]*N);
        ensure(at>last && at<N && times[i]===time(at) && values[i]===String(i%2),'Invalid tail change '+id);
        last=at;
        if (!tailEvents.has(at)) tailEvents.set(at,[]);
        tailEvents.get(at).push([id,i%2]);
      }
    }
    const visible = new Set();
    const changes=[], scores=[], eaten=[], targets=[], progress=[];
    let body, score=0, done=false, milestones=0;
    for (step=0;step<N;step++) {
      const [px,py] = parts[0].values[step].split(' ').map(Number);
      const x=px/12, y=py/12;
      ensure(Number.isInteger(x) && Number.isInteger(y) && y>=0 && y<ROWS,'Off-grid head');
      if (step===0) {
        ensure(x===-1, 'Invalid entry');
        body=[[-2,y],[-3,y]];
      } else {
        const [u,v] = body[0];
        const dist=Math.abs(x-u)+Math.abs(y-v);
        ensure(done ? dist===0 : dist===1,'Jump or pause on the board');
        if (x>=COLS || u>=COLS) ensure(!pending.size && (done || x===u+1),'Premature or broken exit');
        ensure(x>=0 && (done || !body.some(([a,b])=>a===x && b===y)), 'Collision or left exit');
      }
      const cell=cells.get(x+','+y);
      const hit=pending.has(cell);
      if (hit) {
        ensure(cell.at==='0;'+time(step), 'Cell did not disappear at first contact');
        if (cell===pending.values().next().value) milestones++;
        pending.delete(cell);
        score+=cell.count;
      }
      const count=active.length-pending.size;
      if (!step || hit) {
        const next=pending.values().next().value;
        changes.push(time(step));
        targets.push(next ? next.col*12+' '+next.row*12 : '-360 0');
        scores.push(score);
        eaten.push(count);
        progress.push(active.length ? (count*624/active.length).toFixed(2) : '0');
      }
      if (!done) body=[[x,y],...body].slice(0,length(count));
      parts.forEach((track,i)=>{
        const expected=body[i] ? body[i].map(c=>12*c).join(' ') : '-360 0';
        ensure(track.values[step]===expected, 'Wrong body position for segment '+i);
      });
      for (const [id,on] of tailEvents.get(step) || []) {
        if (on) visible.add(id);
        else visible.delete(id);
      }
      const expectedTail=body.slice(parts.length).filter(([a])=>a>=0 && a<COLS);
      ensure(visible.size===expectedTail.length && expectedTail.every(([a,b])=>visible.has(a+','+b)),
        'Tail does not match 3 + days eaten');
      const dx=x-body[1][0], dy=y-body[1][1];
      eyes.forEach((track,i)=>{
        const off=i?2.5:-2.5;
        ensure(track.values[step]===[px+6+2*dx+off*dy,py+6+2*dy+off*dx].join(' '),'Eye detached');
      });
      done=body.every(([a])=>a>=COLS);
    }
    ensure(done && !pending.size && score===total,'Incomplete board or exit');
    const check=(track,values,name)=>{
      ensure(track?.times===changes.join(';') && track.values.join(';')===values.join(';'),name+' differs from replay');
    };
    check(tracks.get('target'),targets,'Lowest-count target');
    for (const [name,values,min] of [['score',scores,6],['eaten',eaten,3]]) {
      const width=Math.max(min,String(values.at(-1)).length);
      for(let i=0;i<width;i++) {
        check(tracks.get(name+'-'+i),values.map(v=>i*6+' '+(-8*String(v).padStart(width,'0')[i])),name);
      }
    }
    const bar=parseAttrs(svg.match(/<rect id="progress"[^>]*><animate ([^>]*)\/>/)?.[1]||'');
    check({times:bar.keyTimes,values:(bar.values||'').split(';')},progress,'Progress bar');
    Object.assign(stats,{activeDays:active.length,N,stepMs:durMs/N,durMs,uneaten:pending.size,score,finalLength:body.length,targetMilestones:milestones});
  } catch (error) {
    failures.push({step,cell:'arcade',msg:error.message});
  }
  const ok=!failures.length;
  if (!quiet) {
    if (ok) console.log('SNAKE VERIFIED FROM SVG: PASSED',stats);
    else console.error('SNAKE VERIFICATION FAILED',failures.slice(0,10));
  }
  return {ok,failures,stats};
}

export function verifySnakeSvg(svg, { quiet = false } = {}) {
  const failures = [];
  const fail = (step, cell, msg) => {
    failures.push({ step, cell, msg });
  };

  const byteSize = new TextEncoder().encode(svg).length;
  if (byteSize >= MAX_SVG_BYTES) {
    fail(-1, 'svg', `SVG byte size ${byteSize} exceeds 1 MB limit (${MAX_SVG_BYTES})`);
  }

  // Hard rule checks directly on SVG source
  if (!svg.includes('shape-rendering="crispEdges"')) {
    fail(-1, 'svg', 'Missing shape-rendering="crispEdges"');
  }
  const forbiddenPatterns = [
    [/<animateMotion\b/i, 'Forbidden <animateMotion> found'],
    [/stroke-dashoffset/i, 'Forbidden stroke-dashoffset found'],
    [/<script\b/i, 'Forbidden <script> found'],
    [/<foreignObject\b/i, 'Forbidden <foreignObject> found'],
    [/@keyframes/i, 'Forbidden CSS @keyframes found'],
    [/prefers-reduced-motion/i, 'Forbidden prefers-reduced-motion found'],
    [/<style\b/i, 'Forbidden <style> found'],
    [/gitskins|Platane|\/snk\b/i, 'Forbidden external service reference found'],
  ];
  for (const [re, reason] of forbiddenPatterns) {
    if (re.test(svg)) fail(-1, 'svg', reason);
  }
  const urls = svg.match(/https?:\/\/[^\s"'<>]+/gi) || [];
  for (const url of urls) {
    if (url !== 'http://www.w3.org/2000/svg') {
      fail(-1, 'svg', `Forbidden external URL found: ${url}`);
    }
  }

  if (svg.includes('id="segment-0"')) return verifyArcade(svg,quiet,failures,byteSize);

  // Older checked-in SVGs may still use a single animated path.
  // Locate grid/snake coordinate group
  const groupMatch = svg.match(
    /<g\b[^>]*transform="translate\([^"]+\)\s+scale\([^"]+\)"[^>]*>([\s\S]*?)<\/g>/
  );
  if (!groupMatch) {
    fail(-1, 'grid', 'Missing <g transform="translate(...) scale(...)"> playfield container');
    return { ok: false, failures, stats: { byteSize } };
  }
  const playfield = groupMatch[1];

  // Parse 364 grid <rect> cells written first before snake elements
  const firstSnakeIdx = Math.min(
    playfield.indexOf('id="snake-body"') === -1 ? Infinity : playfield.indexOf('id="snake-body"'),
    playfield.indexOf('id="snake-head"') === -1 ? Infinity : playfield.indexOf('id="snake-head"')
  );
  if (firstSnakeIdx === Infinity) {
    fail(-1, 'snake', 'Missing #snake-body or #snake-head inside playfield group');
    return { ok: false, failures, stats: { byteSize } };
  }

  const gridSection = playfield.slice(0, firstSnakeIdx);
  const cellRe = /<rect\b([^>]*?)\s*(?:\/>|>([\s\S]*?)<\/rect>)/g;
  const gridCells = new Map();
  const activeCells = [];
  let durMs = null;

  let m;
  while ((m = cellRe.exec(gridSection)) !== null) {
    const attrs = parseAttrs(m[1]);
    if (attrs['data-col'] === undefined || attrs['data-row'] === undefined) {
      continue;
    }
    const col = Number(attrs['data-col']);
    const row = Number(attrs['data-row']);
    const count = Number(attrs['data-count']);
    const date = attrs['data-date'] || `w${String(col).padStart(2, '0')}d${row}`;
    const fill = (attrs.fill || '').toLowerCase();
    const key = `${col},${row}`;

    if (col < 0 || col >= COLS || row < 0 || row >= ROWS) {
      fail(-1, `(${col},${row})`, 'Grid cell coordinates out of 52x7 bounds');
      continue;
    }
    if (gridCells.has(key)) {
      fail(-1, `(${col},${row})`, 'Duplicate grid cell');
      continue;
    }

    const inner = m[2] || '';
    const animMatches = [...inner.matchAll(/<animate\b([^>]*?)\s*\/>/g)];

    if (count === 0) {
      if (fill !== EMPTY_COLOR) {
        fail(-1, `(${col},${row})`, `Empty cell has fill ${fill}, expected ${EMPTY_COLOR}`);
      }
      if (animMatches.length !== 0) {
        fail(-1, `(${col},${row})`, 'Empty cell must not have <animate>');
      }
    } else {
      if (!ACTIVE_COLORS.has(fill)) {
        fail(-1, `(${col},${row})`, `Active cell has unexpected fill color ${fill}`);
      }
      if (animMatches.length !== 1) {
        fail(-1, `(${col},${row})`, `Active cell has ${animMatches.length} <animate> tags, expected 1`);
      } else {
        const aAttrs = parseAttrs(animMatches[0][1]);
        if (aAttrs.attributeName !== 'fill') fail(-1, `(${col},${row})`, 'Cell animate attributeName !== fill');
        if (aAttrs.calcMode !== 'discrete') fail(-1, `(${col},${row})`, 'Cell animate calcMode !== discrete');
        if (aAttrs.begin !== '0ms') fail(-1, `(${col},${row})`, `Cell animate begin !== 0ms (${aAttrs.begin})`);
        if (aAttrs.repeatCount !== 'indefinite') fail(-1, `(${col},${row})`, 'Cell animate repeatCount !== indefinite');

        const cellDur = Number((aAttrs.dur || '').replace(/ms$/, ''));
        if (!Number.isFinite(cellDur) || cellDur <= 0) {
          fail(-1, `(${col},${row})`, `Invalid cell dur "${aAttrs.dur}"`);
        } else if (durMs === null) {
          durMs = cellDur;
        } else if (durMs !== cellDur) {
          fail(-1, `(${col},${row})`, `Cell dur ${cellDur}ms does not match clock ${durMs}ms`);
        }

        const vals = (aAttrs.values || '').toLowerCase().split(';');
        const kts = (aAttrs.keyTimes || '').split(';');
        if (vals.length !== 2 || vals[0] !== fill || vals[1] !== EMPTY_COLOR) {
          fail(-1, `(${col},${row})`, `Cell fill values "${aAttrs.values}" expected "${fill};${EMPTY_COLOR}"`);
        }
        if (kts.length !== 2 || Number(kts[0]) !== 0) {
          fail(-1, `(${col},${row})`, `Cell keyTimes "${aAttrs.keyTimes}" must start at 0 with 2 entries`);
        }
        const cellInfo = {
          col,
          row,
          count,
          date,
          fill,
          tEatStr: kts[1],
          tEat: Number(kts[1]),
          sEat: null,
        };
        activeCells.push(cellInfo);
      }
    }

    gridCells.set(key, { col, row, count, date });
  }

  if (gridCells.size !== COLS * ROWS) {
    fail(-1, 'grid', `Expected 364 grid cells before snake elements, found ${gridCells.size}`);
  }

  // Parse snake body <path id="snake-body">
  const bodyMatch = playfield.match(/<path\b([^>]*\bid="snake-body"[^>]*)>([\s\S]*?)<\/path>/);
  if (!bodyMatch) {
    fail(-1, 'snake-body', 'Missing <path id="snake-body">');
    return { ok: false, failures, stats: { byteSize } };
  }
  const bodyAttrs = parseAttrs(bodyMatch[1]);
  if (bodyAttrs.fill !== 'none') fail(-1, 'snake-body', `fill="${bodyAttrs.fill}", expected "none"`);
  if ((bodyAttrs.stroke || '').toLowerCase() !== '#26a641') fail(-1, 'snake-body', `stroke="${bodyAttrs.stroke}", expected "#26a641"`);
  if (bodyAttrs['stroke-width'] !== '0.84') fail(-1, 'snake-body', `stroke-width="${bodyAttrs['stroke-width']}", expected "0.84"`);
  if (bodyAttrs['stroke-linecap'] !== 'butt') fail(-1, 'snake-body', `stroke-linecap="${bodyAttrs['stroke-linecap']}", expected "butt"`);
  if (bodyAttrs['stroke-linejoin'] !== 'miter') fail(-1, 'snake-body', `stroke-linejoin="${bodyAttrs['stroke-linejoin']}", expected "miter"`);

  const bodyAnimMatches = [...bodyMatch[2].matchAll(/<animate\b([^>]*?)\s*\/>/g)];
  if (bodyAnimMatches.length !== 1) {
    fail(-1, 'snake-body', `Expected 1 <animate> on #snake-body, found ${bodyAnimMatches.length}`);
    return { ok: false, failures, stats: { byteSize } };
  }
  const bodyAnimAttrs = parseAttrs(bodyAnimMatches[0][1]);
  if (bodyAnimAttrs.attributeName !== 'd') fail(-1, 'snake-body', 'Body animate attributeName !== d');
  if (bodyAnimAttrs.calcMode !== 'discrete') fail(-1, 'snake-body', 'Body animate calcMode !== discrete');
  if (bodyAnimAttrs.begin !== '0ms') fail(-1, 'snake-body', 'Body animate begin !== 0ms');
  if (bodyAnimAttrs.repeatCount !== 'indefinite') fail(-1, 'snake-body', 'Body animate repeatCount !== indefinite');

  const bodyDur = Number((bodyAnimAttrs.dur || '').replace(/ms$/, ''));
  if (!Number.isFinite(bodyDur) || bodyDur <= 0) {
    fail(-1, 'snake-body', `Invalid body dur "${bodyAnimAttrs.dur}"`);
  } else if (durMs !== null && durMs !== bodyDur) {
    fail(-1, 'snake-body', `Body dur ${bodyDur}ms does not match grid dur ${durMs}ms`);
  } else {
    durMs = bodyDur;
  }

  const dValues = (bodyAnimAttrs.values || '').split(';');
  const bodyKeyTimes = (bodyAnimAttrs.keyTimes || '').split(';');
  const N = dValues.length;
  if (N < 3 || bodyKeyTimes.length !== N) {
    fail(-1, 'snake-body', `Body values (${N}) and keyTimes (${bodyKeyTimes.length}) length mismatch`);
    return { ok: false, failures, stats: { byteSize } };
  }

  // Verify integer step clock
  if (durMs % N !== 0) {
    fail(-1, 'clock', `D_MS (${durMs}) is not divisible by N (${N})`);
  }
  const stepMs = durMs / N;
  for (let s = 0; s < N; s++) {
    const expectedKt = (s / N).toFixed(6);
    if (bodyKeyTimes[s] !== expectedKt) {
      fail(s, 'clock', `Body keyTimes[${s}] is "${bodyKeyTimes[s]}", expected "${expectedKt}"`);
      if (failures.length >= 10) break;
    }
  }

  // Parse snake head <rect id="snake-head">
  const headMatch = playfield.match(/<rect\b([^>]*\bid="snake-head"[^>]*)>([\s\S]*?)<\/rect>/);
  if (!headMatch) {
    fail(-1, 'snake-head', 'Missing <rect id="snake-head">');
    return { ok: false, failures, stats: { byteSize } };
  }
  const headAttrs = parseAttrs(headMatch[1]);
  if (headAttrs.width !== '0.9' || headAttrs.height !== '0.9') {
    fail(-1, 'snake-head', `Unexpected head size ${headAttrs.width}x${headAttrs.height}, expected 0.9x0.9`);
  }
  if ((headAttrs.fill || '').toLowerCase() !== '#39d353') {
    fail(-1, 'snake-head', `Unexpected head fill ${headAttrs.fill}, expected #39d353`);
  }

  const headAnims = [...headMatch[2].matchAll(/<animate\b([^>]*?)\s*\/>/g)].map((am) => parseAttrs(am[1]));
  const headAnimX = headAnims.find((a) => a.attributeName === 'x');
  const headAnimY = headAnims.find((a) => a.attributeName === 'y');
  if (!headAnimX || !headAnimY) {
    fail(-1, 'snake-head', 'Missing discrete x or y <animate> on #snake-head');
    return { ok: false, failures, stats: { byteSize } };
  }
  for (const ha of [headAnimX, headAnimY]) {
    if (ha.calcMode !== 'discrete' || ha.begin !== '0ms' || ha.repeatCount !== 'indefinite') {
      fail(-1, 'snake-head', `Head ${ha.attributeName} animate invalid discrete/begin/repeatCount attributes`);
    }
    if (Number((ha.dur || '').replace(/ms$/, '')) !== durMs) {
      fail(-1, 'snake-head', `Head ${ha.attributeName} dur ${ha.dur} !== ${durMs}ms`);
    }
    if (ha.keyTimes !== bodyAnimAttrs.keyTimes) {
      fail(-1, 'snake-head', `Head ${ha.attributeName} keyTimes does not match body step clock`);
    }
  }

  const hxValues = (headAnimX.values || '').split(';');
  const hyValues = (headAnimY.values || '').split(';');
  if (hxValues.length !== N || hyValues.length !== N) {
    fail(-1, 'snake-head', `Head x/y frame counts (${hxValues.length}, ${hyValues.length}) !== N (${N})`);
    return { ok: false, failures, stats: { byteSize } };
  }

  // Verify eye animations exist on the same step clock
  for (const eyeId of ['snake-eye-1', 'snake-eye-2']) {
    const eyeMatch = playfield.match(new RegExp(`<rect\\b([^>]*\\bid="${eyeId}"[^>]*)>([\\s\\S]*?)<\\/rect>`));
    if (!eyeMatch) {
      fail(-1, eyeId, `Missing <rect id="${eyeId}">`);
      continue;
    }
    const eAnims = [...eyeMatch[2].matchAll(/<animate\b([^>]*?)\s*\/>/g)].map((am) => parseAttrs(am[1]));
    const ex = eAnims.find((a) => a.attributeName === 'x');
    const ey = eAnims.find((a) => a.attributeName === 'y');
    if (!ex || !ey || ex.keyTimes !== bodyAnimAttrs.keyTimes || ey.keyTimes !== bodyAnimAttrs.keyTimes) {
      fail(-1, eyeId, `Eye ${eyeId} missing x/y animate aligned to step clock`);
    }
  }

  // Resolve exact flip step sEat for every active cell
  const activeMap = new Map();
  const cellsByEatStep = new Map();
  for (const cell of activeCells) {
    const sEat = Math.round(cell.tEat * N);
    const expectedKt = (sEat / N).toFixed(6);
    if (sEat <= 0 || sEat >= N || cell.tEatStr !== expectedKt) {
      fail(sEat, `(${cell.col},${cell.row})`, `Active cell flip keyTime "${cell.tEatStr}" does not align to integer step (nearest ${sEat}/${N} = ${expectedKt})`);
    }
    cell.sEat = sEat;
    const key = `${cell.col},${cell.row}`;
    if (activeMap.has(key)) {
      fail(sEat, `(${cell.col},${cell.row})`, 'Duplicate active cell');
    }
    activeMap.set(key, cell);
    if (!cellsByEatStep.has(sEat)) cellsByEatStep.set(sEat, []);
    cellsByEatStep.get(sEat).push(cell);
  }

  // Simulate and verify EVERY step s = 0 .. N-1 strictly from parsed SVG values
  const remainingTargetPool = new Map(activeMap);
  const visitedActiveAtStep = new Set();
  const targetMilestones = [];
  let prevHead = null;
  let maxSEat = -1;

  const getCurrentLowestTarget = () => {
    let best = null;
    for (const c of remainingTargetPool.values()) {
      if (!best || compareTargetPriority(c, best) < 0) best = c;
    }
    return best;
  };

  let currentTarget = getCurrentLowestTarget();

  for (let s = 0; s < N; s++) {
    const rawHx = Number(hxValues[s]);
    const rawHy = Number(hyValues[s]);
    const hc = Math.round(rawHx - 0.05);
    const hr = Math.round(rawHy - 0.05);
    if (Math.abs(rawHx - (hc + 0.05)) > 1e-4 || Math.abs(rawHy - (hr + 0.05)) > 1e-4) {
      fail(s, `(${rawHx},${rawHy})`, 'Head rect x/y is not aligned to integer cell + 0.05');
    }

    const parsedBody = parseBodyPath(dValues[s]);
    if (parsedBody.error) {
      fail(s, `(${hc},${hr})`, parsedBody.error);
      continue;
    }
    const bodyCells = parsedBody.cells;

    // Check head step continuity (Manhattan 1 while moving, 0 only during final pause)
    if (prevHead !== null) {
      const manhattan = Math.abs(hc - prevHead[0]) + Math.abs(hr - prevHead[1]);
      if (manhattan > 1) {
        fail(s, `(${hc},${hr})`, `Non-adjacent head jump from (${prevHead[0]},${prevHead[1]}) to (${hc},${hr})`);
      } else if (manhattan === 0 && !parsedBody.isEmpty) {
        fail(s, `(${hc},${hr})`, 'Head paused while body is still visible');
      }
    }
    prevHead = [hc, hr];

    // Check (a): Head is never inside the body reconstructed from d_s (and no duplicate body cells)
    const bodySet = new Set();
    for (const [bc, br] of bodyCells) {
      const bKey = `${bc},${br}`;
      if (bodySet.has(bKey)) {
        fail(s, `(${bc},${br})`, 'Self-overlapping snake body cell in d_s');
      }
      bodySet.add(bKey);
    }
    const headKey = `${hc},${hr}`;
    if (bodySet.has(headKey)) {
      fail(s, `(${hc},${hr})`, 'SELF-COLLISION: head entered cell occupied by own body');
    }
    if (bodyCells.length > 0) {
      const [neckC, neckR] = bodyCells[bodyCells.length - 1];
      if (Math.abs(hc - neckC) + Math.abs(hr - neckR) !== 1) {
        fail(s, `(${hc},${hr})`, `Neck (${neckC},${neckR}) is not adjacent to head (${hc},${hr})`);
      }
    }

    // Check (b): Snake length at step s equals 3 + number of cells whose fill flips at or before s
    let flippedAtOrBefore = 0;
    for (const cell of activeCells) {
      if (cell.sEat <= s) flippedAtOrBefore++;
    }

    if (parsedBody.isEmpty) {
      const isPreEntry = hc < 0 && flippedAtOrBefore === 0;
      const isPostFullExit = hc >= COLS && flippedAtOrBefore === activeCells.length;
      if (!isPreEntry && !isPostFullExit) {
        fail(
          s,
          `(${hc},${hr})`,
          `"M0 0" body used at invalid frame (hc=${hc}, flipped=${flippedAtOrBefore}/${activeCells.length})`
        );
      }
    } else {
      const actualLen = 1 + bodyCells.length;
      const expectedLen = 3 + flippedAtOrBefore;
      if (actualLen !== expectedLen) {
        fail(
          s,
          `(${hc},${hr})`,
          `Snake length mismatch: body(${bodyCells.length})+1=${actualLen}, expected 3+eaten(${flippedAtOrBefore})=${expectedLen}`
        );
      }
    }

    // Check (c): Whenever head is on an active cell, that cell's flip keyTime <= s/N (never passed over)
    const headCellInfo = activeMap.get(headKey);
    if (headCellInfo) {
      const curKt = Number((s / N).toFixed(6));
      if (headCellInfo.tEat > curKt + 1e-6 || headCellInfo.sEat > s) {
        fail(
          s,
          `(${hc},${hr})`,
          `PASS-OVER WITHOUT EATING: head on active cell at step ${s} (${curKt}), flip keyTime is ${headCellInfo.tEatStr} (step ${headCellInfo.sEat})`
        );
      }
      if (!visitedActiveAtStep.has(headKey)) {
        visitedActiveAtStep.add(headKey);
        if (headCellInfo.sEat !== s) {
          fail(
            s,
            `(${hc},${hr})`,
            `First arrival at step ${s}, but cell fill flipped at step ${headCellInfo.sEat}`
          );
        }
      }
    }

    // Check (d): Target tracking & exact single flip on entry
    const flippedHere = cellsByEatStep.get(s) || [];
    for (const fCell of flippedHere) {
      if (fCell.sEat > maxSEat) maxSEat = fCell.sEat;
      if (fCell.col !== hc || fCell.row !== hr) {
        fail(s, `(${fCell.col},${fCell.row})`, `Cell flipped at step ${s} while head was at (${hc},${hr})`);
      }
      remainingTargetPool.delete(`${fCell.col},${fCell.row}`);
      if (currentTarget && fCell.col === currentTarget.col && fCell.row === currentTarget.row) {
        targetMilestones.push({
          step: s,
          col: fCell.col,
          row: fCell.row,
          count: fCell.count,
          date: fCell.date,
        });
        currentTarget = getCurrentLowestTarget();
      }
    }

    // If an active cell flipped earlier than ANY visit at all, flag it too
    if (failures.length >= 100) break;
  }

  // Check (d) completeness & (e) all active cells flipped by step N (UNEATEN: 0)
  for (const cell of activeCells) {
    if (!visitedActiveAtStep.has(`${cell.col},${cell.row}`)) {
      fail(cell.sEat, `(${cell.col},${cell.row})`, 'UNEATEN / NEVER VISITED active cell');
    }
  }
  const uneaten = activeCells.length - visitedActiveAtStep.size;
  if (remainingTargetPool.size !== 0 || uneaten !== 0) {
    fail(N - 1, 'grid', `UNEATEN: ${Math.max(uneaten, remainingTargetPool.size)} active cells remaining`);
  }
  if (maxSEat >= N) {
    fail(maxSEat, 'clock', `Last flip step ${maxSEat} >= N (${N})`);
  }

  // Verify target milestones achieved in strict lowest-count order (with oldest-date tie-break)
  const sortedExpected = [...activeCells].sort(compareTargetPriority);
  if (sortedExpected.length > 0 && targetMilestones.length === 0) {
    fail(0, 'target', 'No lowest-count target milestones were reached');
  }
  for (let i = 1; i < targetMilestones.length; i++) {
    const prevM = targetMilestones[i - 1];
    const curM = targetMilestones[i];
    if (prevM.count > curM.count) {
      fail(
        curM.step,
        `(${curM.col},${curM.row})`,
        `Target milestone count decreased from ${prevM.count} to ${curM.count}`
      );
    }
  }

  // Verify snake exited cleanly to right edge before end of loop
  const lastBody = parseBodyPath(dValues[N - 1]);
  const lastHx = Math.round(Number(hxValues[N - 1]) - 0.05);
  if (!lastBody.isEmpty || lastHx < COLS) {
    fail(N - 1, `(${lastHx},?)`, 'Snake did not fully exit off the right edge before loop restart');
  }

  const ok = failures.length === 0;
  if (!quiet) {
    if (ok) {
      console.log('SNAKE VERIFIED FROM SVG: PASSED');
      console.log(`file size: ${byteSize} bytes (${(byteSize / 1024).toFixed(1)} KB)`);
      console.log(`active days: ${activeCells.length}`);
      console.log(`N steps: ${N}`);
      console.log(`STEP_MS: ${stepMs}`);
      console.log(`D_MS: ${durMs}`);
      console.log(`UNEATEN: ${uneaten}`);
      console.log(`target milestones verified: ${targetMilestones.length}`);
    } else {
      console.error(`SNAKE VERIFICATION FAILED (${failures.length} error(s)); showing first ${Math.min(10, failures.length)}:`);
      for (const f of failures.slice(0, 10)) {
        console.error(`  - step ${f.step} cell ${f.cell}: ${f.msg}`);
      }
    }
  }

  return {
    ok,
    failures,
    stats: {
      byteSize,
      activeDays: activeCells.length,
      N,
      stepMs,
      durMs,
      uneaten,
      targetMilestones: targetMilestones.length,
    },
  };
}

export async function verifySnakeFile(svgPath = DEFAULT_SVG_PATH, options = {}) {
  const svg = await fs.readFile(svgPath, 'utf8');
  return verifySnakeSvg(svg, options);
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));
if (isMain) {
  const targetPath = process.argv[2] ? path.resolve(process.argv[2]) : DEFAULT_SVG_PATH;
  verifySnakeFile(targetPath)
    .then((res) => {
      if (!res.ok) process.exit(1);
    })
    .catch((err) => {
      console.error(`SNAKE VERIFICATION ERROR: ${err.message}`);
      process.exit(1);
    });
}
