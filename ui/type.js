import { h, pick, toast, legend } from './core.js';
const ROWS = ['1234567890', 'qwertyuiop', 'asdfghjkl-', 'zxcvbnm./_'];
/** A screen to type a line on. o: { title, start, hint, max, wide: what the wide key adds, wideName, go: what the last button says, done(text), capital, secret: shows dots } */
export function typing(o) {
  let q = o.start || '';
  const field = h('div.field'), keys = h('div.keys'), big = () => o.capital && !q;
  const draw = () => { field.replaceChildren((o.secret ? q.replace(/.(?=.)/g, '•') : q) || h('span', o.hint), h('i')); for (const k of keys.children) if (k.c) k.textContent = big() ? k.c.toUpperCase() : k.c; };
  const set = t => { q = t.slice(0, o.max || 300); draw(); }, add = c => set(q + (big() ? c.toUpperCase() : c)), done = () => o.done(q.trim());
  for (const r of ROWS) for (const c of r) { const k = pick('button.key', () => add(c), c); k.c = c; keys.append(k); }
  keys.append(pick('button.key.w4', () => set(q + o.wide), o.wideName || o.wide), pick('button.key.w2', () => set(q.slice(0, -1)), 'Delete'), pick('button.key.w4.go', done, o.go));
  draw();
  return {
    secret: !!o.secret, el: h('div.scroll', h('h1', o.title), h('div.typing', field, keys)), focus: keys.children[10],
    legend: () => [['a', 'Type'], ['b', q ? 'Delete' : 'Back'], ['plus', o.go]],
    pad(b, again) { if (b === 'b' && q) { set(q.slice(0, -1)); legend(); return true; } if (b === 'plus') { if (!again) done(); return true; } if (b === 'a') setTimeout(legend); return b === 'minus'; },
    type(k) { if (k === 'Backspace' && q) set(q.slice(0, -1)); else if (k === 'Enter' && q) done(); else if (k.length === 1 && (k !== ' ' || q)) set(q + k); else return false; legend(); return true; },
  };
}
