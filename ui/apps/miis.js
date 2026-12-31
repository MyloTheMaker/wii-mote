import { h, pick, go, back, now, focus, busy, toast, current, legend } from '../core.js';
import { typing } from '../type.js';

const COLORS = ['#d21e14', '#ff6e19', '#ffd820', '#78d220', '#007830', '#0a48b4', '#3caade', '#f55a7d', '#7328ad', '#483818', '#e0e0e0', '#181814'];
const COLOR_NAMES = ['Red', 'Orange', 'Yellow', 'Light green', 'Green', 'Blue', 'Light blue', 'Pink', 'Purple', 'Brown', 'White', 'Black'];
const PLAIN = { facial_hair_color: 8, beard_goatee: 0, body_weight: 64, eye_stretch: 3, eye_color: 8, eye_rotation: 4, eye_size: 4, eye_type: 2, eye_horizontal: 2, eye_vertical: 12, eyebrow_stretch: 3, eyebrow_color: 1, eyebrow_rotation: 6, eyebrow_size: 4, eyebrow_type: 6, eyebrow_horizontal: 2, eyebrow_vertical: 10, face_color: 0, face_makeup: 0, face_type: 0, face_wrinkles: 0, favorite_color: 6, gender: 0, glasses_color: 8, glasses_size: 4, glasses_type: 0, glasses_vertical: 10, hair_color: 1, hair_flip: 0, hair_type: 33, body_height: 64, mole_size: 4, mole_enable: 0, mole_horizontal: 2, mole_vertical: 20, mouth_stretch: 3, mouth_color: 19, mouth_size: 4, mouth_type: 23, mouth_vertical: 13, beard_size: 4, beard_mustache: 0, beard_vertical: 10, nose_size: 4, nose_type: 1, nose_vertical: 9 };

/** A picture that shows the first letter until it's there. */
export function portrait(m, body, cls = '') {
  const e = h('div.mii' + cls, h('span', m.name[0] || '?'));
  e.style.setProperty('--fav', COLORS[m.data.favorite_color]);
  e.draw = async (pose, keep = true) => {
    const mine = e.turn = (e.turn || 0) + 1, src = await hub.ask('mii-picture', { data: m.data, body, pose, keep });
    if (mine !== e.turn) return !!src;
    if (src) { const i = h('img', { src, alt: '' }); await i.decode().catch(() => {}); if (mine === e.turn) e.replaceChildren(i); }
    return !!src;
  };
  e.ready = e.draw();
  return e;
}

// ---- yours, in the menus
let me = null;
export function showMe(m) {
  if (m !== undefined) me = m;
  const at = document.querySelector('#me');
  at.replaceChildren(...(me ? [portrait(me, false), h('b', me.name)] : []));
  for (const t of document.querySelectorAll('.tile.miis')) { t.querySelector('.mii')?.remove(); if (me) t.prepend(portrait(me, false)); }
}
hub.ask('miis').then(r => showMe(r.me));

// ---- the editor
const n = (key, name, max, o = {}) => ({ key, name, max, min: 0, ...o });
const HAIR = [8, 1, 2, 3, 4, 5, 6, 7], EYES = [8, 9, 10, 11, 12, 13], LIPS = [19, 20, 21, 22, 23], GLASS = [8, 14, 15, 16, 17, 18, 0];
const SECTIONS = [
  ['Body', [n('favorite_color', 'Favourite colour', 11, { names: COLOR_NAMES }), n('gender', 'Clothes', 1, { names: ['Trousers', 'Dress'] }), n('body_height', 'Height', 127, { step: 8 }), n('body_weight', 'Build', 127, { step: 8 })]],
  ['Face', [n('face_type', 'Shape', 11), n('face_color', 'Skin', 9), n('face_makeup', 'Make-up', 11), n('face_wrinkles', 'Lines', 11)]],
  ['Hair', [n('hair_type', 'Style', 131), n('hair_color', 'Colour', 0, { of: HAIR }), n('hair_flip', 'Parting', 1, { names: ['As it is', 'Other side'] })]],
  ['Eyebrows', [n('eyebrow_type', 'Style', 23), n('eyebrow_color', 'Colour', 0, { of: HAIR }), n('eyebrow_vertical', 'Down', 18, { min: 3 }), n('eyebrow_horizontal', 'Apart', 12), n('eyebrow_size', 'Size', 8), n('eyebrow_stretch', 'Thickness', 6), n('eyebrow_rotation', 'Turned', 11)]],
  ['Eyes', [n('eye_type', 'Style', 59), n('eye_color', 'Colour', 0, { of: EYES }), n('eye_vertical', 'Down', 18), n('eye_horizontal', 'Apart', 12), n('eye_size', 'Size', 7), n('eye_stretch', 'Roundness', 6), n('eye_rotation', 'Turned', 7)]],
  ['Nose', [n('nose_type', 'Style', 17), n('nose_vertical', 'Down', 18), n('nose_size', 'Size', 8)]],
  ['Mouth', [n('mouth_type', 'Style', 35), n('mouth_color', 'Colour', 0, { of: LIPS }), n('mouth_vertical', 'Down', 18), n('mouth_size', 'Size', 8), n('mouth_stretch', 'Fullness', 6)]],
  ['Extras', [n('glasses_type', 'Glasses', 19), n('glasses_color', 'Glasses colour', 0, { of: GLASS }), n('glasses_vertical', 'Glasses down', 20), n('glasses_size', 'Glasses size', 7), n('beard_mustache', 'Moustache', 5), n('beard_goatee', 'Beard', 5), n('facial_hair_color', 'Beard colour', 0, { of: HAIR }), n('beard_size', 'Moustache size', 8), n('beard_vertical', 'Moustache down', 16), n('mole_enable', 'Mole', 1, { names: ['No', 'Yes'] }), n('mole_horizontal', 'Mole across', 16), n('mole_vertical', 'Mole down', 30), n('mole_size', 'Mole size', 8)]],
];
function editor(old, saved) {
  const m = { id: old.id, name: old.name, data: { ...PLAIN, ...old.data } }, view = portrait(m, false, '.large'), list = h('div.rows.parts'), tabs = h('div.chips');
  let part = 0, wait, dirty = false, sure = false;
  const redraw = () => { dirty = true; view.style.setProperty('--fav', COLORS[m.data.favorite_color]); clearTimeout(wait); wait = setTimeout(async () => { if (!await view.draw(part ? 'normal' : 'smile', false)) toast("No picture: Mii Studio can't be reached"); }, 220); };
  const turn = (e, by) => {
    const o = e.opt, l = o.of || Array.from({ length: Math.floor((o.max - o.min) / (o.step || 1)) + 1 }, (_, i) => o.min + i * (o.step || 1));
    let at = l.indexOf(m.data[o.key]);
    if (at < 0) at = o.of ? 0 : l.findLastIndex(x => x <= m.data[o.key]);
    m.data[o.key] = l[(at + by + l.length) % l.length]; e.said(); redraw();
  };
  const fill = () => {
    list.replaceChildren(...SECTIONS[part][1].map(o => {
      const val = h('em'), e = pick('button.row', () => turn(e, 1), h('span', o.name), val);
      e.opt = o; e.said = () => { const v = m.data[o.key], l = o.of; val.textContent = `◀  ${o.names ? o.names[v] : l ? `${Math.max(0, l.indexOf(v)) + 1} of ${l.length}` : `${Math.floor((v - o.min) / (o.step || 1)) + 1} of ${Math.floor((o.max - o.min) / (o.step || 1)) + 1}`}  ▶`; };
      e.said(); return e;
    }));
    [...tabs.children].forEach((c, i) => c.classList.toggle('set', i === part));
  };
  tabs.append(...SECTIONS.map(([name], i) => pick('button.chip', () => { part = i; fill(); focus(list.firstChild); }, name)));
  const title = h('h1', m.name), save = async () => { const s = await hub.ask('mii-save', m); dirty = false; toast(`${s.name} is saved`); back(); saved(s); };
  fill();
  const s = {
    el: h('div.editor', h('div.look', view, title, h('div.chips', pick('button.chip', () => go(typing({ title: 'Name', start: m.name, hint: 'Name', max: 10, wide: ' ', wideName: 'Space', go: 'Done', capital: true, done(t) { if (t) { m.name = t; title.textContent = t; dirty = true; } back(); } })), 'Name'), pick('button.chip', save, 'Save'))), h('div.scroll', tabs, list)),
    focus: list.firstChild,
    legend: () => [['dpad', 'Left and right change it'], ['plus', 'Next part'], ['minus', 'Part before'], ['2', 'Save'], ['b', 'Back']],
    pad(b, again) {
      const e = current();
      if ((b === 'left' || b === 'right') && e?.opt) { turn(e, b === 'right' ? 1 : -1); return true; }
      if (b === 'up' && e?.opt && e === list.firstChild) { focus(tabs.children[part]); return true; }
      if (b === 'plus' || b === 'minus') { if (!again) { part = (part + (b === 'plus' ? 1 : SECTIONS.length - 1)) % SECTIONS.length; fill(); focus(list.firstChild); } return true; }
      if (b === '2') { if (!again) save(); return true; }
      if (b === 'b' && dirty && !sure) { sure = true; toast("Not saved yet. Press B again to leave, or 2 to save"); setTimeout(() => { sure = false; }, 3500); return true; }
      return false;
    },
  };
  return s;
}
export function anyone() {
  const r = (a, b) => a + Math.floor(Math.random() * (b - a + 1)), one = l => l[r(0, l.length - 1)], hair = one([8, 1, 2, 3, 4, 5, 6, 7]), g = r(0, 1);
  return { ...PLAIN, gender: g, favorite_color: r(0, 11), body_height: r(30, 100), body_weight: r(35, 95), face_type: r(0, 11), face_color: r(0, 5), hair_type: r(0, 71), hair_color: hair, hair_flip: r(0, 1), eyebrow_type: r(0, 22), eyebrow_color: hair, eyebrow_vertical: r(9, 11), eye_type: r(0, 47), eye_color: one(EYES), eye_vertical: r(11, 13), nose_type: r(0, 11), mouth_type: r(0, 23), mouth_color: r(19, 21), glasses_type: r(0, 4) ? 0 : r(1, 7), beard_mustache: g || r(0, 4) ? 0 : r(1, 3), beard_goatee: g || r(0, 4) ? 0 : r(1, 3), facial_hair_color: hair, face_makeup: r(0, 5) ? 0 : r(1, 9) };
}

// ---- one of them
const POSES = ['normal', 'smile', 'surprise', 'smile_open_mouth', 'blink', 'sorrow', 'anger'];
function one(m, own, changed) {
  const body = portrait(m, true, '.large'), face = portrait(m, false, '.large'), used = h('em');
  let pose = 0, sure = false;
  const draw = () => { used.textContent = me?.id === m.id ? 'This one is' : ''; };
  const gone = own && pick('button.row', async () => { if (!sure) { sure = true; gone.lastChild.textContent = 'Press again to delete'; return; } await hub.ask('mii-remove', m.id); if (me?.id === m.id) showMe(null); back(); changed(); }, h('span', 'Delete'), h('em'));
  draw();
  return {
    el: h('div.panel.scroll.person', h('div.pair', face, body), h('div', h('h1', m.name), h('p.quiet', own ? 'Made here' : `From Dolphin${m.creator ? `, made by ${m.creator}` : ''}`), h('div.rows',
      pick('button.row', async () => { showMe(await hub.ask('mii-use', m)); face.draw('smile_open_mouth'); body.draw('smile_open_mouth'); toast(`${m.name} is in the menus now`); draw(); }, h('span', 'Show in the menus'), used),
      pick('button.row', () => go(editor(own ? m : { ...m, id: '' }, s => { if (own) { back(); if (me?.id === s.id) showMe(s); } changed(); })), h('span', own ? 'Change' : 'Make a copy and change it')),
      gone))),
    legend: () => [['a', 'Choose'], ['2', 'Another expression'], ['b', 'Back']],
    pad(b, again) { if (b !== '2') return false; if (!again) { pose = (pose + 1) % POSES.length; face.draw(POSES[pose]); body.draw(POSES[pose]); } return true; },
  };
}

// ---- all of them
function plaza() {
  const chips = h('div.chips'), here = h('div');
  const row = (title, l, own) => l.length ? [h('h2', title), h('div.crowd', l.map(m => pick('button.person', () => go(one(m, own, load)), portrait(m, true), h('b', m.name))))] : [];
  const load = async () => {
    const r = await busy(hub.ask('miis'));
    here.replaceChildren(...row('Yours', r.own, true), ...row('From Dolphin', r.dolphin, false), ...(r.dolphin.length ? [] : [h('div.note', h('p', "No Miis found in Dolphin. They show up here once you've made one in the Mii Channel there."))]));
    if (now() === s) focus(here.querySelector('[data-f]') || chips.firstChild, true); else s.focus = null;
  };
  const make = data => go(editor({ id: '', name: 'Mii', data }, load));
  chips.append(pick('button.chip', () => make(PLAIN), 'New Mii'), pick('button.chip', () => make(anyone()), 'Surprise me'),
    pick('button.chip', async () => { const c = await hub.ask('mii-add'); if (c) { toast(c === 1 ? 'Added one' : `Added ${c}`); load(); } else if (c === 0) toast("There's no Mii in that file"); }, 'Add a file'),
    pick('button.chip', async () => { showMe(await hub.ask('mii-use', null)); toast('No Mii in the menus'); }, 'Hide mine'));
  const s = { el: h('div.scroll', h('h1', 'Miis'), chips, here), legend: () => [['a', 'Choose'], ['b', 'Back'], ['minus', 'Down'], ['plus', 'Up']], show() { if (!s.done) { s.done = true; load(); } } };
  return s;
}
export default { id: 'miis', name: 'Miis', open: () => go(plaza()) };
