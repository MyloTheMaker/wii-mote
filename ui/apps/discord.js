import { S, h, pick, go, back, save, toast, busy, now, focus } from '../core.js';
import { typing } from '../type.js';
import { life } from '../life.js';
import { open } from './services.js';
const SAY = { online: 'Online', idle: 'Away', dnd: 'Do not disturb' };
export const face = p => { const img = p.face && h('img', { src: p.face, alt: '', onerror: () => img.remove() }); return h('div.face', h('span', (p.name[0] || '?').toUpperCase()), img, h(`i.${p.status}`)); };
/** What somebody online is up to */
export const upTo = p => p.room ? `In ${p.room}` : p.doing || SAY[p.status];
/** Everybody online in the linked servers, each once */
export const people = () => { const have = new Set(); return life.servers.flatMap(s => (s.people || []).map(p => ({ ...p, server: s.name }))).filter(p => !have.has(p.name) && have.add(p.name)); };
export async function refresh() { const l = S.settings.servers; life.servers = l.length ? await hub.ask('discord', l.map(s => s.id)) : []; life.servers = life.servers.map((s, i) => ({ ...s, name: s.name || l[i]?.name })); now()?.life?.(); }
setInterval(() => { if (S.settings.servers.length && document.hasFocus()) refresh(); }, 90e3);
const send = () => hub.ask('discord-show', S.settings.discordShow ? S.settings.discordId : '');

function addServer(done) {
  return { el: h('div.panel.scroll', h('h1', 'Link a server'), h('p.big', 'You need an invite to it, like discord.gg/AbC123, or its server ID.'), h('p.quiet', 'The server has to share who’s online: its owner switches that on in Discord, under Server Settings, Widget (or Engagement), Enable Server Widget. Discord then shows it to anyone who has the ID.'),
    h('div.rows', pick('button.row', () => { const t = typing({ title: 'Invite or server ID', hint: 'discord.gg/…', max: 120, wide: 'discord.gg/', go: 'Link', async done(x) { if (!x) return; const r = await busy(hub.ask('discord-find', x)); if (r.problem && !r.off) return toast(r.problem); const l = S.settings.servers; if (!l.some(s => s.id === r.id)) l.push({ id: r.id, name: r.name }); save(); toast(r.off ? `${r.name} is linked. ${r.problem}` : `${r.name} is linked`); if (now() === t) { back(); back(); } refresh(); done?.(); } }); go(t); }, h('span', 'Type it', h('small', 'Big and small letters matter: a keyboard or your phone is easiest'))))) };
}
function showing() {
  const o = S.settings, rows = h('div.rows'), note = h('p.quiet');
  const row = (name, said, act) => pick('button.row', async () => { await act(); save(); await s.draw(); }, h('span', name), h('em', said));
  const ask = () => go(typing({ title: 'Application ID', start: o.discordId, hint: '18 or 19 digits', max: 20, wide: '0', go: 'Done', async done(t) { t = t.replace(/\D/g, ''); if (t && !/^\d{17,20}$/.test(t)) return toast('That isn’t an application ID'); o.discordId = t; o.discordShow = !!t; save(); await send(); back(); setTimeout(() => s.draw(), 1500); } }));
  const s = {
    el: h('div.panel.scroll', h('h1', 'Show what I’m doing'), h('p.big', 'Your Discord profile can say which game or service is on in Wii-mote.'), rows, note, h('ol', h('li', 'On ', h('b', 'discord.com/developers/applications'), ', choose New Application and call it Wii-mote. It’s free.'), h('li', 'Copy its ', h('b', 'Application ID'), ' and type it here. Never the token or the secret.'), h('li', 'Keep the Discord app running on this PC.'))),
    async draw() {
      const at = Math.max(0, [...rows.children].findIndex(e => e.classList.contains('on'))), x = await hub.ask('discord-state');
      note.textContent = !o.discordShow ? '' : { on: `Connected as ${x.name || 'you'}.`, waiting: 'Waiting for the Discord app on this PC.', wrong: 'Discord doesn’t know that ID.' }[x.state] || '';
      rows.replaceChildren(row('Show it', o.discordShow ? 'On' : 'Off', () => { if (!o.discordId) return ask(); o.discordShow = !o.discordShow; return send(); }), row('Titles of videos, too', o.titles ? 'Yes' : 'No', () => { o.titles = !o.titles; }), pick('button.row', ask, h('span', 'Application ID'), h('em', o.discordId || 'None yet')));
      if (now() === s) focus(rows.children[at], true);
    }, show() { s.draw(); },
  };
  return s;
}
export default function discord() {
  const top = h('div.rows.two'), list = h('div');
  const s = {
    el: h('div.panel.scroll.wide', h('h1', 'Discord'), top, list),
    life() {
      const old = [...s.el.querySelectorAll('[data-f]')], at = old.findIndex(e => e.classList.contains('on')), l = life.servers;
      list.replaceChildren(...S.settings.servers.map(x => { const r = l.find(y => y.id === x.id); let sure = false; const e = pick('button.chip', () => { if (!sure) { sure = true; e.textContent = 'Press again to unlink'; return; } S.settings.servers = S.settings.servers.filter(y => y.id !== x.id); save(); refresh(); s.life(); }, 'Unlink');
        return h('section', h('div.head', h('h2', r?.name || x.name), h('span.quiet', !r ? 'Looking…' : r.problem || `${r.count} online`), e), r?.people?.length ? h('div.people', r.people.slice(0, 24).map(p => h('div.friend', face(p), h('span', p.name, h('small', upTo(p)))))) : ''); }));
      if (!S.settings.servers.length) list.replaceChildren(h('p.quiet', 'Link a server, and everybody online in it shows up here and on the Today page, with what they play and which voice channel they’re in.'));
      if (now() === s && at >= 0 && old[at].parentElement !== top) { const n = [...s.el.querySelectorAll('[data-f]')]; focus(n[Math.min(at, n.length - 1)], 'pointer'); }
    }, show() { s.life(); refresh(); },
  };
  top.append(pick('button.row', () => open({ id: 'discord' }), h('span', 'Open Discord', h('small', 'Friends, chats and calls. The first time, scan the code with your phone'))), pick('button.row', () => go(addServer(() => s.life())), h('span', 'Link a server', h('small', 'See who’s online'))), pick('button.row', () => go(showing()), h('span', 'Show what I’m doing', h('small', 'On your Discord profile'))));
  return s;
}
