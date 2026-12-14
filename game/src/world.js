// world.js — the seeded pass: nine connected regions in a 3x3, each a
// dense patchwork of snow, pine, thin ice, scree, chasm and brazier.
// No empty ground: every tile is a named place with a colour and a cost.

import { Rng } from './rng.js';

export const W = 26;
export const H = 18;

export const REGION_NAMES = [
  'Bellfoot Pines', 'The Frozen Stair', 'Summit of the Ninth Bell',
  'Scree Hollow', 'The Long Chasm', 'Wraith Gallery',
  'Trailhead Camp', 'Meltwater Flats', 'The Beast\'s Den',
];

export const TERRAIN = {
  '#': { name: 'cliff wall', bg: '#3a3f52', fg: '#9aa3c7', solid: true },
  'T': { name: 'pine', bg: '#123d26', fg: '#3ddc84', solid: true },
  '~': { name: 'thin ice', bg: '#155e75', fg: '#a5f3fc', solid: false, hazard: 'ice' },
  ':': { name: 'scree', bg: '#57534e', fg: '#fbbf24', solid: false, hazard: 'scree' },
  '=': { name: 'chasm', bg: '#1e1b4b', fg: '#818cf8', solid: true, hazard: 'chasm' },
  '*': { name: 'brazier', bg: '#7c2d12', fg: '#fdba74', solid: false },
  '.': { name: 'snowfield', bg: '#334155', fg: '#e2e8f0', solid: false },
  '^': { name: 'rock spire', bg: '#44403c', fg: '#d6d3d1', solid: true },
  '+': { name: 'gate', bg: '#713f12', fg: '#fde68a', solid: false },
  '%': { name: 'avalanche rubble', bg: '#4a044e', fg: '#f0abfc', solid: true },
  ';': { name: 'meltwater', bg: '#0c4a6e', fg: '#38bdf8', solid: false, hazard: 'water' },
};

export const GEAR = {
  crampons: { glyph: 'c', label: 'Crampons', use: 'thin ice ~ safe' },
  rope: { glyph: 'r', label: 'Rope', use: 'cross chasm =' },
  lantern: { glyph: 'l', label: 'Lantern', use: 'wraith drain halved' },
  pick: { glyph: 'p', label: 'Ice pick', use: 'scree : no slide' },
  salt: { glyph: 's', label: 'Salt', use: 'break curse seal' },
  snare: { glyph: 'n', label: 'Snare', use: 'foe loses its act' },
  oil: { glyph: 'o', label: 'Oil flask', use: 'brazier fire = 9 dmg' },
};

const FOE_KINDS = ['wolf', 'slinger', 'brute', 'wraith'];

function blob(rng, grid, ch, cx, cy, radius) {
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
    const d = Math.abs(x - cx) + Math.abs(y - cy);
    if (d <= radius && rng.chance(0.95 - d * 0.1)) grid[y][x] = ch;
  }
}

function makeRegion(rng, idx) {
  const grid = [];
  for (let y = 0; y < H; y++) {
    const row = [];
    for (let x = 0; x < W; x++) {
      const edge = x === 0 || y === 0 || x === W - 1 || y === H - 1;
      row.push(edge ? '#' : '.');
    }
    grid.push(row);
  }
  // Dense named patches — the anti-sparse rule: most of the floor is
  // pine, ice, scree or rock, snow is only the paths between them.
  const patches = [
    ['T', 4], ['T', 3], ['~', 3], [':', 3], ['^', 2], ['T', 3], ['~', 3], [':', 2],
    ['T', 2], ['~', 2], [':', 3], ['^', 2], ['T', 2], [':', 2],
  ];
  for (const [ch, r] of patches) blob(rng, grid, ch, rng.range(3, W - 4), rng.range(2, H - 3), r);
  // Scatter lone pines and spires through the snow so no ground reads empty.
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
    if (grid[y][x] === '.' && rng.chance(0.16)) grid[y][x] = rng.pick(['T', '^', ':', '~']);
  }
  if (idx === 4 || idx === 1) { // the chasm regions get a real crack
    const cx = rng.range(9, 16);
    for (let y = 2; y < H - 2; y++) { grid[y][cx] = '='; if (rng.chance(0.5)) grid[y][cx + 1] = '='; }
  }
  // Two braziers: warm ground a foe can be baited into.
  for (let i = 0; i < 2; i++) grid[rng.range(3, H - 4)][rng.range(3, W - 4)] = '*';
  // Keep a walkable cross so every region can always be crossed.
  for (let x = 1; x < W - 1; x++) if (grid[9][x] === '#' || grid[9][x] === 'T' || grid[9][x] === '^') grid[9][x] = '.';
  for (let y = 1; y < H - 1; y++) if (grid[y][13] === '#' || grid[y][13] === 'T' || grid[y][13] === '^') grid[y][13] = '.';
  // Gates to the neighbouring regions of the 3x3.
  const col = idx % 3, row = Math.floor(idx / 3);
  if (col > 0) grid[9][0] = '+';
  if (col < 2) grid[9][W - 1] = '+';
  if (row > 0) grid[0][13] = '+';
  if (row < 2) grid[H - 1][13] = '+';
  return { idx, name: REGION_NAMES[idx], grid, foes: [], items: [], visited: false };
}

function freeTile(rng, region, taken) {
  for (let tries = 0; tries < 200; tries++) {
    const x = rng.range(2, W - 3), y = rng.range(2, H - 3);
    const ch = region.grid[y][x];
    if ((ch === '.' || ch === '~' || ch === ':') && !taken.has(x + ',' + y)) {
      taken.add(x + ',' + y);
      return { x, y };
    }
  }
  return { x: 13, y: 9 };
}

export function buildPass(seed) {
  const rng = new Rng(seed);
  const regions = [];
  for (let i = 0; i < 9; i++) regions.push(makeRegion(rng, i));

  // Gear lies along the climb, each piece before the danger it opens.
  const gearPlan = [
    ['crampons', 6], ['pick', 7], ['rope', 3], ['lantern', 5],
    ['salt', 1], ['snare', 6], ['oil', 7], ['oil', 4], ['snare', 3],
  ];
  for (const [kind, regionIdx] of gearPlan) {
    const region = regions[regionIdx];
    const spot = freeTile(rng, region, new Set(region.items.map(i => i.x + ',' + i.y)));
    region.items.push({ kind, x: spot.x, y: spot.y });
  }

  // Ordinary foes den in every region past the trailhead: 2-3 each,
  // kinds seeded so no two climbs teach the same lesson first.
  for (let i = 0; i < 9; i++) {
    if (i === 6) continue; // trailhead camp is safe
    const region = regions[i];
    const count = i === 2 ? 1 : rng.range(2, 3);
    const taken = new Set();
    for (let n = 0; n < count; n++) {
      const kind = i === 5 && n === 0 ? 'wraith' : rng.pick(FOE_KINDS);
      const spot = freeTile(rng, region, taken);
      region.foes.push({ kind, x: spot.x, y: spot.y, region: i, intent: null, trapped: 0 });
    }
  }
  return regions;
}

// The return journey: finishing the quest changes the pass itself.
export function changePass(state) {
  const rng = new Rng(state.seed + ':return');
  const changes = ['avalanche', 'meltwater', 'night', 'beasts', 'shortcut'];
  state.returnChange = changes[rng.int(changes.length)];
  for (const region of state.regions) {
    if (state.returnChange === 'avalanche' && region.idx % 2 === 0) {
      blob(rng, region.grid, '%', rng.range(5, W - 6), rng.range(4, H - 5), 3);
    }
    if (state.returnChange === 'meltwater') {
      for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++)
        if (region.grid[y][x] === '~' && rng.chance(0.7)) region.grid[y][x] = ';';
    }
    if (state.returnChange === 'shortcut' && region.idx === 4) {
      for (let x = 1; x < W - 1; x++) region.grid[9][x] = region.grid[9][x] === '=' ? '+' : '.';
    }
    if (state.returnChange === 'beasts' && region.idx !== 6 && region.foes.length < 3) {
      const spot = freeTile(rng, region, new Set());
      region.foes.push({ kind: rng.pick(FOE_KINDS), x: spot.x, y: spot.y, region: region.idx, intent: null, trapped: 0 });
    }
  }
  state.night = state.returnChange === 'night';
  return state.returnChange;
}

export const RETURN_TEXT = {
  avalanche: 'AVALANCHE: rubble % has buried half the pass — old paths are gone.',
  meltwater: 'MELTWATER: the ice ~ has melted to streams ; — crampons no longer help.',
  night: 'NIGHT FALLS: wraiths drain double without a lantern. Hurry home.',
  beasts: 'MIGRATING BEASTS: fresh foes have moved into every region.',
  shortcut: 'SHORTCUT: the chasm bridge + stands open — a straight road home.',
};
