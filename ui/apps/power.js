import { h, pick, toast } from '../core.js';
export default function power() {
  let sure = false;
  const off = pick('button.row', () => { if (!sure) { sure = true; off.lastChild.textContent = 'Press again to shut down'; return; } toast('Shutting down'); hub.ask('power', 'off'); }, h('span', 'Shut down the PC'), h('em', ''));
  return { el: h('div.panel.scroll', h('h1', 'Turn off'), h('div.rows', pick('button.row', () => hub.ask('quit'), h('span', 'Close Wii-mote')), pick('button.row', () => hub.ask('power', 'sleep'), h('span', 'Put the PC to sleep')), off)) };
}
