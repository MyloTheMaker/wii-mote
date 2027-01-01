import { S, h, pick, go, back, save, toast, focus, now, legend, current, busy } from '../core.js';
import { life, control } from '../life.js';
import { playAll, tune, songs, watchTunes, hop, loud } from '../tunes.js';
const time = s => { s = Math.max(0, Math.floor(s || 0)); const m = Math.floor(s / 60); return m >= 60 ? `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}` : `${m}:${String(s % 60).padStart(2, '0')}`; };
const small = x => { const i = h('img', { alt: '', loading: 'lazy', onerror: () => i.remove() }); i.src = `/media/${x.id}/small`; return i; };
const shuffle = l => { l = [...l]; for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; };

// ---- a film
function film(l, i) {
  let x = l[i], open = false, timer, kept = 0, left = false, speed = 1, words = 0; const v = h('video', { autoplay: true }), title = h('h1'), bar = h('i'), clock = h('span'), note = h('div.big-note'), msg = h('div.note.over');
  const SPEEDS = [1, 1.25, 1.5, 2, .75], flash = t => { note.textContent = t; note.classList.remove('on'); void note.offsetWidth; note.classList.add('on'); };
  const b = {
    play: pick('button.chip', () => toggle(), 'Pause'), start: pick('button.chip', () => { v.currentTime = 0; }, 'From the start'),
    words: pick('button.chip', () => { words = (words + 1) % (x.subs.length + 1); subs(); }, 'Subtitles'), speed: pick('button.chip', () => { speed = SPEEDS[(SPEEDS.indexOf(speed) + 1) % 5]; v.playbackRate = speed; draw(); }, 'Speed'), next: pick('button.chip', () => step(1), 'Next'),
  };
  const hud = h('div.hud', h('div.what', title), h('div.line', h('div.track', bar), clock), h('div.chips', Object.values(b))), el = h('div.player.own', v, note, msg, hud);
  const draw = () => { const d = v.duration || 0; title.textContent = x.name; bar.style.width = d ? v.currentTime / d * 100 + '%' : '0'; clock.textContent = `${time(v.currentTime)} / ${time(d)}`; b.play.textContent = v.paused ? 'Play' : 'Pause'; b.speed.textContent = `Speed ${speed}×`; b.words.hidden = !x.subs.length; b.words.textContent = words ? `Subtitles: ${x.subs[words - 1].name}` : 'Subtitles off'; b.next.hidden = !l[i + 1]; };
  const wake = () => { el.classList.add('awake'); clearTimeout(timer); timer = setTimeout(() => { if (!v.paused) { open = false; el.classList.remove('awake', 'open'); if (now() === s) legend(); } }, open ? 9000 : 3500); };
  const subs = () => { v.replaceChildren(...(words ? [h('track', { kind: 'subtitles', default: true, src: `/media/${x.subs[words - 1].id}/words` })] : [])); if (v.textTracks[0]) v.textTracks[0].mode = 'showing'; draw(); };
  const remember = () => { if (v.duration) { x.t = v.currentTime; x.d = v.duration; hub.ask('library-seen', { id: x.id, t: v.ended ? v.duration : v.currentTime, d: v.duration }); } };
  const load = () => { msg.classList.remove('on'); const from = x.d && x.t > 15 && x.t < x.d * .95 ? x.t : 0; v.src = '/media/' + x.id; v.volume = S.settings.volume / 100; v.playbackRate = speed; words = x.subs.length ? 1 : 0; subs(); if (from) { v.currentTime = from; flash(`From ${time(from)}`); } hub.ask('doing', { details: 'Watching a video', state: S.settings.titles ? x.name : '' }); wake(); };
  const step = by => { if (!l[i + by]) return; remember(); i += by; x = l[i]; load(); }, toggle = () => { if (v.paused) v.play().catch(() => {}); else v.pause(); wake(); draw(); };
  const seek = (by, again) => { v.currentTime = Math.max(0, Math.min((v.duration || 1) - 1, v.currentTime + by * (again ? 30 : 10))); flash(`${by > 0 ? '+' : '−'}${again ? 30 : 10}`); wake(); draw(); };
  v.addEventListener('timeupdate', () => { draw(); if (Date.now() - kept > 1e4) { kept = Date.now(); remember(); } }); v.addEventListener('pause', () => { draw(); el.classList.add('awake'); }); v.addEventListener('play', () => { draw(); wake(); });
  v.addEventListener('ended', () => { remember(); if (S.settings.autoplay && l[i + 1]) step(1); else if (now() === s) back(); });
  v.addEventListener('error', () => { if (left) return; msg.replaceChildren(h('h1', 'Can’t play this one'), h('p', 'MP4, WebM and most MKV files work. AVI and WMV need another player.')); msg.classList.add('on'); });
  const s = { el, bare: true, stir: wake, scope: () => hud, legend: () => [['a', 'Play / pause'], ['b', 'Back']], awake: () => !v.paused, playPause: toggle, doze() { v.pause(); remember(); },
    show() { if (life.media?.on) control('pause'); load(); }, hide() { left = true; remember(); v.pause(); v.removeAttribute('src'); v.load(); clearTimeout(timer); hub.ask('doing', null); },
    pad(k, again) {
      if (k === 'plus' || k === 'minus') { S.settings.volume = Math.max(0, Math.min(100, S.settings.volume + (k === 'plus' ? 5 : -5))); v.volume = S.settings.volume / 100; flash(`Volume ${S.settings.volume}`); save(); return true; }
      if (k === 'home' || (k === 'b' && !open)) return false; if (msg.classList.contains('on')) return true;
      if (open) { wake(); if (k === 'b') { open = false; el.classList.remove('open'); return true; } return false; }
      if (k === 'left' || k === 'right') seek(k === 'right' ? 1 : -1, again); else if (again) return true; else if (k === 'up' || k === 'down') { open = true; el.classList.add('open'); focus(b.play, true); wake(); draw(); } else if (k === 'a') toggle(); return true;
    } };
  return s;
}
// ---- photos
function photos(l, i, run) {
  const el = h('div.player.photos'), name = h('div.hud', h('h1')); let timer, show = run, hide;
  const draw = () => { const p = h('img', { src: '/media/' + l[i].id, alt: l[i].name }), old = [...el.querySelectorAll('img')]; el.prepend(p); p.onload = p.onerror = () => { p.classList.add('on'); old.forEach(e => { e.classList.remove('on'); setTimeout(() => e.remove(), 700); }); }; name.firstChild.textContent = `${l[i].name}   ${i + 1} / ${l.length}`; clearTimeout(timer); if (show) timer = setTimeout(() => turn(1, true), 7000); };
  const wake = () => { el.classList.add('awake'); clearTimeout(hide); hide = setTimeout(() => el.classList.remove('awake'), 2500); }, turn = (by, quiet) => { i = (i + by + l.length) % l.length; draw(); if (!quiet) wake(); };
  el.append(name);
  return { el, bare: true, stir: wake, awake: () => show, legend: () => [['dpad', 'Turn'], ['a', 'Slideshow'], ['b', 'Back']], show() { draw(); wake(); }, hide() { clearTimeout(timer); clearTimeout(hide); }, playPause() { this.pad('a'); },
    pad(k, again) { if (k === 'b' || k === 'home') return false; if (['left', 'up', 'plus'].includes(k)) turn(-1); else if (['right', 'down', 'minus'].includes(k)) turn(1); else if (k === 'a' && !again) { show = !show; toast(show ? 'Slideshow' : 'Slideshow off'); draw(); } return true; } };
}
// ---- music
function music() {
  const title = h('h1'), from = h('p.big'), bar = h('i'), clock = h('span'), play = pick('button.chip', () => tune('toggle'), 'Pause'), next = h('div.rows'); let off, was = '';
  const s = { el: h('div.panel.scroll.tunes', title, from, h('div.line', h('div.track', bar), clock), h('div.chips', play, pick('button.chip', () => tune('previous'), 'Previous'), pick('button.chip', () => tune('next'), 'Next'), pick('button.chip', () => { tune('stop'); back(); }, 'Stop')), h('h2', 'Next'), next),
    legend: () => [['a', 'Choose'], ['b', 'Back, music goes on'], ['plus', 'Louder'], ['minus', 'Quieter']], playPause: () => tune('toggle'),
    draw() { const x = songs(), y = x.list[x.at]; if (!y) return; title.textContent = y.name; from.textContent = y.from; bar.style.width = x.d ? x.t / x.d * 100 + '%' : '0'; clock.textContent = `${time(x.t)} / ${time(x.d)}`; play.textContent = x.on ? 'Pause' : 'Play'; if (was !== y.id) { was = y.id; next.replaceChildren(...x.list.slice(x.at + 1, x.at + 4).map(n => h('div.row.still', h('span', n.name)))); } },
    pad(k) { if (k !== 'plus' && k !== 'minus') return false; S.settings.volume = Math.max(0, Math.min(100, S.settings.volume + (k === 'plus' ? 5 : -5))); loud(S.settings.volume); save(); toast(`Volume ${S.settings.volume}`); return true; },
    show() { off ||= watchTunes(() => s.draw()); s.draw(); }, hide() { off?.(); off = null; } };
  return s;
}
// ---- folders
function folder(x) {
  const el = h('div.scroll.files', h('h1', x.name), h('p.quiet', 'One moment…')); let first = true;
  const s = { el, legend: () => [['a', 'Open'], ['b', 'Back'], ['minus', 'Down'], ['plus', 'Up']], async show() {
    if (!first) { if (s.at) s.at(); return; } first = false; const r = await busy(hub.ask('library', x.id)), of = k => r.items.filter(y => y.kind === k), dirs = of('folder'), v = of('video'), m = of('music').map(y => ({ ...y, from: r.name })), p = of('photo');
    const cards = v.map((y, i) => { const u = h('u'), e = pick('button.card', () => go(film(v, i)), h('div.pic', h('span', y.name), small(y), u), h('b', y.name)); e.bar = () => { u.style.width = y.d && y.t > 15 && y.t < y.d * .95 ? y.t / y.d * 100 + '%' : '0'; }; e.bar(); return e; }); s.at = () => cards.forEach(c => c.bar());
    const start = (l, i) => { if (life.media?.on) control('pause'); playAll(l, i); go(music()); };
    el.replaceChildren(h('h1', x.name), ...(r.items.length ? [] : [h('p.big', r.gone ? 'This folder isn’t there right now.' : 'No videos, music or photos in here.')]),
      dirs.length ? h('div.shelf', dirs.map(d => pick('button.tile.small.folder', () => go(folder(d)), h('b', d.name)))) : '',
      ...(v.length ? [h('h2', 'Videos'), h('div.grid', cards)] : []),
      ...(m.length ? [h('h2', 'Music'), h('div.chips', pick('button.chip', () => start(m, 0), 'Play all'), pick('button.chip', () => start(shuffle(m), 0), 'Shuffle')), h('div.rows', m.slice(0, 400).map((y, i) => pick('button.row', () => start(m, i), h('span', y.name))))] : []),
      ...(p.length ? [h('h2', 'Photos'), h('div.chips', pick('button.chip', () => go(photos(p, 0, true)), 'Slideshow'), pick('button.chip', () => go(photos(shuffle(p), 0, true)), 'Shuffle')), h('div.grid.six', p.slice(0, 600).map((y, i) => pick('button.card', () => go(photos(p, i, false)), h('div.pic', small(y)))))] : []));
    if (now() === s && !current()?.isConnected) focus(el.querySelector('[data-f]'), true);
  } };
  return s;
}
function library() {
  const box = h('div');
  const draw = r => {
    const l = r.items;
    box.replaceChildren(...(l.length ? [h('div.shelf', l.map(d => pick('button.tile.small.folder', () => go(folder(d)), h('b', d.name))))] : [h('p.big', 'Play the videos, music and photos on this PC. Wii-mote only looks in the folders you choose, and only reads them.')]),
      h('div.chips', songs().list.length ? pick('button.chip', () => go(music()), 'Now playing') : '', l.length ? '' : pick('button.chip', async () => draw(await hub.ask('library-add', 'usual')), 'My Videos, Music and Pictures'), pick('button.chip', async () => { const x = await hub.ask('library-add'); if (x) draw(x); }, 'Choose a folder'), l.length ? pick('button.chip', () => go(drop(l)), 'Take one off') : ''));
    if (now() === s && !current()?.isConnected) focus(box.querySelector('[data-f]'), true);
  };
  const drop = l => ({ el: h('div.panel.scroll', h('h1', 'Take a folder off'), h('p.big', 'Nothing gets deleted. It just isn’t shown here any more.'), h('div.rows', l.map(d => pick('button.row', async () => { await hub.ask('library-drop', d.id); back(); }, h('span', d.name, h('small', d.where)))))) });
  const s = { el: h('div.scroll.files', h('h1', 'My files'), box), async show() { draw(await hub.ask('library', '')); } };
  return s;
}
export default { id: 'library', name: 'My files', open: () => go(library()) };
