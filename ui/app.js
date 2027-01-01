import { $, S, h, pick, start, go, save, look, toast, shortcut, pads, gamepads, install, update, updateText, focus, move, current, blip, now } from './core.js';
import { fade, used } from './games.mjs';
import arcade, { cabinets } from './apps/arcade.js';
import options, { TONES } from './apps/tile.js';
import library from './apps/library.js';
import { guard, relock } from './lock.js';
import './party.js';
import find from './apps/find.js';
import welcome from './apps/welcome.js';
import help, { news, buttons } from './apps/help.js';
import looks from './apps/look.js';
import backup from './apps/backup.js';
import NEWS from './news.js';
import today, { line } from './apps/today.js';
import links, { linked } from './apps/links.js';
import { begin, hello } from './life.js';
import discord, { refresh } from './apps/discord.js';
import youtube, { card } from './apps/youtube.js';
import games, { steam, tile, play } from './apps/games.js';
import miis, { showMe } from './apps/miis.js';
import freeTv, { services, openSite } from './apps/services.js';
import menu, { sites } from './apps/menu.js';
import power from './apps/power.js';
import remote from './apps/remote.js';
import settings from './apps/settings.js';

/** What's in the hub, in this order. Each is { id, name, open(), find?() }. A new one is a file in apps/ and a word here. */
const APPS = [youtube, today, games, library, arcade, steam, miis, freeTv, ...services, ...linked];
const shown = a => a.extra ? S.settings.extra.includes(a.id) : !S.settings.hidden.includes(a.id);

const says = h('small');
const dark = pick('button.chip', () => { S.settings.dark = !S.settings.dark; look(); save(); hubScreen.show(); });
const recent = h('section.recent'), again = h('section.recent'), tiles = h('div.tiles'), dots = h('div.dots');
let drawn = '', page = 0, all = [], played = [], at = '';
const PER = 12;
/** Counts what gets opened, so that the most used is first. */
const use = a => guard([a.key || a.id, ...(a.id === 'played' ? ['games'] : [])], () => { S.used[a.key || a.id] = used(S.used[a.key || a.id], Date.now()); save(); a.open(); });
/** Everything for the home page: what isn't hidden, your websites, and the games you play. Most used first, or in your own order. */
function collect() {
  const o = S.settings, t = Date.now(), l = [...APPS.filter(shown), ...sites(openSite)].map((a, i) => ({ ...a, key: a.key || a.id, i }));
  const mine = (x, y) => { const p = o.order.indexOf(x.key), q = o.order.indexOf(y.key); return (p < 0 ? 1e3 + x.i : p) - (q < 0 ? 1e3 + y.i : q); };
  const front = x => { const i = o.pins.indexOf(x.key); return i < 0 ? 1e3 : i; }, pinned = l => l.sort((x, y) => front(x) - front(y));
  if (o.layout !== 'tiles') return pinned(l.sort(mine));
  const g = played.filter(x => !(o.gone[x.key] > x.played)).map(x => ({ id: 'played', key: x.key, name: x.name, pic: x.pic, tall: x.kind === 'Dolphin', i: 500, score: fade(x.used, t), open: () => play(x) }));
  // YouTube, Games and the like keep a small head start, so the page isn't empty of them at first
  return pinned(o.sort === 'used' ? [...l, ...g].sort((x, y) => (y.score ?? fade(S.used[y.key], t)) - (x.score ?? fade(S.used[x.key], t)) || mine(x, y)) : [...l.sort(mine), ...g]);
}
const art = a => {
  if (a.id === 'youtube') { const v = S.history[0]; return v && h('img.art', { src: `https://i.ytimg.com/vi/${v.id}/hqdefault.jpg`, alt: '', onerror: e => e.target.remove() }); }
  return a.pic && h(`img.art${a.tall ? '.whole' : ''}`, { src: a.pic, alt: '', onerror: e => e.target.remove() });
};
function draw(force) {
  const o = S.settings; all = collect();
  const big = o.layout !== 'tiles', pages = big ? 1 : Math.max(1, Math.ceil(all.length / PER)); page = Math.min(page, pages - 1);
  const l = big ? all : all.slice(page * PER, page * PER + PER), is = JSON.stringify([big, page, pages, l.map(a => [a.key, o.names[a.key], o.tones[a.key], !!o.lock && o.locked.includes(a.key)]), S.history[0]?.id]);
  if (is === drawn && !force) return;
  drawn = is; tiles.classList.toggle('even', !big);
  tiles.replaceChildren(...l.map(a => { const e = pick(`button.tile.${a.id}`, () => { at = a.key; use(a); }, big ? '' : art(a), h('b', o.names[a.key] || a.name), o.lock && o.locked.includes(a.key) && h('i.lock', { title: 'Locked' }), a.id === 'today' && h('small.now', line())); e.key = a.key; e.app = a; if (o.tones[a.key]) e.style.setProperty('--tone', TONES[o.tones[a.key]][1]); if (!big && e.querySelector('.art')) e.classList.add('pictured'); return e; }));
  tiles.style.setProperty('--rows', big ? Math.max(2, Math.ceil((l.length + (o.hidden.includes('youtube') ? 0 : 3)) / 6)) : 3);
  dots.replaceChildren(...(pages > 1 ? Array.from({ length: pages }, (_, i) => h(i === page ? 'i.on' : 'i')) : []));
  showMe();
  hubScreen.focus = [...tiles.children].find(e => e.key === at) || tiles.firstChild;
}
/** Another page. Comes in from the side it's on, in the same row. */
function turn(by) {
  const pages = Math.ceil(all.length / PER), row = Math.floor([...tiles.children].indexOf(current()) / 4);
  if (page + by < 0 || page + by >= pages) return false;
  page += by; draw(true); tiles.animate([{ translate: `${by * 8}% 0`, opacity: 0 }, { translate: '0 0', opacity: 1 }], { duration: 200, easing: 'ease-out' });
  const k = Math.min(tiles.children.length - 1, Math.max(0, row) * 4 + (by > 0 ? 0 : 3)); focus(tiles.children[k], true); blip('move');
  return true;
}
let looking = false;
const fresh = pick('button.chip', async () => {
  if (update.version || update.busy) return install();
  if (looking) return;
  looking = true; hubScreen.updates();
  const u = await hub.ask('update', 'check');
  looking = false; hubScreen.updates();
  if (u.problem) toast("Couldn't reach GitHub. Try again in a moment"); else if (!u.version) toast("You're up to date");
});
const hubScreen = {
  el: h('div.hub.scroll',
    tiles, dots,
    h('div.chips',
      pick('button.chip', () => go(remote()), 'Remotes ', says), pick('button.chip', () => guard(['settings'], () => go(links())), 'Link apps'),
      dark, pick('button.chip', () => guard(['settings'], () => go(prefs())), 'Settings'), fresh, pick('button.chip', () => go(power()), 'Turn off')),
    recent, again),
  legend: () => [['a', 'Choose'], ['b', 'Options'], ['2', 'Search'], ...(all.length > PER && S.settings.layout === 'tiles' ? [['minus', 'Next page'], ['plus', 'Page before']] : [])],
  pad(b, again) {
    const tile = current()?.parentElement === tiles, paged = S.settings.layout === 'tiles';
    if (tile && paged && (b === 'left' || b === 'right')) { if (!move(b) && !again) turn(b === 'right' ? 1 : -1); return true; }
    if (paged && (b === 'plus' || b === 'minus')) { if (!again) turn(b === 'minus' ? 1 : -1); return true; }
    if (b === 'b' && tile) { if (!again) { at = current().key; const a = current().app; guard(['settings'], () => go(options(a, use))); } return true; }
    if (b === 'home' && page) { page = 0; at = ''; draw(true); focus(tiles.firstChild, true); }
    return b === 'b' || b === 'home';
  },
  life() { const e = tiles.querySelector('.tile.today .now'); if (e) e.textContent = line(); },
  hide() { $('#hi').textContent = ''; },
  remotes() { const r = pads().remotes[0], n = gamepads().length; says.textContent = r ? r.battery >= 0 ? `${r.battery}%` : 'connected' : n ? `${n} connected` : 'none yet'; },
  updates() { fresh.textContent = updateText() || (looking ? 'Checking…' : 'Check for updates'); fresh.classList.toggle('set', !!updateText()); },
  show() {
    relock(); this.remotes(); this.updates(); draw(); this.life(); $('#hi').textContent = hello();
    const big = S.settings.layout !== 'tiles';
    hub.ask('recent-games').then(l => { played = l; if (!big && now() === hubScreen) { const on = current()?.key; draw(); if (on) { const e = [...tiles.children].find(x => x.key === on); if (e) focus(e, true); } } again.replaceChildren(...(big && l.length ? [h('h2', 'Play again'), h('div.grid', l.slice(0, 4).map(tile))] : [])); });
    dark.textContent = S.settings.dark ? 'Light mode' : 'Dark mode';
    const l = S.history.filter(v => v.d && v.t > 15 && v.t < v.d * .95).slice(0, 4);
    recent.replaceChildren(...(l.length ? [h('h2', 'Keep watching'), h('div.grid', l.map(v => card(v)))] : []));
  },
};
const prefs = () => settings({ menu: () => go(menu(APPS, shown)), help: () => go(help(welcome)), backup: () => go(backup()) });
/** Everything the search can lead to, besides games */
const places = () => [
  ...[...APPS, ...sites(openSite)].map(a => ({ name: S.settings.names[a.key || a.id] || a.name, kind: a.group || (a.id === 'site' ? 'Website' : 'App'), open: () => use(a) })), ...cabinets,
  ...[['Settings', prefs], ['Look and sound: colours, background, weather', looks], ['Remotes and controllers', remote], ['Discord: who is online', discord], ['Link apps: Discord, Spotify, mail and more', links], ['Main menu and websites', () => menu(APPS, shown)], ['Backup', backup], ['Help', () => help(welcome)], ['What the buttons do', buttons], ['Turn off, restart, sleep', power]].map(([name, make]) => ({ name, kind: 'Settings', open: () => /^(Settings|Link|Main|Look|Backup|Help$|Discord)/.test(name) ? guard(['settings'], () => go(make())) : go(make()) }))];
shortcut({ 2: () => { if (now().bare) return; if (now() === hubScreen) go(find(places())); else youtube.find(); } });

const first = await start();
begin(); refresh(); if (S.settings.discordShow) hub.ask('discord-show', true);
go(hubScreen);
if (first) go(welcome());
else if (!S.settings.met || S.settings.news < NEWS.length) { S.settings.met = true; go(news()); }
