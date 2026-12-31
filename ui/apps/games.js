import homebrew from './homebrew.js';
import { h, pick, go, now, focus, busy, toast, current } from '../core.js';

export function tile(g) {
  const img = g.pic && h('img', { src: g.pic, alt: '', loading: 'lazy', onerror: () => img.remove() });
  const c = pick('button.card.game', async () => { toast(`Starting ${g.name}. Hold HOME to come back`); const e = await hub.ask('play', g.key); if (e) toast(e); }, h('div.pic', h('span', g.name), img), h('b', g.name), h('small', g.kind));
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
    const kinds = ['All', ...['Minecraft', 'Dolphin', 'Homebrew', 'Added'].filter(k => items.some(g => g.kind === k))];
    if (!kinds.includes(kind)) kind = 'All';
    if (only) chips.replaceChildren(pick('button.chip', async () => { const e = await hub.ask('play', 'app:steam'); if (e) toast(e); }, 'Open Steam')); else chips.replaceChildren(pick('button.chip', async () => { const t = await hub.ask('add'); if (t) { toast(t); await load(); } }, 'Add'), pick('button.chip', () => go(homebrew(() => { stale = true; })), 'Get homebrew'), told.found ? '' : pick('button.chip', () => { toast("Opening Dolphin's download page in your browser"); hub.ask('get-dolphin'); }, 'Get Dolphin'), ...kinds.map(k => pick('button.chip', () => { kind = k; fill(); }, k)));
    fill();
    if (now() === s) focus(grid.querySelector('[data-f]') || chips.firstChild, true);
  };
  const s = {
    el: h('div.scroll', h('h1', only || 'Games'), chips, grid),
    legend: () => [['a', 'Play'], ['b', 'Back'], ...(only ? [] : [['2', 'Remove an added game']]), ['minus', 'Down'], ['plus', 'Up']],
    pad(b, again) {
      if (b === 'b' && !again && s.el.scrollTop > 300) { focus(chips.querySelector('.set')); s.el.scrollTo({ top: 0, behavior: 'smooth' }); return true; }
      if (b !== '2') return false;
      if (only) return true;
      const g = current()?.game;
      if (!g?.added) toast('Only games you added yourself can be removed');
      else if (sure !== g.key) { sure = g.key; toast(`Press 2 again to take ${g.name} off the list`); setTimeout(() => { sure = null; }, 4000); }
      else { sure = null; hub.ask('remove', g.key).then(load); }
      return true;
    },
    show() { if (!s.done || stale) { s.done = true; stale = false; load(); } },
  };
  return s;
}
export const steam = { id: 'steam', name: 'Steam', open: () => go(games('Steam')) };
export default { id: 'games', name: 'Games', open: () => go(games()) };
