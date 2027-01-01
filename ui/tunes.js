import { S, toast } from './core.js';
import { mine } from './life.js';
/** Music from the PC's folders. Goes on while other pages are open. */
const a = new Audio(); let list = [], at = 0, misses = 0; export let songs = () => ({ list, at, on: !a.paused, t: a.currentTime, d: a.duration || 0 });
const watchers = new Set(); export const watchTunes = f => { watchers.add(f); return () => watchers.delete(f); };
const say = () => { const x = list[at]; mine(x ? { app: 'Wii-mote', title: x.name, artist: x.from || '', on: !a.paused } : null, tune); for (const f of watchers) f(); };
function load() { const x = list[at]; if (!x) return; a.src = '/media/' + x.id; a.volume = S.settings.volume / 100; a.play().catch(() => {}); say(); }
export function playAll(l, i = 0) { list = l; at = i; misses = 0; load(); }
export function tune(what) {
  if (!list.length) return;
  if (what === 'pause') a.pause(); else if (what === 'toggle') { if (a.paused) a.play().catch(() => {}); else a.pause(); }
  else if (what === 'next') { at = (at + 1) % list.length; load(); } else if (what === 'previous') { if (a.currentTime > 4) a.currentTime = 0; else { at = (at - 1 + list.length) % list.length; load(); } }
  else if (what === 'stop') { a.pause(); a.removeAttribute('src'); list = []; say(); }
}
export const hop = s => { if (a.duration) a.currentTime = Math.min(a.duration - 1, Math.max(0, a.currentTime + s)); };
export const loud = v => { a.volume = v / 100; };
for (const e of ['play', 'pause', 'timeupdate']) a.addEventListener(e, () => e === 'timeupdate' ? watchers.forEach(f => f()) : say());
a.addEventListener('playing', () => { misses = 0; }); a.addEventListener('ended', () => tune('next'));
a.addEventListener('error', () => { if (!list.length) return; if (++misses >= list.length || misses > 8) { toast('This music can’t be played here'); return tune('stop'); } tune('next'); });
