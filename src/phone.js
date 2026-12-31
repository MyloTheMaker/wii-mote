'use strict';
const http = require('node:http'), os = require('node:os'), fs = require('node:fs'), path = require('node:path'), { randomBytes, timingSafeEqual } = require('node:crypto'), { EventEmitter } = require('node:events');
const BUTTONS = ['up', 'down', 'left', 'right', 'a', 'b', 'home', 'plus', 'minus', '1', '2'];
/**
 * A phone as a remote: a small page on the home network. Off until somebody turns it on. Its address has a secret in it,
 * so only who saw the code on the screen can use it. Events: pad({ b, down }), text(string), key('Enter' | 'Backspace')
 */
class Phone extends EventEmitter {
  constructor(o) { super(); this.o = o; this.down = new Map(); try { this.secret = fs.readFileSync(o.file, 'utf8').trim(); } catch { this.secret = ''; } }
  get running() { return !!this.server; }
  address() {
    const l = [];
    for (const [name, a] of Object.entries(os.networkInterfaces())) for (const i of a) if (i.family === 'IPv4' && !i.internal && !i.address.startsWith('169.254.')) l.push({ ip: i.address, bad: /vethernet|virtual|vmware|wsl|hyper-v|hamachi|tailscale|zerotier|vpn|docker/i.test(name) ? 2 : /^(192\.168|10\.)/.test(i.address) ? 0 : 1 });
    l.sort((a, b) => a.bad - b.bad);
    return l[0]?.ip || '';
  }
  state() { const ip = this.address(); return { on: this.running, url: this.running && ip ? `http://${ip}:${this.server.address().port}/${this.secret}` : '', seen: Date.now() - (this.heard || 0) < 60000 }; }
  async start() {
    if (this.server) return;
    if (!/^[0-9a-f]{20}$/.test(this.secret)) this.renew();
    const s = http.createServer((q, a) => this.answer(q, a)), listen = p => new Promise((ok, no) => { s.once('error', no); s.listen(p, '0.0.0.0', () => { s.off('error', no); ok(); }); });
    try { await listen(this.o.port ?? 47810); } catch { await listen(0); }
    this.server = s;
  }
  stop() { for (const b of this.down.keys()) this.let(b); if (this.server) { this.server.close(); this.server.closeAllConnections(); this.server = null; } }
  /** A new secret: phones that had the old one are out */
  renew() { this.secret = randomBytes(10).toString('hex'); fs.writeFileSync(this.o.file, this.secret); }
  /** A phone that goes away with a finger on a button mustn't leave it down. */
  press(b) { clearTimeout(this.down.get(b)); if (!this.down.has(b)) this.emit('pad', { b, down: true }); this.down.set(b, setTimeout(() => this.let(b), 1500)); }
  let(b) { if (!this.down.has(b)) return; clearTimeout(this.down.get(b)); this.down.delete(b); this.emit('pad', { b, down: false }); }
  answer(q, a) {
    const end = (code, body = '', type = 'text/plain') => { a.writeHead(code, { 'Content-Type': type, 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer', 'X-Frame-Options': 'DENY', 'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; connect-src 'self'" }); a.end(body); };
    const given = Buffer.from((q.url || '').split('/')[1] || ''), mine = Buffer.from(this.secret);
    if (given.length !== mine.length || !timingSafeEqual(given, mine)) return end(404);
    this.heard = Date.now();
    if (q.method === 'GET') return end(200, fs.readFileSync(path.join(__dirname, 'phone.html')), 'text/html; charset=utf-8');
    if (q.method !== 'POST') return end(405);
    let s = '';
    q.on('data', d => { s += d; if (s.length > 2000) q.destroy(); });
    q.on('end', () => {
      let m; try { m = JSON.parse(s); } catch { return end(400); }
      if (BUTTONS.includes(m.b)) { if (m.down) this.press(m.b); else this.let(m.b); } else if (typeof m.text === 'string') this.emit('text', m.text.replace(/[\p{Cc}]/gu, '').slice(0, 200)); else if (['Enter', 'Backspace'].includes(m.key)) this.emit('key', m.key);
      end(204);
    });
  }
}
module.exports = { Phone };
