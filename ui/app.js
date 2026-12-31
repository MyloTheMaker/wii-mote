import { S, h, pick, start, go, save, look, toast, shortcut, pads, install, update, updateText } from './core.js';
import youtube, { card } from './apps/youtube.js';
import games, { steam, tile } from './apps/games.js';
import miis, { showMe } from './apps/miis.js';
import freeTv, { services, openSite } from './apps/services.js';
import menu, { sites } from './apps/menu.js';
import power from './apps/power.js';
import remote from './apps/remote.js';
import settings from './apps/settings.js';

/** What's in the hub, in this order. Each is { id, name, open(), find?() }. A new one is a file in apps/ and a word here. */
const APPS = [youtube, games, steam, miis, freeTv, ...services];
const shown = a => a.extra ? S.settings.extra.includes(a.id) : !S.settings.hidden.includes(a.id);

const says = h('small');
const dark = pick('button.chip', () => { S.settings.dark = !S.settings.dark; look(); save(); hubScreen.show(); });
const recent = h('section.recent'), again = h('section.recent'), tiles = h('div.tiles');
let drawn = '';
/** The tiles: what isn't hidden, then your own websites */
function draw() {
  const o = S.settings, is = JSON.stringify([o.hidden, o.extra, o.sites]);
  if (is === drawn) return;
  drawn = is;
  const l = [...APPS.filter(shown), ...sites(openSite)];
  tiles.replaceChildren(...l.map(a => pick(`button.tile.${a.id}`, () => a.open(), h('b', a.name))));
  showMe();
  tiles.style.setProperty('--rows', Math.max(2, Math.ceil((l.length + (o.hidden.includes('youtube') ? 0 : 3)) / 6)));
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
    tiles,
    h('div.chips',
      pick('button.chip', () => go(remote()), 'Wii Remote ', says),
      dark, pick('button.chip', () => go(settings(() => go(menu(APPS, shown)))), 'Settings'), fresh, pick('button.chip', () => go(power()), 'Turn off')),
    recent, again),
  legend: () => [['a', 'Choose'], ['2', 'Search']],
  pad: b => b === 'b' || b === 'home',
  remotes() { const r = pads().remotes[0]; says.textContent = r ? r.battery >= 0 ? `${r.battery}%` : 'connected' : 'not connected'; },
  updates() { fresh.textContent = updateText() || (looking ? 'Checking…' : 'Check for updates'); fresh.classList.toggle('set', !!updateText()); },
  show() {
    this.remotes(); this.updates(); draw();
    hub.ask('recent-games').then(l => again.replaceChildren(...(l.length ? [h('h2', 'Play again'), h('div.grid', l.map(tile))] : [])));
    dark.textContent = S.settings.dark ? 'Light mode' : 'Dark mode';
    const l = S.history.filter(v => v.d && v.t > 15 && v.t < v.d * .95).slice(0, 4);
    recent.replaceChildren(...(l.length ? [h('h2', 'Keep watching'), h('div.grid', l.map(v => card(v)))] : []));
  },
};
shortcut({ 2: () => APPS.find(a => a.find)?.find() });

await start();
go(hubScreen);
