import { h, pick, go, back, now, focus, busy, toast } from '../core.js';
import homebrew from './homebrew.js';
import retro from './retro.js';

function one(g, changed) {
  const act = pick('button.row', async () => {
    if (g.busy) return;
    if (g.here) { toast(`Starting ${g.name}. Hold HOME to come back`); const e = await hub.ask('pc-play', g.id); if (e) toast(e); return; }
    work('install');
  }, h('span'), h('em'));
  let sure = false;
  const off = pick('button.row', () => { if (g.busy) return; if (!sure) { sure = true; off.lastChild.textContent = 'Press again to uninstall'; return; } sure = false; work('uninstall'); }, h('span', 'Uninstall'), h('em'));
  const draw = () => { act.firstChild.textContent = g.here ? g.kind === 'games' ? 'Play' : 'Open' : 'Install'; act.lastChild.textContent = g.busy === 'install' ? 'Installing…' : ''; off.lastChild.textContent = g.busy === 'uninstall' ? 'Uninstalling…' : ''; off.hidden = !g.here; };
  const work = async what => {
    g.busy = what; draw(); toast(what === 'install' ? `Installing ${g.name}. You can go on using Wii-mote` : `Uninstalling ${g.name}`);
    const e = await busy(hub.ask('pc-change', { id: g.id, what }));
    g.busy = ''; if (!e) g.here = what === 'install';
    toast(e || (what === 'install' ? `${g.name} is installed` : `${g.name} is gone`)); draw(); changed();
    if (off.hidden && off.classList.contains('on')) focus(act, true);
  };
  draw();
  return { el: h('div.panel.scroll', h('h1', g.name), h('p.big', g.about), h('div.rows', act, off), h('p.quiet', 'Free. It comes from its makers through Windows’ own package manager, and installing it accepts their terms. Windows may ask for permission in between: answer that with the mouse.')) };
}
export default function getGames(changed = () => {}) {
  const here = h('div');
  let l = [];
  const draw = () => {
    const at = here.contains(document.querySelector('[data-f].on')) && document.querySelector('[data-f].on').id;
    const shelf = kind => h('div.shelf', l.filter(g => g.kind === kind).map(g => { const c = pick('button.tile.small.get', () => go(one(g, () => { draw(); changed(); })), h('b', g.name), h('small', g.busy ? 'Working on it…' : g.here ? 'Installed' : '')); c.id = 'get-' + g.id; return c; }));
    here.replaceChildren(h('h2', 'Free games for the PC'), shelf('games'), h('h2', 'Emulators'), shelf('emulators'), h('h2', 'Launchers'), shelf('launchers'));
    if (at) s.focus = here.querySelector('#' + CSS.escape(at));
  };
  const s = {
    el: h('div.scroll', h('h1', 'Get games'), h('div.chips', pick('button.chip', () => go(retro(changed)), 'Retro games'), pick('button.chip', () => go(homebrew(changed)), 'Homebrew for the Wii'), pick('button.chip', () => { toast("Opening Dolphin's download page in your browser"); hub.ask('get-dolphin'); }, 'Get Dolphin')), here),
    legend: () => [['a', 'Choose'], ['b', 'Back'], ['minus', 'Down'], ['plus', 'Up']],
    async show() { l = await busy(hub.ask('pc-games')); draw(); if (now() === s && !s.done) { s.done = true; focus(here.querySelector('[data-f]'), true); } else if (now() === s && s.focus?.isConnected) focus(s.focus, true); },
  };
  return s;
}
/** Adding a game that's already on this PC, without a mouse: from the Start menu */
export function addFromPc(done) {
  const rows = h('div.rows'), browse = pick('button.row', async () => { const t = await hub.ask('add'); if (t) { toast(t); done(); back(); } }, h('span', 'Look for a file'), h('em', 'Discs, Dolphin.exe, launchers. Needs the mouse'));
  const folder = pick('button.row', async () => { const n = await hub.ask('folder-add'); if (n === null) return; toast(n ? `Found ${n} ${n === 1 ? 'game' : 'games'}` : 'No games found in there'); done(); back(); }, h('span', 'A folder with your games'), h('em', 'For Dolphin and the emulators. Needs the mouse'));
  const s = {
    el: h('div.panel.scroll', h('h1', 'Add a game'), h('p.big', 'Everything in your Start menu. Choose the ones you want under Games.'), rows),
    async show() {
      if (s.done) return; s.done = true; rows.append(folder, browse); focus(folder, true);
      for (const d of await hub.ask('folders')) { let sure = false; const e = pick('button.row', async () => { if (!sure) { sure = true; e.lastChild.textContent = 'Press again to take it off the list'; return; } await hub.ask('folder-drop', d); done(); focus(folder, true); e.remove(); toast('Off the list. Nothing was deleted'); }, h('span', d), h('em', 'In the list')); rows.append(e); }
      for (const a of await busy(hub.ask('start-menu'))) { const e = pick('button.row', async () => { const t = await hub.ask('add-shortcut', a.file); toast(t || "That didn't work"); if (t) { e.lastChild.textContent = 'Added'; done(); } }, h('span', a.name), h('em', a.added ? 'Added' : '')); rows.append(e); }
    },
  };
  return s;
}
