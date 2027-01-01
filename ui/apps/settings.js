import looks from './look.js';
import locks from '../lock.js';
import { account, signIn, signOut } from './youtube.js';
import { S, h, pick, go, save, look, toast, now, update, updateText, install } from '../core.js';

/** to: { menu, help, backup } open those pages */
export default function settings(to) {
  const o = S.settings;
  const row = (name, said, act) => { const e = pick('button.row', () => { act(); e.lastChild.textContent = said(); save(); }, h('span', name), h('em', said())); e.said = said; return e; };
  const flip = k => () => { o[k] = !o[k]; };
  const SPEED = [[.7, 'Slow'], [1, 'Normal'], [1.5, 'Fast']];
  let sure = false;
  const full = row('Full screen', () => o.fullscreen ? 'On' : 'Off', () => { o.fullscreen = !o.fullscreen; hub.ask('fullscreen', o.fullscreen); });
  const version = h('p.quiet');
  hub.ask('version').then(v => { version.textContent = 'Wii-mote ' + v; });
  hub.on('window', w => { o.fullscreen = w.fullscreen; full.lastChild.textContent = full.said(); if (now()?.el === el) save(); });
  const auto = pick('button.row', async () => { on = await hub.ask('autostart', !on); auto.lastChild.textContent = on ? 'On' : 'Off'; }, h('span', 'Start with Windows'), h('em'));
  let on = false;
  hub.ask('autostart').then(x => { on = x; auto.lastChild.textContent = on ? 'On' : 'Off'; });
  const news = h('em');
  const updates = pick('button.row', async () => {
    if (update.version) return install();
    news.textContent = 'Looking…';
    const u = await hub.ask('update', 'check');
    news.textContent = u.problem ? "Couldn't reach GitHub" : u.version ? updateText() : "You're up to date";
  }, h('span', 'Check for updates'), news);
  const me = h('em'), who = () => { me.textContent = account.name || 'Sign in'; };
  let out = false;
  const user = pick('button.row', async () => { if (!account.name) await signIn(); else if (out) { await signOut(); out = false; } else { out = true; me.textContent = 'Press again to sign out'; return; } who(); }, h('span', 'YouTube account'), me);
  who();
  const el = h('div.panel.scroll', h('h1', 'Settings'), h('div.rows',
    user,
    pick('button.row', () => go(looks()), h('span', 'Look and sound'), h('em', 'Colours, background, home page, weather')),
    full,
    row('Play the next video by itself', () => o.autoplay ? 'On' : 'Off', flip('autoplay')),
    pick('button.row', () => to.menu(), h('span', 'Main menu'), h('em', 'Tiles, their order, websites')),
    row('YouTube ads', () => o.quickads ? 'Silent, skipped at once' : 'As they are', flip('quickads')),
    row("Creators' own sponsor parts", () => o.sponsors ? 'Skipped' : 'Played', flip('sponsors')),
    auto,
    row('Rumble when moving', () => o.rumble ? 'On' : 'Off', flip('rumble')),
    row('Tilt moves', () => o.style === 'pointer' ? 'A pointer' : 'Step by step', () => { o.style = o.style === 'pointer' ? 'steps' : 'pointer'; }),
    row('Tilt speed', () => (SPEED.find(s => s[0] === o.speed) || SPEED[1])[1], () => { o.speed = SPEED[(SPEED.findIndex(s => s[0] === o.speed) + 1) % 3][0]; }),
    row('Tilt up and down', () => o.flip ? 'Reversed' : 'Normal', flip('flip')),
    row('Clear watch and search history', () => sure ? 'Press again to clear' : S.history.length || S.searches.length ? '' : 'Empty', () => { if (sure) { S.history = []; S.searches = []; toast('History cleared'); } sure = !sure && !!(S.history.length || S.searches.length); }),
    pick('button.row', () => go(locks()), h('span', 'Lock'), h('em', o.lock ? 'On' : 'Off')),
    pick('button.row', () => to.backup(), h('span', 'Backup'), h('em', 'Save it, bring it back, start over')),
    updates,
    pick('button.row', () => to.help(), h('span', 'Help'), h('em', "Buttons, what's new, problems"))), version);
  // which screen, where there's more than one
  hub.ask('screens').then(l => {
    if (l.length < 2) return;
    let i = Math.max(0, l.findIndex(x => x.on)); const e = pick('button.row', async () => { i = (i + 1) % l.length; e.lastChild.textContent = l[i].name; o.display = l[i].id; save(); await hub.ask('screen', l[i].id); }, h('span', 'Screen'), h('em', l[i].name)); full.after(e);
  });
  const s = { el, updates() { news.textContent = updateText() || 'Look now'; } };
  s.updates();
  return s;
}
