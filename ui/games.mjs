/** The rules of the built-in games, without any pictures. */
/** Slides and merges a 4 by 4 board. Gives back { board, won: points, moved } */
export function slide(board, dir) {
  const at = (l, i) => dir === 'left' ? l * 4 + i : dir === 'right' ? l * 4 + 3 - i : dir === 'up' ? i * 4 + l : (3 - i) * 4 + l, out = Array(16).fill(0); let won = 0;
  for (let l = 0; l < 4; l++) { const v = [0, 1, 2, 3].map(i => board[at(l, i)]).filter(Boolean), n = []; while (v.length) { const x = v.shift(); if (v[0] === x) { v.shift(); n.push(x * 2); won += x * 2; } else n.push(x); } n.forEach((x, i) => { out[at(l, i)] = x; }); }
  return { board: out, won, moved: out.some((x, i) => x !== board[i]) };
}
export const stuck = b => ['left', 'right', 'up', 'down'].every(d => !slide(b, d).moved);

// ---- four in a row: 7 columns, 6 rows, 0 is empty, row 0 is the bottom
export const W = 7, H = 6;
export const drop = (b, c, who) => { for (let r = 0; r < H; r++) if (!b[r * W + c]) { const n = b.slice(); n[r * W + c] = who; return n; } return null; };
const LINES = []; for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) for (const [y, x] of [[0, 1], [1, 0], [1, 1], [1, -1]]) if (r + 3 * y < H && c + 3 * x < W && c + 3 * x >= 0) LINES.push([0, 1, 2, 3].map(i => (r + i * y) * W + c + i * x));
export const four = b => LINES.find(l => b[l[0]] && l.every(i => b[i] === b[l[0]])) || null;
const worth = (b, me) => { let s = 0; for (const l of LINES) { let a = 0, o = 0; for (const i of l) if (b[i] === me) a++; else if (b[i]) o++; if (a && !o) s += [0, 1, 6, 30][a] || 0; else if (o && !a) s -= [0, 1, 6, 30][o] || 0; } for (let r = 0; r < H; r++) if (b[r * W + 3] === me) s += 3; return s; };
const ORDER = [3, 2, 4, 1, 5, 0, 6];
function best(b, me, turn, deep, lo, hi) {
  if (four(b)) return turn === me ? -1e5 - deep : 1e5 + deep;
  const l = ORDER.filter(c => !b[(H - 1) * W + c]);
  if (!l.length) return 0; if (!deep) return worth(b, me);
  let v = turn === me ? -Infinity : Infinity;
  for (const c of l) { const x = best(drop(b, c, turn), me, 3 - turn, deep - 1, lo, hi); if (turn === me) { v = Math.max(v, x); lo = Math.max(lo, v); } else { v = Math.min(v, x); hi = Math.min(hi, v); } if (lo >= hi) break; }
  return v;
}
/** The column the computer takes */
export function think(b, me, deep = 5) { let at = -1, top = -Infinity; for (const c of ORDER) { const n = drop(b, c, me); if (!n) continue; const v = best(n, me, 3 - me, deep, -Infinity, Infinity); if (v > top) { top = v; at = c; } } return at; }

/** How much something is used: every time counts one, and a time two weeks ago half. */
const HALF = 14 * 864e5;
export const fade = (u, now) => u ? u.s * .5 ** ((now - u.at) / HALF) : 0;
export const used = (u, now) => ({ s: fade(u, now) + 1, at: now });

/** What fits what was typed: names that start with it first, then words that do, then anywhere. */
export function match(l, q) {
  const flat = s => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase(), t = flat(q.trim()); if (!t) return [];
  const rank = x => { const n = flat(x.name), i = n.indexOf(t); return i === 0 ? 0 : i > 0 ? /[\p{L}\p{N}]/u.test(n[i - 1]) ? 2 : 1 : t.split(/\s+/).every(w => n.includes(w)) ? 3 : 9; };
  return l.map(x => [rank(x), x]).filter(x => x[0] < 9).sort((a, b) => a[0] - b[0] || a[1].name.length - b[1].name.length).map(x => x[1]);
}
