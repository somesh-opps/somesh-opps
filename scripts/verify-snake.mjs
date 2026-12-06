#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { chromium } from 'playwright';

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SVG_PATH = path.resolve(process.argv[2] || path.join(ROOT_DIR, 'assets', 'activity.svg'));
const svgText = await fs.readFile(SVG_PATH, 'utf8');

function requiredMatch(source, regex, message) {
  const match = source.match(regex);
  if (!match) throw new Error(message);
  return match;
}

function parsePathCells(d) {
  const start = requiredMatch(d, /^M(-?\d+),(-?\d+)/, 'Malformed snake path start');
  let x = Number(start[1]);
  let y = Number(start[2]);
  const cells = [[x, y]];
  const commands = /([hv])(-?\d+)/g;
  let offset = start[0].length;
  let command;
  while ((command = commands.exec(d)) !== null) {
    if (command.index !== offset) throw new Error(`Unexpected snake path token at ${offset}`);
    offset = command.index + command[0].length;
    const delta = Number(command[2]);
    if (delta === 0) throw new Error('Zero-length snake path command');
    const sign = Math.sign(delta);
    for (let i = 0; i < Math.abs(delta); i++) {
      if (command[1] === 'h') x += sign;
      else y += sign;
      cells.push([x, y]);
    }
  }
  if (offset !== d.length) throw new Error('Trailing text in snake path');
  return cells;
}

const rootAttrs = requiredMatch(svgText, /<svg\b([^>]*)>/, 'Missing SVG root')[1];
const rootValue = (name) =>
  requiredMatch(rootAttrs, new RegExp(`\\b${name}="([^"]+)"`), `Missing ${name}`)[1];
const steps = Number(rootValue('data-steps'));
const stepMs = Number(rootValue('data-step-ms'));
const movementSteps = Number(rootValue('data-movement-steps'));
const pathPrefix = Number(rootValue('data-path-prefix'));
const gridX = Number(rootValue('data-grid-x'));
const gridY = Number(rootValue('data-grid-y'));
const cellStep = Number(rootValue('data-cell-step'));
const emptyColor = rootValue('data-empty-color');
const durationMs = steps * stepMs;
if (!Number.isInteger(steps) || steps <= 0 || !Number.isInteger(stepMs)) {
  throw new Error('Invalid integer step-clock metadata');
}

const pathData = requiredMatch(
  svgText,
  /<path id="snakePath" d="([^"]+)"\/>/,
  'Missing snake path'
)[1];
const pathCells = parsePathCells(pathData);
if (pathCells.length !== pathPrefix + movementSteps + 1) {
  throw new Error('Path length does not match the stored movement timeline');
}
const headMatch = requiredMatch(
  svgText,
  /<rect id="snake-head"[^>]*><animateMotion dur="(\d+)ms" begin="0ms" repeatCount="indefinite" calcMode="discrete" keyTimes="([^"]+)" keyPoints="([^"]+)"><mpath href="#snakePath"\/><\/animateMotion><\/rect>/,
  'Missing discrete head animation'
);
if (Number(headMatch[1]) !== durationMs) throw new Error('Head duration does not match the step clock');

const keyTimes = headMatch[2].split(';');
const keyPoints = headMatch[3].split(';').map(Number);
if (keyTimes.length !== steps + 1 || keyPoints.length !== steps + 1) {
  throw new Error('Head animation does not have one value per step boundary');
}
for (let s = 0; s <= steps; s++) {
  if (keyTimes[s] !== (s / steps).toFixed(6)) {
    throw new Error(`Head keyTime mismatch at step ${s}`);
  }
}

const headCells = keyPoints.slice(0, steps).map((point) => {
  const index = Math.round(point * (pathCells.length - 1));
  if (index < 0 || index >= pathCells.length) throw new Error('Head path point is out of range');
  return pathCells[index];
});
const firstArrival = new Map();
for (let s = 0; s < headCells.length; s++) {
  const key = `${headCells[s][0]},${headCells[s][1]}`;
  if (!firstArrival.has(key)) firstArrival.set(key, s);
}

const cellPattern =
  /<rect data-col="(\d+)" data-row="(\d+)" data-count="(\d+)"[^>]* fill="(#[0-9a-f]+)"(\/>|>([\s\S]*?)<\/rect>)/g;
let cellCount = 0;
let activeCount = 0;
let cellMatch;
while ((cellMatch = cellPattern.exec(svgText)) !== null) {
  const col = Number(cellMatch[1]);
  const row = Number(cellMatch[2]);
  const count = Number(cellMatch[3]);
  const fill = cellMatch[4];
  const inner = cellMatch[6] ?? '';
  cellCount++;
  if (count === 0) {
    if (inner.includes('<animate')) throw new Error(`Empty cell (${col},${row}) has animation`);
    continue;
  }
  activeCount++;
  const arrival = firstArrival.get(`${col},${row}`);
  if (arrival === undefined) throw new Error(`Food cell (${col},${row}) is absent from the head path`);
  const animation = requiredMatch(
    inner,
    /<animate attributeName="fill" calcMode="discrete" dur="(\d+)ms" begin="0ms" repeatCount="indefinite" values="(#[0-9a-f]+);(#[0-9a-f]+)" keyTimes="([^"]+)"\/>/,
    `Food cell (${col},${row}) has no discrete fill animation`
  );
  const expectedTimes = `0.000000;${(arrival / steps).toFixed(6)}`;
  if (
    Number(animation[1]) !== durationMs ||
    animation[2] !== fill ||
    animation[3] !== emptyColor ||
    animation[4] !== expectedTimes
  ) {
    throw new Error(`Food cell (${col},${row}) keyTime does not match its first path arrival`);
  }
}
if (cellCount !== 52 * 7) throw new Error(`Parsed ${cellCount} cells; expected 364`);
console.log('EAT TIMES MATCH PATH: PASSED');

let browser;
try {
  browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();
  await page.goto(pathToFileURL(SVG_PATH).href);
  const result = await page.evaluate(
    ({ steps, stepMs, gridX, gridY, cellStep, emptyColor }) => {
      const svg = document.documentElement;
      const head = svg.querySelector('#snake-head');
      const cells = new Map(
        [...svg.querySelectorAll('rect[data-col][data-row]')].map((cell) => [
          `${cell.dataset.col},${cell.dataset.row}`,
          cell,
        ])
      );
      const emptyRgb = `rgb(${emptyColor
        .slice(1)
        .match(/../g)
        .map((part) => parseInt(part, 16))
        .join(', ')})`;
      const failures = [];

      for (let s = 0; s < steps; s++) {
        svg.pauseAnimations();
        svg.setCurrentTime(((s + 0.5) * stepMs) / 1000);
        const bounds = head.getBBox();
        const center = svg.createSVGPoint();
        center.x = bounds.x + bounds.width / 2;
        center.y = bounds.y + bounds.height / 2;
        const position = center.matrixTransform(head.getCTM());
        const col = Math.floor((position.x - gridX) / cellStep);
        const row = Math.floor((position.y - gridY) / cellStep);
        if (col < 0 || col >= 52 || row < 0 || row >= 7) continue;

        const cell = cells.get(`${col},${row}`);
        const fill = cell ? getComputedStyle(cell).fill : 'missing';
        if (fill !== emptyRgb) {
          failures.push({ step: s, col, row, fill });
          if (failures.length === 10) break;
        }
      }
      return failures;
    },
    { steps, stepMs, gridX, gridY, cellStep, emptyColor }
  );
  if (result.length) {
    console.error('BROWSER CHECK: FAILED');
    for (const failure of result) {
      console.error(
        `  step ${failure.step}: cell (${failure.col},${failure.row}) fill=${failure.fill}`
      );
    }
    process.exitCode = 1;
  } else {
    console.log(`BROWSER CHECK: PASSED (${steps} steps)`);
  }
} catch (error) {
  if (/Executable (doesn't|does not) exist/i.test(error?.message ?? '')) {
    console.error(`BROWSER CHECK: UNAVAILABLE (${error.message})`);
  } else {
    throw error;
  }
} finally {
  await browser?.close();
}
