// shots.js — deterministic screenshot states (?shot=...&seed=...).
// Each shot is a real game state the player could reach, arranged so the
// sheet shows: (1) a mid-decision ordinary encounter, (2) quest + gear,
// (3) the changed pass on the way home, (4) the run's outcome report.

import { armFoe, declareIntent } from './combat.js';
import { changePass } from './world.js';

function giveKit(state) {
  state.gear = ['crampons', 'rope', 'lantern', 'pick', 'salt'];
  state.counts = { snare: 2, oil: 2 };
}

function placeFoe(state, regionIdx, kind, x, y) {
  const region = state.regions[regionIdx];
  let foe = region.foes.find(f => f.kind === kind);
  if (!foe) { foe = { kind, x, y, region: regionIdx, intent: null, trapped: 0 }; region.foes.push(foe); }
  foe.x = x; foe.y = y; foe.trapped = 0;
  if (!foe.maxHp) armFoe(foe);
  foe.hp = foe.maxHp;
  return foe;
}

export function applyShot(state, shot) {
  if (shot === 'encounter') {
    // Cover: mid-decision on the Frozen Stair. The wolf declares a lunge
    // onto your ice tile; slinger, brute and wraith watch from the patches.
    giveKit(state);
    state.region = 1;
    state.regions[1].visited = true;
    state.regions[6].visited = true;
    state.regions[7].visited = true;
    state.player = { x: 12, y: 9 };
    state.hp = 17; state.turn = 37; state.kills = 2;
    const grid = state.regions[1].grid;
    grid[9][12] = '~';           // you stand on thin ice: bait ground
    grid[9][11] = '*';           // brazier beside you: oil ground
    grid[8][13] = ':'; grid[10][13] = ':';
    const wolf = placeFoe(state, 1, 'wolf', 13, 9);
    placeFoe(state, 1, 'slinger', 6, 5);
    placeFoe(state, 1, 'brute', 20, 12);
    placeFoe(state, 1, 'wraith', 19, 4);
    state.activeFoe = wolf;
    declareIntent(state, wolf);
    state.log = ['The wolf paws the ice, eyes on your tile. Choose your answer (1-6).'];
  } else if (shot === 'quest') {
    // Quest mark in sight, gear on the ground, pack half full.
    state.gear = ['crampons', 'pick', 'salt'];
    state.counts = { snare: 1, oil: 1 };
    state.region = state.quest.targetRegion;
    state.regions[state.region].visited = true;
    state.regions[6].visited = true;
    state.player = { x: 16, y: 7 };
    state.hp = 20; state.turn = 54; state.kills = 3;
    const region = state.regions[state.region];
    region.items = [
      { kind: 'rope', x: 14, y: 10 },
      { kind: 'lantern', x: 18, y: 11 },
      { kind: 'oil', x: 11, y: 6 },
    ];
    placeFoe(state, state.region, 'wraith', 22, 13);
    state.activeFoe = null;
    state.log = ['The quest mark is in sight. Gear on the ground opens the dangers ahead.'];
  } else if (shot === 'return') {
    // Quest done; the pass has changed for the walk home.
    giveKit(state);
    state.quest.done = true;
    state.phase = 'return';
    changePass(state);
    state.returnChange = 'avalanche';
    state.night = false;
    for (const r of state.regions) for (let yy = 0; yy < r.grid.length; yy++)
      for (let xx = 0; xx < r.grid[yy].length; xx++)
        if (r.grid[yy][xx] === ';') r.grid[yy][xx] = '~';
    state.region = 4;
    for (const r of state.regions) r.visited = true;
    const grid = state.regions[4].grid;
    for (let y = 3; y < 8; y++) for (let x = 15; x < 21; x++) if ((x + y) % 3) grid[y][x] = '%';
    state.player = { x: 12, y: 9 };
    state.hp = 13; state.turn = 88; state.kills = 6;
    const brute = placeFoe(state, 4, 'brute', 10, 7);
    placeFoe(state, 4, 'wolf', 19, 13);
    state.activeFoe = brute;
    declareIntent(state, brute);
    state.log = ['Quest done — but the way home is not the way you came.'];
  } else if (shot === 'outcome') {
    giveKit(state);
    state.quest.done = true;
    state.phase = 'won';
    state.returnChange = 'avalanche';
    state.region = 6;
    for (const r of state.regions) r.visited = true;
    state.player = { x: 13, y: 9 };
    state.hp = 11; state.turn = 104; state.kills = 7;
    state.activeFoe = null;
    state.log = ['Home. The ninth bell rings over Trailhead Camp.'];
  }
  return state;
}
