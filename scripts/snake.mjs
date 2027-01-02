// The game runs at generation time. GitHub displays only the self-contained SVG.
export const COLS = 52, ROWS = 7;
export const STEP_MS = 90;
export const lengthAt = eaten => 3 + eaten;
export const priority = (a,b) => a.count - b.count || a.date.localeCompare(b.date) || a.col - b.col || a.row - b.row;

const key = ([x,y]) => x * ROWS + y;
const moves = [[1,0], [0,1], [0,-1], [-1,0]];
const board = Array.from({length: COLS*ROWS}, (_,i) => [Math.floor(i/ROWS), i%ROWS]);
const neighbors = board.map(([x,y]) => moves.map(([dx,dy]) => [x+dx, y+dy])
  .filter(([a,b]) => a>=0 && a<COLS && b>=0 && b<ROWS).map(key));

// A shortest route that avoids the current body. Prefer continuing straight
// on ties. An unreachable target can become free after a few tail moves.
function shortest(body, goal, mode) {
  const first = key(body[0]);
  const parent = new Int16Array(board.length).fill(-1);
  for (const cell of body) if (cell[0]>=0) parent[key(cell)] = -2;
  const queue = [first];
  for (let i=0; i<queue.length; i++) {
    const at = queue[i];
    if (goal(at)) {
      const path = [];
      for (let j=at; j!==first; j=parent[j]) path.push(board[j]);
      return path.reverse();
    }
    const back = i ? parent[at] : key(body[1]);
    const straight = at + (at-back);
    const options = neighbors[at];
    function enqueue(next) {
      if (parent[next] === -1) {
        parent[next] = at;
        queue.push(next);
      }
    }
    if (mode<2 && options.includes(straight)) enqueue(straight);
    for (let j=0; j<options.length; j++) enqueue(options[mode%2 ? options.length-1-j : j]);
  }
  return null;
}

function attempt(foods, start, mode) {
  const pending = new Set(foods.map(f=>key([f.col,f.row])));
  let cursor = 0;
  let body = [[-1,start],[-2,start],[-3,start]];
  const path = [];
  const step = pos => {
    path.push(pos);
    pending.delete(key(pos));
    body = [pos, ...body].slice(0, lengthAt(foods.length-pending.size));
  };
  step([0,start]);
  const stalled = new Set();
  while (pending.size || body[0][0] < COLS-1) {
    while (cursor < foods.length && !pending.has(key([foods[cursor].col,foods[cursor].row]))) cursor++;
    const food = foods[cursor];
    const target = food ? key([food.col,food.row]) : -1;
    const leg = shortest(body, i => food ? i===target : board[i][0]===COLS-1, mode);
    if (leg) {
      for (const pos of leg) step(pos);
      stalled.clear();
    } else {
      // Route around a moving obstruction without touching the occupied tail.
      const state = body.map(key).join(',');
      if (stalled.has(state)) return null;
      stalled.add(state);
      const tail = key(body.at(-1));
      const detour = shortest(body.slice(0,-1), i=>i===tail, mode);
      if (!detour || detour.length<2) return null;
      step(detour[0]);
    }
    if (path.length>board.length*3) return null;
  }
  return path;
}

// If every short route gets trapped, preserve the target order with a cycle.
// Jump forward only when we cannot overshoot the goal or catch the tail.
function cycleRoute(foods, start) {
  // When the body can fill the entire board, returning to the starting
  // column would cross our own tail. Use an open path ending at the exit.
  if (lengthAt(foods.length) >= board.length) {
    return board.map(([x,y]) => [x, x%2 ? ROWS-1-y : y]);
  }
  const cycle = [];
  for (let r=0; r<ROWS; r++) cycle.push([0,r]);
  for (let c=1; c<COLS; c++) {
    for (let r=1; r<ROWS; r++) cycle.push([c,c%2 ? ROWS-r : r]);
  }
  for (let c=COLS-1; c>0; c--) cycle.push([c,0]);
  const index = new Map(cycle.map((cell,i)=>[key(cell),i]));
  const n = cycle.length;
  const remaining = new Set(foods.map(f=>index.get(key([f.col,f.row]))));
  const path = [cycle[start]];
  let at = start, cursor = 0;
  const maxLength = lengthAt(foods.length);
  const history = [0];
  while (true) {
    remaining.delete(at);
    if (!remaining.size) {
      if (cycle[at][0]===COLS-1) return path;
      // Once the last meal is gone, take a clear exit instead of another lap.
      if (path.length>1) {
        const body = path.slice(-maxLength).reverse();
        const exit = shortest(body, i=>board[i][0]===COLS-1, 0);
        if (exit) return path.concat(exit);
      }
    }
    while (cursor<foods.length && !remaining.has(index.get(key([foods[cursor].col,foods[cursor].row])))) cursor++;
    const target = foods[cursor];
    const goal = target ? index.get(key([target.col,target.row])) : index.get(key([COLS-1,ROWS-1]));
    let distance = (goal-at+n)%n;
    // After two laps, avoid repeatedly bypassing food on shortcuts.
    // Keep targeting the lowest count and collect any cells on the way.
    if (history.at(-1)>=2*n) {
      for (const cell of remaining) distance = Math.min(distance,(cell-at+n)%n);
    }
    const occupied = history.at(-1) - history[0];
    let delta = 1;
    for (const next of neighbors[key(cycle[at])]) {
      const jump = (index.get(next)-at+n)%n;
      if (jump>delta && jump<=distance && jump+occupied+maxLength<n) delta=jump;
    }
    at = (at+delta)%n;
    history.push(history.at(-1)+delta);
    if (history.length>maxLength) history.shift();
    path.push(cycle[at]);
  }
}

export function planSnake(cells) {
  const foods = cells.filter(c=>c.count>0).sort(priority);
  const targets = new Map(foods.map(f=>[key([f.col,f.row]), f]));
  let best;
  const row = foods[0]?.row ?? 3;
  for (const start of Array.from({length:ROWS},(_,i)=>(i+row)%ROWS)) {
    for (const mode of [0,1,2,3]) {
      const path = attempt(foods,start,mode);
      if (path && (!best || path.length < best.length)) best = path;
    }
    if (start===row && best) break;
  }
  const route = best ?? cycleRoute(foods,row);
  const start = route[0][1], end = route.at(-1)[1];
  const positions = [[-1,start], ...route];
  const length = lengthAt(foods.length);
  for (let i=0; i<length; i++) positions.push([COLS+i,end]);
  const timeline = [];
  let score = 0, cursor = 0;
  let body = [[-2,start],[-3,start]];
  for (const at of positions) {
    const food = targets.get(key(at));
    if (food) { score += food.count; targets.delete(key(at)); }
    const eaten = foods.length - targets.size;
    body = [at, ...body].slice(0, lengthAt(eaten));
    while (cursor<foods.length && !targets.has(key([foods[cursor].col,foods[cursor].row]))) cursor++;
    timeline.push({body, score, eaten, food, target:foods[cursor]});
  }
  const last = timeline.at(-1);
  for (let i=0; i<18; i++) timeline.push({...last, food:undefined});
  return timeline;
}
