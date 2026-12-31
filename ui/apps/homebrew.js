import { h, pick, go, back, now, focus, busy, toast, current } from '../core.js';
const mb = n => n > 1e6 ? `${(n / 1e6).toFixed(n > 1e7 ? 0 : 1)} MB` : `${Math.max(1, Math.round(n / 1e3))} KB`;
const ORDER = [['games', 'Games'], ['emulators', 'Emulators'], ['demos', 'Demos'], ['media', 'Media'], ['utilities', 'Tools']];
export const picture = a => { const i = a.icon && h('img', { src: a.icon, alt: '', loading: 'lazy', onerror: () => i.remove() }); return h('div.pic', i ? '' : h('span', a.name), i); };

export function one(a, changed, how = { get: 'homebrew-get', remove: 'homebrew-remove', key: 'homebrew:' }) {
  const act = pick('button.row', async () => {
    if (a.here) { toast(`Starting ${a.name}. Hold HOME to come back`); const e = await hub.ask('play', how.key + a.slug); if (e) toast(e); return; }
    say.textContent = 'Downloading…';
    const e = await busy(hub.ask(how.get, a.slug));
    if (e) { say.textContent = ''; toast(e); return; }
    a.here = true; draw(); changed();
  }, h('span'), h('em')), say = act.lastChild;
  const gone = pick('button.row', async () => { await hub.ask(how.remove, a.slug); a.here = false; focus(act, true); draw(); changed(); toast(`${a.name} is uninstalled`); }, h('span', 'Uninstall'), h('em', 'With anything it saved'));
  const draw = () => { act.firstChild.textContent = a.here ? 'Play' : 'Download'; say.textContent = a.here ? '' : a.size ? mb(a.size) : ''; gone.hidden = !a.here; };
  draw();
  return { el: h('div.panel.scroll', h('h1', a.name), h('p.quiet', [a.author && `By ${a.author}`, a.version && `Version ${a.version}`].filter(Boolean).join(' · ')), h('div.rows', act, gone), h('p.long', a.long || a.about)) };
}
export default function homebrew(changed = () => {}) {
  const chips = h('div.chips'), grid = h('div.grid');
  let all = [], kind = 'games', sure = '';
  const mark = () => { for (const c of grid.children) if (c.app) c.lastChild.textContent = c.app.here ? 'Downloaded' : c.app.about; };
  const fill = () => {
    const l = all.filter(a => kind === 'here' ? a.here : a.category === kind);
    grid.replaceChildren(...(l.length ? l.map(a => { const c = pick('button.card.game.brew', () => go(one(a, () => { mark(); changed(); })), picture(a), h('b', a.name), h('small')); c.app = a; return c; }) : [h('div.note', h('p', 'Nothing downloaded yet.'))]));
    mark();
    for (const c of chips.children) c.classList.toggle('set', c.kind === kind);
  };
  const s = {
    el: h('div.scroll', h('h1', 'Homebrew'), h('p.quiet', 'Free games and programs that people made for the Wii. An Open Shop Channel client: thanks to the Open Shop Channel Team and Repository Manager. Not everything runs in Dolphin.'), chips, grid),
    legend: () => [['a', 'Choose'], ['b', 'Back'], ['2', 'Uninstall'], ['minus', 'Down'], ['plus', 'Up']],
    pad(b, again) {
      if (b === '2') {
        const a = current()?.app;
        if (again || !a) return true;
        if (!a.here) toast("It isn't downloaded");
        else if (sure !== a.slug) { sure = a.slug; toast(`Press 2 again to uninstall ${a.name} and what it saved`); setTimeout(() => { sure = ''; }, 4000); }
        else { sure = ''; hub.ask('homebrew-remove', a.slug).then(() => { a.here = false; mark(); changed(); toast(`${a.name} is uninstalled`); }); }
        return true;
      }
      if (b === 'b' && !again && s.el.scrollTop > 300) { focus(chips.querySelector('.set')); s.el.scrollTo({ top: 0, behavior: 'smooth' }); return true; }
      return false;
    },
    async show() {
      if (all.length) return;
      const r = await busy(hub.ask('homebrew'));
      if (r.error) { grid.replaceChildren(h('div.note', h('p', "Couldn't reach the Open Shop Channel."), h('small', r.error), pick('button.chip', () => s.show(), 'Try again'))); if (now() === s) focus(grid.querySelector('[data-f]'), true); return; }
      all = r.sort((a, b) => a.name.localeCompare(b.name));
      chips.replaceChildren(...[...ORDER.filter(([k]) => all.some(a => a.category === k)), ['here', 'Downloaded']].map(([k, t]) => { const c = pick('button.chip', () => { kind = k; fill(); }, t); c.kind = k; return c; }));
      fill();
      if (now() === s) focus(grid.querySelector('[data-f]') || chips.firstChild, true);
    },
  };
  return s;
}
