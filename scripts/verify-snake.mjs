#!/usr/bin/env node
import fs from 'node:fs/promises';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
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
  /<path id="snakePath" d="([^"]+)"/,
  'Missing snake path'
)[1];
const pathCells = parsePathCells(pathData);
if (pathCells.length !== pathPrefix + movementSteps + 1) {
  throw new Error('Path length does not match the stored movement timeline');
}
const headMatch = requiredMatch(
  svgText,
  /<g id="snake-head"[^>]*><animateMotion dur="(\d+)ms" begin="0ms" repeatCount="indefinite" calcMode="discrete" keyTimes="([^"]+)" keyPoints="([^"]+)"><mpath href="#snakePath"\/><\/animateMotion>/,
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
  /<rect data-col="(\d+)" data-row="(\d+)" data-count="(\d+)"[^>]* fill="(#[0-9a-f]+)"\/>/g;
let cellCount = 0;
const cells = [];
let cellMatch;
while ((cellMatch = cellPattern.exec(svgText)) !== null) {
  const col = Number(cellMatch[1]);
  const row = Number(cellMatch[2]);
  const count = Number(cellMatch[3]);
  const fill = cellMatch[4];
  cellCount++;
  if (count === 0) {
    if (fill !== emptyColor) throw new Error(`Empty cell (${col},${row}) has fill ${fill}`);
  } else {
    if (!firstArrival.has(`${col},${row}`)) {
      throw new Error(`Food cell (${col},${row}) is absent from the head path`);
    }
    if (!['#0e4429', '#006d32', '#26a641', '#39d353'].includes(fill)) {
      throw new Error(`Active cell (${col},${row}) has invalid level color ${fill}`);
    }
  }
  cells.push({ col, row, count, fill });
}
if (cellCount !== 52 * 7) throw new Error(`Parsed ${cellCount} cells; expected 364`);
if ((svgText.match(/<animateMotion\b/g) || []).length !== 1) {
  throw new Error('Expected exactly one <animateMotion>');
}
if ((svgText.match(/<animate\b/g) || []).length !== 2) {
  throw new Error('Expected exactly two body <animate> elements');
}
if (/<rect data-col="[^"]+"[^>]*><animate/.test(svgText)) {
  throw new Error('Contribution grid contains an animated cell');
}
const firstCell = svgText.indexOf('<rect data-col=');
const firstAnimation = svgText.search(/<(?:animate|animateMotion)\b/);
if (firstCell < 0 || firstCell > firstAnimation) {
  throw new Error('Static grid cells must precede all snake animations');
}
if (Buffer.byteLength(svgText, 'utf8') >= 1024 * 1024) {
  throw new Error('Activity SVG exceeds 1 MB');
}
console.log('EAT TIMES MATCH PATH: PASSED');

let browser;
let tempDir;
let server;
try {
  browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();
  tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'activity-svg-img-'));
  const htmlPath = path.join(tempDir, 'test.html');
  const testHtml =
    '<!doctype html><meta charset="utf-8">' +
    '<img id="activity" src="/activity.svg" width="860" height="230">';
  await fs.writeFile(htmlPath, testHtml, 'utf8');
  server = http.createServer((request, response) => {
    if (request.url === '/test.html') {
      fs.readFile(htmlPath)
        .then((contents) => {
          response.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
          response.end(contents);
        })
        .catch((error) => {
          response.writeHead(500);
          response.end(error.message);
        });
    } else if (request.url === '/activity.svg') {
      response.writeHead(200, { 'Content-Type': 'image/svg+xml; charset=utf-8' });
      response.end(svgText);
    } else {
      response.writeHead(404);
      response.end('Not found');
    }
  });
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  await page.goto(`http://127.0.0.1:${server.address().port}/test.html`);
  const cellFillByKey = new Map(cells.map((cell) => [`${cell.col},${cell.row}`, cell.fill]));
  const bodyCandidates = [];
  for (let s = 4; s < Math.min(headCells.length, 32); s++) {
    const headIndex = Math.round(keyPoints[s] * (pathCells.length - 1));
    for (let segment = 1; segment <= 2; segment++) {
      const [col, row] = pathCells[headIndex - segment] ?? [];
      const fill = cellFillByKey.get(`${col},${row}`);
      if (col >= 0 && col < 52 && row >= 0 && row < 7 && fill !== '#26a641') {
        bodyCandidates.push([col, row]);
      }
    }
  }
  const result = await page.evaluate(
    async ({ stepMs, gridX, gridY, cellStep, cellSize, gridSample, headCells, bodyCandidates }) => {
      const image = document.querySelector('#activity');
      await image.decode();
      await new Promise((resolve) => setTimeout(resolve, stepMs * 8));
      const canvas = document.createElement('canvas');
      canvas.width = image.naturalWidth;
      canvas.height = image.naturalHeight;
      const context = canvas.getContext('2d', { willReadFrequently: true });
      context.drawImage(image, 0, 0);
      const pixel = (x, y) => [...context.getImageData(Math.round(x), Math.round(y), 1, 1).data]
        .slice(0, 3)
        .map((channel) => channel.toString(16).padStart(2, '0'))
        .join('');
      const gridColor = pixel(
        gridX + gridSample.col * cellStep + cellSize / 2,
        gridY + gridSample.row * cellStep + cellSize / 2
      );
      const snakeVisible = headCells.some(([col, row]) => {
        const x = gridX + cellSize / 2 + col * cellStep;
        const y = gridY + cellSize / 2 + row * cellStep;
        return (
          pixel(x, y) === '39d353' &&
          pixel(x + 2, y - 2) === '0d1117' &&
          pixel(x + 2, y + 2) === '0d1117'
        );
      });
      const bodyVisible = bodyCandidates.some(([col, row]) =>
        pixel(
          gridX + cellSize / 2 + col * cellStep,
          gridY + cellSize / 2 + row * cellStep
        ) === '26a641'
      );
      return {
        imageLoaded: image.naturalWidth === 860 && image.naturalHeight === 230,
        expectedGridColor: gridSample.fill.slice(1),
        actualGridColor: gridColor,
        snakeVisible,
        bodyVisible,
      };
    },
    {
      stepMs,
      gridX,
      gridY,
      cellStep,
      cellSize: Number(rootValue('data-cell-size')),
      gridSample: cells
        .filter((cell) => (firstArrival.get(`${cell.col},${cell.row}`) ?? -1) > 20)
        .sort((a, b) => (firstArrival.get(`${b.col},${b.row}`) ?? -1) - (firstArrival.get(`${a.col},${a.row}`) ?? -1))[0] ??
        cells.find((cell) => cell.col === 51 && cell.row === 6),
      headCells,
      bodyCandidates,
    }
  );
  if (
    !result.imageLoaded ||
    result.expectedGridColor !== result.actualGridColor ||
    !result.snakeVisible ||
    !result.bodyVisible
  ) {
    console.error('BROWSER CHECK: FAILED');
    console.error(JSON.stringify(result));
    process.exitCode = 1;
  } else {
    console.log('BROWSER CHECK THROUGH <img>: PASSED (grid, snake head, and body visible)');
  }
} catch (error) {
  if (/Executable (doesn't|does not) exist/i.test(error?.message ?? '')) {
    console.error(`BROWSER CHECK: UNAVAILABLE (${error.message})`);
  } else {
    throw error;
  }
} finally {
  await browser?.close();
  if (server) {
    await new Promise((resolve, reject) =>
      server.close((error) => (error ? reject(error) : resolve()))
    );
  }
  if (tempDir) await fs.rm(tempDir, { recursive: true, force: true });
}
