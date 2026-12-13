// Terrain definitions and the six campaign missions of the Ashen Vale.
// Map legend characters: . plain  = road  T forest  ^ hill  ~ water  # fort  * seize tile
export const COLS = 12;
export const ROWS = 8;

export const TERRAIN = {
  '.': { name: 'Plain', cost: 1, def: 0, avoid: 0, rangeBonus: 0, heal: 0, color: '#8a9a5b', dark: '#7d8c52', blurb: 'Open ground. No bonus.' },
  '=': { name: 'Road', cost: 1, def: 0, avoid: 0, rangeBonus: 0, heal: 0, color: '#c2a878', dark: '#b39a68', blurb: 'Fast, exposed ground.' },
  'T': { name: 'Forest', cost: 2, def: 2, avoid: 20, rangeBonus: 0, heal: 0, color: '#4a6b3a', dark: '#3f5e32', blurb: '+2 DEF, +20 avoid. Move cost 2.' },
  '^': { name: 'Hill', cost: 2, def: 1, avoid: 10, rangeBonus: 1, heal: 0, color: '#a08b62', dark: '#8f7a54', blurb: '+1 DEF, +10 avoid, +1 range. Cost 2.' },
  '~': { name: 'River', cost: 99, def: 0, avoid: 0, rangeBonus: 0, heal: 0, color: '#3e6e8e', dark: '#35617d', blurb: 'Impassable water.' },
  '#': { name: 'Fort', cost: 1, def: 3, avoid: 15, rangeBonus: 0, heal: 4, color: '#9a8f7d', dark: '#877c6a', blurb: '+3 DEF, +15 avoid, heals 4/round.' },
  '*': { name: 'Sigil Gate', cost: 1, def: 1, avoid: 10, rangeBonus: 0, heal: 0, color: '#b08a3e', dark: '#9c7a34', blurb: 'Seize this tile to win.' },
};

export const MISSIONS = [
  {
    id: 'ember-ford', name: 'I. Ember Ford', objective: 'rout', objectiveText: 'Rout the ash raiders',
    briefing: 'Raiders burned the ford toll-house at dawn. Cross the road, use the tree line, and drive them from the river bend.',
    map: [
      '....TT......',
      '.TT....^^...',
      '....==......',
      '~~..==..TT..',
      '~~..==......',
      '....==..^^..',
      '.TT.==......',
      '....==..TT..',
    ],
    player: [[3, 5], [2, 4], [3, 4], [2, 6], [3, 6], [2, 3]],
    enemies: [
      ['brute', 9, 2], ['skirmisher', 10, 4], ['archer', 11, 1],
      ['brute', 8, 5], ['hexer', 10, 6], ['skirmisher', 9, 7],
    ],
  },
  {
    id: 'pinewatch', name: 'II. Pinewatch Ambush', objective: 'rout', objectiveText: 'Rout the ambushers',
    briefing: 'The pines around Pinewatch hide bowmen. Forest cover blunts arrows — advance through the trees and flush them out.',
    map: [
      '.TT....TT...',
      'TTT..^^..TT.',
      '.T...##...T.',
      '....T..T....',
      '..T......T..',
      '.TT..^^..TT.',
      '....T..T....',
      '.TT......TT.',
    ],
    player: [[0, 7], [1, 6], [0, 5], [1, 7], [2, 7], [0, 6]],
    enemies: [
      ['archer', 10, 0], ['archer', 11, 2], ['skirmisher', 8, 3],
      ['brute', 9, 5], ['hexer', 11, 6], ['skirmisher', 7, 1], ['brute', 10, 7],
    ],
  },
  {
    id: 'cinder-bridge', name: 'III. The Cinder Bridge', objective: 'seize', objectiveText: 'Seize the Sigil Gate',
    briefing: 'One bridge, one gate, and a garrison that will not yield. Break through and plant the sigil on the far bank.',
    map: [
      '.....~~..TT.',
      '.TT..~~.....',
      '.....~~..^^.',
      '===========*',
      '.....~~.....',
      '..^^.~~..##.',
      '.....~~.....',
      '.TT..~~..TT.',
    ],
    player: [[0, 3], [1, 2], [0, 4], [1, 4], [0, 2], [2, 3]],
    enemies: [
      ['brute', 8, 3], ['spearman-foe', 9, 2], ['archer', 10, 1],
      ['hexer', 10, 5], ['skirmisher', 7, 4], ['brute', 10, 3], ['archer', 11, 6],
    ],
  },
  {
    id: 'ashen-fields', name: 'IV. Ashen Fields', objective: 'survive', objectiveText: 'Survive 6 rounds',
    briefing: 'The relief column is six rounds out. Hold the fort and the hilltops; do not let the ash tide wash over you.',
    surviveRounds: 6,
    map: [
      '..TT....TT..',
      '....^^......',
      '.T......^^..',
      '....##......',
      '..^^.##..T..',
      '......^^....',
      '.TT......TT.',
      '....T..T....',
    ],
    player: [[5, 3], [4, 4], [6, 4], [5, 5], [3, 3], [7, 5]],
    enemies: [
      ['brute', 0, 0], ['skirmisher', 11, 0], ['archer', 11, 3],
      ['brute', 0, 7], ['hexer', 11, 7], ['skirmisher', 0, 3],
      ['brute', 6, 0], ['archer', 5, 7],
    ],
  },
  {
    id: 'hollow-keep', name: 'V. Hollow Keep', objective: 'boss', objectiveText: 'Defeat Captain Varg',
    briefing: 'Captain Varg holds the keep gate with a picked guard. His war-horn rallies the line — bring him down and the keep falls.',
    map: [
      '.TT..##..TT.',
      '....####....',
      '..T..##..T..',
      '.....==.....',
      '.^^..==..^^.',
      '.....==.....',
      '..T..==..T..',
      '.TT..==..TT.',
    ],
    player: [[4, 7], [5, 6], [6, 7], [4, 6], [7, 7], [3, 7]],
    enemies: [
      ['boss', 5, 1], ['brute', 4, 2], ['brute', 7, 2],
      ['archer', 3, 1], ['hexer', 8, 1], ['skirmisher', 2, 4], ['skirmisher', 9, 4],
    ],
  },
  {
    id: 'sigil-throne', name: 'VI. The Sigil Throne', objective: 'boss', objectiveText: 'Defeat the Ashen Regent',
    briefing: 'The Regent waits on the throne of cinders, ringed by hexers. Every round she calls down ember rain. End it here.',
    map: [
      'TT...##...TT',
      '.T..####..T.',
      '....#**#....',
      '..T......T..',
      '.^^..==..^^.',
      '.....==.....',
      '..TT.==.TT..',
      '.....==.....',
    ],
    player: [[4, 7], [5, 6], [6, 7], [4, 6], [7, 7], [3, 7]],
    enemies: [
      ['regent', 5, 2], ['hexer', 3, 2], ['hexer', 8, 2],
      ['brute', 4, 3], ['brute', 7, 3], ['archer', 1, 3],
      ['archer', 10, 3], ['skirmisher', 6, 4],
    ],
  },
];

// Seeded skirmish map: scatter terrain with a simple LCG so ?seed=N is stable.
export function skirmishMission(seed) {
  let s = (seed * 2654435761) >>> 0 || 1;
  const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  const rows = [];
  for (let y = 0; y < ROWS; y++) {
    let row = '';
    for (let x = 0; x < COLS; x++) {
      const r = rnd();
      if (x < 2 || x > 9) row += r < 0.15 ? 'T' : '.';
      else if (r < 0.16) row += 'T';
      else if (r < 0.24) row += '^';
      else if (r < 0.28) row += '~';
      else if (r < 0.31) row += '#';
      else row += '.';
    }
    rows.push(row);
  }
  return {
    id: 'skirmish', name: 'Skirmish of the Vale', objective: 'rout',
    objectiveText: 'Rout the enemy force',
    briefing: 'A seeded meeting engagement. Same seed, same battlefield.',
    map: rows,
    player: [[0, 6], [1, 5], [0, 4], [1, 7], [2, 6], [0, 2]],
    enemies: [
      ['brute', 10, 2], ['skirmisher', 9, 4], ['archer', 11, 1],
      ['hexer', 10, 6], ['brute', 9, 6], ['skirmisher', 11, 5], ['archer', 10, 0],
    ],
  };
}
