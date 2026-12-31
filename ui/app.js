import { S, h, pick, start, go, save, look, toast, shortcut, pads, install, update, updateText } from './core.js';
import youtube, { card } from './apps/youtube.js';
import games from './apps/games.js';
import services from './apps/services.js';
import remote from './apps/remote.js';
import settings from './apps/settings.js';

/** What's in the hub, in this order. Each is { id, name, open(), find?() }. A new one is a file in apps/ and a word here. */
const APPS = [youtube, games, ...services];

const says = h('small');
const dark = pick('button.chip', () => { S.settings.dark = !S.settings.dark; look(); save(); hubScreen.show(); });
const recent = h('section.recent');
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
    h('div.tiles', APPS.map(a => pick(`button.tile.${a.id}`, () => a.open(), h('b', a.name)))),
    h('div.chips',
      pick('button.chip', () => go(remote()), 'Wii Remote ', says),
      dark, pick('button.chip', () => go(settings()), 'Settings'), fresh, pick('button.chip', () => hub.ask('quit'), 'Quit')),
    recent),
  legend: () => [['a', 'Choose'], ['2', 'Search']],
  pad: b => b === 'b' || b === 'home',
  remotes() { const r = pads().remotes[0]; says.textContent = r ? r.battery >= 0 ? `${r.battery}%` : 'connected' : 'not connected'; },
  updates() { fresh.textContent = updateText() || (looking ? 'Checking…' : 'Check for updates'); fresh.classList.toggle('set', !!updateText()); },
  show() {
    this.remotes(); this.updates();
    dark.textContent = S.settings.dark ? 'Light mode' : 'Dark mode';
    const l = S.history.filter(v => v.d && v.t > 15 && v.t < v.d * .95).slice(0, 4);
    recent.replaceChildren(...(l.length ? [h('h2', 'Keep watching'), h('div.grid', l.map(v => card(v)))] : []));
  },
};
shortcut({ 2: () => APPS.find(a => a.find)?.find() });

await start();
go(hubScreen);
