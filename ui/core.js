import { next, Aim, Steps } from './geometry.mjs';

export const $ = s => document.querySelector(s);
/** h('div.card.big', { onclick }, 'text', child) */
export function h(what, ...rest) {
  const [tag, ...cls] = what.split('.'), e = document.createElement(tag);
  if (cls.length) e.className = cls.join(' ');
  for (const r of rest.flat(Infinity)) {
    if (r == null || r === false) continue;
    if (r instanceof Node || typeof r !== 'object') e.append(r);
    else for (const [k, v] of Object.entries(r)) {
      if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
      else if (k in e && k !== 'style') e[k] = v; else e.setAttribute(k, v);
    }
  }
  return e;
}
/** Something the remote can choose. */
export const pick = (what, act, ...rest) => { const e = h(what, { tabIndex: -1 }, ...rest); e.dataset.f = ''; e.act = act; return e; };

// ---- what it remembers
export const S = { settings: { fullscreen: true, dark: true, style: 'pointer', speed: 1, flip: false, autoplay: true, volume: 80, quickads: true, sponsors: true, rumble: true, sites: [], hidden: [], extra: [] }, later: [], history: [], follows: [], searches: [] };
let saving;
export const save = () => { clearTimeout(saving); saving = setTimeout(() => hub.ask('save', S), 400); };
export async function start() {
  const d = await hub.ask('load');
  Object.assign(S.settings, d.settings);
  for (const k of ['history', 'follows', 'searches', 'later']) if (Array.isArray(d[k])) S[k] = d[k];
  look();
}
export const look = () => document.documentElement.classList.toggle('night', S.settings.dark);

// ---- small signs
let work = 0, fade;
export async function busy(p) { work++; document.body.classList.add('busy'); try { return await p; } finally { if (!--work) document.body.classList.remove('busy'); } }
export function toast(t) { const e = $('#toast'); e.textContent = t; e.classList.add('on'); clearTimeout(fade); fade = setTimeout(() => e.classList.remove('on'), 2600); }

// ---- screens. One is { el, legend(), pad(button, again), scope(), show(), hide() }; only el is needed.
const stack = [];
export const now = () => stack.at(-1);
export const depth = () => stack.length;
function swap(old, s) {
  old?.hide?.(); if (old) old.el.hidden = true;
  if (!s.el.isConnected) $('#stage').append(s.el);
  s.el.hidden = false;
  document.body.classList.toggle('bare', !!s.bare);
  s.show?.();
  const f = s.focus?.isConnected ? s.focus : s.el.querySelector('[data-f]');
  if (f) focus(f, true); else mark(null);
  legend();
}
export function go(s) { const old = now(); stack.push(s); swap(old, s); }
export function back() { if (stack.length < 2) return; const old = stack.pop(); swap(old, now()); old.el.remove(); }
export function home() { while (stack.length > 2) { const s = stack.splice(-2, 1)[0]; s.el.remove(); } back(); }

const NAMES = { a: 'A', b: 'B', plus: '+', minus: '−', home: 'HOME', 1: '1', 2: '2', dpad: '✚' };
export function legend() {
  const l = now()?.legend?.() || [['a', 'Choose'], ['b', 'Back']];
  $('#legend').replaceChildren(...[...l, ['1', motion ? 'Tilt off' : 'Tilt on']].map(([b, t]) => h('span', h('kbd' + (NAMES[b].length > 1 ? '.wide' : ''), NAMES[b]), t)));
}

// ---- what's chosen
let chosen = null;
export const current = () => chosen;
function mark(e) { chosen?.classList.remove('on'); chosen = e; e?.classList.add('on'); }
export function focus(e, still) {
  if (!e) return;
  mark(e);
  const s = now(); if (s && !s.scope) s.focus = e;
  if (still !== 'pointer') e.scrollIntoView({ block: 'center', inline: 'nearest', behavior: still ? 'instant' : 'smooth' });
  e.dispatchEvent(new CustomEvent('chosen', { bubbles: true }));
}
const area = () => now().scope?.() || now().el;
const all = () => [...area().querySelectorAll('[data-f]')].filter(e => e.offsetParent && !e.disabled);
export function move(dir) {
  const l = all();
  if (!l.length) return false;
  if (!chosen || !l.includes(chosen)) { focus(l[0]); return true; }
  const others = l.filter(e => e !== chosen), i = next(chosen.getBoundingClientRect(), others.map(e => e.getBoundingClientRect()), dir);
  if (i < 0) return false;
  focus(others[i]);
  return true;
}
export function choose() { if (chosen?.isConnected && area().contains(chosen)) { chosen.classList.add('hit'); const e = chosen; setTimeout(() => e.classList.remove('hit'), 140); chosen.act?.(); } }
const scroller = () => area().closest('.scroll') || area().querySelector('.scroll') || area();
function page(d) {
  const s = scroller();
  s.scrollBy({ top: d * s.clientHeight * .8, behavior: 'smooth' });
  // take the choice along
  setTimeout(() => {
    const box = s.getBoundingClientRect(), l = all().filter(e => { const r = e.getBoundingClientRect(); return r.top >= box.top - 4 && r.bottom <= box.bottom + 4; });
    if (l.length && !l.includes(chosen)) { mark(l[0]); now().focus = l[0]; l[0].dispatchEvent(new CustomEvent('chosen', { bubbles: true })); }
  }, 420);
}

// ---- buttons, from the remote or the keyboard
const ARROWS = ['up', 'down', 'left', 'right'];
let shortcuts = {};
export const shortcut = l => Object.assign(shortcuts, l);
export function press(b, again = false) {
  if (!now()) return;
  if (ARROWS.includes(b)) hidePointer();
  if (now().pad?.(b, again)) return;
  if (ARROWS.includes(b)) move(b);
  else if (again) return;
  else if (b === 'a') choose();
  else if (b === 'b') back();
  else if (b === 'home') home();
  else if (b === 'plus') page(-1);
  else if (b === 'minus') page(1);
  else shortcuts[b]?.();
}
const held = {};
let oneAt = 0;
function let_go(b) { clearTimeout(held[b]); delete held[b]; }
hub.on('pad', ({ b, down }) => {
  let_go(b);
  if (b === '1') { // a tap switches tilt, holding it puts the pointer back in the middle
    if (down) { oneAt = Date.now(); if (motion) held[b] = setTimeout(centre, 500); } else if (Date.now() - oneAt < 500) setMotion(!motion);
    return;
  }
  if (!down) return;
  const feel = f => { const was = chosen; f(); if (S.settings.rumble && chosen && chosen !== was && ARROWS.includes(b)) hub.ask('buzz', 25); };
  feel(() => press(b));
  const again = () => { feel(() => press(b, true)); held[b] = setTimeout(again, 105); };
  if (ARROWS.includes(b) || b === 'plus' || b === 'minus') held[b] = setTimeout(again, 400);
});
window.addEventListener('blur', () => {
  Object.keys(held).forEach(let_go);
  // YouTube's player likes to take the keyboard for itself, above all when an ad starts
  setTimeout(() => { const e = document.activeElement; if (e && /^(IFRAME|WEBVIEW)$/.test(e.tagName)) { e.blur(); window.focus(); } }, 50);
});
// A game that's still there after coming back from it
let asking = null;
hub.on('game', g => {
  if (!g.on) { if (asking && now() === asking) back(); asking = null; return; }
  if (asking && now() === asking) return;
  asking = {
    el: h('div.panel.scroll', h('h1', 'Your game is still running'), h('p.big', 'Keep holding HOME to close it.'), h('div.rows',
      pick('button.row', () => { hub.ask('resume'); back(); }, h('span', 'Back to the game')),
      pick('button.row', () => { hub.ask('endgame'); toast('Closing it'); }, h('span', 'Close the game'), h('em', "Save first, or you'll lose progress")),
      pick('button.row', () => back(), h('span', 'Leave it running')))),
  };
  go(asking);
});
export let update = { version: '', busy: false, percent: 0, problem: '' };
export const install = () => { if (!update.busy) hub.ask('update', 'install'); };
hub.on('update', u => {
  if (u.version && u.version !== update.version) toast(`Update ${u.version} is ready. It's in the main menu`);
  else if (u.problem && update.busy) toast(`The update didn't work: ${u.problem}`);
  update = u; now()?.updates?.();
});
export const updateText = () => update.busy ? update.percent < 100 ? `Downloading ${update.percent}%` : 'Restarting, a moment…' : update.version ? `Update to ${update.version}` : '';
hub.on('mainmenu', () => { asking = null; press('home'); });
hub.on('service', s => { if (s.failed) toast(s.failed); else if (!s.on) { hub.ask('aim', motion); now()?.show?.(); } });
const KEYS = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', Enter: 'a', Escape: 'b', Backspace: 'b', Home: 'home', '+': 'plus', '=': 'plus', '-': 'minus', PageUp: 'plus', PageDown: 'minus', ' ': 'a', 1: '1', 2: '2' };
window.addEventListener('keydown', e => {
  if (e.ctrlKey || e.altKey || e.metaKey) return;
  if (now()?.type?.(e.key)) { e.preventDefault(); return; }
  const b = KEYS[e.key];
  if (!b) return;
  e.preventDefault();
  if (b === '1') { if (!e.repeat) setMotion(!motion); } else press(b, e.repeat);
});
let mouse;
window.addEventListener('mousemove', () => { document.body.classList.add('mouse'); clearTimeout(mouse); mouse = setTimeout(() => document.body.classList.remove('mouse'), 2500); now()?.stir?.(); });
window.addEventListener('click', e => { const f = e.target.closest?.('[data-f]'); if (f && area().contains(f)) { focus(f, 'pointer'); choose(); } });

// ---- the sleep timer: stops the video after a while
let sleepAt = 0;
export const sleepLeft = () => sleepAt ? Math.max(1, Math.ceil((sleepAt - Date.now()) / 60000)) : 0;
export function sleepIn(minutes) { sleepAt = minutes ? Date.now() + minutes * 60000 : 0; }
setInterval(() => { if (!sleepAt || Date.now() < sleepAt) return; sleepAt = 0; if (now()?.doze) { now().doze(); toast('Sleep timer: stopped. Good night'); } }, 1000);

// ---- tilt
export let motion = false;
const aim = new Aim(), steps = new Steps();
let last = [0, 0], shown = false, remotes = { remotes: [], problem: '' };
export const pads = () => remotes;
export function setMotion(on) {
  if (on && !remotes.remotes.length) { toast('Connect a Wii Remote to use tilt'); return; }
  if (on && remotes.quiet) { toast('Tilt works again when the game is closed'); return; }
  motion = on;
  hub.ask('aim', on);
  aim.reset(); steps.reset(); hidePointer();
  last = [innerWidth / 2, innerHeight / 2];
  toast(on ? (S.settings.style === 'pointer' ? 'Tilt on. Hold 1 to centre the pointer' : 'Tilt on. Lean the remote to move') : 'Tilt off');
  legend();
}
function centre() { aim.reset(); steps.reset(); last = [-1e3, -1e3]; toast('Centred'); }
function hidePointer() { shown = false; $('#pointer').hidden = true; }
hub.on('motion', m => {
  if (!motion) return;
  const { style, speed, flip } = S.settings;
  if (style === 'steps') { const d = steps.move(m.tilt, performance.now(), speed, flip); if (d) press(d, false); return; }
  if (!m.gyro && !m.tilt) return;
  const [x, y] = aim.move(m, innerWidth, innerHeight, speed, flip), p = $('#pointer');
  // After the arrows were used, a trembling hand shouldn't take the choice away again.
  if (!shown && Math.hypot(x - last[0], y - last[1]) < innerWidth * .04) return;
  if (!shown) { shown = true; p.hidden = false; }
  if (Math.hypot(x - last[0], y - last[1]) > 2) { last = [x, y]; now()?.stir?.(); }
  p.style.transform = `translate(${x}px, ${y}px)`;
  const f = document.elementFromPoint(Math.min(x, innerWidth - 1), Math.min(y, innerHeight - 1))?.closest('[data-f]');
  if (f && f !== chosen && area().contains(f)) focus(f, 'pointer');
  const edge = y < innerHeight * .1 ? y - innerHeight * .1 : y > innerHeight * .9 ? y - innerHeight * .9 : 0;
  if (edge && !now().bare) scroller().scrollBy(0, edge * .3);
});

let weak = false;
function status(s) {
  const lost = remotes.remotes.length && !s.remotes.length;
  remotes = s;
  const r = s.remotes[0];
  document.querySelectorAll('#leds i').forEach((e, i) => e.classList.toggle('lit', s.remotes.some(x => x.slot === i)));
  $('#who').textContent = r && r.battery >= 0 ? `${r.battery}%` : '';
  if (r && r.battery >= 0 && r.battery <= 12 && !weak) { weak = true; toast(`The Wii Remote's batteries are nearly empty (${r.battery}%)`); }
  if (r && r.battery > 30) weak = false;
  if (lost) { if (motion) { motion = false; hub.ask('aim', false); hidePointer(); legend(); } toast('Wii Remote disconnected. Press any button on it to come back'); }
  now()?.remotes?.();
}
hub.on('remotes', status);
hub.ask('remotes').then(status);
const tick = () => { $('#clock').textContent = new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }); };
tick(); setInterval(tick, 5000);
