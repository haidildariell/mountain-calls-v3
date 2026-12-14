// render.js — drawing only. Every tile is a coloured patch with a big
// glyph (no sparse dot fields), the right panel carries seed / region /
// quest / clue / gear / legend, and the bottom panel carries the foe's
// declared intent and your six answers — all readable shrunk to a sheet.

import { W, H, TERRAIN, GEAR, RETURN_TEXT } from './world.js';
import { choices } from './combat.js';

export const VIEW_W = 1600;
export const VIEW_H = 1000;
const TILE = 40;
const MAP_W = W * TILE;          // 1040
const MAP_H = H * TILE;          // 720
const PANEL_X = MAP_W;
const PANEL_W = VIEW_W - MAP_W;  // 560

const FONT = '"DejaVu Sans Mono", "Liberation Mono", monospace';

function text(ctx, s, x, y, size, color, bold = true) {
  ctx.font = `${bold ? 'bold ' : ''}${size}px ${FONT}`;
  ctx.fillStyle = color;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(s, x, y);
}

function wrap(ctx, s, x, y, size, color, maxW, lineH) {
  ctx.font = `bold ${size}px ${FONT}`;
  const words = s.split(' ');
  let line = '';
  for (const word of words) {
    if (ctx.measureText(line + ' ' + word).width > maxW && line) {
      text(ctx, line, x, y, size, color);
      y += lineH; line = word;
    } else line = line ? line + ' ' + word : word;
  }
  if (line) { text(ctx, line, x, y, size, color); y += lineH; }
  return y;
}

function drawMap(ctx, state) {
  const region = state.regions[state.region];
  const foe = state.activeFoe;
  const danger = new Set(foe && foe.intent ? foe.intent.tiles.map(([x, y]) => x + ',' + y) : []);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const ch = region.grid[y][x];
    const t = TERRAIN[ch];
    const px = x * TILE, py = y * TILE;
    ctx.fillStyle = ch === '.' && ((x * 7 + y * 13) % 3 === 0) ? '#3d4f6b' : t.bg;
    ctx.fillRect(px, py, TILE, TILE);
    // Checker shading so patches read as ground, not flat colour.
    if ((x + y) % 2 === 0) { ctx.fillStyle = 'rgba(255,255,255,0.07)'; ctx.fillRect(px, py, TILE, TILE); }
    if (danger.has(x + ',' + y)) {
      ctx.fillStyle = 'rgba(220,38,38,0.55)';
      ctx.fillRect(px, py, TILE, TILE);
      ctx.strokeStyle = '#fca5a5'; ctx.lineWidth = 3;
      ctx.strokeRect(px + 2, py + 2, TILE - 4, TILE - 4);
    }
    ctx.font = `bold 30px ${FONT}`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = danger.has(x + ',' + y) ? '#fff' : t.fg;
    ctx.fillText(danger.has(x + ',' + y) && !(state.player.x === x && state.player.y === y) ? 'X' : ch,
      px + TILE / 2, py + TILE / 2 + 1);
  }
  // Items and the quest mark.
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (const item of region.items) {
    ctx.fillStyle = '#164e63';
    ctx.fillRect(item.x * TILE + 3, item.y * TILE + 3, TILE - 6, TILE - 6);
    ctx.font = `bold 30px ${FONT}`; ctx.fillStyle = '#22d3ee';
    ctx.fillText(GEAR[item.kind].glyph, item.x * TILE + 20, item.y * TILE + 21);
  }
  if (state.region === state.quest.targetRegion && !state.quest.done) {
    const q = state.quest;
    ctx.fillStyle = '#701a75';
    ctx.fillRect(q.x * TILE + 2, q.y * TILE + 2, TILE - 4, TILE - 4);
    ctx.font = `bold 34px ${FONT}`; ctx.fillStyle = '#f0abfc';
    ctx.fillText(q.glyph, q.x * TILE + 20, q.y * TILE + 21);
  }
  // Foes: big glyph on a dark disc, HP pips under it.
  for (const f of region.foes) {
    if (f.hp <= 0) continue;
    const cx = f.x * TILE + 20, cy = f.y * TILE + 20;
    ctx.fillStyle = f === foe ? '#991b1b' : '#450a0a';
    ctx.beginPath(); ctx.arc(cx, cy, 19, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = f === foe ? '#fca5a5' : '#7f1d1d'; ctx.lineWidth = 3; ctx.stroke();
    ctx.font = `bold 32px ${FONT}`; ctx.fillStyle = '#fecaca';
    ctx.fillText(f.glyph, cx, cy + 1);
    ctx.fillStyle = '#111827'; ctx.fillRect(f.x * TILE + 2, f.y * TILE + TILE - 8, TILE - 4, 6);
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(f.x * TILE + 2, f.y * TILE + TILE - 8, (TILE - 4) * Math.max(0, f.hp) / f.maxHp, 6);
  }
  // The one adventurer.
  const p = state.player;
  ctx.fillStyle = '#f59e0b';
  ctx.beginPath(); ctx.arc(p.x * TILE + 20, p.y * TILE + 20, 19, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#fff7ed'; ctx.lineWidth = 3; ctx.stroke();
  ctx.font = `bold 34px ${FONT}`; ctx.fillStyle = '#1c1005';
  ctx.fillText('@', p.x * TILE + 20, p.y * TILE + 21);
  if (danger.has(p.x + ',' + p.y)) {
    ctx.strokeStyle = '#ef4444'; ctx.lineWidth = 5;
    ctx.strokeRect(p.x * TILE + 2, p.y * TILE + 2, TILE - 4, TILE - 4);
    ctx.font = `bold 20px ${FONT}`; ctx.fillStyle = '#ef4444';
    ctx.fillText('X', p.x * TILE + 32, p.y * TILE + 10);
  }
  if (state.night) { ctx.fillStyle = 'rgba(2,6,23,0.35)'; ctx.fillRect(0, 0, MAP_W, MAP_H); }
}

function drawPanel(ctx, state) {
  ctx.fillStyle = '#0b1020';
  ctx.fillRect(PANEL_X, 0, PANEL_W, VIEW_H);
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(PANEL_X, 0, 4, VIEW_H);
  const x = PANEL_X + 22;
  let y = 16;
  text(ctx, 'THE NINTH BELL', x, y, 38, '#fde68a'); y += 42;
  text(ctx, 'OF THE PASS', x, y, 38, '#fde68a'); y += 46;
  // HP bar + run facts.
  ctx.fillStyle = '#1f2937'; ctx.fillRect(x, y, PANEL_W - 44, 30);
  ctx.fillStyle = state.hp > 8 ? '#22c55e' : '#ef4444';
  ctx.fillRect(x, y, (PANEL_W - 44) * Math.max(0, state.hp) / state.maxHp, 30);
  text(ctx, `HP ${Math.max(0, state.hp)}/${state.maxHp}`, x + 10, y + 3, 24, '#052e16');
  y += 40;
  text(ctx, `Seed ${state.seed}   Turn ${state.turn}`, x, y, 25, '#e2e8f0'); y += 34;
  text(ctx, `Region ${state.region + 1}/9: ${state.regions[state.region].name}`, x, y, 25, '#93c5fd'); y += 40;
  // Quest + true clue.
  ctx.fillStyle = '#2e1065'; ctx.fillRect(x - 8, y - 6, PANEL_W - 28, 104);
  text(ctx, `QUEST: ${state.quest.title}${state.quest.done ? ' — DONE' : ''}`, x, y, 25, '#f0abfc'); y += 34;
  y = wrap(ctx, state.quest.clue, x, y, 21, '#ede9fe', PANEL_W - 48, 27);
  y += 12;
  // Minimap 3x3.
  text(ctx, 'THE PASS (9 regions, + = gate)', x, y, 22, '#fbbf24'); y += 30;
  const cell = 52;
  for (let i = 0; i < 9; i++) {
    const cx = x + (i % 3) * (cell + 6), cy = y + Math.floor(i / 3) * (cell + 6);
    ctx.fillStyle = i === state.region ? '#b45309' : state.regions[i].visited ? '#334155' : '#1e293b';
    ctx.fillRect(cx, cy, cell, cell);
    if (i === state.quest.targetRegion && !state.quest.done) {
      ctx.strokeStyle = '#f0abfc'; ctx.lineWidth = 4; ctx.strokeRect(cx + 2, cy + 2, cell - 4, cell - 4);
    }
    ctx.font = `bold 30px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = i === state.region ? '#fff7ed' : '#cbd5e1';
    ctx.fillText(i === state.region ? '@' : String(i + 1), cx + cell / 2, cy + cell / 2);
    ctx.textAlign = 'left'; ctx.textBaseline = 'top';
  }
  text(ctx, 'magenta ring = quest', x + 3 * (cell + 6) + 14, y + 8, 21, '#f0abfc');
  text(ctx, 'amber = you are here', x + 3 * (cell + 6) + 14, y + 40, 21, '#fbbf24');
  text(ctx, 'home = region 7 camp', x + 3 * (cell + 6) + 14, y + 72, 21, '#cbd5e1');
  y += 3 * (cell + 6) + 14;
  // Gear with what it opens.
  text(ctx, 'GEAR (what it opens)', x, y, 22, '#22d3ee'); y += 30;
  const all = Object.keys(GEAR);
  for (const kind of all) {
    const have = state.gear.includes(kind) || (state.counts[kind] || 0) > 0;
    const n = state.counts[kind] ? ` x${state.counts[kind]}` : '';
    text(ctx, `${have ? '[x]' : '[ ]'} ${GEAR[kind].label}${n} — ${GEAR[kind].use}`,
      x, y, 20, have ? '#a5f3fc' : '#64748b');
    y += 25;
  }
  y += 6;
  text(ctx, 'LEGEND  @ you  + gate  T pine  # cliff', x, y, 20, '#e2e8f0'); y += 27;
  text(ctx, '~ thin ice  : scree  = chasm  * brazier', x, y, 20, '#e2e8f0'); y += 27;
  text(ctx, 'w wolf  g slinger  B brute  W wraith', x, y, 20, '#fecaca'); y += 27;
  text(ctx, 'red X = foe declared tile', x, y, 20, '#fca5a5'); y += 34;
  wrap(ctx, 'Credits: all ASCII art drawn by this game\'s own code. No external assets, no network.',
    x, y, 19, '#94a3b8', PANEL_W - 48, 25);
}

function drawBottom(ctx, state) {
  ctx.fillStyle = '#0b1020';
  ctx.fillRect(0, MAP_H, MAP_W, VIEW_H - MAP_H);
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(0, MAP_H, MAP_W, 4);
  const x = 22;
  let y = MAP_H + 14;
  if (state.phase === 'return') {
    const banner = {
      avalanche: 'RETURN: AVALANCHE % buried half the pass — go home (region 7).',
      meltwater: 'RETURN: MELTWATER ; flooded the ice — go home (region 7).',
      night: 'RETURN: NIGHT — wraiths drain double. Go home (region 7).',
      beasts: 'RETURN: MIGRATING BEASTS everywhere — go home (region 7).',
      shortcut: 'RETURN: SHORTCUT + bridge open — go home (region 7).',
    }[state.returnChange];
    text(ctx, banner, x, y, 25, '#f0abfc'); y += 34;
  }
  const foe = state.activeFoe;
  if (foe && foe.intent) {
    text(ctx, `ENCOUNTER: ${foe.name}  HP ${Math.max(0, foe.hp)}/${foe.maxHp}  — IT DECLARES:`,
      x, y, 27, '#fca5a5'); y += 36;
    y = wrap(ctx, foe.intent.label, x, y, 25, '#fee2e2', MAP_W - 44, 33);
    y += 6;
    const list = choices(state, foe);
    for (let i = 0; i < list.length; i++) {
      const c = list[i];
      const cx = x + (i % 2) * 545;
      const cy = y + Math.floor(i / 2) * 34;
      text(ctx, `${c.key} ${c.name}:`, cx, cy, 20, c.ok ? '#fde68a' : '#64748b');
      const labelW = ctx.measureText(`${c.key} ${c.name}: `).width;
      ctx.font = `bold 19px ${FONT}`;
      text(ctx, c.text, cx + labelW + 6, cy + 1, 19, c.ok ? '#e2e8f0' : '#64748b');
    }
    y += 3 * 34 + 2;
  } else {
    text(ctx, 'WASD / arrows move   . wait   R new run (new seed)', x, y, 26, '#e2e8f0'); y += 38;
    text(ctx, 'Walk through + gates between the 9 regions. Step on gear to take it.', x, y, 24, '#93c5fd'); y += 36;
    text(ctx, 'When a foe is near it declares its act — answer with keys 1-6.', x, y, 24, '#93c5fd'); y += 36;
  }
  const last = state.log[state.log.length - 1];
  if (last) wrap(ctx, '> ' + last, x, Math.min(y, VIEW_H - 40), 22, '#86efac', MAP_W - 44, 29);
}

function drawOutcome(ctx, state) {
  ctx.fillStyle = 'rgba(2,6,23,0.88)';
  ctx.fillRect(0, 0, MAP_W, MAP_H);
  const x = 70;
  let y = 90;
  const won = state.phase === 'won';
  text(ctx, won ? 'THE BELL RINGS — YOU CAME HOME' : 'THE MOUNTAIN KEEPS YOU', x, y, 46, won ? '#fde68a' : '#fca5a5');
  y += 80;
  const lines = [
    `Quest: ${state.quest.title} — ${state.quest.done ? 'completed' : 'unfinished'}`,
    `Seed ${state.seed}   Turns taken ${state.turn}   Foes down ${state.kills}`,
    `Regions visited ${state.regions.filter(r => r.visited).length}/9   HP left ${Math.max(0, state.hp)}/${state.maxHp}`,
    `Gear carried: ${state.gear.length ? state.gear.join(', ') : 'none'}`,
    state.returnChange ? `The pass changed: ${RETURN_TEXT[state.returnChange]}` : 'The pass never changed — the quest outlived you.',
    '',
    won ? 'Outcome: quest done, return journey survived, run complete.' : 'Outcome: death ends the run. The pass resets for the next seed.',
    'Press R for a new run with a new seed.',
  ];
  for (const line of lines) { y = wrap(ctx, line, x, y, 27, '#e2e8f0', MAP_W - 140, 38); y += 8; }
}

export function draw(ctx, state) {
  ctx.fillStyle = '#0b1020';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  drawMap(ctx, state);
  drawPanel(ctx, state);
  drawBottom(ctx, state);
  if (state.phase === 'dead' || state.phase === 'won') drawOutcome(ctx, state);
}
