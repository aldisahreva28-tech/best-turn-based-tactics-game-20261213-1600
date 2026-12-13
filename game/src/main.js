// Cinder Sigil — Tactics of the Ashen Vale.
// Orchestration: mission setup, player phase flow (select → move → act),
// abilities, enemy phase sequencing, win/lose checks, screenshot states.
import { G, seedRng, key, unitAt, unitById, selected, living, computeReachable,
  attackTilesFrom, threatTiles, enemiesInRange, addLog, addFloat, burst, dist } from './state.js';
import { MISSIONS, skirmishMission, COLS, ROWS } from './maps.js';
import { HEROES, FOES, makeUnit, resetIds } from './units.js';
import { resolveCombat, strike, applyDamage, healUnit } from './combat.js';
import { chooseEnemyAction } from './ai.js';
import { draw } from './render.js';
import { bindInput } from './input.js';
import { sfx, toggleMute } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
function fitCanvas() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = 1280 * dpr; canvas.height = 800 * dpr;
  const scale = Math.min(window.innerWidth / 1280, window.innerHeight / 800);
  canvas.style.width = Math.floor(1280 * scale) + 'px';
  canvas.style.height = Math.floor(800 * scale) + 'px';
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const params = new URLSearchParams(location.search);
seedRng(parseInt(params.get('seed') || '7', 10) || 7);

// ---------- mission setup ----------
function loadMission(idx, skirmish = false) {
  resetIds();
  G.skirmish = skirmish;
  G.missionIdx = skirmish ? -1 : idx;
  G.mission = skirmish ? skirmishMission(G.seed) : MISSIONS[idx];
  G.grid = G.mission.map.map(row => row.split(''));
  G.units = [];
  G.mission.player.forEach(([x, y], i) => G.units.push(makeUnit(HEROES[i], 'player', x, y)));
  for (const [kind, x, y] of G.mission.enemies) G.units.push(makeUnit(FOES[kind], 'enemy', x, y));
  G.round = 1; G.phase = 'player'; G.screen = 'battle';
  G.selectedId = null; G.mode = 'idle'; G.undo = null; G.forecastTargetId = null;
  G.log = []; G.fx = []; G.particles = []; G.busy = false;
  G.stats = { kills: 0, damage: 0, heals: 0, rounds: 1 };
  clearOverlays();
  addLog(`${G.mission.name} — ${G.mission.objectiveText}.`, 'info');
  addLog('Select a hero to begin. Blue = move, red = attack range.', 'info');
  G.message = 'Your phase — select a hero.';
  showBanner('ROUND 1 — YOUR PHASE');
}

function clearOverlays() {
  G.reachable = new Map(); G.moveOverlay = new Map();
  G.attackTiles = new Set(); G.abilityTiles = new Set(); G.abilityArea = new Set();
}

function showBanner(text) { G.banner = text; G.bannerT = 2.0; }

// ---------- selection & movement ----------
function selectUnit(u) {
  G.selectedId = u.id;
  G.cursor = { x: u.x, y: u.y };
  G.forecastTargetId = null;
  if (u.side === 'player' && !u.acted && G.phase === 'player') {
    G.mode = 'move';
    G.reachable = computeReachable(u);
    G.moveOverlay = new Map();
    G.attackTiles = threatTiles(u, G.reachable);
    G.abilityTiles = new Set(); G.abilityArea = new Set();
    G.message = `${u.name}: click a blue tile to move (red = attack reach).`;
  } else {
    G.mode = 'idle';
    clearOverlays();
    G.message = u.side === 'enemy' ? `${u.name} — ${u.cls}. Hover for stats.` : `${u.name} has acted this round.`;
  }
  sfx.select();
}

function deselect() {
  G.selectedId = null; G.mode = 'idle'; G.forecastTargetId = null; G.undo = null;
  clearOverlays();
  G.message = 'Select a hero.';
}

async function animateAlongPath(u, path) {
  for (const step of path.slice(1)) {
    const fromX = u.px, fromY = u.py;
    u.x = step.x; u.y = step.y;
    for (let i = 1; i <= 5; i++) {
      u.px = fromX + (step.x - fromX) * (i / 5);
      u.py = fromY + (step.y - fromY) * (i / 5);
      await sleep(18);
    }
  }
  u.px = u.x; u.py = u.y;
}

async function moveSelectedTo(x, y) {
  const u = selected();
  const entry = G.reachable.get(key(x, y));
  if (!u || !entry) return;
  G.undo = { unitId: u.id, x: u.x, y: u.y };
  G.moveOverlay = G.reachable; // keep the blue range visible while choosing
  G.busy = true;
  sfx.move();
  await animateAlongPath(u, entry.path);
  G.busy = false;
  u.moved = true;
  enterMenu(u);
  if (checkEnd()) return;
}

function enterMenu(u) {
  G.mode = 'menu';
  G.reachable = new Map();
  G.attackTiles = attackTilesFrom(u);
  G.abilityTiles = new Set(); G.abilityArea = new Set();
  const foes = enemiesInRange(u);
  G.forecastTargetId = foes.length ? foes[0].id : null;
  G.message = foes.length
    ? `${u.name}: Attack, use ${u.ability.name}, or Wait.`
    : `${u.name}: no foe in range — ability or Wait.`;
}

// ---------- actions ----------
function beginTargeting() {
  const u = selected();
  if (!u) return;
  const foes = enemiesInRange(u);
  if (!foes.length) { G.message = 'No enemy in attack range.'; sfx.error(); return; }
  G.mode = 'target';
  G.attackTiles = attackTilesFrom(u);
  G.abilityTiles = new Set(); G.abilityArea = new Set();
  G.forecastTargetId = foes[0].id;
  G.message = 'Click a foe to preview, click again (or Confirm) to strike.';
}

function doAttack(target) {
  const u = selected();
  if (!u || !target || !target.alive) return;
  resolveCombat(u, target);
  finishUnit(u);
}

function abilityTilesFor(u) {
  const tiles = new Set();
  const add = (x, y) => { if (x >= 0 && y >= 0 && x < COLS && y < ROWS) tiles.add(key(x, y)); };
  switch (u.key) {
    case 'mage': // any tile within 3
      for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++)
        if (Math.abs(x - u.x) + Math.abs(y - u.y) <= 3) add(x, y);
      break;
    case 'cleric':
      for (const a of living('player')) if (dist(u, a) <= 3) add(a.x, a.y);
      break;
    case 'rogue':
      for (const e of living('enemy')) if (dist(u, e) <= 3) add(e.x, e.y);
      break;
    case 'archer':
      for (const e of living('enemy')) { const d = dist(u, e); if (d >= 2 && d <= 3) add(e.x, e.y); }
      break;
    case 'spearman':
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) add(u.x + dx, u.y + dy);
      break;
  }
  return tiles;
}

function abilityAreaFor(u, x, y) {
  const area = new Set();
  if (u.key === 'mage') {
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const ax = x + dx, ay = y + dy;
      if (ax >= 0 && ay >= 0 && ax < COLS && ay < ROWS) area.add(key(ax, ay));
    }
  } else if (u.key === 'spearman') {
    const dx = Math.sign(x - u.x), dy = Math.sign(y - u.y);
    for (let i = 1; i <= 3; i++) {
      const ax = u.x + dx * i, ay = u.y + dy * i;
      if (ax >= 0 && ay >= 0 && ax < COLS && ay < ROWS) area.add(key(ax, ay));
    }
  } else if (u.key === 'archer') {
    for (const e of living('enemy')) { const d = dist(u, e); if (d >= 2 && d <= 3) area.add(key(e.x, e.y)); }
  }
  return area;
}

function beginAbility() {
  const u = selected();
  if (!u || !u.ability || u.cooldown > 0) { sfx.error(); return; }
  if (u.key === 'knight') { // Shield Wall is instant
    u.cooldown = 3;
    for (const a of living('player')) {
      if (dist(u, a) <= 1) { a.buffDef += 3; addFloat(a.x, a.y, '+3 DEF', '#9cc8ff'); }
    }
    addLog(`${u.name} raises Shield Wall — nearby allies +3 DEF.`, 'heal');
    sfx.heal();
    finishUnit(u);
    return;
  }
  G.mode = 'ability';
  G.abilityTiles = abilityTilesFor(u);
  G.abilityArea = new Set();
  G.attackTiles = new Set();
  G.forecastTargetId = null;
  G.message = `${u.ability.name}: ${u.ability.desc}`;
  if (!G.abilityTiles.size) { G.message = `${u.ability.name}: no valid target.`; sfx.error(); enterMenu(u); }
}

async function doAbilityAt(x, y) {
  const u = selected();
  if (!u || !G.abilityTiles.has(key(x, y))) return;
  u.cooldown = 3;
  if (u.key === 'mage') {
    sfx.fire(); G.shake = Math.max(G.shake, 6);
    addLog(`${u.name} hurls a Fireball!`, 'crit');
    for (const k of abilityAreaFor(u, x, y)) {
      const [ax, ay] = k.split(',').map(Number);
      burst(ax, ay, '#ff8a3c', 10);
      const victim = unitAt(ax, ay);
      if (victim && victim !== u) applyDamage(victim, Math.max(1, u.atk - victim.def), u, false, 'Fireball');
    }
  } else if (u.key === 'cleric') {
    const ally = unitAt(x, y);
    if (ally) healUnit(ally, 14, u);
  } else if (u.key === 'archer') {
    addLog(`${u.name} looses a Volley!`, 'crit');
    for (const e of [...living('enemy')]) {
      const d = dist(u, e);
      if (d >= 2 && d <= 3) strike(u, e, { scale: 0.6, noCounter: true });
    }
  } else if (u.key === 'rogue') {
    const foe = unitAt(x, y);
    if (!foe) return;
    // dash to a free adjacent tile, then guaranteed crit
    const spots = [[1, 0], [-1, 0], [0, 1], [0, -1]]
      .map(([dx, dy]) => ({ x: foe.x + dx, y: foe.y + dy }))
      .filter(p => p.x >= 0 && p.y >= 0 && p.x < COLS && p.y < ROWS && !unitAt(p.x, p.y)
        && G.grid[p.y][p.x] !== '~')
      .sort((a, b) => dist(u, a) - dist(u, b));
    if (!spots.length) { G.message = 'No room to dash beside that foe.'; u.cooldown = 0; sfx.error(); return; }
    burst(u.x, u.y, '#c9a3ff', 12);
    u.x = spots[0].x; u.y = spots[0].y; u.px = u.x; u.py = u.y;
    burst(u.x, u.y, '#c9a3ff', 12);
    addLog(`${u.name} shadow-steps behind ${foe.name}!`, 'crit');
    strike(u, foe, { sureHit: true, sureCrit: true });
    if (foe.alive) strike(foe, u, {});
  } else if (u.key === 'spearman') {
    addLog(`${u.name} pierces the line!`, 'crit');
    for (const k of abilityAreaFor(u, x, y)) {
      const [ax, ay] = k.split(',').map(Number);
      const victim = unitAt(ax, ay);
      if (victim && victim.side === 'enemy') strike(u, victim, { noCounter: true });
    }
  }
  finishUnit(u);
}

function finishUnit(u) {
  u.acted = true;
  G.undo = null;
  G.forecastTargetId = null;
  clearOverlays();
  if (checkEnd()) return;
  const next = living('player').find(h => !h.acted);
  if (next) selectUnit(next);
  else {
    G.selectedId = null; G.mode = 'idle';
    G.message = 'All heroes have acted — enemy phase!';
    setTimeout(() => { if (G.phase === 'player' && G.screen === 'battle') endPlayerPhase(); }, 700);
  }
}

// ---------- win / lose ----------
function checkEnd() {
  if (G.screen !== 'battle') return true;
  const heroes = living('player'), foes = living('enemy');
  let result = null;
  if (!heroes.length) result = 'defeat';
  else if (G.mission.objective === 'rout' && !foes.length) result = 'victory';
  else if (G.mission.objective === 'boss' && !foes.some(f => f.boss)) result = 'victory';
  else if (G.mission.objective === 'seize' && heroes.some(h => G.grid[h.y][h.x] === '*')) result = 'victory';
  else if (G.mission.objective === 'survive' && G.round > G.mission.surviveRounds) result = 'victory';
  if (!result) return false;
  G.screen = result; G.phase = 'over'; G.stats.rounds = G.round;
  clearOverlays();
  if (result === 'victory') {
    sfx.victory();
    if (!G.skirmish) G.unlocked = Math.max(G.unlocked, Math.min(MISSIONS.length, G.missionIdx + 2));
    addLog('Victory! The sigil burns bright.', 'heal');
  } else {
    sfx.defeat();
    addLog('The squad has fallen…', 'death');
  }
  return true;
}

// ---------- phases ----------
function beginPlayerPhase() {
  G.phase = 'player';
  for (const h of living('player')) {
    h.acted = false; h.moved = false; h.buffDef = 0; h.buffAtk = 0;
    if (h.cooldown > 0) h.cooldown--;
    if (G.grid[h.y][h.x] === '#' && h.hp < h.maxHp) healUnit(h, 4, null);
  }
  G.stats.rounds = G.round;
  showBanner(`ROUND ${G.round} — YOUR PHASE`);
  sfx.turn();
  if (checkEnd()) return;
  const first = living('player')[0];
  if (first) selectUnit(first);
}

async function endPlayerPhase() {
  if (G.phase !== 'player' || G.busy) return;
  deselect();
  G.phase = 'enemy';
  showBanner('ENEMY PHASE');
  sfx.turn();
  await sleep(650);
  for (const e of living('enemy')) {
    e.acted = false; e.buffDef = 0; e.buffAtk = 0;
    if (e.cooldown > 0) e.cooldown--;
  }
  const order = living('enemy').sort((a, b) => b.spd - a.spd);
  for (const foe of order) {
    if (!foe.alive || G.screen !== 'battle') continue;
    const action = chooseEnemyAction(foe);
    if (!action) continue;
    G.selectedId = foe.id; G.cursor = { x: foe.x, y: foe.y };
    await sleep(280);
    if (action.kind === 'ember-rain') {
      foe.cooldown = 3;
      addLog(`${foe.name} calls down Ember Rain!`, 'crit');
      sfx.fire(); G.shake = Math.max(G.shake, 8);
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const ax = action.x + dx, ay = action.y + dy;
        if (ax < 0 || ay < 0 || ax >= COLS || ay >= ROWS) continue;
        burst(ax, ay, '#ff8a3c', 9);
        const victim = unitAt(ax, ay);
        if (victim && victim.side === 'player') applyDamage(victim, 8, foe, false, 'Ember Rain');
      }
      await sleep(600);
    } else if (action.kind === 'war-horn') {
      foe.cooldown = 3;
      addLog(`${foe.name} sounds the War Horn — foes +2 ATK!`, 'crit');
      for (const a of living('enemy')) if (a !== foe && dist(a, foe) <= 2) {
        a.buffAtk += 2; addFloat(a.x, a.y, '+2 ATK', '#ffb09c');
      }
      sfx.turn();
      await sleep(550);
    } else {
      if (action.path && action.path.length > 1) {
        sfx.move();
        await animateAlongPath(foe, action.path);
      }
      if (action.kind === 'attack') {
        const target = unitById(action.targetId);
        if (target && target.alive) {
          G.forecastTargetId = target.id;
          await sleep(320);
          resolveCombat(foe, target);
          G.forecastTargetId = null;
          await sleep(520);
        }
      } else await sleep(220);
    }
    foe.acted = true;
    if (checkEnd()) return;
  }
  G.selectedId = null;
  G.round++;
  beginPlayerPhase();
}

// ---------- input handlers ----------
async function onTile(x, y) {
  if (G.screen !== 'battle' || G.phase !== 'player' || G.busy) return;
  G.cursor = { x, y };
  const u = selected();
  const clicked = unitAt(x, y);
  if (G.mode === 'move' && u) {
    if (clicked && clicked.side === 'player' && clicked.id !== u.id && !clicked.acted) return selectUnit(clicked);
    if (G.reachable.has(key(x, y))) return moveSelectedTo(x, y);
    if (clicked) return selectUnit(clicked);
    return;
  }
  if (G.mode === 'menu' && u) {
    if (clicked && clicked.side === 'enemy' && enemiesInRange(u).includes(clicked)) {
      G.mode = 'target'; G.forecastTargetId = clicked.id;
      G.message = 'Click again (or Confirm) to strike.';
      return;
    }
    if (clicked && clicked.side === 'player' && !clicked.acted && clicked.id !== u.id) {
      // switching before acting: undo this unit's move first
      if (G.undo && G.undo.unitId === u.id) { u.x = G.undo.x; u.y = G.undo.y; u.px = u.x; u.py = u.y; G.undo = null; }
      return selectUnit(clicked);
    }
    return;
  }
  if (G.mode === 'target' && u) {
    if (clicked && clicked.side === 'enemy' && enemiesInRange(u).includes(clicked)) {
      if (G.forecastTargetId === clicked.id) return doAttack(clicked);
      G.forecastTargetId = clicked.id;
      return;
    }
    return;
  }
  if (G.mode === 'ability' && u) return doAbilityAt(x, y);
  if (clicked) selectUnit(clicked);
}

function onHover(tile) {
  G.hover = tile;
  const u = selected();
  if (!tile || !u || G.phase !== 'player') return;
  if ((G.mode === 'menu' || G.mode === 'target')) {
    const foe = unitAt(tile.x, tile.y);
    if (foe && foe.side === 'enemy' && enemiesInRange(u).includes(foe)) G.forecastTargetId = foe.id;
  }
  if (G.mode === 'ability' && G.abilityTiles.has(key(tile.x, tile.y))) {
    G.abilityArea = abilityAreaFor(u, tile.x, tile.y);
  } else if (G.mode === 'ability') G.abilityArea = new Set();
}

function onButton(id) {
  if (id === 'mute') { toggleMute(); return; }
  if (G.screen === 'campaign') {
    if (id === 'start') {
      if (G.campaignPick >= 0 && G.campaignPick >= G.unlocked) { sfx.error(); return; }
      loadMission(G.campaignPick, G.campaignPick < 0);
    }
    return;
  }
  if (G.screen === 'victory' || G.screen === 'defeat') {
    if (id === 'next') loadMission(G.missionIdx + 1);
    else if (id === 'replay') loadMission(G.missionIdx, G.skirmish);
    else if (id === 'campaign') { G.screen = 'campaign'; G.campaignPick = Math.min(G.unlocked - 1, MISSIONS.length - 1); }
    return;
  }
  if (G.screen !== 'battle') return;
  const u = selected();
  switch (id) {
    case 'attack': beginTargeting(); break;
    case 'ability': beginAbility(); break;
    case 'wait': if (u) { addLog(`${u.name} waits.`, 'info'); finishUnit(u); } break;
    case 'confirm': { const t = unitById(G.forecastTargetId); if (t) doAttack(t); break; }
    case 'cancel': if (u) enterMenu(u); break;
    case 'undo':
      if (G.undo && u && G.undo.unitId === u.id) {
        u.x = G.undo.x; u.y = G.undo.y; u.px = u.x; u.py = u.y; u.moved = false;
        G.undo = null; selectUnit(u);
        G.message = 'Move undone.';
      }
      break;
    case 'endturn': endPlayerPhase(); break;
    case 'restart': loadMission(G.missionIdx, G.skirmish); break;
  }
}

function onCancel() {
  const u = selected();
  if (G.mode === 'target' || G.mode === 'ability') { if (u) enterMenu(u); }
  else if (G.mode === 'menu' && G.undo) onButton('undo');
  else deselect();
}

bindInput(canvas, {
  onTile, onHover, onButton, onCancel,
  onCampaignPick(i) {
    if (i >= 0 && i >= G.unlocked) { sfx.error(); return; }
    G.campaignPick = i; sfx.select();
  },
  onCursorMove(dx, dy) {
    G.cursor.x = Math.max(0, Math.min(COLS - 1, G.cursor.x + dx));
    G.cursor.y = Math.max(0, Math.min(ROWS - 1, G.cursor.y + dy));
    onHover({ ...G.cursor });
  },
  onConfirmKey() {
    if (G.screen === 'campaign') return onButton('start');
    onTile(G.cursor.x, G.cursor.y);
  },
  onCycle() {
    if (G.screen !== 'battle' || G.phase !== 'player') return;
    const ready = living('player').filter(h => !h.acted);
    if (!ready.length) return;
    const idx = ready.findIndex(h => h.id === G.selectedId);
    selectUnit(ready[(idx + 1) % ready.length]);
  },
});

// ---------- screenshot states (real game states, set up deterministically) ----------
function stageMidBattle() {
  loadMission(1); // Pinewatch Ambush
  G.bannerT = 0; G.round = 3;
  const place = (u, x, y, hp) => { u.x = x; u.y = y; u.px = x; u.py = y; if (hp) u.hp = hp; };
  const [knight, archer, mage, cleric, rogue, spear] = G.units.filter(u => u.side === 'player');
  const foes = G.units.filter(u => u.side === 'enemy');
  place(knight, 4, 3, 27); place(archer, 5, 4, 24); place(mage, 3, 5, 19);
  place(cleric, 4, 5, 25); place(rogue, 6, 2, 21); place(spear, 5, 6, 30);
  place(foes[0], 9, 1, 22); place(foes[1], 10, 3, 17); place(foes[2], 7, 3, 20); // skirmisher in archer range
  place(foes[3], 8, 5, 32); place(foes[4], 9, 6, 21); place(foes[5], 7, 5, 15); place(foes[6], 10, 7, 26);
  knight.acted = true;
  G.log = [];
  addLog('Wren lines up a shot through the pines.', 'info');
  addLog('Ser Aldric hits Ash Brute for 6.', 'hit');
  addLog('Ember Hexer misses Pell — forest cover.', 'miss');
  addLog('Sister Noor restores 9 HP to Maelis.', 'heal');
  return { knight, archer, mage, cleric, rogue, spear, foes };
}

function applyShot(shot) {
  if (shot === 'cover') {
    const { archer, foes } = stageMidBattle();
    selectUnit(archer);
    G.moveOverlay = G.reachable;
    G.mode = 'target';
    // red ring = every tile Wren could shoot after moving (threat range)
    G.attackTiles = threatTiles(archer, G.reachable);
    G.forecastTargetId = foes[2].id;
    G.hover = { x: foes[2].x, y: foes[2].y };
    G.cursor = { x: archer.x, y: archer.y };
    G.message = 'Wren: blue = move range, red = attack range — confirm the shot!';
  } else if (shot === 'ability') {
    const { mage, foes } = stageMidBattle();
    placeMageForFireball(mage, foes);
    selectUnit(mage);
    G.moveOverlay = G.reachable;
    beginAbility();
    G.abilityArea = abilityAreaFor(mage, 7, 4);
    G.hover = { x: 7, y: 4 };
    G.cursor = { x: mage.x, y: mage.y };
    G.message = 'Fireball: the blast will catch three foes — click to unleash!';
  } else if (shot === 'campaign') {
    G.screen = 'campaign'; G.unlocked = 3; G.campaignPick = 2;
  } else if (shot === 'victory') {
    loadMission(0);
    G.bannerT = 0; G.round = 5;
    for (const f of G.units.filter(u => u.side === 'enemy')) f.alive = false;
    const spots = [[8, 3, 29], [7, 2, 24], [7, 5, 17], [6, 4, 25], [9, 4, 20], [8, 5, 30]];
    G.units.filter(u => u.side === 'player').forEach((h, i) => {
      h.x = spots[i][0]; h.y = spots[i][1]; h.px = h.x; h.py = h.y; h.hp = spots[i][2];
    });
    G.stats = { kills: 6, damage: 148, heals: 23, rounds: 5 };
    G.screen = 'victory'; G.phase = 'over';
    G.unlocked = 2;
  }
}
function placeMageForFireball(mage, foes) {
  mage.x = 5; mage.y = 4; mage.px = 5; mage.py = 4;
  const archer = G.units.find(u => u.key === 'archer');
  archer.x = 3; archer.y = 4; archer.px = 3; archer.py = 4;
  // cluster three foes inside the 3x3 blast centred on (7,4)
  const spots = [[7, 3], [8, 5], [7, 5]];
  spots.forEach(([x, y], i) => { const f = foes[2 + i]; f.x = x; f.y = y; f.px = x; f.py = y; });
}

const shot = params.get('shot');
if (shot) applyShot(shot);
else if (params.get('mission')) loadMission(Math.max(0, Math.min(MISSIONS.length - 1, parseInt(params.get('mission'), 10) || 0)));
else { G.screen = 'campaign'; G.campaignPick = 0; }

// ---------- render loop ----------
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  G.time += dt;
  if (G.bannerT > 0) G.bannerT -= dt;
  if (G.shake > 0) G.shake = Math.max(0, G.shake - dt * 26);
  for (const u of G.units) if (u.flash > 0) u.flash = Math.max(0, u.flash - dt * 5);
  for (const f of G.fx) f.t += dt;
  G.fx = G.fx.filter(f => f.t < 1.5);
  for (const p of G.particles) {
    p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 3.2 * dt;
  }
  G.particles = G.particles.filter(p => p.t < 0.7);
  draw(ctx);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
