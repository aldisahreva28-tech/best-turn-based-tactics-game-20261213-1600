// Combat maths and resolution: damage forecast, hit/crit rolls, terrain
// cover explanations, counterattacks, healing and death.
import { G, rand, terrainAt, addLog, addFloat, burst, dist, key, attackTilesFrom } from './state.js';
import { sfx } from './audio.js';

// One strike's numbers. Terrain of the DEFENDER grants def + avoid; a hill
// under the attacker adds +1 damage (high ground). Speed gap >= 4 doubles.
export function forecastStrike(attacker, defender) {
  const dTerr = terrainAt(defender.x, defender.y);
  const aTerr = terrainAt(attacker.x, attacker.y);
  const dmg = Math.max(1, attacker.atk + attacker.buffAtk - (defender.def + defender.buffDef + dTerr.def)
    + (aTerr.rangeBonus ? 1 : 0));
  const hit = clamp(92 - dTerr.avoid - Math.max(0, defender.spd - attacker.spd) * 2, 35, 100);
  const crit = clamp(attacker.crit + Math.max(0, attacker.spd - defender.spd), 0, 60);
  const strikes = attacker.spd - defender.spd >= 4 ? 2 : 1;
  return { dmg, hit, crit, strikes, cover: dTerr.avoid, coverName: dTerr.name };
}

export function canCounter(defender, attacker) {
  return defender.alive && attackTilesFrom(defender).has(key(attacker.x, attacker.y));
}

export function fullForecast(attacker, defender) {
  const mine = forecastStrike(attacker, defender);
  const counter = canCounter(defender, attacker) ? forecastStrike(defender, attacker) : null;
  return { mine, counter };
}

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

// Resolve one strike; returns damage dealt. opts: {sureHit, sureCrit, scale, ignoreTerrain, label}
export function strike(attacker, defender, opts = {}) {
  const f = forecastStrike(attacker, defender);
  const hitRoll = rand() * 100;
  if (!opts.sureHit && hitRoll >= f.hit) {
    const why = f.cover > 0 ? `Miss — ${f.coverName.toLowerCase()} cover` : 'Miss!';
    addFloat(defender.x, defender.y, why, '#e8e2d4');
    addLog(`${attacker.name} misses ${defender.name} (${why.toLowerCase()}).`, 'miss');
    sfx.miss();
    return 0;
  }
  const isCrit = opts.sureCrit || rand() * 100 < f.crit;
  let dmg = Math.round(f.dmg * (opts.scale || 1));
  if (opts.ignoreTerrain) dmg = Math.max(1, attacker.atk + attacker.buffAtk - defender.def);
  if (isCrit) dmg = Math.round(dmg * 1.8);
  applyDamage(defender, dmg, attacker, isCrit, opts.label);
  return dmg;
}

export function applyDamage(defender, dmg, source, isCrit = false, label = '') {
  defender.hp = Math.max(0, defender.hp - dmg);
  defender.flash = 1;
  addFloat(defender.x, defender.y, (isCrit ? 'CRIT ' : '') + '-' + dmg, isCrit ? '#ffd24d' : '#ff7a5c');
  burst(defender.x, defender.y, isCrit ? '#ffd24d' : '#ff8a5c', isCrit ? 22 : 13);
  if (source && source.side === 'player') G.stats.damage += dmg;
  if (defender.boss) G.shake = Math.max(G.shake, 7);
  addLog(`${source ? source.name : label} hits ${defender.name} for ${dmg}${isCrit ? ' (critical!)' : ''}.`, isCrit ? 'crit' : 'hit');
  if (isCrit) sfx.crit(); else sfx.hit();
  if (defender.hp <= 0 && defender.alive) killUnit(defender, source);
}

export function killUnit(unit, source) {
  unit.alive = false;
  burst(unit.x, unit.y, unit.color, 26);
  addFloat(unit.x, unit.y, 'FALLEN', '#ffffff');
  addLog(`${unit.name} has fallen!`, 'death');
  if (unit.side === 'enemy') G.stats.kills++;
  sfx.death();
}

export function healUnit(target, amount, source) {
  const healed = Math.min(amount, target.maxHp - target.hp);
  target.hp += healed;
  addFloat(target.x, target.y, '+' + healed + ' HP', '#8fe388');
  burst(target.x, target.y, '#8fe388', 12);
  if (source && source.side === 'player') G.stats.heals += healed;
  addLog(`${source ? source.name : 'The fort'} restores ${healed} HP to ${target.name}.`, 'heal');
  sfx.heal();
  return healed;
}

// Full exchange: attacker strikes (maybe twice), defender counters if able.
export function resolveCombat(attacker, defender, opts = {}) {
  const f = forecastStrike(attacker, defender);
  strike(attacker, defender, opts);
  if (defender.alive && f.strikes === 2 && !opts.noDouble) {
    addLog(`${attacker.name} strikes again — speed advantage!`, 'info');
    strike(attacker, defender, opts);
  }
  if (defender.alive && attacker.alive && canCounter(defender, attacker) && !opts.noCounter) {
    addLog(`${defender.name} counterattacks!`, 'info');
    strike(defender, attacker, {});
  }
}

export function distanceBetween(a, b) { return dist(a, b); }
