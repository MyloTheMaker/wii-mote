import { h, pick, go, now, focus, busy, toast, current } from '../core.js';
import { one, picture } from './homebrew.js';
import { typing } from '../type.js';
import { back } from '../core.js';
const KINDS = [['GB', 'Game Boy'], ['GBC', 'Game Boy Color'], ['GBA', 'Game Boy Advance'], ['NES', 'NES']];
const HOW = { get: 'retro-get', remove: 'retro-remove', key: 'retro:' };
export default function retro(changed = () => {}) {
  const chips = h('div.chips'), grid = h('div.grid');
  let kind = 'GBC', title = '', page = 0, more = false, loading = false, run = 0, sure = '';
  const mark = () => { for (const c of grid.children) if (c.app) c.lastChild.textContent = c.app.here ? 'Downloaded' : c.app.about; };
  const next = async () => {
    if (loading) return; loading = true; const mine = run;
    const r = await busy(hub.ask('retro', { platform: kind, page: page + 1, title }));
    loading = false; if (mine !== run) { next(); return; }
    if (r.error) { more = false; if (!page) { grid.replaceChildren(h('div.note', h('p', "Couldn't reach Homebrew Hub."), h('small', r.error), pick('button.chip', () => fresh(), 'Try again'))); if (now() === s) focus(grid.querySelector('[data-f]'), true); } return; }
    const first = !page++; more = r.more;
    if (first) grid.replaceChildren();
    grid.append(...r.items.map(a => { const c = pick('button.card.game', () => go(one(a, () => { mark(); changed(); }, HOW)), picture(a), h('b', a.name), h('small')); c.app = a; return c; }));
    mark();
    if (first && !r.items.length) grid.append(h('div.note', h('p', 'Nothing found.')));
    if (first && now() === s) focus(grid.querySelector('[data-f]') || chips.firstChild, true);
  };
  const fresh = () => { run++; page = 0; more = false; grid.replaceChildren(...Array.from({ length: 8 }, () => h('div.ghost'))); for (const c of chips.children) c.classList.toggle('set', c.kind === kind); if (!loading) next(); };
  grid.addEventListener('chosen', e => { if (more && [...grid.children].indexOf(e.target) > grid.children.length - 10) next(); });
  chips.append(pick('button.chip', () => go(typing({ title: 'Find a game', hint: 'Name', start: title, max: 40, wide: ' ', wideName: 'Space', go: 'Find', done(t) { title = t; back(); fresh(); } })), 'Find'), ...KINDS.map(([k, t]) => { const c = pick('button.chip', () => { kind = k; title = ''; fresh(); }, t); c.kind = k; return c; }));
  const s = {
    el: h('div.scroll', h('h1', 'Retro games'), h('p.quiet', 'Free games that people made for old consoles, from Homebrew Hub. Hold the Wii Remote sideways to play: 2 is A, 1 is B, + is Start.'), chips, grid),
    legend: () => [['a', 'Choose'], ['b', 'Back'], ['2', 'Uninstall'], ['minus', 'Down'], ['plus', 'Up']],
    pad(b, again) {
      if (b === '2') {
        const a = current()?.app; if (again || !a) return true;
        if (!a.here) toast("It isn't downloaded"); else if (sure !== a.slug) { sure = a.slug; toast(`Press 2 again to uninstall ${a.name} and what it saved`); setTimeout(() => { sure = ''; }, 4000); }
        else { sure = ''; hub.ask('retro-remove', a.slug).then(() => { a.here = false; mark(); changed(); toast(`${a.name} is uninstalled`); }); }
        return true;
      }
      if (b === 'b' && !again && s.el.scrollTop > 300) { focus(chips.querySelector('.set')); s.el.scrollTo({ top: 0, behavior: 'smooth' }); return true; }
      return false;
    },
    show() { if (!s.done) { s.done = true; fresh(); } },
  };
  return s;
}
