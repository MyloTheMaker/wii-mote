'use strict';
const fs = require('node:fs'), path = require('node:path'), { createHash, randomUUID } = require('node:crypto');

/** What makes up a face, in the order Nintendo's Mii Studio wants it. Every one is a number from 0 up to the one here. */
const PARTS = {
  facial_hair_color: 99, beard_goatee: 5, body_weight: 127, eye_stretch: 6, eye_color: 99, eye_rotation: 7, eye_size: 7, eye_type: 59, eye_horizontal: 12, eye_vertical: 18,
  eyebrow_stretch: 6, eyebrow_color: 99, eyebrow_rotation: 11, eyebrow_size: 8, eyebrow_type: 23, eyebrow_horizontal: 12, eyebrow_vertical: 18, face_color: 9, face_makeup: 11, face_type: 11,
  face_wrinkles: 11, favorite_color: 11, gender: 1, glasses_color: 99, glasses_size: 7, glasses_type: 19, glasses_vertical: 20, hair_color: 99, hair_flip: 1, hair_type: 131,
  body_height: 127, mole_size: 8, mole_enable: 1, mole_horizontal: 16, mole_vertical: 30, mouth_stretch: 6, mouth_color: 99, mouth_size: 8, mouth_type: 35, mouth_vertical: 18,
  beard_size: 8, beard_mustache: 5, beard_vertical: 16, nose_size: 8, nose_type: 17, nose_vertical: 18,
};
const NAMES = Object.keys(PARTS);
const clean = d => Object.fromEntries(NAMES.map(k => [k, Math.max(0, Math.min(PARTS[k], Math.round(+d?.[k]) || 0))]));
const text = (b, at) => { let s = ''; for (let i = 0; i < 10; i++) { const c = b.readUInt16BE(at + i * 2); if (!c) break; s += String.fromCharCode(c); } return s.trim(); };

/** A Mii the way a Wii keeps it: 74 bytes. null when there's none in there. */
function fromWii(b) {
  if (b.length < 74 || b.subarray(0, 74).every(x => x === 0) || b[0] & 0x80) return null;
  const a = b.readUInt16BE(0), f = b.readUInt16BE(0x20), h = b.readUInt16BE(0x22), w = b.readUInt32BE(0x24), e = b.readUInt32BE(0x28), n = b.readUInt16BE(0x2C), m = b.readUInt16BE(0x2E), g = b.readUInt16BE(0x30), r = b.readUInt16BE(0x32), o = b.readUInt16BE(0x34);
  const bits = (v, at, len) => v >>> at & (1 << len) - 1, dark = c => c || 8, extra = bits(f, 6, 4), glass = bits(g, 9, 3), lips = bits(m, 9, 2);
  return {
    name: text(b, 2) || 'Mii', creator: text(b, 0x36), id: b.toString('hex', 0x18, 0x20),
    data: clean({
      gender: bits(a, 14, 1), favorite_color: bits(a, 1, 4), body_height: b[0x16], body_weight: b[0x17],
      face_type: bits(f, 13, 3), face_color: bits(f, 10, 3), face_makeup: { 1: 1, 2: 6, 3: 9, 9: 10 }[extra], face_wrinkles: { 4: 5, 5: 2, 6: 3, 7: 7, 8: 8, 10: 9, 11: 11 }[extra],
      hair_type: bits(h, 9, 7), hair_color: dark(bits(h, 6, 3)), hair_flip: bits(h, 5, 1),
      eyebrow_type: bits(w, 27, 5), eyebrow_rotation: bits(w, 22, 4), eyebrow_color: dark(bits(w, 13, 3)), eyebrow_size: bits(w, 9, 4), eyebrow_vertical: bits(w, 4, 5), eyebrow_horizontal: bits(w, 0, 4), eyebrow_stretch: 3,
      eye_type: bits(e, 26, 6), eye_rotation: bits(e, 21, 3), eye_vertical: bits(e, 16, 5), eye_color: bits(e, 13, 3) + 8, eye_size: bits(e, 9, 3), eye_horizontal: bits(e, 5, 4), eye_stretch: 3,
      nose_type: bits(n, 12, 4), nose_size: bits(n, 8, 4), nose_vertical: bits(n, 3, 5),
      mouth_type: bits(m, 11, 5), mouth_color: lips + 19, mouth_size: bits(m, 5, 4), mouth_vertical: bits(m, 0, 5), mouth_stretch: 3,
      glasses_type: bits(g, 12, 4), glasses_color: glass === 0 ? 8 : glass < 6 ? glass + 13 : 0, glasses_size: bits(g, 5, 3), glasses_vertical: bits(g, 0, 5),
      beard_mustache: bits(r, 14, 2), beard_goatee: bits(r, 12, 2), facial_hair_color: dark(bits(r, 9, 3)), beard_size: bits(r, 5, 4), beard_vertical: bits(r, 0, 5),
      mole_enable: bits(o, 15, 1), mole_size: bits(o, 11, 4), mole_vertical: bits(o, 6, 5), mole_horizontal: bits(o, 1, 5),
    }),
  };
}
/** The Wii's own list of up to a hundred: RFL_DB.dat */
function fromList(b) { const l = []; if (b.toString('latin1', 0, 4) !== 'RNOD') return l; for (let i = 0; i < 100 && 4 + (i + 1) * 74 <= b.length; i++) { const m = fromWii(b.subarray(4 + i * 74)); if (m) l.push(m); } return l; }
/** Mii Studio takes a face as these numbers, each mixed with the one before. */
function encode(data) { const d = clean(data); let last = 0, s = '00'; for (const k of NAMES) { last = 7 + (d[k] ^ last) & 255; s += last.toString(16).padStart(2, '0'); } return s; }

const POSES = ['normal', 'smile', 'anger', 'sorrow', 'surprise', 'blink', 'normal_open_mouth', 'smile_open_mouth'];
class Miis {
  /** o: { fetch, dir, dolphin(): folders that may be Dolphin's } */
  constructor(o) { this.o = o; this.file = path.join(o.dir, 'miis.json'); try { this.d = JSON.parse(fs.readFileSync(this.file, 'utf8')); } catch { this.d = {}; } this.d.own ||= []; this.d.me ||= null; }
  save() { fs.mkdirSync(this.o.dir, { recursive: true }); fs.writeFileSync(this.file + '.new', JSON.stringify(this.d)); fs.renameSync(this.file + '.new', this.file); }
  dolphin() { for (const d of this.o.dolphin()) { let b; try { b = fs.readFileSync(path.join(d, 'shared2', 'menu', 'FaceLib', 'RFL_DB.dat')); } catch { continue; } const l = fromList(b); if (l.length) return l; } return []; }
  list() { return { own: this.d.own, dolphin: this.dolphin().map(m => ({ ...m, id: 'wii:' + m.id })), me: this.d.me }; }
  put({ id, name, data }) {
    const m = { id: this.d.own.some(x => x.id === id) ? id : randomUUID(), name: String(name || 'Mii').slice(0, 10), data: clean(data) }, i = this.d.own.findIndex(x => x.id === m.id);
    if (i < 0) this.d.own.unshift(m); else this.d.own[i] = m;
    if (this.d.me?.id === m.id) this.d.me = m;
    this.save(); return m;
  }
  remove(id) { this.d.own = this.d.own.filter(m => m.id !== id); if (this.d.me?.id === id) this.d.me = null; this.save(); }
  use(m) { this.d.me = m ? { id: String(m.id), name: String(m.name).slice(0, 10), data: clean(m.data) } : null; this.save(); return this.d.me; }
  /** .mii files, such as Dolphin and other tools save them */
  add(files) { let n = 0; for (const f of files) try { if (fs.statSync(f).size > 1e6) continue; const b = fs.readFileSync(f), l = fromList(b); for (const m of l.length ? l : [fromWii(b)]) if (m) { this.put(m); n++; } } catch { /* not one of those */ } return n; }
  /** Its picture, drawn by Nintendo's Mii Studio, up to 512 pixels wide. That gets the face, not the name. Kept, so it's there without internet, too. */
  async picture({ data, body, pose, keep = true }) {
    const q = `data=${encode(data)}&type=${body ? 'all_body' : 'face'}&expression=${POSES.includes(pose) ? pose : 'normal'}&width=512&bgColor=FFFFFF00&instanceCount=1`, f = path.join(this.o.dir, 'pictures', createHash('sha1').update(q).digest('hex') + '.png');
    let b; try { b = fs.readFileSync(f); } catch { /* the first time */ }
    if (!b) {
      const r = await this.o.fetch('https://studio.mii.nintendo.com/miis/image.png?' + q, { signal: AbortSignal.timeout(12000) });
      if (!r.ok) throw new Error('Mii Studio answered with error ' + r.status);
      b = Buffer.from(await r.arrayBuffer());
      if (b.readUInt32BE(0) !== 0x89504E47) throw new Error("Mii Studio didn't send a picture");
      if (keep) { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, b); }
    }
    return 'data:image/png;base64,' + b.toString('base64');
  }
}
module.exports = { Miis, PARTS, fromWii, fromList, encode };
