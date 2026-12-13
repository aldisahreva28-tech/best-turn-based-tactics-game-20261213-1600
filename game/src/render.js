// All drawing: battlefield, terrain, overlays, units, HUD panels, turn-order
// strip, forecast card, campaign screen and victory/defeat overlays.
// Logical canvas is 1280x800; main.js scales for devicePixelRatio.
import { G, key, terrainAt, unitAt, unitById, selected, turnOrder, living } from './state.js';
import { COLS, ROWS, TERRAIN, MISSIONS } from './maps.js';
import { fullForecast } from './combat.js';
import { isMuted } from './audio.js';

export const BOARD = { x: 24, y: 116, tile: 68 };
export const PANEL = { x: 856, w: 400 };
const INK = '#f3ead8', DIM = '#c9bda3', PANEL_BG = 'rgba(38,30,22,0.92)', GOLD = '#e8b64c';

export function tileCenter(x, y) {
  return { cx: BOARD.x + x * BOARD.tile + BOARD.tile / 2, cy: BOARD.y + y * BOARD.tile + BOARD.tile / 2 };
}

// Buttons are data so input.js and render.js agree on hit areas.
export function buttonsFor() {
  const btns = [];
  const px = PANEL.x + 14, pw = PANEL.w - 28;
  if (G.screen === 'campaign') {
    btns.push({ id: 'start', label: '▶  Begin Mission', x: 856, y: 690, w: 400, h: 56, enabled: true, primary: true });
    return btns;
  }
  if (G.screen === 'victory' || G.screen === 'defeat') {
    if (G.screen === 'victory' && !G.skirmish && G.missionIdx < MISSIONS.length - 1) {
      btns.push({ id: 'next', label: 'Next Mission ▶', x: 470, y: 560, w: 340, h: 54, enabled: true, primary: true });
    }
    btns.push({ id: 'replay', label: '↻ Replay', x: 470, y: 626, w: 164, h: 46, enabled: true });
    btns.push({ id: 'campaign', label: 'Campaign Map', x: 646, y: 626, w: 164, h: 46, enabled: true });
    return btns;
  }
  const u = selected();
  const inMenu = G.mode === 'menu' || G.mode === 'target' || G.mode === 'ability';
  if (u && inMenu) {
    btns.push({ id: 'attack', label: '⚔ Attack', x: px, y: 548, w: 118, h: 44, enabled: true, active: G.mode === 'target' });
    btns.push({ id: 'ability', label: '✦ ' + (u.ability ? u.ability.name : 'Ability'), x: px + 126, y: 548, w: 140, h: 44, enabled: u.cooldown <= 0, active: G.mode === 'ability' });
    btns.push({ id: 'wait', label: 'Wait', x: px + 274, y: 548, w: 98, h: 44, enabled: true });
  }
  if (G.mode === 'target' && G.forecastTargetId) {
    btns.push({ id: 'confirm', label: 'Confirm Attack ⚔', x: px, y: 600, w: 240, h: 46, enabled: true, primary: true });
    btns.push({ id: 'cancel', label: 'Cancel', x: px + 248, y: 600, w: 124, h: 46, enabled: true });
  } else if (G.mode === 'ability') {
    btns.push({ id: 'cancel', label: 'Cancel Ability', x: px, y: 600, w: 180, h: 46, enabled: true });
  }
  btns.push({ id: 'undo', label: '↩ Undo Move', x: px, y: 700, w: 150, h: 44, enabled: !!G.undo && G.phase === 'player' });
  btns.push({ id: 'endturn', label: 'End Turn  (E) ▶', x: px + 158, y: 700, w: 214, h: 44, enabled: G.phase === 'player' && !G.busy, primary: true });
  btns.push({ id: 'restart', label: '↻ Restart', x: px, y: 752, w: 150, h: 36, enabled: true });
  btns.push({ id: 'mute', label: isMuted() ? '🔇 Muted (M)' : '🔊 Sound (M)', x: px + 158, y: 752, w: 214, h: 36, enabled: true });
  return btns;
}

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
function panel(ctx, x, y, w, h) {
  ctx.fillStyle = PANEL_BG; rr(ctx, x, y, w, h, 10); ctx.fill();
  ctx.strokeStyle = 'rgba(232,182,76,0.45)'; ctx.lineWidth = 1.5; ctx.stroke();
}
function text(ctx, str, x, y, size, color = INK, align = 'left', weight = '600', font = 'Georgia, serif') {
  ctx.fillStyle = color; ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.font = `${weight} ${size}px ${font}`;
  ctx.fillText(str, x, y);
}
function wrap(ctx, str, x, y, maxW, size, color, lh = 20) {
  ctx.font = `400 ${size}px Georgia, serif`; ctx.fillStyle = color; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  const words = str.split(' '); let line = '', cy = y;
  for (const w of words) {
    if (ctx.measureText(line + w).width > maxW && line) { ctx.fillText(line, x, cy); cy += lh; line = ''; }
    line += w + ' ';
  }
  if (line) ctx.fillText(line, x, cy);
  return cy + lh;
}

export function draw(ctx) {
  const grad = ctx.createLinearGradient(0, 0, 0, 800);
  grad.addColorStop(0, '#241a12'); grad.addColorStop(1, '#171008');
  ctx.fillStyle = grad; ctx.fillRect(0, 0, 1280, 800);
  // drifting embers backdrop
  ctx.fillStyle = 'rgba(232,140,60,0.5)';
  for (let i = 0; i < 40; i++) {
    const ex = (i * 173 + G.time * (6 + (i % 5) * 3)) % 1280;
    const ey = 800 - ((i * 211 + G.time * (10 + (i % 7) * 4)) % 820);
    ctx.globalAlpha = 0.12 + (i % 4) * 0.06;
    ctx.beginPath(); ctx.arc(ex, ey, 1.6 + (i % 3), 0, 7); ctx.fill();
  }
  ctx.globalAlpha = 1;
  if (G.screen === 'campaign') { drawCampaign(ctx); drawButtons(ctx); return; }
  drawHeader(ctx);
  drawTurnStrip(ctx);
  ctx.save();
  if (G.shake > 0) ctx.translate((Math.random() - 0.5) * G.shake, (Math.random() - 0.5) * G.shake);
  drawBoard(ctx);
  drawUnits(ctx);
  drawFx(ctx);
  ctx.restore();
  drawSidePanel(ctx);
  drawBottom(ctx);
  if (G.banner && G.bannerT > 0) drawBanner(ctx);
  if (G.screen === 'victory' || G.screen === 'defeat') drawEndScreen(ctx);
  drawButtons(ctx);
}

function drawHeader(ctx) {
  text(ctx, 'CINDER SIGIL', 24, 30, 30, GOLD, 'left', '700');
  text(ctx, 'Tactics of the Ashen Vale', 252, 32, 17, DIM, 'left', '400');
  const m = G.mission;
  text(ctx, m ? m.name : '', 640, 30, 21, INK, 'center', '700');
  const phaseLabel = G.phase === 'player' ? 'YOUR PHASE' : G.phase === 'enemy' ? 'ENEMY PHASE' : 'BATTLE OVER';
  const pill = G.phase === 'player' ? '#2d5a8f' : '#8f2d2d';
  ctx.fillStyle = pill; rr(ctx, 1056, 12, 200, 38, 19); ctx.fill();
  ctx.strokeStyle = GOLD; ctx.lineWidth = 1.5; ctx.stroke();
  text(ctx, `Round ${G.round} · ${phaseLabel}`, 1156, 32, 16, '#fff', 'center', '700', 'Arial, sans-serif');
}

function drawTurnStrip(ctx) {
  text(ctx, 'TURN ORDER', 24, 82, 13, DIM, 'left', '700', 'Arial, sans-serif');
  const order = turnOrder().slice(0, 16);
  order.forEach((u, i) => {
    const x = 118 + i * 47, y = 66;
    ctx.globalAlpha = u.acted ? 0.35 : 1;
    ctx.fillStyle = u.color; rr(ctx, x, y, 42, 34, 8); ctx.fill();
    ctx.strokeStyle = u.id === G.selectedId ? '#fff' : u.side === 'player' ? '#7db3e8' : '#e87d7d';
    ctx.lineWidth = u.id === G.selectedId ? 3 : 2; ctx.stroke();
    text(ctx, u.glyph, x + 21, y + 14, 17, '#fff', 'center', '700', 'Arial, sans-serif');
    // mini hp bar
    ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fillRect(x + 4, y + 26, 34, 5);
    ctx.fillStyle = u.hp / u.maxHp > 0.35 ? '#7dd87d' : '#e85c4d';
    ctx.fillRect(x + 4, y + 26, 34 * (u.hp / u.maxHp), 5);
    ctx.globalAlpha = 1;
  });
  text(ctx, 'fastest first · dim = already acted', 118 + order.length * 47 + 8, 84, 13, DIM, 'left', '400');
}

function drawTerrainTile(ctx, ch, x, y) {
  const t = TERRAIN[ch], px = BOARD.x + x * BOARD.tile, py = BOARD.y + y * BOARD.tile, s = BOARD.tile;
  ctx.fillStyle = (x + y) % 2 ? t.color : t.dark;
  ctx.fillRect(px, py, s, s);
  ctx.strokeStyle = 'rgba(20,14,8,0.35)'; ctx.lineWidth = 1; ctx.strokeRect(px + 0.5, py + 0.5, s - 1, s - 1);
  ctx.save(); ctx.translate(px, py);
  if (ch === 'T') {
    for (const [tx, ty, sc] of [[20, 44, 1], [44, 38, 1.25], [33, 20, 0.85]]) {
      ctx.fillStyle = '#2c4a26';
      ctx.beginPath(); ctx.moveTo(tx, ty - 20 * sc); ctx.lineTo(tx - 11 * sc, ty); ctx.lineTo(tx + 11 * sc, ty); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#3a6132';
      ctx.beginPath(); ctx.moveTo(tx, ty - 26 * sc); ctx.lineTo(tx - 8 * sc, ty - 8 * sc); ctx.lineTo(tx + 8 * sc, ty - 8 * sc); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#5a4028'; ctx.fillRect(tx - 2, ty, 4, 6);
    }
  } else if (ch === '^') {
    ctx.strokeStyle = 'rgba(70,52,30,0.8)'; ctx.lineWidth = 3;
    for (const off of [18, 34, 50]) {
      ctx.beginPath(); ctx.moveTo(12, off + 10); ctx.lineTo(34, off - 8); ctx.lineTo(56, off + 10); ctx.stroke();
    }
    ctx.fillStyle = '#e8e0cc'; ctx.beginPath();
    ctx.moveTo(34, 2); ctx.lineTo(27, 12); ctx.lineTo(41, 12); ctx.closePath(); ctx.fill();
  } else if (ch === '~') {
    ctx.strokeStyle = 'rgba(200,230,250,0.75)'; ctx.lineWidth = 2.5;
    for (const wy of [18, 36, 54]) {
      ctx.beginPath();
      for (let wx = 6; wx <= 62; wx += 4) ctx.lineTo(wx, wy + Math.sin((wx + G.time * 40) / 9) * 3);
      ctx.stroke();
    }
  } else if (ch === '#') {
    ctx.fillStyle = '#6e6353'; ctx.fillRect(10, 22, 48, 36);
    ctx.fillStyle = '#857863';
    for (let i = 0; i < 4; i++) ctx.fillRect(10 + i * 13, 14, 9, 12);
    ctx.fillStyle = '#3d362b'; ctx.fillRect(28, 38, 12, 20);
    ctx.fillStyle = GOLD; ctx.fillRect(31, 26, 6, 6);
  } else if (ch === '=') {
    ctx.fillStyle = 'rgba(120,95,60,0.55)';
    ctx.fillRect(0, 12, s, 3); ctx.fillRect(0, s - 15, s, 3);
    ctx.fillStyle = 'rgba(90,70,45,0.5)';
    for (let i = 0; i < 5; i++) ctx.fillRect(8 + i * 13, 30 + (i % 2) * 8, 5, 3);
  } else if (ch === '*') {
    ctx.strokeStyle = '#ffe9a8'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(34, 34, 22 + Math.sin(G.time * 3) * 2, 0, 7); ctx.stroke();
    ctx.fillStyle = '#ffe9a8';
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 8 : 17;
      const sx = 34 + Math.cos(a) * r, sy = 34 + Math.sin(a) * r;
      i ? ctx.lineTo(sx, sy) : ctx.moveTo(sx, sy);
    }
    ctx.closePath(); ctx.fill();
  } else {
    ctx.fillStyle = 'rgba(255,255,255,0.10)';
    ctx.fillRect(10 + (x * 13 + y * 7) % 40, 12 + (x * 7 + y * 17) % 42, 7, 3);
  }
  ctx.restore();
}

function drawBoard(ctx) {
  // frame
  ctx.fillStyle = '#2e2115';
  rr(ctx, BOARD.x - 6, BOARD.y - 6, COLS * BOARD.tile + 12, ROWS * BOARD.tile + 12, 10); ctx.fill();
  ctx.strokeStyle = GOLD; ctx.lineWidth = 2; ctx.stroke();
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) drawTerrainTile(ctx, G.grid[y][x], x, y);

  const s = BOARD.tile;
  const overlay = (tiles, fill, stroke) => {
    for (const k of tiles) {
      const [x, y] = k.split(',').map(Number);
      ctx.fillStyle = fill; ctx.fillRect(BOARD.x + x * s + 2, BOARD.y + y * s + 2, s - 4, s - 4);
      if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 2; ctx.strokeRect(BOARD.x + x * s + 2, BOARD.y + y * s + 2, s - 4, s - 4); }
    }
  };
  // movement range (blue) first, attack range (red) over it so both read at once
  const moveTiles = G.mode === 'move' ? G.reachable : G.moveOverlay;
  if (moveTiles.size) overlay([...moveTiles.keys()], 'rgba(50,120,235,0.42)', 'rgba(140,195,255,0.9)');
  if (G.attackTiles.size) overlay(G.attackTiles, 'rgba(220,50,40,0.34)', 'rgba(255,110,90,0.85)');
  if (G.abilityTiles.size) overlay(G.abilityTiles, 'rgba(240,150,40,0.40)', 'rgba(255,200,110,0.9)');
  if (G.abilityArea.size) overlay(G.abilityArea, 'rgba(255,90,30,0.55)', '#ffd24d');

  // path preview to hovered reachable tile
  const u = selected();
  if (u && G.mode === 'move' && G.hover && G.reachable.has(key(G.hover.x, G.hover.y))) {
    const path = G.reachable.get(key(G.hover.x, G.hover.y)).path;
    ctx.fillStyle = '#fff';
    for (const p of path.slice(1)) {
      const c = tileCenter(p.x, p.y);
      ctx.beginPath(); ctx.arc(c.cx, c.cy, 5, 0, 7); ctx.fill();
    }
  }
  // cursor + hover frames
  const frame = (p, color, w) => {
    if (!p) return;
    ctx.strokeStyle = color; ctx.lineWidth = w;
    ctx.strokeRect(BOARD.x + p.x * s + 3, BOARD.y + p.y * s + 3, s - 6, s - 6);
  };
  frame(G.hover, 'rgba(255,255,255,0.85)', 2.5);
  frame(G.cursor, GOLD, 3);
}

function drawUnitShape(ctx, u, cx, cy, r) {
  ctx.beginPath();
  switch (u.shape) {
    case 'diamond': ctx.moveTo(cx, cy - r); ctx.lineTo(cx + r * 0.82, cy); ctx.lineTo(cx, cy + r); ctx.lineTo(cx - r * 0.82, cy); break;
    case 'triangle': ctx.moveTo(cx, cy - r); ctx.lineTo(cx + r * 0.9, cy + r * 0.8); ctx.lineTo(cx - r * 0.9, cy + r * 0.8); break;
    case 'star':
      for (let i = 0; i < 10; i++) {
        const a = -Math.PI / 2 + i * Math.PI / 5, rad = i % 2 ? r * 0.55 : r;
        const px = cx + Math.cos(a) * rad, py = cy + Math.sin(a) * rad;
        i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
      } break;
    case 'spear': ctx.moveTo(cx, cy - r * 1.1); ctx.lineTo(cx + r * 0.6, cy - r * 0.2); ctx.lineTo(cx + r * 0.45, cy + r); ctx.lineTo(cx - r * 0.45, cy + r); ctx.lineTo(cx - r * 0.6, cy - r * 0.2); break;
    case 'shield': case 'crown': case 'cross': default:
      ctx.moveTo(cx - r * 0.85, cy - r * 0.8); ctx.lineTo(cx + r * 0.85, cy - r * 0.8);
      ctx.lineTo(cx + r * 0.85, cy + r * 0.25); ctx.quadraticCurveTo(cx + r * 0.8, cy + r * 0.85, cx, cy + r * 1.05);
      ctx.quadraticCurveTo(cx - r * 0.8, cy + r * 0.85, cx - r * 0.85, cy + r * 0.25);
  }
  ctx.closePath();
}

function drawUnits(ctx) {
  const sorted = [...G.units].filter(u => u.alive).sort((a, b) => a.py - b.py);
  for (const u of sorted) {
    const cx = BOARD.x + u.px * BOARD.tile + BOARD.tile / 2;
    const cy = BOARD.y + u.py * BOARD.tile + BOARD.tile / 2 - 4;
    const r = u.boss ? 27 : 23;
    // shadow + side ring
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath(); ctx.ellipse(cx, cy + r + 6, r * 0.95, 8, 0, 0, 7); ctx.fill();
    ctx.strokeStyle = u.side === 'player' ? '#5ea8ff' : '#ff6a55';
    ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.ellipse(cx, cy + r + 6, r * 1.02, 9, 0, 0, 7); ctx.stroke();
    if (u.id === G.selectedId) {
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(cx, cy, r + 7 + Math.sin(G.time * 5) * 2, 0, 7); ctx.stroke();
    }
    if (u.id === G.forecastTargetId) {
      ctx.strokeStyle = '#ffd24d'; ctx.lineWidth = 3;
      const a = G.time * 2;
      for (let i = 0; i < 4; i++) {
        const ang = a + i * Math.PI / 2;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(ang) * (r + 12), cy + Math.sin(ang) * (r + 12));
        ctx.lineTo(cx + Math.cos(ang) * (r + 5), cy + Math.sin(ang) * (r + 5));
        ctx.stroke();
      }
    }
    ctx.save();
    if (u.acted && u.side === 'player') ctx.globalAlpha = 0.55;
    drawUnitShape(ctx, u, cx, cy, r);
    ctx.fillStyle = u.flash > 0 ? '#ffffff' : u.color; ctx.fill();
    ctx.strokeStyle = u.trim; ctx.lineWidth = 2.5; ctx.stroke();
    if (u.shape === 'cross') {
      ctx.fillStyle = '#fff';
      ctx.fillRect(cx - 4, cy - 13, 8, 26); ctx.fillRect(cx - 13, cy - 4, 26, 8);
    } else if (u.shape === 'crown') {
      ctx.fillStyle = GOLD;
      ctx.beginPath();
      ctx.moveTo(cx - 16, cy - r - 2); ctx.lineTo(cx - 16, cy - r - 14); ctx.lineTo(cx - 6, cy - r - 5);
      ctx.lineTo(cx, cy - r - 17); ctx.lineTo(cx + 6, cy - r - 5); ctx.lineTo(cx + 16, cy - r - 14);
      ctx.lineTo(cx + 16, cy - r - 2); ctx.closePath(); ctx.fill();
      text(ctx, u.glyph, cx, cy + 3, 24, '#fff', 'center', '700', 'Arial, sans-serif');
    } else {
      text(ctx, u.glyph, cx, cy + 2, 23, '#fff', 'center', '700', 'Arial, sans-serif');
    }
    ctx.restore();
    // HP bar + number
    const bw = 52, bx = cx - bw / 2, by = cy + r + 12;
    ctx.fillStyle = 'rgba(0,0,0,0.65)'; rr(ctx, bx - 1, by - 1, bw + 2, 13, 4); ctx.fill();
    ctx.fillStyle = u.hp / u.maxHp > 0.5 ? '#58c95e' : u.hp / u.maxHp > 0.25 ? '#e8b64c' : '#e85c4d';
    if (u.hp > 0) { rr(ctx, bx, by, Math.max(6, bw * (u.hp / u.maxHp)), 11, 4); ctx.fill(); }
    text(ctx, `${u.hp}`, cx, by + 6, 11, '#fff', 'center', '700', 'Arial, sans-serif');
    if (u.buffDef || u.buffAtk) text(ctx, '⬆', cx + r - 2, cy - r + 2, 15, '#8fe388', 'center', '700', 'Arial, sans-serif');
    if (u.acted && u.side === 'player') text(ctx, '✓', cx - r + 2, cy - r + 2, 16, '#cfe8ff', 'center', '700', 'Arial, sans-serif');
  }
}

function drawFx(ctx) {
  for (const p of G.particles) {
    const cx = BOARD.x + p.x * BOARD.tile + BOARD.tile / 2;
    const cy = BOARD.y + p.y * BOARD.tile + BOARD.tile / 2;
    ctx.globalAlpha = Math.max(0, 1 - p.t / 0.7);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(cx, cy, p.r, 0, 7); ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (const f of G.fx) {
    const cx = BOARD.x + f.x * BOARD.tile + BOARD.tile / 2;
    const cy = BOARD.y + f.y * BOARD.tile + 8 - f.t * 42;
    ctx.globalAlpha = Math.max(0, 1 - f.t / 1.5);
    ctx.font = '700 21px Arial, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(0,0,0,0.8)';
    ctx.strokeText(f.text, cx, cy);
    ctx.fillStyle = f.color; ctx.fillText(f.text, cx, cy);
  }
  ctx.globalAlpha = 1;
}

function drawSidePanel(ctx) {
  const px = PANEL.x, pw = PANEL.w;
  panel(ctx, px, 116, pw, 544);
  const m = G.mission;
  text(ctx, 'OBJECTIVE', px + 16, 138, 13, DIM, 'left', '700', 'Arial, sans-serif');
  text(ctx, m.objectiveText, px + 16, 162, 20, GOLD, 'left', '700');
  const foes = living('enemy').length, heroes = living('player').length;
  let sub = `Heroes ${heroes} · Foes ${foes}`;
  if (m.objective === 'survive') sub += ` · Hold until round ${m.surviveRounds}`;
  if (m.objective === 'seize') sub += ' · Reach the ★ gate';
  text(ctx, sub, px + 16, 188, 15, DIM);

  const u = selected() || (G.hover && unitAt(G.hover.x, G.hover.y));
  if (u) drawUnitCard(ctx, u, px + 16, 208, pw - 32);
  else {
    text(ctx, 'Select a hero (blue ring)', px + 16, 232, 18, INK, 'left', '700');
    wrap(ctx, 'Blue tiles = movement range. Red tiles = attack range. Hover any tile for terrain, any foe for a damage forecast.', px + 16, 262, pw - 32, 15, DIM, 21);
  }

  const target = unitById(G.forecastTargetId);
  const attacker = selected();
  if (attacker && target && target.alive) drawForecast(ctx, attacker, target, px + 16, 392, pw - 32);
  else if (G.mode === 'ability' && attacker && attacker.ability) {
    panel(ctx, px + 16, 392, pw - 32, 140);
    text(ctx, 'ABILITY', px + 32, 416, 13, DIM, 'left', '700', 'Arial, sans-serif');
    text(ctx, '✦ ' + attacker.ability.name, px + 32, 444, 22, GOLD, 'left', '700');
    wrap(ctx, attacker.ability.desc, px + 32, 476, pw - 64, 16, INK, 22);
    text(ctx, 'Orange = valid targets · bright = blast area', px + 32, 516, 14, DIM);
  } else if (G.hover) {
    const t = terrainAt(G.hover.x, G.hover.y);
    panel(ctx, px + 16, 392, pw - 32, 140);
    text(ctx, `Terrain: ${t.name}`, px + 32, 420, 19, INK, 'left', '700');
    wrap(ctx, t.blurb, px + 32, 450, pw - 64, 15, DIM, 21);
    const occ = unitAt(G.hover.x, G.hover.y);
    if (occ) text(ctx, `${occ.name} — ${occ.cls} · HP ${occ.hp}/${occ.maxHp}`, px + 32, 500, 15, occ.side === 'player' ? '#9cc8ff' : '#ffb09c');
  }
}

function drawUnitCard(ctx, u, x, y, w) {
  panel(ctx, x, y, w, 168);
  // portrait token
  drawUnitShape(ctx, u, x + 42, y + 46, 30);
  ctx.fillStyle = u.color; ctx.fill();
  ctx.strokeStyle = u.trim; ctx.lineWidth = 3; ctx.stroke();
  if (u.shape !== 'cross') text(ctx, u.glyph, x + 42, y + 48, 28, '#fff', 'center', '700', 'Arial, sans-serif');
  else { ctx.fillStyle = '#fff'; ctx.fillRect(x + 37, y + 30, 10, 32); ctx.fillRect(x + 26, y + 41, 32, 10); }
  text(ctx, u.name, x + 88, y + 30, 22, INK, 'left', '700');
  text(ctx, `${u.cls}${u.boss ? ' · BOSS' : ''} · ${terrainAt(u.x, u.y).name}`, x + 88, y + 56, 15, u.side === 'player' ? '#9cc8ff' : '#ffb09c');
  // HP bar
  ctx.fillStyle = 'rgba(0,0,0,0.6)'; rr(ctx, x + 88, y + 68, w - 104, 16, 5); ctx.fill();
  ctx.fillStyle = u.hp / u.maxHp > 0.35 ? '#58c95e' : '#e85c4d';
  rr(ctx, x + 88, y + 68, Math.max(8, (w - 104) * (u.hp / u.maxHp)), 16, 5); ctx.fill();
  text(ctx, `HP ${u.hp} / ${u.maxHp}`, x + 88 + (w - 104) / 2, y + 77, 13, '#fff', 'center', '700', 'Arial, sans-serif');
  const stats = [['ATK', u.atk + u.buffAtk], ['DEF', u.def + u.buffDef], ['SPD', u.spd], ['MOV', u.move],
    ['RNG', u.range[0] === u.range[1] ? u.range[0] : `${u.range[0]}–${u.range[1]}`], ['CRIT', u.crit + '%']];
  stats.forEach(([label, val], i) => {
    const sx = x + 18 + i * ((w - 24) / 6);
    text(ctx, label, sx, y + 104, 12, DIM, 'left', '700', 'Arial, sans-serif');
    text(ctx, String(val), sx, y + 126, 20, INK, 'left', '700', 'Arial, sans-serif');
  });
  if (u.ability) {
    const cd = u.cooldown > 0 ? ` (ready in ${u.cooldown})` : ' (ready!)';
    text(ctx, `✦ ${u.ability.name}${u.side === 'player' ? cd : ''}`, x + 18, y + 152, 15, u.cooldown > 0 ? DIM : GOLD, 'left', '700');
  }
}

function drawForecast(ctx, attacker, defender, x, y, w) {
  const f = fullForecast(attacker, defender);
  panel(ctx, x, y, w, 140);
  text(ctx, 'DAMAGE FORECAST', x + 16, y + 22, 13, DIM, 'left', '700', 'Arial, sans-serif');
  text(ctx, `${attacker.name} → ${defender.name}`, x + 16, y + 48, 18, INK, 'left', '700');
  const line = (label, s, yy, color) => {
    text(ctx, label, x + 16, yy, 15, DIM);
    text(ctx, `${s.dmg}${s.strikes === 2 ? ' ×2' : ''} dmg · ${s.hit}% hit · ${s.crit}% crit`, x + w - 16, yy, 16, color, 'right', '700', 'Arial, sans-serif');
  };
  line('Your strike', f.mine, y + 78, '#9cc8ff');
  if (f.counter) line('Counterattack', f.counter, y + 104, '#ffb09c');
  else text(ctx, 'No counterattack — out of their range', x + 16, y + 104, 15, '#8fe388');
  const lethal = f.mine.dmg * f.mine.strikes >= defender.hp;
  text(ctx, lethal ? '⚠ Lethal if it lands!' : `Foe HP after: ${Math.max(0, defender.hp - f.mine.dmg * f.mine.strikes)}`,
    x + 16, y + 126, 14, lethal ? '#ffd24d' : DIM, 'left', '700');
}

function drawBottom(ctx) {
  panel(ctx, 24, 672, 816, 116);
  text(ctx, 'BATTLE LOG', 40, 690, 12, DIM, 'left', '700', 'Arial, sans-serif');
  const colors = { hit: '#ffb09c', crit: '#ffd24d', miss: '#cfc8b8', heal: '#8fe388', death: '#ff8a7a', info: DIM };
  G.log.slice(0, 3).forEach((entry, i) => {
    text(ctx, '• ' + entry.text, 40, 712 + i * 19, 14.5, colors[entry.kind] || DIM, 'left', i === 0 ? '700' : '400');
  });
  // terrain legend
  const lx = 560;
  text(ctx, 'TERRAIN', lx, 690, 12, DIM, 'left', '700', 'Arial, sans-serif');
  const items = [['T', 'Forest +DEF'], ['^', 'Hill +RNG'], ['#', 'Fort heal'], ['~', 'River'], ['=', 'Road'], ['*', 'Sigil Gate']];
  items.forEach(([ch, label], i) => {
    const ix = lx + (i % 2) * 138, iy = 712 + Math.floor(i / 2) * 24;
    ctx.fillStyle = TERRAIN[ch].color; rr(ctx, ix, iy - 9, 20, 18, 4); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.4)'; ctx.stroke();
    text(ctx, label, ix + 27, iy + 1, 13, DIM);
  });
  text(ctx, G.message || 'Click a hero · Arrows/WASD cursor · Enter select · Tab cycle · Esc cancel', 40, 776, 13, 'rgba(201,189,163,0.75)');
}

function drawButtons(ctx) {
  for (const b of buttonsFor()) {
    ctx.globalAlpha = b.enabled ? 1 : 0.38;
    ctx.fillStyle = b.primary ? '#a86f1d' : b.active ? '#2d5a8f' : '#453723';
    rr(ctx, b.x, b.y, b.w, b.h, 9); ctx.fill();
    ctx.strokeStyle = b.primary ? GOLD : 'rgba(232,182,76,0.55)';
    ctx.lineWidth = b.primary ? 2.5 : 1.5; ctx.stroke();
    text(ctx, b.label, b.x + b.w / 2, b.y + b.h / 2 + 1, b.h > 50 ? 21 : 16, '#fff', 'center', '700', 'Arial, sans-serif');
    ctx.globalAlpha = 1;
  }
}

function drawBanner(ctx) {
  const alpha = Math.min(1, G.bannerT / 0.5, (2.2 - G.bannerT) / 0.4 + 0.2);
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
  ctx.fillStyle = 'rgba(16,10,6,0.72)';
  ctx.fillRect(24, 340, 816, 92);
  ctx.strokeStyle = GOLD; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(24, 340); ctx.lineTo(840, 340); ctx.moveTo(24, 432); ctx.lineTo(840, 432); ctx.stroke();
  text(ctx, G.banner, 432, 386, 44, GOLD, 'center', '700');
  ctx.globalAlpha = 1;
}

function drawCampaign(ctx) {
  text(ctx, 'CINDER SIGIL', 640, 58, 52, GOLD, 'center', '700');
  text(ctx, 'Tactics of the Ashen Vale — a six-mission campaign of grid, steel and ember', 640, 102, 18, DIM, 'center', '400');
  text(ctx, 'CHOOSE YOUR MISSION', 60, 150, 15, DIM, 'left', '700', 'Arial, sans-serif');
  const picks = [...MISSIONS.map((m, i) => ({ m, i })), { m: { name: 'Skirmish of the Vale', objectiveText: 'Rout the enemy force' }, i: -1 }];
  picks.forEach(({ m, i }, row) => {
    const y = 172 + row * 72, x = 60, w = 700, h = 62;
    const isPick = G.campaignPick === i;
    const locked = i >= G.unlocked;
    ctx.globalAlpha = locked ? 0.45 : 1;
    ctx.fillStyle = isPick ? '#4a3418' : PANEL_BG;
    rr(ctx, x, y, w, h, 10); ctx.fill();
    ctx.strokeStyle = isPick ? GOLD : 'rgba(232,182,76,0.35)';
    ctx.lineWidth = isPick ? 3 : 1.5; ctx.stroke();
    text(ctx, locked ? '🔒 ' + m.name : m.name, x + 22, y + 22, 21, INK, 'left', '700');
    text(ctx, m.objectiveText, x + 22, y + 45, 15, DIM);
    if (i >= 0 && i < G.unlocked - 1) text(ctx, '★ cleared', x + w - 22, y + 31, 16, GOLD, 'right', '700');
    ctx.globalAlpha = 1;
  });
  // briefing + map preview
  const pick = G.campaignPick;
  const mission = pick >= 0 ? MISSIONS[pick] : null;
  panel(ctx, 792, 172, 428, 500);
  if (mission) {
    text(ctx, mission.name, 820, 204, 24, GOLD, 'left', '700');
    text(ctx, 'Objective: ' + mission.objectiveText, 820, 236, 17, INK, 'left', '700');
    wrap(ctx, mission.briefing, 820, 272, 372, 16, DIM, 23);
    // mini map
    const ms = 30, mx = 820 + (372 - COLS * ms) / 2, my = 372;
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
      ctx.fillStyle = TERRAIN[mission.map[y][x]].color;
      ctx.fillRect(mx + x * ms, my + y * ms, ms - 1, ms - 1);
    }
    for (const [x, y] of mission.player) {
      ctx.fillStyle = '#5ea8ff'; ctx.beginPath();
      ctx.arc(mx + x * ms + ms / 2, my + y * ms + ms / 2, 9, 0, 7); ctx.fill();
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke();
    }
    for (const [, x, y] of mission.enemies) {
      ctx.fillStyle = '#ff6a55'; ctx.beginPath();
      ctx.arc(mx + x * ms + ms / 2, my + y * ms + ms / 2, 9, 0, 7); ctx.fill();
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke();
    }
    text(ctx, '● your squad    ● ash-born foes', 1006, my + ROWS * ms + 22, 14, DIM, 'center');
  } else {
    text(ctx, 'Skirmish of the Vale', 820, 204, 24, GOLD, 'left', '700');
    wrap(ctx, 'A seeded meeting engagement on a generated battlefield. Add ?seed=N to the address for a new map — the same seed always deals the same field and the same dice.', 820, 250, 372, 16, DIM, 23);
    wrap(ctx, 'Your squad: Knight, Archer, Mage, Cleric, Rogue, Spearman — each with a signature ability on a 3-round cooldown.', 820, 360, 372, 16, DIM, 23);
  }
  text(ctx, 'Mouse + keyboard · E end turn · Tab cycle heroes · M mute', 60, 716, 15, DIM);
}

function drawEndScreen(ctx) {
  ctx.fillStyle = 'rgba(10,6,3,0.68)';
  ctx.fillRect(0, 0, 1280, 800);
  panel(ctx, 390, 170, 500, 520);
  const win = G.screen === 'victory';
  text(ctx, win ? 'VICTORY' : 'DEFEAT', 640, 240, 58, win ? GOLD : '#e85c4d', 'center', '700');
  text(ctx, G.mission.name, 640, 292, 22, INK, 'center', '700');
  if (win) {
    const stars = G.stats.rounds <= 5 ? 3 : G.stats.rounds <= 8 ? 2 : 1;
    text(ctx, '★'.repeat(stars) + '☆'.repeat(3 - stars), 640, 340, 44, GOLD, 'center', '700', 'Arial, sans-serif');
  }
  const rows = [
    ['Rounds fought', G.stats.rounds],
    ['Foes felled', G.stats.kills],
    ['Damage dealt', G.stats.damage],
    ['Healing done', G.stats.heals],
    ['Heroes standing', `${living('player').length} / 6`],
  ];
  rows.forEach(([label, val], i) => {
    const y = 396 + i * 34;
    text(ctx, label, 470, y, 18, DIM);
    text(ctx, String(val), 810, y, 18, INK, 'right', '700', 'Arial, sans-serif');
  });
}
