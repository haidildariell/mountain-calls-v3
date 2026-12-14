// input.js — keyboard turns only: WASD/arrows move, 1-6 answer a foe's
// declared act, . waits a turn, R starts a new run with a new seed.

export function keyAction(key) {
  const k = key.toLowerCase();
  if (k === 'w' || key === 'ArrowUp') return { type: 'move', dx: 0, dy: -1 };
  if (k === 's' || key === 'ArrowDown') return { type: 'move', dx: 0, dy: 1 };
  if (k === 'a' || key === 'ArrowLeft') return { type: 'move', dx: -1, dy: 0 };
  if (k === 'd' || key === 'ArrowRight') return { type: 'move', dx: 1, dy: 0 };
  if (['1', '2', '3', '4', '5', '6'].includes(k)) return { type: 'answer', key: k };
  if (k === '.') return { type: 'wait' };
  if (k === 'r') return { type: 'restart' };
  return null;
}
