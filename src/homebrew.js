'use strict';
const fs = require('node:fs'), path = require('node:path'), { createHash } = require('node:crypto');
const { unzip } = require('./unzip');
/**
 * An Open Shop Channel client: free programs and games that people made for the Wii. All credit to the Open Shop Channel
 * Team and Repository Manager. https://oscwii.org
 */
const API = 'https://hbb1.oscwii.org/api/v4/contents';
const ours = u => { try { const x = new URL(u); return x.protocol === 'https:' && (x.hostname === 'oscwii.org' || x.hostname.endsWith('.oscwii.org')); } catch { return false; } };
const okay = slug => /^[\w.+ -]{1,80}$/.test(slug || '') && !/^\.+$/.test(slug);

class Homebrew {
  /** o: { fetch, dir, agent }. Every app gets a folder of its own in dir, which is also its SD card. */
  constructor(o) { this.o = o; this.apps = new Map(); }
  get(u) { return this.o.fetch(u, { headers: { 'User-Agent': this.o.agent } }); }
  async list() {
    if (!this.apps.size) {
      const r = await this.get(API);
      if (!r.ok) throw new Error('The Open Shop Channel answered with error ' + r.status);
      for (const a of await r.json()) if (okay(a.slug) && ours(a.assets?.archive?.url) && /^(dol|elf)$/.test(a.package_type)) this.apps.set(a.slug, a);
    }
    return [...this.apps.values()].map(a => ({ slug: a.slug, name: a.name || a.slug, author: a.author || '', category: a.category || '', about: a.description?.short || '', long: (a.description?.long || '').slice(0, 1500), icon: ours(a.assets.icon?.url) ? a.assets.icon.url : '', size: a.assets.archive.size || 0, version: a.version || '', date: a.release_date || 0, here: !!this.file(a.slug) }));
  }
  /** The program itself, if it's here */
  file(slug) { if (!okay(slug)) return ''; for (const t of ['dol', 'elf']) { const f = path.join(this.o.dir, slug, 'sd', 'apps', slug, 'boot.' + t); if (fs.existsSync(f)) return f; } return ''; }
  installed() {
    let l = []; try { l = fs.readdirSync(this.o.dir); } catch { return []; }
    return l.filter(s => this.file(s)).map(slug => { let d = {}; try { d = JSON.parse(fs.readFileSync(path.join(this.o.dir, slug, 'about.json'), 'utf8')); } catch { /* the name will do */ } return { slug, name: d.name || slug, icon: d.icon || '', file: this.file(slug), sd: path.join(this.o.dir, slug, 'sd'), card: path.join(this.o.dir, slug, 'sd.raw') }; });
  }
  async install(slug) {
    const a = this.apps.get(slug), z = a?.assets.archive;
    if (!a) throw new Error("It isn't there any more");
    if (z.size > 1e9) throw new Error('It is too large');
    const r = await this.get(z.url);
    if (!r.ok) throw new Error('The Open Shop Channel answered with error ' + r.status);
    const buf = Buffer.from(await r.arrayBuffer());
    if (z.hash && createHash('md5').update(buf).digest('hex') !== z.hash.toLowerCase()) throw new Error('The download was damaged');
    const to = path.join(this.o.dir, slug);
    try {
      unzip(buf, path.join(to, 'sd'));
      if (!this.file(slug)) throw new Error("There's no program in it");
    } catch (e) { fs.rmSync(to, { recursive: true, force: true }); throw e; }
    fs.writeFileSync(path.join(to, 'about.json'), JSON.stringify({ name: a.name, icon: ours(a.assets.icon?.url) ? a.assets.icon.url : '' }));
  }
  remove(slug) { if (okay(slug)) fs.rmSync(path.join(this.o.dir, slug), { recursive: true, force: true }); }
}
module.exports = { Homebrew };
