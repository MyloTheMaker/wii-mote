import { S, h, pick, go, back, save, toast } from '../core.js';
import NEWS from '../news.js';

const TABLE = [
  ['', 'Wii Remote', 'Xbox, PlayStation…', 'Keyboard'],
  ['Move', '✚', 'Left stick, ✚', 'Arrows'],
  ['Choose', 'A', 'A or ✕', 'Enter'],
  ['Back. On a tile: its options', 'B', 'B or ○', 'Escape'],
  ['Search', '2', 'X or □', '2'],
  ['Page up and down, volume in videos', '+  −', 'Shoulder buttons', '+  −'],
  ['Main menu', 'HOME', 'Start', 'Home'],
  ['Tilt on or off', '1', '', ''],
  ['Centre the pointer', 'Hold 1', '', ''],
  ['Come back from a game', 'Hold HOME', 'Hold Select and Start', ''],
  ['Close everything', 'Hold HOME 5 seconds', 'Hold Select and Start 5 seconds', ''],
  ['Type in a website', 'Hold 2', 'Hold X', ''],
];
export const buttons = () => ({ el: h('div.panel.scroll', h('h1', 'Buttons'), h('div.table', TABLE.flatMap(r => r.map((c, i) => h(i ? 'span' : 'b', c)))), h('div.rows', pick('button.row', () => back(), h('span', 'Got it')))), legend: () => [['b', 'Back']] });

export function news() {
  S.settings.news = NEWS.length; save();
  return { el: h('div.panel.scroll', h('h1', "What's new"), h('ul', NEWS.at(-1).map(t => h('li', t))), h('div.rows', pick('button.row', () => back(), h('span', 'Nice')))), legend: () => [['a', 'Close']] };
}

const REPO = 'https://github.com/MyloTheMaker/wii-mote';
/** Help, and who made what */
export default function help(welcome) {
  const v = h('p.quiet');
  hub.ask('version').then(x => { v.textContent = `Wii-mote ${x}. Not affiliated with Nintendo, YouTube or any of the services. Thanks to SponsorBlock, Open Shop Channel, Homebrew Hub, GameTDB, Open-Meteo and the M PLUS Rounded font.`; });
  return { el: h('div.panel.scroll', h('h1', 'Help'), h('div.rows',
    pick('button.row', () => go(buttons()), h('span', 'What the buttons do')),
    pick('button.row', () => go(welcome()), h('span', 'Set up again'), h('em', 'Remotes, colours, YouTube')),
    pick('button.row', () => go(news()), h('span', "What's new")),
    pick('button.row', () => { hub.ask('report', 'log'); toast('Drag this file into your report'); }, h('span', 'Show the problem log'), h('em', 'Errors only. It stays on this PC')),
    pick('button.row', () => { hub.ask('report', 'open'); toast('Opening it in your browser'); }, h('span', 'Report a problem'), h('em', REPO.slice(8)))), v) };
}
