// Unit classes: the six heroes of the Vale and the ash-born foes they face.
// range is [min, max] in Manhattan tiles; ability has a 3-round cooldown.
export const HEROES = [
  { key: 'knight', name: 'Ser Aldric', cls: 'Knight', glyph: 'K', shape: 'shield', color: '#3d6fb4', trim: '#d9e6f5',
    hp: 34, atk: 11, def: 7, spd: 5, move: 4, range: [1, 1], crit: 5,
    ability: { name: 'Shield Wall', desc: 'Self + adjacent allies gain +3 DEF for a round.' } },
  { key: 'archer', name: 'Wren', cls: 'Archer', glyph: 'A', shape: 'diamond', color: '#4d8f57', trim: '#e4f2df',
    hp: 24, atk: 10, def: 4, spd: 8, move: 5, range: [2, 3], crit: 15,
    ability: { name: 'Volley', desc: 'Shoot every enemy at range 2–3 for 60% damage.' } },
  { key: 'mage', name: 'Maelis', cls: 'Mage', glyph: 'M', shape: 'star', color: '#7d4fa3', trim: '#efe3fa',
    hp: 22, atk: 13, def: 3, spd: 6, move: 4, range: [1, 2], crit: 10,
    ability: { name: 'Fireball', desc: 'Blast a 3×3 area within range 3. Ignores terrain.' } },
  { key: 'cleric', name: 'Sister Noor', cls: 'Cleric', glyph: 'C', shape: 'cross', color: '#c9a13b', trim: '#fdf3d7',
    hp: 25, atk: 8, def: 5, spd: 7, move: 5, range: [1, 2], crit: 5,
    ability: { name: 'Mend', desc: 'Heal an ally within range 3 for 14 HP.' } },
  { key: 'rogue', name: 'Pell', cls: 'Rogue', glyph: 'R', shape: 'triangle', color: '#8c5a2b', trim: '#f7e8d3',
    hp: 26, atk: 10, def: 4, spd: 11, move: 6, range: [1, 1], crit: 30,
    ability: { name: 'Shadow Strike', desc: 'Dash to an enemy within 3: guaranteed critical.' } },
  { key: 'spearman', name: 'Dagna', cls: 'Spearman', glyph: 'S', shape: 'spear', color: '#2f8f8a', trim: '#dcf4f2',
    hp: 30, atk: 10, def: 6, spd: 6, move: 5, range: [1, 2], crit: 10,
    ability: { name: 'Pierce', desc: 'Skewer a straight line of 3 tiles.' } },
];

export const FOES = {
  brute: { name: 'Ash Brute', cls: 'Brute', glyph: 'B', shape: 'shield', color: '#a03d2d', trim: '#f6ddd6',
    hp: 32, atk: 11, def: 5, spd: 4, move: 4, range: [1, 1], crit: 5 },
  skirmisher: { name: 'Cinder Skirmisher', cls: 'Skirmisher', glyph: 'k', shape: 'triangle', color: '#b45a2d', trim: '#f9e7d8',
    hp: 24, atk: 9, def: 3, spd: 10, move: 6, range: [1, 1], crit: 20 },
  archer: { name: 'Ash Archer', cls: 'Archer', glyph: 'a', shape: 'diamond', color: '#96502e', trim: '#f6e8da',
    hp: 22, atk: 9, def: 3, spd: 7, move: 5, range: [2, 3], crit: 12 },
  hexer: { name: 'Ember Hexer', cls: 'Hexer', glyph: 'h', shape: 'star', color: '#6e3b5e', trim: '#f3e0ee',
    hp: 21, atk: 12, def: 2, spd: 6, move: 4, range: [1, 2], crit: 8 },
  'spearman-foe': { name: 'Gate Spearman', cls: 'Spearman', glyph: 's', shape: 'spear', color: '#7d4a35', trim: '#f3e4da',
    hp: 28, atk: 10, def: 6, spd: 5, move: 4, range: [1, 2], crit: 8 },
  boss: { name: 'Captain Varg', cls: 'War Captain', glyph: 'V', shape: 'crown', color: '#7d1f1f', trim: '#ffd9a8',
    hp: 52, atk: 14, def: 8, spd: 7, move: 4, range: [1, 2], crit: 15, boss: true,
    ability: { name: 'War Horn', desc: 'Adjacent allies gain +2 ATK.' } },
  regent: { name: 'The Ashen Regent', cls: 'Regent', glyph: 'Ω', shape: 'crown', color: '#4a1f4d', trim: '#f0c8ff',
    hp: 58, atk: 15, def: 7, spd: 8, move: 4, range: [1, 3], crit: 15, boss: true,
    ability: { name: 'Ember Rain', desc: 'Burns a 3×3 area around the densest squad.' } },
};

let nextId = 1;
export function makeUnit(template, side, x, y) {
  return {
    id: nextId++, key: template.key || template.cls, name: template.name, cls: template.cls,
    glyph: template.glyph, shape: template.shape, color: template.color, trim: template.trim,
    side, x, y, px: x, py: y, // px/py are render positions for smooth movement
    hp: template.hp, maxHp: template.hp, atk: template.atk, def: template.def,
    spd: template.spd, move: template.move, range: [...template.range], crit: template.crit,
    ability: template.ability || null, cooldown: 0, acted: false, moved: false,
    buffDef: 0, buffAtk: 0, boss: !!template.boss, alive: true, flash: 0,
  };
}
export function resetIds() { nextId = 1; }
