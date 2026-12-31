const test = require('node:test'), assert = require('node:assert'), fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const { Miis, PARTS, encode } = require('../src/miis');
const mii = Buffer.alloc(74); mii.writeUInt16BE(1 << 14 | 5 << 1, 0); Buffer.from('Ada', 'utf16le').swap16().copy(mii, 2); mii[0x16] = 100; mii[0x17] = 20; mii.writeUInt32BE(0x80001234, 0x18);
mii.writeUInt16BE(3 << 13 | 2 << 10 | 5 << 6, 0x20); mii.writeUInt16BE(40 << 9 | 0 << 6 | 1 << 5, 0x22); mii.writeUInt32BE((7 << 27 | 6 << 22 | 4 << 9 | 10 << 4 | 2) >>> 0, 0x24); mii.writeUInt32BE((33 << 26 | 4 << 21 | 12 << 16 | 2 << 13 | 4 << 9 | 3 << 5) >>> 0, 0x28); mii.writeUInt16BE(1 << 12 | 1 << 9, 0x30);
test('reads the Miis in Dolphin, and leaves the file alone', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'mii')), f = path.join(root, 'Wii/shared2/menu/FaceLib/RFL_DB.dat'), b = Buffer.alloc(4 + 7400); b.write('RNOD'); mii.copy(b, 4 + 74 * 2); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, b);
  const m = new Miis({ dir: path.join(root, 'own'), dolphin: () => [path.join(root, 'nothing'), path.join(root, 'Wii')] }), l = m.list().dolphin, d = l[0].data;
  assert.equal(l.length, 1); assert.equal(l[0].name, 'Ada');
  assert.deepEqual([d.gender, d.favorite_color, d.body_height, d.face_type, d.face_color, d.face_wrinkles, d.hair_type, d.hair_color, d.hair_flip, d.eyebrow_type, d.eyebrow_vertical, d.eye_type, d.eye_color, d.eye_horizontal, d.glasses_type, d.glasses_color], [1, 5, 100, 3, 2, 2, 40, 8, 1, 7, 10, 33, 10, 3, 1, 14]);
  assert.equal(encode(d).length, 94); assert.equal(Object.keys(PARTS).length, 46);
  const s = m.put({ name: 'A long name here', data: { ...d, hair_type: 999 } }); assert.equal(s.name.length, 10); assert.equal(s.data.hair_type, 131); m.use(s); assert.equal(new Miis(m.o).list().me.id, s.id); m.remove(s.id); assert.equal(m.list().me, null); assert.deepEqual(fs.readFileSync(f), b);
});
