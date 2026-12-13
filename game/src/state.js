// Central game state, seeded RNG, and grid geometry (movement BFS with
// terrain costs, attack-range diamonds, occupancy lookups).
import { COLS, ROWS, TERRAIN } from './maps.js';

export const G = {
  screen: 'campaign', // campaign | battle | victory | defeat
  missionIdx: 0, mission: null, grid: [],
  units: [], round: 1, phase: 'player', // player | enemy | over
  selectedId: null, mode: 'idle', // idle | move | menu | target | ability
  cursor: { x: 0, y: 0 }, hover: null,
  reachable: new Map(), // "x,y" -> {cost, path:[{x,y}]}
  moveOverlay: new Map(), // kept visible while choosing an action
  attackTiles: new Set(), abilityTiles: new Set(), abilityArea: new Set(),
  forecastTargetId: null, undo: null, // {unitId, x, y}
  log: [], fx: [], particles: [], shake: 0, banner: null, bannerT: 0,
  stats: { kills: 0, damage: 0, heals: 0, rounds: 1 },
  seed: 7, rngState: 7, unlocked: 1, campaignPick: 0, skirmish: false,
  busy: false, message: '', time: 0,
};

export function seedRng(seed) {
  G.seed = seed;
  G.rngState = (seed * 2654435761) >>> 0 || 1;
}
// Deterministic per-seed stream: same seed + same choices = same battle.
export function rand() {
  G.rngState = (G.rngState * 1664525 + 1013904223) >>> 0;
  return G.rngState / 4294967296;
}
export function randInt(n) { return Math.floor(rand() * n); }

export const key = (x, y) => x + ',' + y;
export const inBounds = (x, y) => x >= 0 && y >= 0 && x < COLS && y < ROWS;
export const dist = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
export function terrainAt(x, y) { return TERRAIN[G.grid[y][x]]; }
export function unitAt(x, y) {
  return G.units.find(u => u.alive && u.x === x && u.y === y) || null;
}
export function unitById(id) { return G.units.find(u => u.id === id) || null; }
export function selected() { return unitById(G.selectedId); }
export function living(side) { return G.units.filter(u => u.alive && u.side === side); }

// Dijkstra over terrain costs. Enemy-occupied tiles block; ally tiles may be
// passed through but not stopped on. Returns Map key -> {cost, path}.
export function computeReachable(unit) {
  const result = new Map();
  const start = key(unit.x, unit.y);
  result.set(start, { cost: 0, path: [{ x: unit.x, y: unit.y }] });
  const frontier = [{ x: unit.x, y: unit.y, cost: 0 }];
  while (frontier.length) {
    frontier.sort((a, b) => a.cost - b.cost);
    const cur = frontier.shift();
    const curEntry = result.get(key(cur.x, cur.y));
    if (!curEntry || cur.cost > curEntry.cost) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cur.x + dx, ny = cur.y + dy;
      if (!inBounds(nx, ny)) continue;
      const t = terrainAt(nx, ny);
      if (t.cost >= 99) continue;
      const occ = unitAt(nx, ny);
      if (occ && occ.side !== unit.side) continue;
      const cost = cur.cost + t.cost;
      if (cost > unit.move) continue;
      const k = key(nx, ny);
      if (!result.has(k) || cost < result.get(k).cost) {
        result.set(k, { cost, path: [...curEntry.path, { x: nx, y: ny }] });
        frontier.push({ x: nx, y: ny, cost });
      }
    }
  }
  // Cannot end on an ally's tile (own start tile excepted).
  for (const k of [...result.keys()]) {
    if (k === start) continue;
    const [x, y] = k.split(',').map(Number);
    if (unitAt(x, y)) result.delete(k);
  }
  return result;
}

// Tiles a unit could attack from its current position (range band + hill bonus).
export function attackTilesFrom(unit, x = unit.x, y = unit.y) {
  const bonus = terrainAt(x, y).rangeBonus;
  const [lo, hi] = [unit.range[0], unit.range[1] + bonus];
  const tiles = new Set();
  for (let ty = 0; ty < ROWS; ty++) for (let tx = 0; tx < COLS; tx++) {
    const d = Math.abs(tx - x) + Math.abs(ty - y);
    if (d >= lo && d <= hi) tiles.add(key(tx, ty));
  }
  return tiles;
}

// Red threat overlay while moving: every tile attackable from any reachable tile.
export function threatTiles(unit, reachable) {
  const tiles = new Set();
  for (const k of reachable.keys()) {
    const [x, y] = k.split(',').map(Number);
    for (const t of attackTilesFrom(unit, x, y)) tiles.add(t);
  }
  for (const k of reachable.keys()) tiles.delete(k);
  return tiles;
}

export function enemiesInRange(unit) {
  const tiles = attackTilesFrom(unit);
  return living(unit.side === 'player' ? 'enemy' : 'player')
    .filter(u => tiles.has(key(u.x, u.y)));
}

export function addLog(text, kind = 'info') {
  G.log.unshift({ text, kind });
  if (G.log.length > 30) G.log.pop();
}

export function addFloat(x, y, text, color) {
  G.fx.push({ x, y, text, color, t: 0 });
}

export function burst(x, y, color, n = 14) {
  for (let i = 0; i < n; i++) {
    const a = rand() * Math.PI * 2, sp = 0.6 + rand() * 2.2;
    G.particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 1.2, t: 0, color, r: 2 + rand() * 3 });
  }
}

export function turnOrder() {
  return G.units.filter(u => u.alive).sort((a, b) => b.spd - a.spd || a.id - b.id);
}
