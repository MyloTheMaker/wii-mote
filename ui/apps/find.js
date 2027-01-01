import { S, h, pick, go, now, current, legend, toast } from '../core.js';
import { match } from '../games.mjs';
import { results } from './youtube.js';
import { play } from './games.js';
import { guard } from '../lock.js';
const ROWS = ['1234567890', 'qwertyuiop', "asdfghjkl'", 'zxcvbnm,.-'];
/** Looks through everything. places: [{ name, kind, open }] */
export default function find(places) {
  let q = '', games = [];
  const field = h('div.field'), tips = h('div.tips'), keys = h('div.keys');
  const tube = () => { const t = q.trim(); if (!t) return toast('Type something first'); S.searches = [t, ...S.searches.filter(x => x !== t)].slice(0, 8); guard(['youtube'], () => go(results(t))); };
  const tip = (name, kind, act) => pick('button.tip.two', act, h('span', name), h('small', kind));
  const draw = () => {
    field.replaceChildren(q || h('span', 'Search everything'), h('i'));
    const t = q.trim();
    tips.replaceChildren(...(t ? [...match([...places, ...games], t).slice(0, 8).map(x => tip(x.name, x.kind, x.open)), tip(`“${t}”`, 'Search YouTube', tube)] : [h('p.quiet', 'Games, apps, the arcade, settings and YouTube')]));
  };
  const set = t => { q = t.slice(0, 100); draw(); };
  for (const r of ROWS) for (const c of r) keys.append(pick('button.key', () => set(q + c), c));
  keys.append(pick('button.key.w4', () => set(q + ' '), 'Space'), pick('button.key.w2', () => set(q.slice(0, -1)), 'Delete'), pick('button.key.w4.go', tube, 'YouTube'));
  draw();
  hub.ask('games').then(r => { games = r.items.map(g => ({ name: g.name, kind: g.system || g.kind, open: () => play(g) })); if (q) draw(); });
  return {
    el: h('div.search.scroll', h('div', field, keys), tips), focus: keys.children[10],
    legend: () => [['a', 'Type'], ['b', q ? 'Delete' : 'Back'], ['plus', 'Search YouTube'], ['minus', 'Space']],
    pad(b, again) {
      if (b === 'b' && q && !current()?.closest('.tips')) { set(q.slice(0, -1)); legend(); return true; }
      if (b === 'plus' || b === 'minus') { if (!again) { if (b === 'plus') tube(); else set(q + ' '); } return true; }
      if (b === 'a') setTimeout(legend); return false;
    },
    type(k) { if (k === 'Backspace' && q) set(q.slice(0, -1)); else if (k === 'Enter' && q && !current()?.closest('.tips')) { const e = tips.querySelector('[data-f]'); e?.act(); } else if (k.length === 1 && (k !== ' ' || q)) set(q + k); else return false; if (now().el.contains(field)) legend(); return true; },
  };
}
