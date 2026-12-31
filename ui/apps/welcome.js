import { S, h, pick, go, back, save, pads, gamepads } from '../core.js';
import { wii, phone } from './remote.js';
import { buttons } from './help.js';
import looks from './look.js';
import { account, signIn } from './youtube.js';
import { naming } from './today.js';
import links from './links.js';
import NEWS from '../news.js';
/** The very first start */
export default function welcome() {
  S.settings.met = true; S.settings.news = NEWS.length; save();
  const row = (name, said, act) => { const e = pick('button.row', act, h('span', name), h('em')); e.said = said; return e; };
  const rows = [
    row('Your name', () => S.settings.name || 'So it can say hello', () => go(naming(() => s.draw()))),
    row('Connect a Wii Remote', () => pads().remotes.length ? 'Connected' : 'No sensor bar needed', () => go(wii())),
    row('Use a phone as the remote', () => S.settings.phone ? 'On' : 'Scan a code', () => go(phone())),
    row('Xbox, PlayStation or Switch controller', () => gamepads()[0]?.name || 'Plug it in and press a button', () => s.draw()),
    row('What the buttons do', () => '', () => go(buttons())),
    row('Look and sound', () => 'Colours, background, weather', () => go(looks())),
    row('Link apps', () => 'Discord, Spotify, mail and more', () => go(links())),
    row('YouTube account', () => account.name || 'If you like', async () => { if (!account.name) await signIn(); s.draw(); }),
    row('Start', () => '', () => back()),
  ];
  const s = { el: h('div.panel.scroll', h('h1', 'Welcome to Wii-mote'), h('p.big', 'Set up what you like. All of it is in Settings later, too.'), h('div.rows', rows)),
    draw() { for (const e of rows) e.lastChild.textContent = e.said(); }, remotes() { s.draw(); }, show() { s.draw(); }, legend: () => [['a', 'Choose'], ['b', 'Skip']] };
  return s;
}
