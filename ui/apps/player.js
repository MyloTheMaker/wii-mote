import { S, h, pick, save, go, back, now, focus, move, toast, legend, busy, sleepIn, sleepLeft } from '../core.js';
import { ask, card, channel, seen, signIn } from './youtube.js';
import { life, control } from '../life.js';
import { LOOK, CAPTIONS } from '../probe.mjs';

const time = s => { s = Math.max(0, Math.floor(s || 0)); const p = n => String(n).padStart(2, '0'), H = Math.floor(s / 3600); return (H ? H + ':' + p(Math.floor(s / 60) % 60) : Math.floor(s / 60)) + ':' + p(s % 60); };

const STATES = { 0: 'ended', 1: 'playing', 2: 'paused', 3: 'loading' };
/** YouTube's own embedded player. on: { ready, state(name), error(code) } */
let api;
const loadApi = () => api ||= new Promise((ok, no) => {
  window.onYouTubeIframeAPIReady = ok;
  document.head.append(h('script', { src: 'https://www.youtube.com/iframe_api', onerror: () => { api = null; no(new Error('offline')); } }));
});
async function embedded(box, id, at, on) {
  await loadApi();
  const spot = h('div'); box.append(spot);
  let p, ok = false;
  await new Promise(r => {
    p = new YT.Player(spot, {
      videoId: id, width: '100%', height: '100%',
      playerVars: { autoplay: 1, controls: 0, disablekb: 1, fs: 0, rel: 0, playsinline: 1, iv_load_policy: 3, start: Math.floor(at), origin: location.origin },
      events: { onReady: () => { ok = true; r(); }, onError: e => { on.error(e.data); r(); }, onStateChange: e => on.state(STATES[e.data] || '') },
    });
    setTimeout(r, 15000);
  });
  const c = (f, ...a) => ok && p[f] ? p[f](...a) : undefined;
  return {
    get ok() { return ok; },
    async look() { return { t: c('getCurrentTime') || 0, d: c('getDuration') || 0, s: c('getPlayerState'), ...await hub.ask('player', 'look') }; },
    play: () => c('playVideo'), pause: () => c('pauseVideo'), seek: t => c('seekTo', t, true), mute: () => c('mute'), volume: v => { c('unMute'); c('setVolume', v); }, speed: v => c('setPlaybackRate', v),
    captions: () => hub.ask('player', 'captions'), press: q => hub.ask('click', q), end: () => { try { p.destroy(); } catch { /* it never got that far */ } },
  };
}
/** Some videos may only be watched on youtube.com. For those, the page itself, with nothing but its player showing. */
async function wholePage(box, id, at, on) {
  const w = h('webview', { src: `https://www.youtube.com/watch?v=${id}&t=${Math.floor(at)}s` });
  const js = async s => { try { return await w.executeJavaScript(`(() => { const p = document.getElementById('movie_player'); if (!p) return null; ${s} })()`); } catch { return null; } };
  w.addEventListener('dom-ready', () => w.insertCSS('html,body{overflow:hidden!important;background:#000!important}#movie_player{position:fixed!important;inset:0!important;width:100vw!important;height:100vh!important;z-index:2147483000!important;background:#000!important}#movie_player video{width:100%!important;height:100%!important;left:0!important;top:0!important;object-fit:contain!important}#movie_player .ytp-chrome-bottom,#movie_player .ytp-chrome-top,#movie_player .ytp-gradient-bottom,#movie_player .ytp-gradient-top{display:none!important}'));
  box.append(w);
  let was;
  return {
    ok: true,
    async look() {
      let r = null;
      try { r = await w.executeJavaScript(LOOK); } catch { /* still loading */ }
      if (!r) return null;
      if (r.no) { on.error(-1, r.no); return null; }
      if (r.s !== was) { was = r.s; on.state(STATES[r.s] || ''); }
      return r;
    },
    play: () => js('p.playVideo()'), pause: () => js('p.pauseVideo()'), seek: t => js(`p.seekTo(${+t}, true)`), mute: () => js('p.mute()'), volume: v => js(`p.unMute(); p.setVolume(${+v})`), speed: v => js(`p.setPlaybackRate(${+v})`),
    captions: () => w.executeJavaScript(CAPTIONS),
    press({ x, y }) { for (const type of ['mouseMove', 'mouseDown', 'mouseUp']) w.sendInputEvent({ type, x: Math.round(x), y: Math.round(y), button: 'left', clickCount: 1 }); },
    end() { w.remove(); },
  };
}

const NAPS = [0, 15, 30, 60, 90];
let nap = 0;
const SPEEDS = [1, 1.25, 1.5, 2, .75];
export default function player(video) {
  if (life.media?.on) control('pause'); // the music makes way
  let v = video, p = null, run = 0, state = '', t = 0, d = 0, ad = false, skip = null, open = false, gone = false, timer, poll, soon, jump = 0, jumpTimer, speed = 1, list = [], saved = 0,
    wanted = true, fresh = 0, stuck = 0, nudges = 0, reloaded = false, looking = false, parts = [];
  const box = h('div.video'), title = h('h1'), who = h('p'), bar = h('i'), clock = h('span'), upnext = h('div.next'), note = h('div.big-note'), msg = h('div.note.over');
  const el = h('div.player', box, h('div.shield'), note, msg);
  const b = {
    play: pick('button.chip', () => toggle(), 'Pause'),
    again: pick('button.chip', () => { seek(0); }, 'From the start'),
    captions: pick('button.chip', async () => { await p?.captions(); setTimeout(look, 300); }, 'Captions'),
    speed: pick('button.chip', () => { speed = SPEEDS[(SPEEDS.indexOf(speed) + 1) % SPEEDS.length]; p?.speed(speed); b.speed.textContent = `Speed ${speed}×`; }, 'Speed 1×'),
    later: pick('button.chip', () => { const { kind, id, title, channel, channelId, len, info } = v, has = S.later.some(x => x.id === id); S.later = has ? S.later.filter(x => x.id !== id) : [{ kind, id, title, channel, channelId, len, info }, ...S.later].slice(0, 200); save(); flash(has ? 'Not saved any more' : 'Saved'); draw(); }, 'Save'),
    sleep: pick('button.chip', () => { nap = NAPS[(NAPS.indexOf(nap) + 1) % NAPS.length]; sleepIn(nap); draw(); }, 'Sleep timer'),
    channel: pick('button.chip', () => { if (v.channelId) go(channel(v.channelId, v.channel)); }, 'Channel'),
  };
  const hud = h('div.hud', h('div.what', title, who), h('div.line', h('div.track', bar), clock), h('div.chips', Object.values(b)), upnext);
  const jumpAd = pick('button.chip.skip', () => skipAd(), 'Skip ad', h('kbd', 'A'));
  const adNote = h('div.ad-note');
  jumpAd.hidden = adNote.hidden = true;
  const later = h('div.later'); later.hidden = true;
  el.append(hud, adNote, jumpAd, later);

  /** A press on YouTube's own button has to get past our cover. */
  const shieldOff = async f => { const e = el.querySelector('.shield'); e.hidden = true; await new Promise(r => requestAnimationFrame(() => setTimeout(r, 30))); await f(); setTimeout(() => { e.hidden = false; window.focus(); }, 250); };
  const flash = s => { note.textContent = s; note.classList.remove('on'); void note.offsetWidth; note.classList.add('on'); };
  const wake = () => { el.classList.add('awake'); clearTimeout(timer); timer = setTimeout(() => { if (state === 'playing' && !gone) { open = false; el.classList.remove('awake', 'open'); if (now() === s) legend(); } }, open ? 9000 : 3500); };
  const draw = () => {
    title.textContent = v.title; who.textContent = [v.channel, v.info].filter(Boolean).join(' · ');
    bar.style.width = d ? Math.min(100, (jump ? jump : t) / d * 100) + '%' : '0';
    clock.textContent = v.live ? 'LIVE' : `${time(jump || t)} / ${time(d)}`;
    b.play.textContent = state === 'paused' || state === 'ended' ? 'Play' : 'Pause';
    const left = sleepLeft(); if (!left) nap = 0;
    b.sleep.textContent = left ? `Sleep in ${left} min` : 'Sleep timer'; b.sleep.classList.toggle('set', !!left);
    const kept = S.later.some(x => x.id === v.id); b.later.textContent = kept ? 'Saved' : 'Save'; b.later.classList.toggle('set', kept);
    b.channel.hidden = !v.channelId; b.channel.textContent = v.channel || 'Channel';
    jumpAd.hidden = !skip; adNote.hidden = !ad; el.classList.toggle('ad', ad);
  };
  const remember = () => {
    if (!d || ad || v.live) return;
    const end = t > d * .95 || state === 'ended';
    S.history = [{ kind: 'video', id: v.id, title: v.title, channel: v.channel, channelId: v.channelId, len: v.len || time(d), t: end ? d : t, d }, ...S.history.filter(x => x.id !== v.id)].slice(0, 200);
    save();
  };
  const look = async () => {
    if (!el.isConnected) { clearInterval(poll); return; }
    if (looking) return;
    looking = true;
    let r; const mine = run;
    try { r = p && await p.look(); } finally { looking = false; }
    if (!r || mine !== run) return;
    const was = ad;
    ad = !!r.ad; skip = r.skip || null;
    if (ad) {
      adNote.textContent = r.left > 0 ? `Ad, ${time(Math.ceil(r.left))} left` : 'Ad';
      if (S.settings.quickads) { if (!was) p.mute(); if (skip && !skipping) skipAd(); }
      if (r.s === 2 && wanted) p.play(); // a paused ad would hold up everything
    } else {
      if (was) { fresh = Date.now(); stuck = nudges = 0; if (speed !== 1) p.speed(speed); p.volume(S.settings.volume); }
      t = r.t; if (r.d) d = r.d;
      if (r.s in STATES && (r.s !== 0 || d)) state = STATES[r.s];
      rescue(r);
      const part = S.settings.sponsors && state === 'playing' && !jump && parts.find(x => !x.done && t >= x[0] - .2 && t < x[1] - 1);
      if (part) { part.done = true; flash('Skipped a sponsor'); t = Math.min(part[1], d ? d - 1 : part[1]); p.seek(t); }
    }
    b.captions.classList.toggle('set', !!r.captions);
    if (state === 'playing' && !ad && Date.now() - saved > 5000) { saved = Date.now(); remember(); }
    if (state === 'ended' && !ad && later.hidden && !over) ended(r);
    draw();
  };
  /** After an ad, and at the start, YouTube sometimes leaves the video standing. Set it going again, and start over where it was if that doesn't help. */
  const rescue = r => {
    if (!wanted || r.s === 1 || r.s === 0 || Date.now() - fresh > 30000 || now() !== s) { stuck = 0; return; }
    stuck ||= Date.now();
    const long = Date.now() - stuck;
    if (r.s !== 3 && long > 2000 * (nudges + 1) && nudges < 3) { nudges++; p.play(); }
    if (long > 14000 && !reloaded) { reloaded = true; load(v, t || undefined, true); }
  };
  /** "Ended" is also what YouTube says when an ad is over. It only counts at the end of the video itself. */
  let over = false;
  const ended = r => {
    if (r.s !== 0 && r.s !== undefined) return;
    if (d && r.t < d - 3 && !v.live) { if (wanted && nudges < 3) { nudges++; p.play(); } return; }
    over = true; finished();
  };
  let skipping = false;
  const skipAd = async () => {
    if (skipping) return;
    skipping = true;
    try { for (let i = 0; i < 3 && skip && p; i++) { const at = skip; await shieldOff(() => p?.press(at)); await new Promise(r => setTimeout(r, 600)); await look(); } } finally { skipping = false; }
  };
  const toggle = () => {
    if (!p) return;
    if (ad) { flash('The ad has to finish first'); return; }
    if (state === 'playing' || state === 'loading') { wanted = false; p.pause(); flash('Paused'); }
    else { wanted = true; if (state === 'ended') { over = false; p.seek(0); } p.play(); flash('Playing'); }
    wake();
  };
  const seek = to => { if (!p || !d || ad || v.live) return; over = false; t = Math.max(0, Math.min(d - 1, to)); p.seek(t); if (state === 'ended') { wanted = true; p.play(); } draw(); wake(); };
  let hops = 0;
  /** Presses add up before it jumps, and holding goes faster. */
  const hop = (way, again) => {
    if (!d || ad || v.live) return;
    hops = again ? hops + 1 : 0;
    jump = Math.max(.01, Math.min(d - 1, (jump || t) + way * (hops > 25 ? 60 : hops > 8 ? 30 : 10)));
    flash(time(jump)); draw(); wake();
    clearTimeout(jumpTimer); jumpTimer = setTimeout(() => { const to = jump; jump = 0; seek(to); }, 450);
  };
  const volume = by => { const o = S.settings; o.volume = Math.max(0, Math.min(100, o.volume + by)); p?.volume(o.volume); flash(`Volume ${o.volume}`); save(); };
  const cancel = () => { clearInterval(soon); soon = null; later.hidden = true; };

  const finished = () => {
    remember();
    const n = list.find(x => !seen(x.id)) || list[0];
    if (!n || now() !== s) { el.classList.add('awake'); return; }
    if (!S.settings.autoplay) { show(); return; }
    let left = 8;
    const say = () => later.replaceChildren(h('small', `Next in ${left}`), h('b', n.title), h('span', h('kbd', 'A'), 'Play now', h('kbd', 'B'), 'Stay here'));
    say(); later.hidden = false; later.n = n;
    clearInterval(soon);
    soon = setInterval(() => { if (--left < 1) { cancel(); load(n); } else say(); }, 1000);
  };
  const problem = (text, retry, why = '') => { msg.replaceChildren(h('p', text), h('div.chips', retry && pick('button.chip', () => load(v), 'Try again'), /sign in/i.test(why) && pick('button.chip', async () => { if (await signIn()) load(v); }, 'Sign in'), retry && pick('button.chip', async () => { const e = await hub.ask('service', { id: 'youtube', video: v.id }); if (e) toast(e); }, 'Watch on youtube.com'), pick('button.chip', () => leave(), 'Back'))); msg.classList.add('on'); if (now() === s) focus(msg.querySelector('[data-f]'), true); };

  async function load(next, from, again) {
    const mine = ++run;
    clearInterval(poll); cancel(); p?.end(); p = null; box.replaceChildren(); msg.classList.remove('on'); clearTimeout(jumpTimer);
    v = next; list = []; state = 'loading'; t = d = jump = 0; ad = false; skip = null; open = false; if (!again) { speed = 1; reloaded = false; } wanted = true; over = false; fresh = Date.now(); stuck = nudges = 0; el.classList.remove('open');
    tellDiscord(); b.speed.textContent = `Speed ${speed}×`; upnext.replaceChildren(); draw(); wake(); if (now() === s) legend();
    const was = seen(v.id), at = from ?? (was && was.d && was.t > 15 && was.t < was.d * .95 ? was.t : 0);
    ask('related', { id: v.id }).then(r => {
      if (mine !== run) return;
      if (r.about) { v = { ...v, title: v.title || r.about.title, channel: v.channel || r.about.channel, channelId: v.channelId || r.about.channelId }; }
      list = r.items.filter(x => x.kind === 'video');
      upnext.replaceChildren(...list.slice(0, 4).map(x => { const c = card(x); c.act = () => load(x); return c; }));
      draw();
    }).catch(() => {});
    parts = [];
    if (S.settings.sponsors) ask('sponsors', { id: v.id }).then(l => { if (mine === run && Array.isArray(l)) parts = l; }).catch(() => {});
    let whole = false;
    const on = {
      state(n) {
        if (mine !== run || !n || ad) return; // while an ad runs, this is about the ad
        const old = state;
        state = n;
        if (n === 'playing' && old !== 'playing') { over = false; cancel(); wake(); }
        if (n === 'paused') { el.classList.add('awake'); }
        if (n === 'ended') setTimeout(look, 300); // it decides whether that was an ad or the video
        draw();
      },
      error(code, why) {
        if (mine !== run || msg.classList.contains('on')) return;
        console.info('player error', code, why || '');
        if (t > 1 && !reloaded) { reloaded = true; load(v, t, true); return; } // it had been playing
        if (code === 100) problem('This video is gone or private.', false);
        else if (whole) { clearInterval(poll); problem(why ? `YouTube won't play this: ${why.replace(/[.\s]*$/, '.')}` : "YouTube wouldn't play this video.", true, why); }
        else { whole = true; p?.end(); p = null; box.replaceChildren(); begin(wholePage); }
      },
    };
    const begin = async how => {
      try {
        const q = await busy(how(box, v.id, at, on));
        if (mine !== run || gone) { q.end(); return; }
        if (how === embedded && whole) return; // it gave up while starting
        if (!q.ok) { on.error(0); q.end(); return; }
        p = q;
        for (const wait of how === embedded ? [0] : [2500, 6000]) setTimeout(() => { if (p === q) { q.volume(S.settings.volume); if (speed !== 1) q.speed(speed); } }, wait);
        clearInterval(poll); poll = setInterval(look, 300);
      } catch { if (mine === run) problem("Couldn't reach YouTube. Check your internet connection.", true); }
    };
    begin(embedded);
  }
  const show = () => { open = true; el.classList.add('open', 'awake'); focus(b.play, true); wake(); legend(); };

  const s = {
    el, bare: true, stir: () => wake(),
    scope: () => msg.classList.contains('on') ? msg : hud,
    legend: () => open ? [['a', 'Choose'], ['b', 'Close']] : [['a', 'Play / pause'], ['dpad', 'Skip, more'], ['plus', 'Louder'], ['minus', 'Quieter'], ['b', 'Back']],
    show() { if (gone) return; if (!run) load(v); else { tellDiscord(); el.classList.add('awake'); draw(); } },
    awake: () => state === 'playing' || state === 'loading', playPause: () => toggle(),
    doze() { wanted = false; p?.pause(); cancel(); remember(); el.classList.add('awake'); },
    hide() { hub.ask('doing', null); if (s.left) return; wanted = false; p?.pause(); cancel(); remember(); },
    pad(k, again) {
      if (k === 'plus' || k === 'minus') { volume(k === 'plus' ? 5 : -5); return true; }
      if (msg.classList.contains('on')) { if (k === 'b') { leave(); return true; } return false; }
      if (!later.hidden) { if (k === 'a') { const n = later.n; cancel(); load(n); return true; } if (k === 'b') { cancel(); el.classList.add('awake'); return true; } cancel(); }
      if (k === 'home') { leave(true); return false; }
      if (ad && !['b', 'home'].includes(k)) { if (k === 'a' && !again) { if (skip) skipAd(); else toggle(); } return true; }
      if (open) { wake(); if (k === 'b') { open = false; el.classList.remove('open'); legend(); wake(); return true; } return false; }
      if (k === 'left' || k === 'right') hop(k === 'right' ? 1 : -1, again);
      else if (k === 'up' || k === 'down') show();
      else if (again) return true;
      else if (k === 'a') toggle();
      else if (k === 'b') leave();
      else return k === '2';
      return true;
    },
  };
  function tellDiscord() { hub.ask('doing', { details: 'Watching YouTube', state: S.settings.titles ? v.title : '' }); }
  function leave(home) { remember(); gone = true; s.left = true; run++; clearInterval(poll); clearTimeout(timer); clearTimeout(jumpTimer); cancel(); p?.end(); p = null; if (!home) back(); }
  el.querySelector('.shield').addEventListener('click', () => { if (skip) skipAd(); else if (ad) return; else if (open) toggle(); else show(); });
  return s;
}
