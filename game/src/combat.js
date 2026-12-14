// combat.js — the heart of the game: every ordinary foe DECLARES its
// next act (tile, damage, in words) before you move, and you answer with
// one of six named choices whose outcome is exact. No dice in a fight:
// the decision is the game.

export const FOES = {
  wolf:    { glyph: 'w', name: 'Pass Wolf',    hp: 8,  dmg: 5, act: 'LUNGE' },
  slinger: { glyph: 'g', name: 'Sling Slinger', hp: 6, dmg: 4, act: 'AIM' },
  brute:   { glyph: 'B', name: 'Scree Brute',  hp: 14, dmg: 7, act: 'SLAM' },
  wraith:  { glyph: 'W', name: 'Bell Wraith',  hp: 7,  dmg: 4, act: 'DRAIN' },
};

export function armFoe(foe) {
  const base = FOES[foe.kind];
  foe.hp = base.hp; foe.maxHp = base.hp; foe.dmg = base.dmg;
  foe.name = base.name; foe.glyph = base.glyph;
  return foe;
}

const dist = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

// The foe declares: which tiles, how much damage, in plain words.
export function declareIntent(state, foe) {
  const p = state.player;
  const tiles = [];
  let label = '';
  if (foe.trapped > 0) {
    foe.intent = { tiles, dmg: 0, label: `${foe.name} is SNARED — it loses this act.` };
    return foe.intent;
  }
  if (foe.kind === 'wolf') {
    tiles.push([p.x, p.y]);
    label = `Wolf will LUNGE onto your tile (X) for ${foe.dmg}. Bait it onto ice, scree or fire and it crashes.`;
  } else if (foe.kind === 'slinger') {
    if (foe.y === p.y) for (let x = Math.min(foe.x, p.x); x <= Math.max(foe.x, p.x); x++) tiles.push([x, p.y]);
    else if (foe.x === p.x) for (let y = Math.min(foe.y, p.y); y <= Math.max(foe.y, p.y); y++) tiles.push([p.x, y]);
    else tiles.push([p.x, p.y]);
    label = `Slinger AIMs along the red line for ${foe.dmg}. Step off the line and the stone hits empty snow.`;
  } else if (foe.kind === 'brute') {
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) tiles.push([p.x + dx, p.y + dy]);
    label = `Brute will SLAM the red 3x3 for ${foe.dmg}. Brace halves it; sidestep leaves it smashing stone.`;
  } else { // wraith
    tiles.push([p.x, p.y]);
    const drain = state.gear.includes('lantern') ? Math.ceil(foe.dmg / 2) : foe.dmg;
    label = `Wraith will DRAIN your tile (X) for ${drain}${state.gear.includes('lantern') ? ' (lantern halves it)' : ' — a lantern would halve it'}. Salt burns it for 8.`;
    foe.intent = { tiles, dmg: drain, label };
    return foe.intent;
  }
  foe.intent = { tiles, dmg: foe.dmg, label };
  return foe.intent;
}

// The six answers, each with its exact outcome written out.
export function choices(state, foe) {
  const adjacent = dist(state.player, foe) <= 1;
  const has = k => state.gear.includes(k);
  const count = k => state.counts[k] || 0;
  return [
    { key: '1', name: 'STRIKE', ok: adjacent,
      text: adjacent ? '4 damage now' : 'too far — step adjacent' },
    { key: '2', name: 'BRACE', ok: true,
      text: `take ${Math.ceil(foe.intent.dmg / 2)} not ${foe.intent.dmg}, counter 3` },
    { key: '3', name: 'SIDESTEP/BAIT', ok: true,
      text: foe.kind === 'wolf' ? 'lunge hits ice: crash 6' : 'its act misses, you take 0' },
    { key: '4', name: 'SNARE', ok: count('snare') > 0,
      text: count('snare') > 0 ? `spend 1 (${count('snare')} left): loses act` : 'none in pack' },
    { key: '5', name: 'OIL', ok: count('oil') > 0,
      text: count('oil') > 0 ? `spend 1 (${count('oil')} left): 9 by fire, else 4` : 'none in pack' },
    { key: '6', name: 'SALT', ok: has('salt'),
      text: has('salt') ? (foe.kind === 'wraith' ? 'burns wraith for 8' : 'in its eyes: loses act') : 'none in pack' },
  ];
}

function foeActs(state, foe, braced, log) {
  if (foe.hp <= 0) return;
  if (foe.trapped > 0) { foe.trapped--; log.push(`${foe.name} strains in the snare — no act.`); return; }
  const p = state.player;
  const hit = foe.intent.tiles.some(([x, y]) => x === p.x && y === p.y);
  if (!hit) {
    // The declared act lands on empty ground — and terrain can punish it.
    if (foe.kind === 'wolf') {
      const [tx, ty] = foe.intent.tiles[0];
      const ground = state.regions[state.region].grid[ty]?.[tx];
      foe.x = tx; foe.y = ty;
      if (ground === '~' || ground === ':' || ground === '*') {
        foe.hp -= 6;
        log.push(`BAITED! The wolf lunges onto ${ground === '*' ? 'the brazier fire' : ground === '~' ? 'thin ice' : 'loose scree'} and crashes for 6.`);
      } else log.push('The wolf lunges onto empty snow. You take 0.');
    } else {
      log.push(`${foe.name}'s ${FOES[foe.kind].act} hits empty ground. You take 0.`);
    }
    return;
  }
  const dmg = braced ? Math.ceil(foe.intent.dmg / 2) : foe.intent.dmg;
  state.hp -= dmg;
  log.push(`${foe.name} ${FOES[foe.kind].act} hits you for ${dmg}${braced ? ' (braced)' : ''}.`);
  if (braced && foe.hp > 0) { foe.hp -= 3; log.push(`Your brace counters for 3.`); }
}

// Resolve one numbered answer. Returns log lines; mutates state.
export function answer(state, foe, key) {
  const log = [];
  const p = state.player;
  let braced = false;
  if (key === '1') {
    if (dist(p, foe) > 1) { log.push('Too far to strike — move adjacent first.'); return log; }
    foe.hp -= 4; log.push(`You STRIKE ${foe.name} for 4.`);
  } else if (key === '2') {
    braced = true; log.push('You BRACE behind your pack, axe ready to counter.');
  } else if (key === '3') {
    // Step to the first neighbouring tile outside the declared tiles.
    const danger = new Set(foe.intent.tiles.map(([x, y]) => x + ',' + y));
    const grid = state.regions[state.region].grid;
    let moved = false;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) {
      const nx = p.x + dx, ny = p.y + dy;
      const ch = grid[ny]?.[nx];
      if (ch && ch !== '#' && ch !== 'T' && ch !== '^' && ch !== '=' && !danger.has(nx + ',' + ny)
          && !(foe.x === nx && foe.y === ny)) {
        p.x = nx; p.y = ny; moved = true; break;
      }
    }
    log.push(moved ? 'You SIDESTEP off the declared tile.' : 'No safe tile — you hold your ground.');
  } else if (key === '4') {
    if (!(state.counts.snare > 0)) { log.push('No snare in your pack.'); return log; }
    state.counts.snare--; foe.trapped = 1;
    log.push(`SNARE! ${foe.name} is trapped and loses its act.`);
  } else if (key === '5') {
    if (!(state.counts.oil > 0)) { log.push('No oil flask in your pack.'); return log; }
    state.counts.oil--;
    const grid = state.regions[state.region].grid;
    let nearFire = false;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++)
      if (grid[foe.y + dy]?.[foe.x + dx] === '*') nearFire = true;
    const dmg = nearFire ? 9 : 4;
    foe.hp -= dmg;
    log.push(nearFire ? `OIL + brazier fire: ${foe.name} burns for 9.` : `Oil splashes ${foe.name} for 4 (no brazier near).`);
  } else if (key === '6') {
    if (!state.gear.includes('salt')) { log.push('No salt in your pack.'); return log; }
    if (foe.kind === 'wraith') { foe.hp -= 8; log.push('SALT burns the wraith for 8.'); }
    else { foe.trapped = 1; log.push(`Salt in its eyes — ${foe.name} loses its act.`); }
  } else {
    return log;
  }
  if (foe.hp <= 0) {
    log.push(`${foe.name} is down. The pass is quieter.`);
    state.kills++;
  } else {
    foeActs(state, foe, braced, log);
  }
  return log;
}
