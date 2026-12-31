'use strict';
const fs = require('node:fs'), path = require('node:path');
/**
 * Free games that people made for old consoles, from Homebrew Hub (https://hh.gbdev.io), the community's own library.
 * Only games and homebrew: patched copies of commercial games are left out.
 */
const API = 'https://hh3.gbdev.io/api/', okay = s => /^[\w-][\w.-]{0,100}$/.test(s || '');
const TYPES = /\.(gb|gbc|gba|nes)$/i;
class Retro {
  constructor(o) { this.o = o; this.seen = new Map(); }
  get(u) { return this.o.fetch(u, { headers: { 'User-Agent': this.o.agent }, signal: AbortSignal.timeout(30000) }); }
  async page({ platform, page = 1, title = '' }) {
    if (!['GB', 'GBC', 'GBA', 'NES'].includes(platform)) throw new Error('unknown');
    const r = await this.get(API + 'search?' + new URLSearchParams({ platform, typetag: 'game', results: 48, page, sort: 'title', order: 'asc', ...(title && { title }) }));
    if (!r.ok) throw new Error('Homebrew Hub answered with error ' + r.status);
    const d = await r.json(), items = [];
    for (const e of d.entries || []) {
      const f = (e.files || []).filter(x => TYPES.test(x.filename) && x.playable !== false), rom = (f.find(x => x.default) || f[0])?.filename;
      if (!okay(e.slug) || !rom || !/^(game|homebrew)$/.test(e.typetag || 'game') || (e.tags || []).some(t => /nsfw|hack/i.test(t))) continue;
      const base = e.basepath ? `https://hh3.gbdev.io/static/${e.basepath}/entries/${e.slug}/` : API + `entry/${e.slug}/`, who = e.developer, a = { slug: e.slug, name: e.title || e.slug, author: Array.isArray(who) ? who.map(w => w.name || w).join(', ') : who?.name || (typeof who === 'string' ? who : ''), about: (e.tags || []).slice(0, 3).join(', '), long: [e.description, e.license && `Licence: ${e.license}`].filter(Boolean).join('\n\n').slice(0, 1500), icon: e.screenshots?.[0] ? base + encodeURIComponent(e.screenshots[0]) : '', size: 0, version: '' };
      this.seen.set(e.slug, { ...a, rom, from: base + encodeURIComponent(rom) }); items.push({ ...a, here: !!this.file(e.slug) });
    }
    return { items, more: (d.page_current || page) < (d.page_total || 1) };
  }
  file(slug) { if (!okay(slug)) return ''; const d = path.join(this.o.dir, slug); try { const f = fs.readdirSync(d).find(x => TYPES.test(x)); return f ? path.join(d, f) : ''; } catch { return ''; } }
  installed() { let l = []; try { l = fs.readdirSync(this.o.dir); } catch { return []; } return l.filter(s => this.file(s)).map(slug => { let d = {}; try { d = JSON.parse(fs.readFileSync(path.join(this.o.dir, slug, 'about.json'), 'utf8')); } catch { /* the name will do */ } return { slug, name: d.name || slug, icon: d.icon || '', file: this.file(slug) }; }); }
  async install(slug) {
    const a = this.seen.get(slug);
    if (!a) throw new Error("It isn't there any more");
    const r = await this.get(a.from);
    if (!r.ok) throw new Error('Homebrew Hub answered with error ' + r.status);
    const b = Buffer.from(await r.arrayBuffer());
    if (b.length < 1024 || b.length > 7e7 || /^\s*</.test(b.toString('latin1', 0, 20))) throw new Error("That wasn't a game");
    const d = path.join(this.o.dir, slug);
    fs.mkdirSync(d, { recursive: true }); fs.writeFileSync(path.join(d, 'game' + path.extname(a.rom).toLowerCase()), b); fs.writeFileSync(path.join(d, 'about.json'), JSON.stringify({ name: a.name, icon: a.icon }));
  }
  remove(slug) { if (okay(slug)) fs.rmSync(path.join(this.o.dir, slug), { recursive: true, force: true }); }
}
module.exports = { Retro };
