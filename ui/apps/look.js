import { S, h, pick, save, look, toast, blip, weather, go, back } from '../core.js';
import { typing } from '../type.js';
export const ACCENTS = [['Blue', '#0f9ade', '#4cc2ff'], ['Teal', '#0b8f86', '#3fd6c8'], ['Green', '#2f8f3a', '#6fd97a'], ['Yellow', '#a87900', '#ffd23f'], ['Orange', '#c75f00', '#ff9f45'], ['Red', '#cf2f3a', '#ff7a80'], ['Pink', '#c43484', '#ff86c4'], ['Purple', '#7a4bd0', '#b99aff']];
export const BACKS = ['plain', 'glow', 'dots', 'waves', 'picture'];
const NAMES = { plain: 'Plain', glow: 'Glow', dots: 'Dots', waves: 'Waves', picture: 'Your picture' };
/** How everything looks and sounds */
export default function looks() {
  const o = S.settings, SIZE = [[.85, 'Small'], [1, 'Normal'], [1.15, 'Large'], [1.3, 'Very large']], IDLE = [[0, 'Never'], [3, 'After 3 minutes'], [10, 'After 10 minutes'], [20, 'After 20 minutes']];
  const row = (name, said, act) => { const e = pick('button.row', async () => { await act(1); done(); }, h('span', name), h('em')), done = () => { e.lastChild.textContent = `◀  ${said()}  ▶`; look(); save(); }; e.turn = async by => { await act(by); done(); blip('move'); }; e.lastChild.textContent = `◀  ${said()}  ▶`; return e; };
  const cycle = (l, k, by) => { const at = Math.max(0, l.indexOf(o[k])); o[k] = l[(at + by + l.length) % l.length]; };
  const picture = async () => { const v = await hub.ask('wallpaper'); if (v) { o.wall = v; o.back = 'picture'; look(); save(); toast('That’s your background now'); } };
  const s = {
    el: h('div.panel.scroll', h('h1', 'Look and sound'), h('div.rows',
      row('Colour', () => ACCENTS[o.accent]?.[0], by => { o.accent = (o.accent + by + ACCENTS.length) % ACCENTS.length; }),
      row('Mode', () => o.dark ? 'Dark' : 'Light', () => { o.dark = !o.dark; }),
      row('Background', () => NAMES[o.back], async by => { cycle(o.wall ? BACKS : BACKS.slice(0, -1), 'back', by); }),
      pick('button.row', picture, h('span', 'Use a picture of yours'), h('em', 'Needs the mouse')),
      row('Home page', () => o.layout === 'tiles' ? 'Tiles' : 'Big YouTube', () => { o.layout = o.layout === 'tiles' ? 'big' : 'tiles'; }),
      row('Tiles in order of', () => o.sort === 'used' ? 'What you use most' : 'Your own order', () => { o.sort = o.sort === 'used' ? 'mine' : 'used'; }),
      row('Size of everything', () => SIZE.find(x => x[0] === o.size)?.[1], by => cycle(SIZE.map(x => x[0]), 'size', by)),
      (() => { const e = pick('button.row', () => hub.ask('volume', 0), h('span', 'Volume of the PC'), h('em', '◀  Quieter or louder  ▶')); e.turn = by => hub.ask('volume', by); return e; })(),
      row('Sounds', () => o.sounds ? 'On' : 'Off', () => { o.sounds = !o.sounds; blip('choose'); }),
      row('Clock', () => o.clock24 ? '24 hours' : '12 hours', () => { o.clock24 = !o.clock24; }),
      row('Clock over the screen when nobody’s there', () => IDLE.find(x => x[0] === o.saver)?.[1], by => cycle(IDLE.map(x => x[0]), 'saver', by)),
      row('On that screen', () => o.saverPics ? 'Photos from My files' : 'Only the clock', () => { o.saverPics = !o.saverPics; }),
      pick('button.row', () => go(typing({ title: 'Weather for which city?', start: o.city?.name || '', hint: 'City', max: 60, wide: ' ', wideName: 'Space', go: 'Done', capital: true, async done(t) { if (!t) { o.city = null; save(); weather(); back(); return toast('No weather'); } const c = await hub.ask('city', t); if (!c) return toast('No such city found'); o.city = c; save(); weather(); s.where.textContent = c.name; back(); toast(`${c.name}, ${c.land}`); } })), h('span', 'Weather'), h('em', o.city?.name || 'Choose a city')))),
    legend: () => [['dpad', 'Left and right change it'], ['b', 'Back']],
    pad(b) { const e = s.el.querySelector('.row.on'); if ((b === 'left' || b === 'right') && e?.turn) { e.turn(b === 'right' ? 1 : -1); return true; } return false; },
  };
  s.where = s.el.querySelector('.rows').lastChild.lastChild;
  return s;
}
