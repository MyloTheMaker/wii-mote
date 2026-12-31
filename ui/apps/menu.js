import { S, h, pick, go, back, save, toast, focus, current, legend } from '../core.js';

/** Makes a web address out of what somebody typed, or gives back '' */
export function address(t) {
  t = t.trim();
  if (!t) return '';
  try { const u = new URL(/^https?:\/\//i.test(t) ? t : 'https://' + t); return u.hostname.includes('.') && !u.username ? u.href : ''; } catch { return ''; }
}
export const siteName = u => { const n = new URL(u).hostname.replace(/^www\./, ''); return n[0].toUpperCase() + n.slice(1); };
export const sites = open => S.settings.sites.map(u => ({ id: 'site', key: u, name: siteName(u), open: () => open(u) }));

const ROWS = ['1234567890', 'qwertyuiop', 'asdfghjkl-', 'zxcvbnm./_'];
function addSite(done) {
  let q = '';
  const field = h('div.field'), keys = h('div.keys'), draw = () => field.replaceChildren(q || h('span', 'example.com'), h('i')), set = t => { q = t.slice(0, 300); draw(); };
  const add = () => { const u = address(q); if (!u) return toast("That isn't a web address"); if (!S.settings.sites.includes(u)) S.settings.sites.push(u); save(); toast(`${siteName(u)} is in the main menu now`); back(); done(); };
  for (const r of ROWS) for (const c of r) keys.append(pick('button.key', () => set(q + c), c));
  keys.append(pick('button.key.w4', () => set(q + '.com'), '.com'), pick('button.key.w2', () => set(q.slice(0, -1)), 'Delete'), pick('button.key.w4.go', add, 'Add'));
  draw();
  return {
    el: h('div.scroll', h('h1', 'Add a website'), h('div.typing', field, keys)), focus: keys.children[10],
    legend: () => [['a', 'Type'], ['b', q ? 'Delete' : 'Back'], ['plus', 'Add']],
    pad(b, again) { if (b === 'b' && q) { set(q.slice(0, -1)); legend(); return true; } if (b === 'plus') { if (!again) add(); return true; } if (b === 'a') setTimeout(legend); return b === 'minus'; },
    type(k) { if (k === 'Backspace' && q) set(q.slice(0, -1)); else if (k === 'Enter' && q) add(); else if (k.length === 1 && k !== ' ') set(q + k); else return false; legend(); return true; },
  };
}
/** What's in the main menu */
export default function menu(apps) {
  const rows = h('div.rows');
  let sure = '';
  const draw = () => {
    const o = S.settings;
    rows.replaceChildren(
      pick('button.row', () => go(addSite(draw)), h('span', 'Add a website')),
      ...o.sites.map(u => { const e = pick('button.row', () => { if (sure !== u) { sure = u; e.lastChild.textContent = 'Press again to remove'; return; } sure = ''; o.sites = o.sites.filter(x => x !== u); save(); draw(); focus(rows.firstChild, true); }, h('span', siteName(u)), h('em', 'Remove')); return e; }),
      ...apps.map(a => { const said = () => o.hidden.includes(a.id) ? 'Hidden' : 'Shown', e = pick('button.row', () => { o.hidden = o.hidden.includes(a.id) ? o.hidden.filter(x => x !== a.id) : [...o.hidden, a.id]; save(); e.lastChild.textContent = said(); }, h('span', a.name), h('em', said())); return e; }));
  };
  draw();
  return { el: h('div.panel.scroll', h('h1', 'Main menu'), rows) };
}
