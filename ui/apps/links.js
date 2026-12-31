import { S, h, pick, go, save, toast, now } from '../core.js';
import { life, listen, wanted } from '../life.js';
import { open } from './services.js';
import { boxes } from './mail.js';
import discord from './discord.js';
/** Apps with accounts. They open like the services, in a browser of Wii-mote's own that stays signed in. */
const GROUPS = {
  Chat: { discord: 'Discord', whatsapp: 'WhatsApp', telegram: 'Telegram', messenger: 'Messenger', snapchat: 'Snapchat', gmessages: 'Google Messages', teams: 'Teams', slack: 'Slack', meet: 'Google Meet', zoom: 'Zoom' },
  Social: { instagram: 'Instagram', tiktok: 'TikTok', reddit: 'Reddit', facebook: 'Facebook', threads: 'Threads', x: 'X', bluesky: 'Bluesky', pinterest: 'Pinterest', tumblr: 'Tumblr' },
  Music: { spotify: 'Spotify', ytmusic: 'YouTube Music', soundcloud: 'SoundCloud', applemusic: 'Apple Music', amazonmusic: 'Amazon Music', deezer: 'Deezer', tidal: 'Tidal', pandora: 'Pandora', bandcamp: 'Bandcamp' },
  'Subscriptions you have': { netflix: 'Netflix', disney: 'Disney+', prime: 'Prime Video', hulu: 'Hulu', hbomax: 'HBO Max', peacock: 'Peacock', paramount: 'Paramount+', appletv: 'Apple TV', crunchyroll: 'Crunchyroll', youtubetv: 'YouTube TV', espn: 'ESPN' },
  'Mail and plans': { gmail: 'Gmail', outlook: 'Outlook', calendar: 'Google Calendar', photos: 'Google Photos', drive: 'Google Drive', proton: 'Proton Mail', yahoomail: 'Yahoo Mail', icloudweb: 'iCloud', notion: 'Notion', trello: 'Trello' },
  Games: { xcloud: 'Xbox Cloud Gaming', geforce: 'GeForce NOW', luna: 'Amazon Luna', chess: 'Chess.com', lichess: 'Lichess', modrinth: 'Modrinth', curse: 'CurseForge', steamchat: 'Steam Chat' },
  'Learn and make': { github: 'GitHub', scratch: 'Scratch', duolingo: 'Duolingo', khan: 'Khan Academy', wikipedia: 'Wikipedia', canva: 'Canva' },
};
const QR = ['discord', 'whatsapp', 'telegram', 'gmessages'], MUSIC = Object.keys(GROUPS.Music);
const start = id => { if (MUSIC.includes(id)) toast('HOME comes back here. The music goes on'); else if (QR.includes(id)) toast('The first time, scan the code with your phone'); return open({ id }, true); };
export const linked = Object.entries(GROUPS).flatMap(([group, l]) => Object.entries(l).map(([id, name]) => ({ id, name, group, extra: true, open: () => id === 'discord' ? go(discord()) : start(id) })));
const flip = (name, about, get, set) => { const e = pick('button.row', async () => { await set(); e.draw(); }, h('span', name, h('small', about)), h('em')); e.draw = () => { e.lastChild.textContent = get(); }; e.draw(); return e; };

function messages() {
  const o = S.settings, rows = h('div.rows'), apps = h('div.rows'), note = h('p.quiet');
  const s = {
    el: h('div.panel.scroll', h('h1', 'Messages'), h('p.big', 'Shows new notifications that Discord, WhatsApp and other programs on this PC give to Windows. They stay on this PC, and Wii-mote doesn’t keep them.'), rows, note, apps),
    life() {
      note.textContent = !o.notes ? '' : ['Denied', 'Unspecified'].includes(life.access) ? 'Windows doesn’t allow it yet: Settings, Privacy & security, Notifications (or “User notification access”), let desktop apps in. Then switch this off and on.' : life.access === 'Missing' ? 'This Windows can’t do that.' : 'The program itself has to run on this PC with its notifications on. Which ones to show:';
      const l = o.notes ? [...new Set(['Discord', ...life.notes.map(n => n.app), ...Object.keys(o.noteApps)])] : [], had = [...apps.children].map(e => e.app).join();
      if (l.join() !== had) apps.replaceChildren(...l.map(a => { const e = flip(a, '', () => wanted(a) ? 'Shown' : 'Not shown', () => { o.noteApps[a] = !wanted(a); save(); }); e.app = a; return e; }));
    }, show() { s.life(); },
  };
  rows.append(flip('Messages from this PC’s programs', '', () => o.notes ? 'On' : 'Off', async () => { o.notes = !o.notes; await listen(); s.life(); }), flip('What they show', '', () => o.noteText ? 'Who and what' : 'Only which program', () => { o.noteText = !o.noteText; save(); }));
  return s;
}
/** Everything that can be connected */
export default function links() {
  const o = S.settings;
  const row = a => { const e = pick('button.row', () => { const on = o.extra.includes(a.id); o.extra = on ? o.extra.filter(x => x !== a.id) : [...o.extra, a.id]; o.hidden = o.hidden.filter(x => x !== a.id); save(); e.draw(); toast(on ? `${a.name} is off the home page` : `${a.name} is on the home page. Open it there to sign in`); }, h('span', a.name), h('em')); e.draw = () => { e.lastChild.textContent = o.extra.includes(a.id) ? 'Linked' : 'Link'; }; e.draw(); return e; };
  const mail = pick('button.row', () => go(boxes()), h('span', 'Mail', h('small', 'A short review of what’s new. Gmail, Yahoo, iCloud and others')), h('em')), notes = pick('button.row', () => go(messages()), h('span', 'Messages', h('small', 'New ones from Discord and other programs on this PC')), h('em'));
  const s = {
    el: h('div.panel.scroll', h('h1', 'Link apps'), h('div.rows', pick('button.row', () => go(discord()), h('span', 'Discord', h('small', 'Who’s online, and showing what you do on your profile')), h('em', 'Open')), mail, notes, flip('Now playing', 'Spotify and other players on this PC, with pause and skip', () => o.playing ? 'On' : 'Off', () => { o.playing = !o.playing; return listen(); })),
      Object.keys(GROUPS).map(g => [h('h2', g), h('div.rows.two', linked.filter(a => a.group === g).map(row))]), h('p.quiet', 'Apps open in a browser that belongs to Wii-mote and stays signed in. You sign in on their own pages: Wii-mote never sees those passwords. There, 1 switches the pointer on, and holding 2 brings up a keyboard.')),
    legend: () => [['a', 'Link or unlink'], ['b', 'Back']],
    life() { mail.lastChild.textContent = life.mail.boxes.length ? 'On' : 'Off'; notes.lastChild.textContent = o.notes ? 'On' : 'Off'; }, show() { s.life(); },
  };
  return s;
}
