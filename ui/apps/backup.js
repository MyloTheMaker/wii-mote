import { h, pick, toast, stopSaving } from '../core.js';
/** Everything Wii-mote remembers, as a file */
export default function backup() {
  let sure = false;
  const again = () => { stopSaving(); location.reload(); };
  const reset = pick('button.row', async () => { if (!sure) { sure = true; reset.lastChild.textContent = 'Press again to start over'; return; } stopSaving(); await hub.ask('reset'); again(); }, h('span', 'Start over'), h('em', 'Clears settings, tiles and history'));
  return { el: h('div.panel.scroll', h('h1', 'Backup'), h('p.big', 'Settings, tiles, your list of games, Miis, scores, and what you watched and searched for. Games themselves and sign-ins are not in it.'), h('div.rows',
    pick('button.row', async () => { const r = await hub.ask('backup'); if (r) toast(r); }, h('span', 'Save a backup'), h('em', 'Needs the mouse')),
    pick('button.row', async () => { const r = await hub.ask('restore'); if (r === 'ok') again(); else if (r) toast(r); }, h('span', 'Bring one back'), h('em', 'Replaces what is here')), reset)) };
}
