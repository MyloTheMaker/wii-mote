import { guard } from '../lock.js';
import getGames, { addFromPc } from './getgames.js';
import { h, pick, go, now, focus, busy, toast, current } from '../core.js';

export const play = g => guard([g.key, 'games'], () => run(g));
async function run(g) { toast(`Starting ${g.name}. Hold HOME to come back`); const e = await hub.ask('play', g.key); if (e) toast(e); }
export function tile(g) {
  const img = g.pic && h('img', { src: g.pic, alt: '', loading: 'lazy', onerror: () => img.remove() });
  const c = pick('button.card.game', () => play(g), h('div.pic', h('span', g.name), img), h('b', g.name), h('small', g.system || g.kind));
  c.game = g;
  return c;
}
/** Steam's games have a place of their own; everything else is under Games. */
function games(only) {
  const chips = h('div.chips'), grid = h('div.grid'), HINT = 'Nothing here yet. Choose “Add” and pick a game, a shortcut, Dolphin.exe or your Minecraft launcher. You need the mouse for that once.';
  let kind = 'All', items = [], sure = null, told = {}, stale = false;
  const fill = () => {
    const l = items.filter(g => kind === 'All' || g.kind === kind);
    const lost = kind === 'Dolphin' && !told.found ? h('div.note', h('p', "Your games are here, but Dolphin itself isn't in a usual place. Choose “Add” and pick Dolphin.exe.")) : '';
    grid.replaceChildren(...(l.length ? [lost, ...l.slice(0, 400).map(tile)].filter(Boolean) : [h('div.note', h('p', only ? 'No games from Steam found on this PC.' : HINT))]));
    for (const c of chips.children) c.classList.toggle('set', c.textContent === kind);
  };
  const load = async () => {
    const r = await busy(hub.ask('games'));
    items = r.items.filter(g => (g.kind === 'Steam') === !!only); told = r.dolphin;
    const kinds = ['All', ...['Minecraft', 'Dolphin', 'Retro', 'Homebrew', 'PC', 'Added'].filter(k => items.some(g => g.kind === k))];
    if (!kinds.includes(kind)) kind = 'All';
    if (only) chips.replaceChildren(pick('button.chip', async () => { const e = await hub.ask('play', 'app:steam'); if (e) toast(e); }, 'Open Steam')); else chips.replaceChildren(pick('button.chip', () => go(addFromPc(() => { stale = true; })), 'Add a game'), pick('button.chip', () => go(getGames(() => { stale = true; })), 'Get games'), ...kinds.map(k => pick('button.chip', () => { kind = k; fill(); }, k)));
    fill();
    if (now() === s) focus(grid.querySelector('[data-f]') || chips.firstChild, true);
  };
  const s = {
    el: h('div.scroll', h('h1', only || 'Games'), chips, grid),
    legend: () => [['a', 'Play'], ['b', 'Back'], ...(only ? [] : [['2', 'Remove or uninstall']]), ['minus', 'Down'], ['plus', 'Up']],
    pad(b, again) {
      if (b === 'b' && !again && s.el.scrollTop > 300) { focus(chips.querySelector('.set')); s.el.scrollTo({ top: 0, behavior: 'smooth' }); return true; }
      if (b !== '2') return false;
      if (only) return true;
      const g = current()?.game;
      const how = !g ? '' : g.added ? 'remove' : g.kind === 'Homebrew' ? 'homebrew' : g.kind === 'PC' ? 'pc' : g.key.startsWith('retro:') ? 'retro' : '';
      if (!how) toast(g ? 'Wii-mote only removes what you added or installed with it' : 'Choose a game first');
      else if (sure !== g.key) { sure = g.key; toast(how === 'remove' ? `Press 2 again to take ${g.name} off the list` : `Press 2 again to uninstall ${g.name}${how !== 'pc' ? ' and what it saved' : ''}`); setTimeout(() => { sure = null; }, 4000); }
      else {
        sure = null;
        const id = g.key.slice(g.key.indexOf(':') + 1);
        if (how === 'pc') toast(`Uninstalling ${g.name}`);
        busy(how === 'remove' ? hub.ask('remove', g.key) : how === 'homebrew' || how === 'retro' ? hub.ask(how + '-remove', id) : hub.ask('pc-change', { id, what: 'uninstall' })).then(e => { toast(how === 'pc' && e ? e : how === 'remove' ? `${g.name} is off the list` : `${g.name} is uninstalled`); if (now() === s) load(); else stale = true; });
      }
      return true;
    },
    show() { if (!s.done || stale) { s.done = true; stale = false; load(); } },
  };
  return s;
}
export const steam = { id: 'steam', name: 'Steam', open: () => go(games('Steam')) };
export default { id: 'games', name: 'Games', open: () => go(games()) };
