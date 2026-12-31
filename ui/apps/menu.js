import { S, h, pick, go, back, save, toast, focus } from '../core.js';
import { typing } from '../type.js';

/** Makes a web address out of what somebody typed, or gives back '' */
export function address(t) {
  t = t.trim();
  if (!t) return '';
  try { const u = new URL(/^https?:\/\//i.test(t) ? t : 'https://' + t); return u.hostname.includes('.') && !u.username ? u.href : ''; } catch { return ''; }
}
export const siteName = u => { const n = new URL(u).hostname.replace(/^www\./, ''); return n[0].toUpperCase() + n.slice(1); };
export const sites = open => S.settings.sites.map(u => ({ id: 'site', key: u, name: siteName(u), open: () => open(u) }));

const addSite = done => typing({
  title: 'Add a website', hint: 'example.com', wide: '.com', go: 'Add',
  done(t) { const u = address(t); if (!u) return toast("That isn't a web address"); if (!S.settings.sites.includes(u)) S.settings.sites.push(u); save(); toast(`${siteName(u)} is in the main menu now`); back(); done(); },
});
/** What's in the main menu */
export default function menu(apps, shown) {
  const rows = h('div.rows');
  let sure = '';
  const place = a => { const i = S.settings.order.indexOf(a.id); return i < 0 ? 1e3 + apps.indexOf(a) : i; };
  const draw = () => {
    const o = S.settings;
    rows.replaceChildren(
      pick('button.row', () => go(addSite(draw)), h('span', 'Add a website')),
      ...o.sites.map(u => { const e = pick('button.row', () => { if (sure !== u) { sure = u; e.lastChild.textContent = 'Press again to remove'; return; } sure = ''; o.sites = o.sites.filter(x => x !== u); save(); draw(); focus(rows.firstChild, true); }, h('span', siteName(u)), h('em', 'Remove')); return e; }),
      ...[...apps].sort((x, y) => place(x) - place(y)).map(a => { const said = () => shown(a) ? 'Shown' : 'Hidden', e = pick('button.row', () => { const l = a.extra ? 'extra' : 'hidden'; o[l] = o[l].includes(a.id) ? o[l].filter(x => x !== a.id) : [...o[l], a.id]; save(); e.lastChild.textContent = said(); }, h('span', a.name), h('em', said())); e.app = a; return e; }));
  };
  draw();
  return {
    el: h('div.panel.scroll', h('h1', 'Main menu'), h('p.quiet', 'Left and right move a tile forward or back, for when tiles are in your own order.'), rows),
    legend: () => [['a', 'Show or hide'], ['dpad', 'Left and right move it'], ['b', 'Back']],
    pad(b) {
      const e = rows.querySelector('.on'); if ((b !== 'left' && b !== 'right') || !e?.app) return false;
      const l = [...rows.children].filter(x => x.app), i = l.indexOf(e), j = i + (b === 'right' ? 1 : -1); if (!l[j]) return true;
      if (j > i) l[j].after(e); else l[j].before(e);
      S.settings.order = [...rows.children].filter(x => x.app).map(x => x.app.id); if (S.settings.sort !== 'mine') { S.settings.sort = 'mine'; toast('Tiles are in your own order now'); } save(); focus(e); return true;
    },
  };
}
