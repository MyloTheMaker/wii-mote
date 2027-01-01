'use strict';
const fs = require('node:fs'), path = require('node:path'), { createHmac, randomBytes } = require('node:crypto');
const keep = require('./keep');
const KIND = { video: { '.mp4': 'video/mp4', '.m4v': 'video/mp4', '.mov': 'video/mp4', '.webm': 'video/webm', '.mkv': 'video/x-matroska', '.ogv': 'video/ogg', '.avi': 'video/x-msvideo', '.wmv': 'video/x-ms-wmv' }, music: { '.mp3': 'audio/mpeg', '.m4a': 'audio/mp4', '.aac': 'audio/aac', '.flac': 'audio/flac', '.wav': 'audio/wav', '.ogg': 'audio/ogg', '.opus': 'audio/ogg', '.oga': 'audio/ogg' }, photo: { '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.gif': 'image/gif', '.bmp': 'image/bmp', '.avif': 'image/avif' } };
const kindOf = f => { const x = path.extname(f).toLowerCase(); return Object.keys(KIND).find(k => KIND[k][x]) || ''; };
const order = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });
/** .srt to what a <track> takes */
const vtt = t => 'WEBVTT\n\n' + t.replace(/^\ufeff/, '').replace(/^WEBVTT[^\n]*\n/, '').replace(/\r\n?/g, '\n').replace(/(\d{1,2}:\d\d:\d\d),(\d{3})/g, '$1.$2').replace(/\{\\[^}]*\}|<\/?font[^>]*>/gi, '').trim() + '\n';
const text = b => { if (b[0] === 0xff && b[1] === 0xfe) return b.toString('utf16le'); try { return new TextDecoder('utf-8', { fatal: true }).decode(b); } catch { return new TextDecoder('windows-1252').decode(b); } };
/** Which part of a file is asked for: [from, to], null for all of it, false when there's no such part */
function part(header, size) {
  const m = /^bytes=(\d*)-(\d*)$/.exec(header || ''); if (!m || (!m[1] && !m[2])) return null;
  const from = m[1] ? +m[1] : Math.max(0, size - +m[2]), to = m[1] && m[2] ? Math.min(+m[2], size - 1) : size - 1;
  return from <= to && from < size ? [from, to] : false;
}
/** The PC's own films, music and photos. Only what's in the folders somebody chose, and it only reads them. */
class Library {
  /** o: { file, thumb(path) → Buffer or null } */
  constructor(o) { this.o = o; this.key = randomBytes(32); this.ids = new Map(); this.d = keep.read(o.file); if (!Array.isArray(this.d.folders)) this.d.folders = []; this.d.seen = this.d.seen && typeof this.d.seen === 'object' ? this.d.seen : {}; }
  save() { keep.write(this.o.file, this.d); }
  /** Pages know files only by these names, which change with every start. */
  id(f) { const i = createHmac('sha256', this.key).update(f).digest('hex').slice(0, 32); this.ids.set(i, f); return i; }
  add(l) { for (const f of l) { const d = path.resolve(f); if (!this.d.folders.includes(d) && fs.existsSync(d)) this.d.folders.push(d); } this.save(); return this.list(''); }
  drop(id) { const f = this.ids.get(id); this.d.folders = this.d.folders.filter(d => d !== f); this.save(); return this.list(''); }
  async read(dir) { try { return (await fs.promises.readdir(dir, { withFileTypes: true })).filter(e => !/^[.$~]|^desktop\.ini$|^thumbs\.db$/i.test(e.name)); } catch { return []; } }
  async list(id) {
    if (!id) return { name: '', items: this.d.folders.map(f => ({ id: this.id(f), kind: 'folder', root: true, name: path.basename(f) || f, where: path.dirname(f) })) };
    const dir = this.ids.get(id); if (!dir) return { name: '', items: [], gone: true };
    const l = await this.read(dir), by = (a, b) => order.compare(a.name, b.name), files = new Set(l.map(e => e.name.toLowerCase()));
    const folders = l.filter(e => e.isDirectory()).map(e => ({ id: this.id(path.join(dir, e.name)), kind: 'folder', name: e.name })).sort(by);
    const items = l.filter(e => e.isFile() && kindOf(e.name)).slice(0, 3000).map(e => {
      const f = path.join(dir, e.name), kind = kindOf(e.name), was = this.d.seen[f], base = path.parse(e.name).name.toLowerCase();
      const subs = kind === 'video' ? l.filter(s => s.isFile() && /\.(srt|vtt)$/i.test(s.name) && (path.parse(s.name).name.toLowerCase() + '.').startsWith(base + '.')).slice(0, 12).map(s => ({ id: this.id(path.join(dir, s.name)), name: path.parse(s.name).name.slice(base.length).replace(/^\./, '') || 'On' })) : [];
      return { id: this.id(f), kind, name: path.parse(e.name).name, t: was?.t || 0, d: was?.d || 0, subs };
    }).sort(by);
    return { name: path.basename(dir) || dir, items: [...folders, ...items] };
  }
  seen({ id, t, d }) { const f = this.ids.get(id); if (!f || !(d > 0) || !(t >= 0)) return; delete this.d.seen[f]; if (t > 15 && t < d * .95) this.d.seen[f] = { t: Math.floor(t), d: Math.floor(d) }; const k = Object.keys(this.d.seen); if (k.length > 500) for (const x of k.slice(0, k.length - 500)) delete this.d.seen[x]; this.save(); }
  /** Some photos from anywhere in the folders */
  async photos(n = 60) {
    const out = [], todo = [...this.d.folders]; let looked = 0;
    while (todo.length && looked < 400 && out.length < 4000) { const dir = todo.splice(Math.floor(Math.random() * todo.length), 1)[0]; looked++; for (const e of await this.read(dir)) { if (e.isDirectory()) todo.push(path.join(dir, e.name)); else if (e.isFile() && kindOf(e.name) === 'photo') out.push(path.join(dir, e.name)); } }
    for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; }
    return out.slice(0, n).map(f => this.id(f));
  }
  /** Answers /media/<id>, /media/<id>/small and /media/<id>/words */
  async serve(q, a, rest) {
    const [id, what] = rest.split('/'), f = this.ids.get(id), no = c => { a.writeHead(c); a.end(); }, head = { 'X-Content-Type-Options': 'nosniff', 'Cross-Origin-Resource-Policy': 'same-origin', 'Cache-Control': 'private, max-age=3600' };
    if (!f || !/^(GET|HEAD)$/.test(q.method)) return no(404);
    let s; try { s = await fs.promises.stat(f); } catch { return no(404); } if (!s.isFile()) return no(404);
    if (what === 'words') { if (!/\.(srt|vtt)$/i.test(f) || s.size > 5e6) return no(404); a.writeHead(200, { ...head, 'Content-Type': 'text/vtt; charset=utf-8' }); return a.end(vtt(text(await fs.promises.readFile(f)))); }
    const kind = kindOf(f); if (!kind) return no(404);
    if (what === 'small') { const b = await Promise.resolve(this.o.thumb?.(f)).catch(() => null); if (b) { a.writeHead(200, { ...head, 'Content-Type': 'image/jpeg' }); return a.end(b); } if (kind !== 'photo' || s.size > 15e6) return no(404); }
    else if (what) return no(404);
    const r = part(q.headers.range, s.size); if (r === false) { a.writeHead(416, { 'Content-Range': `bytes */${s.size}` }); return a.end(); }
    const [from, to] = r || [0, s.size - 1]; a.writeHead(r ? 206 : 200, { ...head, 'Content-Type': KIND[kind][path.extname(f).toLowerCase()], 'Accept-Ranges': 'bytes', 'Content-Length': Math.max(0, to - from + 1), ...(r && { 'Content-Range': `bytes ${from}-${to}/${s.size}` }) });
    if (q.method === 'HEAD' || !s.size) return a.end();
    const st = fs.createReadStream(f, { start: from, end: to }); st.on('error', () => a.destroy()); a.on('close', () => st.destroy()); st.pipe(a);
  }
}
module.exports = { Library, vtt, part, kindOf };
