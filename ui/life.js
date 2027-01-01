import { S, now, toast, save } from './core.js';
/** What's going on around the PC: mail, messages from other programs, and what's playing. Every one is off until it's switched on. */
export const life = { mail: { boxes: [], items: [], brief: '', at: 0, able: true }, notes: [], media: null, servers: [], access: '' };
const changed = () => now()?.life?.();
const CHAT = /discord|whatsapp|telegram|signal|messenger|instagram|slack|teams|snapchat|skype|element|phone link|messages|guilded|line$/i;
/** Whether messages from this program are wanted: the ones people write in, unless somebody chose otherwise. */
export const wanted = app => S.settings.noteApps[app] ?? CHAT.test(app);
export const messages = () => life.notes.filter(n => wanted(n.app));
export const appName = id => /spotify/i.test(id) ? 'Spotify' : /edge/i.test(id) ? 'Edge' : /chrome/i.test(id) ? 'Chrome' : /firefox|308046B0AF4A39CB/i.test(id) ? 'Firefox' : /applemusic|itunes/i.test(id) ? 'Apple Music' : /zunemusic/i.test(id) ? 'Media Player' : /vlc/i.test(id) ? 'VLC' : id.replace(/^.*[\\/]|\.exe$|_.*$|!.*$/gi, '').slice(0, 24);
/** Music of Wii-mote's own comes before what other programs play. */
let others = null, own = null, steer = null;
export const mine = (m, f) => { own = m; steer = f; life.media = own?.on ? own : others?.on ? others : own || others; changed(); };
hub.on('media', m => { others = m; mine(own, steer); });
hub.on('access', a => { life.access = a; changed(); });
hub.on('gone', id => { life.notes = life.notes.filter(n => n.id !== id); changed(); });
hub.on('note', n => {
  life.notes = [n, ...life.notes.filter(x => x.id !== n.id)].sort((a, b) => b.at - a.at).slice(0, 60);
  if (!n.old && wanted(n.app)) toast(S.settings.noteText ? `${n.app}: ${n.title}${n.text ? `, ${n.text}`.slice(0, 90) : ''}` : `Something new in ${n.app}`);
  changed();
});
hub.on('mail', m => { life.mail = m; changed(); });
export const control = what => { if (own && life.media === own) steer(what); else hub.ask('media', what); };
/** Tells the app itself what may be listened to */
export const listen = async () => { save(); const r = await hub.ask('listen', { notes: S.settings.notes, media: S.settings.playing }); life.notes = r.notes; others = r.media; mine(own, steer); life.access = r.access; changed(); };
export async function begin() { listen(); life.mail = await hub.ask('mail'); changed(); }
export function hello() { const t = new Date().getHours(), n = S.settings.name; return `${t < 5 ? 'Up late' : `Good ${t < 12 ? 'morning' : t < 18 ? 'afternoon' : 'evening'}`}${n ? `, ${n}` : ''}`; }
export const ago = t => { const m = Math.round((Date.now() - t) / 6e4); return !t ? '' : m < 1 ? 'just now' : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : 'yesterday'; };
