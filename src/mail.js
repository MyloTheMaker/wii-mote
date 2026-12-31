'use strict';
const tls = require('node:tls'), fs = require('node:fs'), { randomUUID } = require('node:crypto');
/** Looks at new mail, and only looks: the inbox is opened read-only (EXAMINE) and nothing gets marked as read (PEEK). */
const HOSTS = { gmail: 'imap.gmail.com', yahoo: 'imap.mail.yahoo.com', icloud: 'imap.mail.me.com', aol: 'imap.aol.com', gmx: 'imap.gmx.com', fastmail: 'imap.fastmail.com' };
const quote = s => { if (!s || /[^\x20-\x7e]/.test(s)) throw new Error('Only plain letters, numbers and signs work here'); return '"' + s.replace(/[\\"]/g, '\\$&') + '"'; };

class Imap {
  constructor(host, o = {}) {
    this.buf = Buffer.alloc(0); this.n = 0; this.lines = []; this.wait = null; this.size = 0;
    this.s = (o.connect || tls.connect)({ host, port: o.port || 993, servername: host, ...o.tls });
    this.s.setTimeout(20000, () => this.fail(new Error('The mail server does not answer')));
    this.s.on('data', b => { this.size += b.length; if (this.size > 2e7) return this.fail(new Error('Too much mail at once')); this.buf = Buffer.concat([this.buf, b]); this.eat(); });
    this.s.on('error', e => this.fail(e)); this.s.on('close', () => this.fail(new Error('The mail server hung up')));
  }
  fail(e) { this.dead ||= e; const w = this.wait; this.wait = null; this.s.destroy(); w?.no(this.dead); }
  /** One answer is a line, and wherever that says {n}, n bytes of anything and then more line. */
  eat() {
    for (;;) {
      let at = 0, text = ''; const parts = [];
      for (;;) {
        const e = this.buf.indexOf('\r\n', at); if (e < 0) return;
        const l = this.buf.toString('latin1', at, e), m = /\{(\d+)\}$/.exec(l); at = e + 2; text += l;
        if (!m) break;
        if (this.buf.length < at + +m[1]) return;
        parts.push(this.buf.subarray(at, at + +m[1])); at += +m[1];
      }
      this.buf = this.buf.subarray(at); this.got(text, parts);
    }
  }
  got(text, parts) {
    const w = this.wait; if (!w) return;
    if (w.tag && !text.startsWith(w.tag + ' ')) { this.lines.push({ text, parts }); return; }
    this.wait = null; const l = this.lines; this.lines = [];
    if (!w.tag || / OK\b/i.test(text)) w.ok(l); else w.no(Object.assign(new Error(text.replace(/^\S+ (NO|BAD)\s*(\[[^\]]*\])?\s*/i, '').slice(0, 200)), { refused: true }));
  }
  next(tag) { return this.dead ? Promise.reject(this.dead) : new Promise((ok, no) => { this.wait = { tag, ok, no }; }); }
  hello() { return this.next(''); }
  ask(line) { const tag = 'w' + ++this.n, p = this.next(tag); if (!this.dead) this.s.write(`${tag} ${line}\r\n`); return p; }
  end() { this.dead ||= new Error('closed'); try { this.s.end('w0 LOGOUT\r\n'); } catch { /* gone already */ } }
}

// ---- what a mail is made of
const decode = (b, charset) => { try { return new TextDecoder(charset || 'utf-8').decode(b); } catch { return b.toString('latin1'); } };
const qp = s => Buffer.from(s.replace(/=\r?\n/g, '').replace(/=([0-9a-f]{2})/gi, (_, h) => String.fromCharCode(parseInt(h, 16))), 'latin1');
/** =?utf-8?B?...?= */
const words = s => s.replace(/(\?=)\s+(=\?)/g, '$1$2').replace(/=\?([^?*]+)(?:\*[^?]*)?\?([bq])\?([^?]*)\?=/gi, (_, c, how, t) => decode(/b/i.test(how) ? Buffer.from(t, 'base64') : qp(t.replace(/_/g, ' ')), c));
const clean = s => s.replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff]+/g, ' ').replace(/\s+/g, ' ').trim();
function headers(t) { const d = {}; for (const l of t.replace(/\r?\n[ \t]+/g, ' ').split(/\r?\n/)) { const i = l.indexOf(':'); if (i > 0) d[l.slice(0, i).toLowerCase()] ??= l.slice(i + 1).trim(); } return d; }
const raw = b => { const s = b.toString('latin1'); return /[\x80-\xff]/.test(s) ? decode(b) : s; };
function sender(f) { const m = /^(.*?)<([^>]*)>/.exec(f || ''), mail = clean(m ? m[2] : f || '').toLowerCase(), n = clean(words((m ? m[1] : '').trim().replace(/^"|"$/g, '').replace(/\\(.)/g, '$1'))); return { name: n || mail.split('@')[0], mail }; }
const plain = t => t.replace(/<(style|script|head|title)\b[\s\S]*?<\/\1>/gi, ' ').replace(/<!--[\s\S]*?-->/g, ' ').replace(/<br\b[^>]*>|<\/(p|div|tr|h\d|li)>/gi, '\n').replace(/<[^>]*>/g, ' ').replace(/&nbsp;|&zwnj;|&#8199;|&#847;/gi, ' ').replace(/&#(x?)([0-9a-f]+);/gi, (_, x, n) => { try { return String.fromCodePoint(parseInt(n, x ? 16 : 10)); } catch { return ' '; } }).replace(/&lt;/gi, '<').replace(/&gt;/gi, '>').replace(/&quot;/gi, '"').replace(/&(apos|rsquo|lsquo);/gi, '’').replace(/&amp;/gi, '&');
const tidy = t => t.replace(/[\u200b-\u200f\u202a-\u202e\u2066-\u2069\u034f\u00ad\ufeff]/g, '').replace(/https?:\/\/\S{40,}/g, u => { try { return `(${new URL(u).hostname})`; } catch { return ''; } }).replace(/[ \t\u00a0]+/g, ' ').replace(/ *\r?\n */g, '\n').replace(/\n{3,}/g, '\n\n').trim();
/** The words of a mail. No pictures, no links that tell anyone it was read. */
function body(b, deep = 0) {
  const s = b.toString('latin1'), i = s.search(/\r?\n\r?\n/); if (i < 0 || deep > 6) return { text: '', html: '' };
  const h = headers(s.slice(0, i)), rest = s.slice(i).replace(/^\r?\n\r?\n/, ''), type = h['content-type'] || 'text/plain';
  if (/^multipart\//i.test(type)) {
    const edge = /boundary="?([^";]+)"?/i.exec(type)?.[1], out = { text: '', html: '' }; if (!edge) return out;
    for (const p of ('\r\n' + rest).split('\n--' + edge).slice(1)) { if (p.startsWith('--')) break; const x = body(Buffer.from(p.replace(/^[^\n]*\n/, ''), 'latin1'), deep + 1); out.text ||= x.text; out.html ||= x.html; }
    return out;
  }
  if (!/^text\/(plain|html)/i.test(type) || /^attachment/i.test(h['content-disposition'] || '')) return { text: '', html: '' };
  const how = h['content-transfer-encoding'] || '', t = decode(/base64/i.test(how) ? Buffer.from(rest, 'base64') : /quoted/i.test(how) ? qp(rest) : Buffer.from(rest, 'latin1'), /charset="?([^";\s]+)/i.exec(type)?.[1]);
  return /html/i.test(type) ? { text: '', html: tidy(plain(t)) } : { text: tidy(t), html: '' };
}

// ---- the brief: worked out here, by simple rules. No mail goes to anybody for it.
const USEFUL = [['code', /\b(verification|security|login|sign-?in|one-?time|access) code\b|\bcode is\b|\bnew sign-?in\b|\bsecurity alert\b|password (was )?(reset|changed)/i], ['parcel', /\b(shipped|delivered|delivery|out for delivery|package|parcel|tracking|has arrived|dispatched)\b/i], ['bill', /\b(invoice|receipt|bill|payment|statement|refund|renewal|due (on|soon|date))\b/i], ['date', /\b(appointment|reservation|booking|itinerary|reminder|invitation|invited you|check-?in|rescheduled)\b/i]];
function kind(m) {
  const machine = m.list || m.auto || /(^|[._-])(no-?reply|do-?not-?reply|notifications?|news(letter)?|marketing|mailer|updates?|alerts?|info|hello|team|support|offers?|promo)([._+-]|@|\d)/i.test(m.mail);
  if (!machine) return 'person';
  return USEFUL.find(([, r]) => r.test(m.subject))?.[0] || 'rest';
}
const list = l => l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' and ' + l.at(-1);
/** One or two sentences about all of it */
function brief(l) {
  if (!l.length) return 'Nothing new in your mail.';
  const of = k => l.filter(m => m.kind === k), many = (n, a, b) => n === 1 ? a : `${n} ${b}`, who = [...new Set(of('person').map(m => m.name))], out = [];
  if (who.length) out.push(`${list(who.length > 3 ? [...who.slice(0, 3), `${who.length - 3} more`] : who)} wrote to you.`);
  const things = [['date', 'something with a date', 'things with a date'], ['parcel', 'news about a parcel', 'mails about parcels'], ['bill', 'a bill or receipt', 'bills or receipts'], ['code', 'a sign-in or security mail', 'sign-in or security mails']].map(([k, a, b]) => [of(k).length, a, b]).filter(x => x[0]).map(x => many(...x));
  if (things.length) out.push(`There's ${list(things)}.`);
  const rest = of('rest').length; if (rest) out.push(out.length ? `${rest === 1 ? 'One more is' : `The other ${rest} are`} newsletters and the like.`.replace('One more is newsletters and the like', 'One more is a newsletter or the like') : `${rest === 1 ? 'One new mail, a newsletter or the like' : `${rest} new mails, all newsletters and the like`}.`);
  return out.join(' ');
}

const MONTHS = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');
class Mail {
  /** o: { file, lock(text) → Buffer, open(Buffer) → text, or null when this PC can't keep a secret, imap: for tests } */
  constructor(o) { this.o = o; this.items = []; this.at = 0; this.bad = {}; this.list = []; try { this.list = JSON.parse(o.open(fs.readFileSync(o.file))); } catch { /* none, or from another PC */ } }
  save() { if (!this.list.length) { fs.rmSync(this.o.file, { force: true }); return; } fs.writeFileSync(this.o.file + '.new', this.o.lock(JSON.stringify(this.list))); fs.renameSync(this.o.file + '.new', this.o.file); }
  async with(a, f) { const c = new Imap(a.host, this.o.imap); try { await c.hello(); await c.ask(`LOGIN ${quote(a.user)} ${quote(a.pass)}`); await c.ask('EXAMINE INBOX'); return await f(c); } finally { c.end(); } }
  async add({ kind, user, pass, host }) {
    if (!this.o.lock) throw new Error('Windows can’t keep the password safe on this PC, so it isn’t kept');
    const h = kind === 'other' ? String(host || '').trim().toLowerCase() : HOSTS[kind]; if (!/^[a-z0-9.-]+\.[a-z]{2,}$/.test(h || '')) throw new Error('That isn’t a mail server');
    const a = { id: randomUUID(), host: h, user: String(user).trim(), pass: kind === 'other' ? String(pass) : String(pass).replace(/\s/g, '') };
    await this.with(a, async () => {});
    this.list = [...this.list.filter(x => x.user !== a.user || x.host !== a.host), a]; this.save(); await this.look();
  }
  remove(id) { this.list = this.list.filter(a => a.id !== id); this.items = this.items.filter(m => m.box !== id); delete this.bad[id]; this.save(); }
  forget() { this.list = []; this.items = []; this.save(); }
  async fresh(a) {
    return this.with(a, async c => {
      const d = new Date(Date.now() - 864e5), found = (await c.ask(`UID SEARCH UNSEEN SINCE ${d.getDate()}-${MONTHS[d.getMonth()]}-${d.getFullYear()}`)).filter(l => /^\* SEARCH/i.test(l.text)).flatMap(l => l.text.match(/\d+/g) || []);
      const ids = found.map(Number).sort((x, y) => y - x).slice(0, 60); if (!ids.length) return [];
      const l = await c.ask(`UID FETCH ${ids.join(',')} (UID BODY.PEEK[HEADER.FIELDS (FROM SUBJECT DATE LIST-UNSUBSCRIBE LIST-ID PRECEDENCE AUTO-SUBMITTED)])`);
      return l.filter(x => /^\* \d+ FETCH/i.test(x.text) && x.parts[0]).map(x => {
        const h = headers(raw(x.parts[0])), s = sender(h.from), m = { box: a.id, uid: +/UID (\d+)/i.exec(x.text)?.[1], ...s, subject: clean(words(h.subject || '')).slice(0, 200) || 'No subject', at: Date.parse(h.date) || 0, list: !!(h['list-unsubscribe'] || h['list-id'] || /bulk|list/i.test(h.precedence || '')), auto: /auto/i.test(h['auto-submitted'] || '') };
        return { ...m, kind: kind(m) };
      }).filter(m => m.uid);
    });
  }
  look() { return this.busy ||= (async () => { try { const all = await Promise.all(this.list.map(async a => { try { const l = await this.fresh(a); delete this.bad[a.id]; return l; } catch (e) { this.bad[a.id] = e.refused ? 'Signing in was refused. Link it again with a new app password' : 'Couldn’t reach the mail server'; return this.items.filter(m => m.box === a.id); } })); const rank = m => m.kind === 'person' ? 0 : m.kind === 'rest' ? 2 : 1; this.items = all.flat().filter(m => this.list.some(a => a.id === m.box)).sort((x, y) => rank(x) - rank(y) || y.at - x.at); this.at = Date.now(); } finally { this.busy = null; } })(); }
  async read({ box, uid }) { const a = this.list.find(x => x.id === box); if (!a || !Number.isInteger(uid)) return ''; return this.with(a, async c => { const l = await c.ask(`UID FETCH ${uid} (UID BODY.PEEK[]<0.150000>)`), b = l.find(x => x.parts[0])?.parts[0]; if (!b) return ''; const t = body(b); return (t.text || t.html).slice(0, 6000); }); }
  /** What the pages get. Never the password. */
  state() { return { boxes: this.list.map(a => ({ id: a.id, user: a.user, bad: this.bad[a.id] || '' })), items: this.items.map(({ list, auto, ...m }) => m), brief: this.list.length ? brief(this.items) : '', at: this.at, able: !!this.o.lock }; }
}
module.exports = { Mail, Imap, HOSTS, words, body, kind, brief, sender };
