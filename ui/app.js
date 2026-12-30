import { S, h, pick, start, go, back, now, depth, home, toast, shortcut, pads, legend } from './core.js';
import youtube, { card } from './apps/youtube.js';
import remote from './apps/remote.js';
import settings from './apps/settings.js';

/** The streaming apps, in this order. Each is { id, name, open(), find?() }. A new one is a file in apps/ and a word here. */
const APPS = [youtube];

const says = h('small');
const recent = h('section.recent');
const hubScreen = {
  el: h('div.hub.scroll',
    h('div.tiles',
      h('div.apps', APPS.map(a => pick(`button.tile.${a.id}`, () => a.open(), h('b', a.name)))),
      h('div.side',
        pick('button.tile', () => go(remote()), h('b', 'Wii Remote'), says),
        pick('button.tile', () => go(settings()), h('b', 'Settings')),
        pick('button.tile', () => hub.ask('quit'), h('b', 'Quit')))),
    recent),
  legend: () => [['a', 'Choose'], ['2', 'Search']],
  pad: b => b === 'b' || b === 'home',
  remotes() { const r = pads().remotes[0]; says.textContent = r ? `Connected, battery ${r.battery}%` : 'Not connected'; },
  show() {
    this.remotes();
    const l = S.history.filter(v => v.d && v.t > 15 && v.t < v.d * .95).slice(0, 4);
    recent.replaceChildren(...(l.length ? [h('h2', 'Keep watching'), h('div.grid', l.map(v => card(v)))] : []));
  },
};
shortcut({ 2: () => APPS.find(a => a.find)?.find() });

await start();
go(hubScreen);
