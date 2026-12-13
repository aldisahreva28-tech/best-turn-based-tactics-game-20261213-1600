// Enemy AI: each foe scores every (destination, target) pair it can reach —
// expected damage, kill bonus, focus on wounded heroes, terrain safety —
// and otherwise advances on the nearest hero through good cover.
import { G, computeReachable, attackTilesFrom, living, terrainAt, key, dist } from './state.js';
import { forecastStrike } from './combat.js';

export function chooseEnemyAction(unit) {
  const heroes = living('player');
  if (!heroes.length) return null;
  const reachable = computeReachable(unit);

  // Boss special: Regent rains embers on the densest cluster; Varg horns.
  if (unit.boss && unit.cooldown <= 0) {
    if (unit.name.includes('Regent')) {
      let best = null;
      for (const h of heroes) {
        const n = heroes.filter(o => Math.abs(o.x - h.x) <= 1 && Math.abs(o.y - h.y) <= 1).length;
        if (!best || n > best.n) best = { x: h.x, y: h.y, n };
      }
      if (best && best.n >= 2) return { kind: 'ember-rain', x: best.x, y: best.y };
    } else {
      const alliesNear = living('enemy').filter(u => u !== unit && dist(u, unit) <= 2);
      if (alliesNear.length >= 2) return { kind: 'war-horn' };
    }
  }

  let best = null;
  for (const [k, entry] of reachable) {
    const [x, y] = k.split(',').map(Number);
    const tiles = attackTilesFrom(unit, x, y);
    const terr = terrainAt(x, y);
    for (const hero of heroes) {
      if (!tiles.has(key(hero.x, hero.y))) continue;
      const probe = { ...unit, x, y };
      const f = forecastStrike(probe, hero);
      const expected = f.dmg * f.strikes * (f.hit / 100) * (1 + f.crit / 200);
      let score = expected * 2 + terr.def * 1.5 + terr.avoid * 0.04;
      if (f.dmg * f.strikes >= hero.hp) score += 40; // secure the kill
      score += (1 - hero.hp / hero.maxHp) * 12; // focus the wounded
      if (hero.cls === 'Cleric' || hero.cls === 'Mage') score += 5; // hunt support
      score -= entry.cost * 0.3;
      if (!best || score > best.score) best = { kind: 'attack', dest: { x, y }, path: entry.path, targetId: hero.id, score };
    }
  }
  if (best) return best;

  // No attack available: advance toward the nearest hero, favouring cover.
  const target = heroes.reduce((a, b) => (dist(unit, a) <= dist(unit, b) ? a : b));
  let bestMove = null;
  for (const [k, entry] of reachable) {
    const [x, y] = k.split(',').map(Number);
    const terr = terrainAt(x, y);
    const d = Math.abs(x - target.x) + Math.abs(y - target.y);
    const score = -d * 4 + terr.def * 1.2 + terr.avoid * 0.03 - entry.cost * 0.2;
    if (!bestMove || score > bestMove.score) {
      bestMove = { kind: 'move', dest: { x, y }, path: entry.path, score };
    }
  }
  return bestMove;
}
