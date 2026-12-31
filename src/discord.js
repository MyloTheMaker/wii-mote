'use strict';
const net = require('node:net'), path = require('node:path');
/** Who's online in a server. Discord gives that to anyone, for servers that have their widget switched on. No sign-in, no token. */
const API = 'https://discord.com/api/v10', SNOW = /^\d{17,20}$/;
const words = (s, n) => String(s ?? '').replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, '').trim().slice(0, n);
/** Wii-mote's own number at Discord. Not a secret: every app sends its own along. */
const APP = '1588198446148485234';
class Servers {
  constructor(o) { this.o = o; this.kept = new Map(); }
  async get(u) { const r = await this.o.fetch(API + u, { signal: AbortSignal.timeout(12000) }); return { code: r.status, d: await r.json().catch(() => ({})) }; }
  /** An invite or a server's ID, as people have it */
  async find(text) {
    const t = String(text).trim(); let id = SNOW.test(t) ? t : '', name = '';
    if (!id) {
      const c = /^(?:https?:\/\/)?(?:www\.)?(?:discord\.gg|discord(?:app)?\.com\/invite)\/([\w-]{2,100})\/?(?:\?.*)?$/i.exec(t)?.[1] || (/^[\w-]{2,100}$/.test(t) ? t : ''); if (!c) return { problem: 'That isn’t an invite or a server ID' };
      const r = await this.get('/invites/' + encodeURIComponent(c)); if (r.code === 404) return { problem: 'Discord doesn’t know that invite. Big and small letters matter' }; if (r.code !== 200 || !SNOW.test(r.d.guild?.id || '')) return { problem: 'Discord didn’t answer. Try again in a moment' };
      id = r.d.guild.id; name = words(r.d.guild.name, 60);
    }
    const s = await this.look(id, true); return s.problem && !s.off ? s : { ...s, id, name: s.name || name || 'Server ' + id.slice(-4) };
  }
  async look(id, now) {
    if (!SNOW.test(id)) return { problem: 'That isn’t a server' };
    const k = this.kept.get(id); if (k && !now && Date.now() - k.at < 60e3) return k.v;
    let v; try {
      const r = await this.get(`/guilds/${id}/widget.json`);
      if (r.code === 403) v = { id, off: true, problem: 'Its owner has to switch on the server widget first' }; else if (r.code === 404) v = { id, problem: 'Discord doesn’t know that server' }; else if (r.code !== 200) throw new Error(String(r.code));
      else { const rooms = new Map((r.d.channels || []).map(c => [c.id, words(c.name, 40)])); v = { id, name: words(r.d.name, 60), count: +r.d.presence_count || 0, people: (r.d.members || []).slice(0, 100).map(m => ({ name: words(m.nick || m.username, 40), status: ['online', 'idle', 'dnd'].includes(m.status) ? m.status : 'online', doing: words(m.game?.name || m.activity?.name, 60), room: rooms.get(m.channel_id) || '', face: /^https:\/\/cdn\.discordapp\.com\//.test(m.avatar_url || '') ? m.avatar_url : '' })).sort((a, b) => !!b.room - !!a.room || !!b.doing - !!a.doing || a.name.localeCompare(b.name)) }; }
    } catch { v = k ? k.v : { id, problem: 'Couldn’t reach Discord' }; }
    this.kept.set(id, { at: Date.now(), v }); return v;
  }
}

/** Tells the Discord app on this PC what to show on somebody's profile. Only through its own local door, meant for that. */
const door = i => process.platform === 'win32' ? `\\\\.\\pipe\\discord-ipc-${i}` : path.join(process.env.XDG_RUNTIME_DIR || '/tmp', 'discord-ipc-' + i);
class Presence {
  constructor(o = {}) { this.o = o; this.id = ''; this.what = null; this.state = 'off'; this.name = ''; this.told = undefined; }
  /** id: the application's number at Discord, '' for off */
  use(id) { id = SNOW.test(id) ? id : ''; if (id === this.id) return; this.id = id; this.close(); if (id) this.open(); }
  close() { clearTimeout(this.again); const s = this.s; this.s = null; this.told = undefined; this.name = ''; this.state = this.id ? 'waiting' : 'off'; if (s) { s.removeAllListeners('close'); s.end(); setTimeout(() => s.destroy(), 300).unref?.(); } }
  open(i = 0) {
    if (!this.id || this.s) return; const s = net.connect((this.o.door || door)(i)); let buf = Buffer.alloc(0), ok = false;
    s.on('error', () => {}); this.s = s;
    s.on('connect', () => { ok = true; this.write(0, { v: 1, client_id: this.id }); });
    s.on('data', b => { buf = Buffer.concat([buf, b]); while (buf.length >= 8) { const op = buf.readUInt32LE(0), n = buf.readUInt32LE(4); if (n > 1e6) return s.destroy(); if (buf.length < 8 + n) return; let d; try { d = JSON.parse(buf.toString('utf8', 8, 8 + n)); } catch { d = {}; } buf = buf.subarray(8 + n);
      if (op === 3) this.write(4, d); else if (op === 2) { this.state = d.code === 4000 ? 'wrong' : 'waiting'; s.end(); } else if (d.evt === 'READY') { this.state = 'on'; this.name = words(d.data?.user?.global_name || d.data?.user?.username, 40); this.told = undefined; this.show(this.what); } } });
    s.on('close', () => { if (this.s !== s) return; this.s = null; this.told = undefined; if (!ok && i < 9) return this.open(i + 1); if (this.state === 'wrong') return; this.state = 'waiting'; this.again = setTimeout(() => this.open(), this.o.retry || 20000); this.again.unref?.(); });
  }
  write(op, d) { const b = Buffer.from(JSON.stringify(d)), h = Buffer.alloc(8); h.writeUInt32LE(op, 0); h.writeUInt32LE(b.length, 4); if (this.s?.writable) this.s.write(Buffer.concat([h, b])); }
  /** what: { details, state } or null for nothing */
  show(what) {
    const same = JSON.stringify(what) === JSON.stringify(this.what); this.what = what; if (!same) this.since = Date.now(); if (this.state !== 'on') return;
    const t = JSON.stringify(what); if (t === this.told) return; this.told = t; const two = x => { const w = words(x, 120); return w.length > 1 ? w : undefined; };
    this.write(1, { cmd: 'SET_ACTIVITY', nonce: String(Date.now()), args: { pid: process.pid, activity: what ? { details: two(what.details), state: two(what.state), timestamps: { start: this.since || Date.now() } } : null } });
  }
}
module.exports = { APP, Servers, Presence, door };
