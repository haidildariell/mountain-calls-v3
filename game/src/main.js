// main.js — wires the pass together: state, keyboard turns, gear-gated
// hazards, gate travel between the nine regions, quest completion, the
// changed return journey, death, and the outcome report.

import { buildPass, changePass, TERRAIN, GEAR, W, H } from './world.js';
import { questForSeed } from './quest.js';
import { armFoe, declareIntent, answer } from './combat.js';
import { draw, VIEW_W, VIEW_H } from './render.js';
import { keyAction } from './input.js';
import { applyShot } from './shots.js';

export function newRun(seed) {
  const regions = buildPass(seed);
  for (const region of regions) for (const foe of region.foes) armFoe(foe);
  const state = {
    seed: String(seed),
    regions,
    quest: questForSeed(seed),
    region: 6,                       // Trailhead Camp, bottom-left
    player: { x: 13, y: 9 },
    hp: 24, maxHp: 24,
    turn: 1, kills: 0,
    gear: [], counts: { snare: 0, oil: 0 },
    phase: 'play',                   // play | return | dead | won
    night: false, returnChange: null,
    activeFoe: null,
    log: ['The mountain calls. Read the quest, take gear, climb.'],
  };
  regions[6].visited = true;
  refreshFoe(state);
  return state;
}

function nearestFoe(state) {
  let best = null, bestD = 7;
  for (const foe of state.regions[state.region].foes) {
    if (foe.hp <= 0) continue;
    const d = Math.abs(foe.x - state.player.x) + Math.abs(foe.y - state.player.y);
    if (d < bestD) { bestD = d; best = foe; }
  }
  return best;
}

function refreshFoe(state) {
  state.activeFoe = nearestFoe(state);
  if (state.activeFoe) declareIntent(state, state.activeFoe);
}

function endTurn(state, foeAlreadyActed) {
  const foe = state.activeFoe;
  if (foe && !foeAlreadyActed && foe.hp > 0 && foe.intent) {
    const p = state.player;
    if (foe.intent.tiles.some(([x, y]) => x === p.x && y === p.y)) {
      state.hp -= foe.intent.dmg;
      state.log.push(`${foe.name} ${foe.kind === 'wolf' ? 'LUNGE' : 'act'} hits you for ${foe.intent.dmg}.`);
    } else if (foe.kind === 'wolf' && foe.intent.tiles.length) {
      const [tx, ty] = foe.intent.tiles[0];
      foe.x = tx; foe.y = ty;
      state.log.push('The wolf lunges onto empty ground.');
    }
  }
  state.turn++;
  if (state.hp <= 0) {
    state.phase = 'dead';
    state.log.push('You fall in the snow. Death ends the run.');
    return;
  }
  if (state.phase === 'return' && state.region === 6) {
    state.phase = 'won';
    state.log.push('Home. The ninth bell rings over Trailhead Camp.');
    return;
  }
  refreshFoe(state);
}

function tryMove(state, dx, dy) {
  const region = state.regions[state.region];
  const nx = state.player.x + dx, ny = state.player.y + dy;
  const ch = region.grid[ny]?.[nx];
  if (ch === undefined) return;
  if (region.foes.some(f => f.hp > 0 && f.x === nx && f.y === ny)) {
    state.log.push('A foe blocks that tile — answer it with keys 1-6.');
    return;
  }
  if (ch === '+') { // gate: travel to the neighbouring region
    const col = state.region % 3, row = Math.floor(state.region / 3);
    let target = state.region;
    if (nx === 0) target = row * 3 + (col - 1);
    else if (nx === W - 1) target = row * 3 + (col + 1);
    else if (ny === 0) target = (row - 1) * 3 + col;
    else if (ny === H - 1) target = (row + 1) * 3 + col;
    state.region = target;
    state.regions[target].visited = true;
    state.player = {
      x: nx === 0 ? W - 2 : nx === W - 1 ? 1 : 13,
      y: ny === 0 ? H - 2 : ny === H - 1 ? 1 : 9,
    };
    state.log.push(`Through the gate: ${state.regions[target].name} (region ${target + 1}/9).`);
    endTurn(state, true);
    return;
  }
  const terrain = TERRAIN[ch];
  if (terrain.solid) {
    if (ch === '=' && state.gear.includes('rope')) {
      state.log.push('You cross the chasm on your rope line.');
    } else {
      state.log.push(ch === '=' ? 'A chasm. Without ROPE there is no crossing.' : `${terrain.name} blocks the way.`);
      return;
    }
  }
  state.player.x = nx; state.player.y = ny;
  // Gear-gated hazards bite only without the right gear.
  if (ch === '~' && !state.gear.includes('crampons')) {
    state.hp -= 3; state.log.push('Thin ice cracks under you: -3 HP. Crampons would hold.');
  } else if (ch === ':' && !state.gear.includes('pick')) {
    state.hp -= 2; state.log.push('Scree slides under you: -2 HP. An ice pick would hold.');
  } else if (ch === ';') {
    state.hp -= 1; state.log.push('Meltwater soaks your boots: -1 HP.');
  }
  // Pick up gear.
  const itemIdx = region.items.findIndex(i => i.x === nx && i.y === ny);
  if (itemIdx >= 0) {
    const item = region.items.splice(itemIdx, 1)[0];
    if (item.kind === 'snare' || item.kind === 'oil') state.counts[item.kind]++;
    else if (!state.gear.includes(item.kind)) state.gear.push(item.kind);
    state.log.push(`Took ${GEAR[item.kind].label} — ${GEAR[item.kind].use}.`);
  }
  // Quest mark.
  const q = state.quest;
  if (!q.done && state.region === q.targetRegion
      && Math.abs(nx - q.x) + Math.abs(ny - q.y) <= 1) {
    if (q.need && !state.gear.includes(q.need) && !(state.counts[q.need] > 0)) {
      state.log.push(`The quest mark resists: you need ${GEAR[q.need].label.toUpperCase()} first. The clue was true.`);
    } else {
      if (q.kind === 'beast') { state.counts.snare = Math.max(0, state.counts.snare - 1); state.counts.oil = Math.max(0, state.counts.oil - 1); }
      q.done = true;
      state.phase = 'return';
      changePass(state);
      state.log.push(q.doneText + ' Now get home to Trailhead Camp (region 7) — the pass has changed.');
    }
  }
  endTurn(state, false);
}

function handle(state, action) {
  if (!action) return state;
  if (action.type === 'restart') return newRun(String(Date.now() % 100000));
  if (state.phase === 'dead' || state.phase === 'won') return state;
  if (action.type === 'move') tryMove(state, action.dx, action.dy);
  else if (action.type === 'wait') { state.log.push('You wait, watching the foe declare.'); endTurn(state, false); }
  else if (action.type === 'answer') {
    if (state.activeFoe) {
      const lines = answer(state, state.activeFoe, action.key);
      for (const line of lines) state.log.push(line);
      if (lines.length) endTurn(state, true);
    } else state.log.push('No foe is declaring — move with WASD.');
  }
  return state;
}

// Browser boot (skipped when imported by the test harness).
if (typeof document !== 'undefined') {
  const params = new URLSearchParams(location.search);
  const seed = params.get('seed') || '360c3890';
  let state = newRun(seed);
  const shot = params.get('shot');
  if (shot) state = applyShot(state, shot);
  const canvas = document.getElementById('game');
  canvas.width = VIEW_W; canvas.height = VIEW_H;
  const ctx = canvas.getContext('2d');
  const status = document.getElementById('status');
  const paint = () => {
    draw(ctx, state);
    if (status) status.textContent = state.log[state.log.length - 1] || '';
  };
  paint();
  addEventListener('keydown', event => {
    const action = keyAction(event.key);
    if (!action) return;
    event.preventDefault();
    state = handle(state, action);
    paint();
  });
}

export { handle, refreshFoe };
