import { S, h, pick, save, go, back, now, focus, busy, toast, move, choose, current, legend } from '../core.js';
import player from './player.js';

export const ask = async (what, args) => { const r = await hub.ask('yt', { what, args }); if (r.error) throw new Error(r.error); return r; };
export const seen = id => S.history.find(v => v.id === id);
export const mixed = l => { const out = [], have = new Set(); for (let i = 0; i < Math.max(0, ...l.map(x => x.length)); i++) for (const x of l) if (x[i] && !have.has(x[i].id)) { have.add(x[i].id); out.push(x[i]); } return out; };

export function card(v) {
  if (v.kind === 'channel') return pick('button.card.chan', () => go(channel(v.id, v.title)), h('img', { src: v.face, alt: '' }), h('b', v.title), h('small', 'Channel'));
  const img = h('img', { src: `https://i.ytimg.com/vi/${v.id}/hq720.jpg`, alt: '', loading: 'lazy', onerror: () => { if (!img.src.includes('mqdefault')) img.src = `https://i.ytimg.com/vi/${v.id}/mqdefault.jpg`; } });
  const was = seen(v.id), done = was?.d ? Math.min(1, was.t / was.d) : 0;
  return pick('button.card', () => go(player(v)),
    h('div.pic', img, v.live ? h('i.live', 'LIVE') : v.len && h('i', v.len), done > .01 && h('u', { style: `width:${done * 100}%` })),
    h('b', v.title), h('small', [v.channel, v.info].filter(Boolean).join(' · ')));
}

/** Cards that load more when you get near the end. load() gives { items, more, from }. */
function grid() {
  const el = h('div.grid');
  let from, more, loading, run = 0;
  const add = r => { const have = new Set([...el.children].map(c => c.dataset.id)); for (const v of r.items) if (!have.has(v.id)) { const c = card(v); c.dataset.id = v.id; el.append(c); } more = r.more; from = r.from; };
  el.addEventListener('chosen', async e => {
    if (!more || loading || [...el.children].indexOf(e.target) < el.children.length - 8) return;
    const mine = run; loading = true;
    try { const r = await busy(ask('more', { from, token: more })); if (mine === run) add({ ...r, from }); } catch { more = ''; } finally { loading = false; }
  });
  return {
    el,
    async fill(load, empty) {
      const mine = ++run;
      more = ''; el.replaceChildren(...Array.from({ length: 8 }, () => h('div.ghost')));
      let r, bad;
      try { r = await busy(load()); } catch (e) { bad = e; }
      if (mine !== run) return false;
      el.replaceChildren();
      if (bad) el.append(h('div.note', h('p', "Couldn't reach YouTube. Check your internet connection and try again."), h('small', bad.message), pick('button.chip', () => this.fill(load, empty), 'Try again')));
      else if (!r.items.length) el.append(h('div.note', h('p', empty || 'Nothing here.')));
      else add(r);
      return true;
    },
  };
}
const first = el => el.querySelector('.grid [data-f]');

// ---- the start page
const TOPICS = ['Music', 'Gaming', 'Animation', 'Comedy', 'Science', 'Sports', 'News'];
const topic = async t => ({ ...await ask('search', { q: t.toLowerCase(), week: true }), from: 'search' });
/** What goes with the last things you watched, or a bit of everything while there's nothing yet. */
async function forYou() {
  const old = S.history.slice(0, 4), have = new Set(S.history.slice(0, 60).map(v => v.id));
  const l = await Promise.allSettled(old.length ? old.map(v => ask('related', { id: v.id })) : TOPICS.slice(0, 5).map(topic));
  const ok = l.filter(r => r.status === 'fulfilled').map(r => r.value.items);
  if (!ok.length) throw l[0].reason;
  return { items: mixed(ok).filter(v => v.kind === 'video' && !have.has(v.id)).slice(0, 48) };
}
const UNIT = { minute: 1, hour: 60, day: 1440, week: 10080, month: 43200, year: 525600 };
const age = i => { const m = /(\d+)\s+(minute|hour|day|week|month|year)/.exec(i.info || ''); return m ? m[1] * UNIT[m[2]] : i.live ? 0 : 1e9; };
async function following() {
  const l = await Promise.allSettled(S.follows.slice(0, 30).map(c => ask('channel', { id: c.id })));
  const ok = l.filter(r => r.status === 'fulfilled');
  if (l.length && !ok.length) throw l[0].reason;
  return { items: ok.flatMap(r => r.value.items.slice(0, 8)).sort((a, b) => age(a) - age(b)) };
}
function start() {
  const g = grid();
  let tab = '';
  const chips = h('div.chips');
  const show = async (name, load, empty) => {
    tab = name;
    for (const c of chips.children) c.classList.toggle('set', c.textContent === name);
    if (await g.fill(load, empty) && now() === s && current()?.closest('.chips') && first(s.el)) focus(first(s.el));
  };
  const chip = (name, load, empty) => pick('button.chip', () => show(name, load, empty), name);
  chips.append(pick('button.chip.find', () => go(search()), 'Search'),
    chip('For you', forYou), chip('Following', following, 'Channels you follow show up here. Open a channel and choose “Follow”.'), ...TOPICS.map(t => chip(t, () => topic(t))));
  const s = {
    el: h('div.scroll', h('h1', 'YouTube'), chips, g.el),
    legend: () => [['a', 'Choose'], ['b', 'Back'], ['2', 'Search'], ['minus', 'Down'], ['plus', 'Up']],
    // from further down, B goes to the top first
    pad(b, again) { if (b === 'b' && !again && s.el.scrollTop > 300) { focus(chips.querySelector('.set')); s.el.scrollTo({ top: 0, behavior: 'smooth' }); return true; } return false; },
    show() { if (!tab) { s.focus = chips.children[1]; chips.children[1].act(); } },
  };
  return s;
}

// ---- searching
const ROWS = ['1234567890', 'qwertyuiop', "asdfghjkl'", 'zxcvbnm,.-'];
function search() {
  let q = '', wait, run = 0;
  const field = h('div.field'), tips = h('div.tips'), keys = h('div.keys');
  const draw = () => field.replaceChildren(q || h('span', 'Search YouTube'), h('i'));
  const tip = t => pick('button.tip', () => find(t), t);
  const suggest = () => {
    clearTimeout(wait);
    const mine = ++run;
    if (!q.trim()) { tips.replaceChildren(...S.searches.map(tip)); return; }
    wait = setTimeout(async () => { try { const l = await ask('suggest', { q }); if (mine === run) tips.replaceChildren(...l.map(tip)); } catch { /* it works without */ } }, 220);
  };
  const set = t => { q = t.slice(0, 100); draw(); suggest(); };
  const find = t => {
    t = t.trim();
    if (!t) return toast('Type something first');
    S.searches = [t, ...S.searches.filter(x => x !== t)].slice(0, 8); save();
    set(t); go(results(t));
  };
  for (const r of ROWS) for (const c of r) keys.append(pick('button.key', () => set(q + c), c));
  keys.append(pick('button.key.w4', () => set(q + ' '), 'Space'), pick('button.key.w2', () => set(q.slice(0, -1)), 'Delete'), pick('button.key.w4.go', () => find(q), 'Search'));
  draw(); suggest();
  return {
    el: h('div.search.scroll', h('div', field, keys), tips),
    focus: keys.children[10],
    legend: () => [['a', 'Type'], ['b', q ? 'Delete' : 'Back'], ['plus', 'Search'], ['minus', 'Space']],
    pad(b, again) {
      if (b === 'b' && q && !current()?.closest('.tips')) { set(q.slice(0, -1)); legend(); return true; }
      if (b === 'plus' && !again) { find(q); return true; }
      if (b === 'minus' && !again) { set(q + ' '); return true; }
      if (b === 'a') setTimeout(legend);
      return b === 'plus' || b === 'minus';
    },
    type(k) {
      if (k === 'Backspace' && q) set(q.slice(0, -1));
      else if (k === 'Enter' && q && !current()?.closest('.tips')) find(q);
      else if (k.length === 1 && (k !== ' ' || q)) set(q + k);
      else return false;
      legend(); return true;
    },
  };
}
function results(q) {
  const g = grid();
  return {
    el: h('div.scroll', h('h1', q), g.el),
    async show() { if (this.done) return; this.done = true; if (await g.fill(async () => ({ ...await ask('search', { q }), from: 'search' }), `Nothing found for “${q}”.`) && now() === this) focus(first(this.el) || this.el.querySelector('[data-f]'), true); },
  };
}

// ---- one channel
export const follows = id => S.follows.some(c => c.id === id);
export function follow(c) {
  if (follows(c.id)) S.follows = S.follows.filter(x => x.id !== c.id); else S.follows = [{ id: c.id, title: c.title, face: c.face }, ...S.follows];
  save(); toast(follows(c.id) ? `Following ${c.title}` : `No longer following ${c.title}`);
}
export function channel(id, title) {
  const g = grid(), face = h('img', { alt: '' }), name = h('h1', title);
  let me = { id, title, face: '' };
  const said = () => { b.textContent = follows(id) ? 'Following' : 'Follow'; b.classList.toggle('set', follows(id)); };
  const b = pick('button.chip', () => { follow(me); said(); });
  said(); face.hidden = true;
  return {
    el: h('div.scroll', h('div.about', face, name, b), g.el),
    async show() {
      if (this.done) return; this.done = true;
      const ok = await g.fill(async () => {
        const r = await ask('channel', { id });
        me = { id, title: r.title || title, face: r.face }; name.textContent = me.title;
        if (r.face) { face.src = r.face; face.hidden = false; }
        return { ...r, from: 'browse' };
      }, 'No videos on this channel.');
      if (ok && now() === this && first(this.el)) focus(first(this.el), true);
    },
  };
}

export default { id: 'youtube', name: 'YouTube', open: () => go(start()), find: () => { if (!now().bare) go(search()); } };
