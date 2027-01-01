import { S, h, pick, go, back, save, toast, sky, SKY, focus, now, current } from '../core.js';
import { typing } from '../type.js';
import { life, hello, messages, control, appName, ago } from '../life.js';
import { mail, boxes } from './mail.js';
import links from './links.js';
import { guard } from '../lock.js';
import discord, { people, face, upTo, refresh } from './discord.js';
import { card } from './youtube.js';
import { tile } from './games.js';
export const naming = done => typing({ title: 'What should Wii-mote call you?', start: S.settings.name, hint: 'Your name', max: 24, wide: ' ', wideName: 'Space', go: 'Done', capital: true, done(t) { S.settings.name = t && t[0].toUpperCase() + t.slice(1); save(); back(); done?.(); } });
/** What the tile on the home page says */
export function line() {
  const o = S.settings, m = life.mail, l = [], n = messages().length;
  if (m.boxes.length && o.mailShow !== 'off') { const p = [...new Set(m.items.filter(x => x.kind === 'person').map(x => x.name))]; l.push(!m.at ? '' : o.mailShow === 'names' && p.length ? `Mail from ${p.slice(0, 2).join(', ')}` : m.items.length ? `${m.items.length} new ${m.items.length === 1 ? 'mail' : 'mails'}` : 'No new mail'); }
  const f = people().length; if (f) l.push(`${f} on Discord`);
  if (n) l.push(`${n} ${n === 1 ? 'message' : 'messages'}`);
  if (life.media?.on) l.push(`♪ ${life.media.title}`);
  return l.filter(Boolean).slice(0, 2).join('  ·  ') || new Date().toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' });
}
function today() {
  const top = h('h1'), day = h('p.big'), play = h('div'), post = h('div'), said = h('div'), pals = h('div'), on = h('div'), kindName = { person: '', parcel: 'Parcel', bill: 'Bill', date: 'Date', code: 'Security', rest: 'Newsletter' };
  let games = [], more = false;
  const s = {
    el: h('div.scroll.today', top, day, h('div.chips', pick('button.chip', () => guard(['settings'], () => go(links())), 'Link apps'), pick('button.chip', () => go(naming(() => s.life())), 'Your name')), h('div.cols', post, h('div.side', play, pals, said)), on),
    playPause() { control('toggle'); },
    life() {
      const was = current()?.what, m = life.mail, p = life.media, n = messages(), row = (what, act, ...rest) => { const e = pick('button.row', act, ...rest); e.what = what; return e; };
      top.textContent = hello(); day.textContent = [new Date().toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' }), sky && `${sky.now}° and ${SKY(sky.code).toLowerCase()}, ${sky.low}° to ${sky.high}°`].filter(Boolean).join('. ') + '.';
      post.replaceChildren(h('h2', 'Mail'), ...(m.boxes.length ? [h('p.big', m.at ? m.brief : 'Looking…'), h('div.rows', m.boxes.filter(b => b.bad).map(b => row('bad' + b.id, () => go(boxes()), h('span', b.user, h('small', b.bad)))), m.items.slice(0, more ? 40 : 4).map(x => row(`${x.box}/${x.uid}`, () => go(mail(x)), h('span', x.name, h('small', x.subject)), h('em', kindName[x.kind] || ago(x.at)))), !more && m.items.length > 4 && row('more', () => { more = true; s.life(); }, h('span', `${m.items.length - 4} more`)))] : [h('div.rows', row('mail', () => go(boxes()), h('span', 'Review my mail', h('small', 'Off. Tells you in a sentence or two what’s new')), h('em', 'Set up')))]));
      play.replaceChildren(...(p ? [h('h2', 'Now playing'), h('div.rows', row('media', () => control('toggle'), h('span', p.title, h('small', [p.artist, appName(p.app)].filter(Boolean).join('  ·  '))), h('em', p.on ? 'Pause' : 'Play'))), h('div.chips', ...[['previous', 'Previous'], ['next', 'Next']].map(([k, t]) => { const e = pick('button.chip', () => control(k), t); e.what = k; return e; }))] : [])); play.hidden = !p;
      const f = people(); pals.hidden = !S.settings.servers.length; pals.replaceChildren(h('h2', 'On Discord'), h('div.rows', f.slice(0, 4).map(x => h('div.friend', face(x), h('span', x.name, h('small', upTo(x))))), row('discord', () => go(discord()), h('span', f.length > 4 ? `${f.length - 4} more` : f.length ? 'Open' : 'Nobody’s online right now'))));
      said.replaceChildren(h('h2', 'Messages'), h('div.rows', S.settings.notes ? n.length ? n.slice(0, 6).map(x => h('div.row.still', h('span', S.settings.noteText ? x.title || x.app : x.app, S.settings.noteText && x.text && h('small', x.text)), h('em', S.settings.noteText && x.title ? `${x.app}, ${ago(x.at)}` : ago(x.at)))) : h('p.quiet', 'Nothing new.') : row('notes', () => go(links()), h('span', 'Messages', h('small', 'Off. New ones from Discord and others')), h('em', 'Set up'))));
      const v = S.history.filter(x => x.d && x.t > 15 && x.t < x.d * .95).slice(0, 2), c = [...v.map(x => card(x)), ...games.slice(0, 4 - v.length).map(tile)]; c.forEach((e, i) => { e.what = 'c' + i; });
      on.replaceChildren(...(c.length ? [h('h2', 'Carry on'), h('div.grid', c)] : []));
      if (now() === s && was) { const e = [...s.el.querySelectorAll('[data-f]')].find(x => x.what === was); if (e) focus(e, 'pointer'); else focus(s.el.querySelector('[data-f]'), true); }
    },
    show() { s.life(); refresh(); hub.ask('recent-games').then(l => { games = l; if (now() === s) s.life(); }); if (Date.now() - life.mail.at > 12e4) hub.ask('mail', 'look'); },
  };
  return s;
}
export default { id: 'today', name: 'Today', open: () => go(today()) };
