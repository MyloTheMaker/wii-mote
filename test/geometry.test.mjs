import test from 'node:test'; import assert from 'node:assert';
import { next, Aim, Steps } from '../ui/geometry.mjs';
const at = (x, y, w = 10, h = 10) => ({ left: x, right: x + w, top: y, bottom: y + h });
test('moves in a grid', () => {
  const g = [at(0, 0), at(20, 0), at(40, 0), at(0, 20), at(20, 20)];
  const go = (i, d) => { const o = g.filter((_, j) => j !== i), n = next(g[i], o, d); return n < 0 ? -1 : g.indexOf(o[n]); };
  assert.equal(go(0, 'right'), 1); assert.equal(go(1, 'down'), 4); assert.equal(go(2, 'down'), 4); assert.equal(go(3, 'up'), 0); assert.equal(go(2, 'right'), -1); assert.equal(go(0, 'left'), -1);
});
test('the pointer follows tilt and turns, and starts in the middle', () => {
  const a = new Aim(); let p;
  for (let i = 0; i < 40; i++) p = a.move({ tilt: [5, 20] }, 1000, 500);
  assert.deepEqual(p.map(Math.round), [500, 250]);
  for (let i = 0; i < 60; i++) p = a.move({ tilt: [15, 30] }, 1000, 500);
  assert.ok(p[0] > 650 && p[1] < 150, p);
  const g = new Aim(); p = g.move({ gyro: true, turn: [3.8, 0] }, 1000, 500);
  assert.equal(Math.round(p[0]), 600);
});
test('leaning makes steps', () => {
  const s = new Steps(); const l = [];
  for (let i = 0; i < 100; i++) l.push(s.move([i < 10 ? 0 : i < 60 ? 25 : 0, 0], i * 16));
  const n = l.filter(Boolean);
  assert.ok(n.length >= 2 && n.length <= 4 && n.every(d => d === 'right'), n);
});
