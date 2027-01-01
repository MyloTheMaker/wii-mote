import { S, h, pick, go, back, save, toast } from '../core.js';
import { typing } from '../type.js';
export const TONES = [['As it was', ''], ['Blue', '#245f9e'], ['Teal', '#0b6f6a'], ['Green', '#2c7a3f'], ['Gold', '#8a6410'], ['Orange', '#ad4a0c'], ['Red', '#b02a30'], ['Pink', '#a8356f'], ['Purple', '#6a45b0'], ['Grey', '#4a5560']];
/** What can be done with a tile of the home page */
export default function options(a, open) {
  const o = S.settings, k = a.key, name = () => o.names[k] || a.name;
  const pin = pick('button.row', () => { o.pins = o.pins.includes(k) ? o.pins.filter(x => x !== k) : [...o.pins, k]; save(); draw(); }, h('span', 'Keep at the front'), h('em'));
  const tone = pick('button.row', () => paint(1), h('span', 'Colour'), h('em')), h1 = h('h1');
  const paint = by => { const n = ((o.tones[k] || 0) + by + TONES.length) % TONES.length; if (n) o.tones[k] = n; else delete o.tones[k]; save(); draw(); };
  const rename = pick('button.row', () => go(typing({ title: 'Name of the tile', start: name(), hint: a.name, max: 40, wide: ' ', wideName: 'Space', go: 'Done', capital: true, done(t) { if (t && t !== a.name) o.names[k] = t; else delete o.names[k]; save(); back(); draw(); } })), h('span', 'Rename'), h('em'));
  const lock = pick('button.row', () => { if (!o.lock) return toast('Make a code first: Settings, Lock'); o.locked = o.locked.includes(k) ? o.locked.filter(x => x !== k) : [...o.locked, k]; save(); draw(); }, h('span', 'Ask for the code'), h('em'));
  const off = pick('button.row', () => {
    if (a.id === 'site') { if (!off.sure) { off.sure = true; off.lastChild.textContent = 'Press again to remove the website'; return; } o.sites = o.sites.filter(x => x !== k); }
    else if (a.id === 'played') o.gone[k] = Date.now();
    else if (a.extra) o.extra = o.extra.filter(x => x !== a.id);
    else o.hidden = [...new Set([...o.hidden, a.id])];
    o.pins = o.pins.filter(x => x !== k); save(); back(); toast(a.id === 'site' ? `${name()} is removed` : a.id === 'played' ? `${name()} comes back when you play it again` : `${name()} is hidden. Settings, Main menu brings it back`);
  }, h('span', 'Take it off the home page'), h('em'));
  const draw = () => { lock.lastChild.textContent = !o.lock ? 'No code yet' : o.locked.includes(k) ? 'Yes' : 'No'; h1.textContent = name(); pin.lastChild.textContent = o.pins.includes(k) ? 'Yes' : 'No'; tone.lastChild.textContent = `◀  ${TONES[o.tones[k] || 0][0]}  ▶`; rename.lastChild.textContent = o.names[k] ? `Was ${a.name}` : ''; s.el.style.setProperty('--tone', TONES[o.tones[k] || 0][1] || 'transparent'); };
  const s = { el: h('div.panel.scroll.options', h1, h('div.rows', pick('button.row', () => { back(); open(a); }, h('span', 'Open')), pin, tone, rename, lock, off)), pad(b) { if ((b === 'left' || b === 'right') && tone.classList.contains('on')) { paint(b === 'left' ? -1 : 1); return true; } return false; } };
  draw(); return s;
}
