import { h, pick, toast } from '../core.js';
const TIMES = [0, 15, 30, 45, 60, 90, 120, 180];
export default function power() {
  const twice = (name, what, said) => { let sure = false; const e = pick('button.row', () => { if (!sure) { sure = true; e.lastChild.textContent = 'Press again'; return; } toast(said); hub.ask('power', what); }, h('span', name), h('em', '')); return e; };
  let left = 0;
  const say = () => { timer.lastChild.textContent = `◀  ${left ? `In ${left} minutes` : 'Off'}  ▶`; };
  const timer = pick('button.row', () => turn(1), h('span', 'Sleep by itself'), h('em'));
  const turn = async by => { const l = by > 0 ? TIMES.find(t => t > left) ?? 0 : [...TIMES].reverse().find(t => t < left) ?? TIMES.at(-1); left = l; say(); await hub.ask('timer', l); };
  const s = { el: h('div.panel.scroll', h('h1', 'Turn off'), h('div.rows', pick('button.row', () => hub.ask('quit'), h('span', 'Close Wii-mote')), pick('button.row', () => hub.ask('power', 'sleep'), h('span', 'Put the PC to sleep')), timer, twice('Restart the PC', 'again', 'Restarting'), twice('Shut down the PC', 'off', 'Shutting down')), h('p.quiet', '“Sleep by itself” also works while a game or a film is on. It warns you a minute before, and any button on a remote keeps the PC on.')),
    pad(b) { if ((b === 'left' || b === 'right') && timer.classList.contains('on')) { turn(b === 'left' ? -1 : 1); return true; } return false; },
    async show() { left = await hub.ask('timer'); say(); } };
  say(); return s;
}
