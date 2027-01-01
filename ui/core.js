import { next, Aim, Steps } from './geometry.mjs';
import { watch } from './gamepads.js';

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
export const S = { settings: { fullscreen: true, dark: true, style: 'pointer', speed: 1, flip: false, autoplay: true, volume: 80, quickads: true, sponsors: true, rumble: true, sites: [], hidden: [], extra: [], order: [], layout: 'tiles', sort: 'used', accent: 0, back: 'glow', wall: '', size: 1, sounds: true, clock24: false, saver: 10, city: null, swapAB: false, phone: false, pins: [], names: {}, tones: {}, gone: {}, met: false, news: 0, name: '', notes: false, noteText: true, noteApps: {}, playing: false, mailShow: 'count', servers: [], discordShow: false, titles: false, lock: null, locked: [], saverPics: false }, used: {}, scores: {}, later: [], history: [], follows: [], searches: [] };
let saving;
let shut = false;
/** Before everything is read anew: nothing old may be written over it. */
export const stopSaving = () => { shut = true; clearTimeout(saving); };
export const save = () => { if (shut) return; clearTimeout(saving); saving = setTimeout(() => hub.ask('save', S), 400); };
export async function start() {
  const d = await hub.ask('load');
  Object.assign(S.settings, d.settings);
  for (const k of ['used', 'scores']) if (d[k] && typeof d[k] === 'object') S[k] = d[k];
  for (const k of ['history', 'follows', 'searches', 'later']) if (Array.isArray(d[k])) S[k] = d[k];
  look(); weather();
  return !d.settings;
}
const ACCENT = [['#0f9ade', '#4cc2ff'], ['#0b8f86', '#3fd6c8'], ['#2f8f3a', '#6fd97a'], ['#a87900', '#ffd23f'], ['#c75f00', '#ff9f45'], ['#cf2f3a', '#ff7a80'], ['#c43484', '#ff86c4'], ['#7a4bd0', '#b99aff']];
export function look() {
  const o = S.settings, e = document.documentElement;
  e.classList.toggle('night', o.dark); e.dataset.back = o.back;
  e.style.setProperty('--led', (ACCENT[o.accent] || ACCENT[0])[o.dark ? 1 : 0]); e.style.setProperty('--zoom', o.size);
  e.style.setProperty('--wall', o.wall ? `url("/wallpaper?${encodeURIComponent(o.wall)}")` : 'none');
  tick();
}
// ---- small sounds, made on the spot
let audio;
const TONES = { move: [[620, 0, .035]], choose: [[660, 0, .06], [880, .05, .08]], back: [[520, 0, .06], [390, .05, .08]], win: [[660, 0, .09], [880, .08, .09], [1100, .16, .16]], end: [[300, 0, .1], [220, .09, .16]] };
export function blip(what) {
  if (!S.settings.sounds) return;
  try { audio ||= new AudioContext(); for (const [f, at, len] of TONES[what]) { const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + at; o.type = 'triangle'; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(what === 'move' ? .035 : .06, t + .006); g.gain.exponentialRampToValueAtTime(.0001, t + len); o.connect(g).connect(audio.destination); o.start(t); o.stop(t + len + .02); } } catch { /* then silent */ }
}
// ---- the weather, from open-meteo.com
export const SKY = c => c === 0 ? 'Clear' : c < 3 ? 'Partly cloudy' : c === 3 ? 'Cloudy' : c < 50 ? 'Fog' : c < 60 ? 'Drizzle' : c < 70 ? 'Rain' : c < 80 ? 'Snow' : c < 83 ? 'Showers' : c < 90 ? 'Snow showers' : 'Thunderstorm';
export let sky = null;
export async function weather() { sky = S.settings.city ? await hub.ask('weather', S.settings.city) : null; $('#sky').textContent = sky ? `${sky.now}° ${SKY(sky.code)}` : ''; }
setInterval(weather, 20 * 60e3);
// ---- a clock over everything when nobody's there
let touched = Date.now(), asleep = false;
/** Somebody did something. Gives back true when that only woke the screen. */
export function stir() { touched = Date.now(); if (!asleep) return false; asleep = false; $('#saver').hidden = true; return true; }
setInterval(() => {
  const n = S.settings.saver; if (asleep) { drift(); return; }
  if (!n || Date.now() - touched < n * 60e3 || !document.hasFocus() || now()?.awake?.()) return;
  asleep = true; drift(); $('#saver').hidden = false; $('#saver').className = ''; pics = []; if (n && S.settings.saverPics) hub.ask('library-photos').then(l => { pics = l; if (asleep) { $('#saver').classList.toggle('pics', !!l.length); drift(); } });
}, 5000);
let pics = [], pic = 0, lastPic = 0;
function drift() { if (pics.length && Date.now() - lastPic > 11e3) { lastPic = Date.now(); const i = new Image(); i.onload = () => { const old = [...$('#saver').querySelectorAll('img')]; $('#saver').prepend(i); requestAnimationFrame(() => i.classList.add('on')); setTimeout(() => old.forEach(x => x.remove()), 2000); }; i.src = '/media/' + pics[pic++ % pics.length]; }
  const e = $('#saver > div'); e.style.translate = `${Math.random() * 40 - 20}vw ${Math.random() * 40 - 20}vh`; $('#saver b').textContent = $('#clock').textContent; $('#saver span').textContent = [new Date().toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' }), sky && `${sky.now}°, ${sky.low}° to ${sky.high}°`].filter(Boolean).join('  ·  '); }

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
addEventListener('offline', () => toast('No internet right now')); addEventListener('online', () => { toast('The internet is back'); weather(); });
export function back() { if (stack.length < 2) return; blip('back'); const old = stack.pop(); swap(old, now()); old.el.remove(); }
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
  focus(others[i]); blip('move');
  return true;
}
export function choose() { if (chosen?.isConnected && area().contains(chosen)) { blip('choose'); chosen.classList.add('hit'); const e = chosen; setTimeout(() => e.classList.remove('hit'), 140); chosen.act?.(); } }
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
  if (!now() || stir()) return;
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
  if (!down) now()?.up?.(b);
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
const KEYS = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', Enter: 'a', Escape: 'b', Backspace: 'b', Home: 'home', '+': 'plus', '=': 'plus', '-': 'minus', PageUp: 'plus', PageDown: 'minus', ' ': 'a', 1: '1', 2: '2',
  // TV remotes, media keyboards and presenters
  GoBack: 'b', BrowserBack: 'b', Select: 'a', Accept: 'a', BrowserHome: 'home', LaunchApplication1: 'home', ContextMenu: '2', BrowserSearch: '2', ChannelUp: 'plus', ChannelDown: 'minus', MediaRewind: 'left', MediaFastForward: 'right', MediaTrackPrevious: 'left', MediaTrackNext: 'right' };
window.addEventListener('keydown', e => {
  if (e.ctrlKey || e.altKey || e.metaKey) return;
  if (now()?.type?.(e.key)) { e.preventDefault(); return; }
  if (e.key === 'MediaPlayPause' || e.key === 'MediaPlay' || e.key === 'MediaPause') { e.preventDefault(); if (!e.repeat) now()?.playPause?.(); return; }
  const b = KEYS[e.key];
  if (!b) return;
  e.preventDefault();
  if (b === '1') { if (!e.repeat) setMotion(!motion); } else press(b, e.repeat);
});
window.addEventListener('keyup', e => { const b = KEYS[e.key]; if (b) now()?.up?.(b); });
hub.on('typed', l => { if (now()?.secret) return toast('Not over the phone: type passwords on a keyboard or here'); for (const k of l) if (!now()?.type?.(k) && k === 'Enter') press('a'); });
// Xbox, PlayStation, Switch and the like
let controllers = [];
export const gamepads = () => controllers;
watch((b, down) => hub.ask('gamepad', { b, down }), l => { if (l.length > controllers.length) toast(`${l.at(-1).name} connected`); controllers = l; now()?.remotes?.(); }, () => S.settings.swapAB);
let mouse;
window.addEventListener('mousemove', e => { document.body.classList.add('mouse'); clearTimeout(mouse); mouse = setTimeout(() => document.body.classList.remove('mouse'), 2500); stir(); now()?.aim?.(e.clientX, e.clientY); now()?.stir?.(); });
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
  if (Math.hypot(x - last[0], y - last[1]) > 2) { last = [x, y]; stir(); now()?.stir?.(); }
  if (now()?.aim) { stir(); p.hidden = true; now().aim(x, y); return; }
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
function tick() { $('#clock').textContent = new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', hour12: !S.settings.clock24 }); }
tick(); setInterval(tick, 5000);
