const test = require('node:test'), assert = require('node:assert'), fs = require('node:fs'), os = require('node:os'), path = require('node:path'), zlib = require('node:zlib'), { createHash } = require('node:crypto');
const { Homebrew } = require('../src/homebrew'), { unzip } = require('../src/unzip'), { Games } = require('../src/games');
function zip(files) {
  const parts = [], dir = []; let at = 0;
  for (const [n, d] of files) { const name = Buffer.from(n), data = Buffer.from(d), z = zlib.deflateRawSync(data), l = Buffer.alloc(30), c = Buffer.alloc(46); l.writeUInt32LE(0x04034b50); l.writeUInt16LE(8, 8); l.writeUInt16LE(name.length, 26); c.writeUInt32LE(0x02014b50); c.writeUInt16LE(8, 10); c.writeUInt32LE(z.length, 20); c.writeUInt32LE(data.length, 24); c.writeUInt16LE(name.length, 28); c.writeUInt32LE(at, 42); parts.push(l, name, z); dir.push(c, name); at += 30 + name.length + z.length; }
  const e = Buffer.alloc(22); e.writeUInt32LE(0x06054b50); e.writeUInt16LE(files.length, 10); e.writeUInt32LE(at, 16); return Buffer.concat([...parts, ...dir, e]);
}
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'hb'));
test('never unpacks outside of the folder', () => { const d = tmp(); assert.throws(() => unzip(zip([['../evil.txt', 'x']]), path.join(d, 'in')), /elsewhere/); assert.ok(!fs.existsSync(path.join(d, 'evil.txt'))); });
test('lists, downloads, starts and deletes', async () => {
  const z = zip([['apps/war/boot.dol', 'program'], ['apps/war/meta.xml', '<x/>']]), app = (slug, url, hash) => ({ slug, name: 'War', category: 'games', package_type: 'dol', description: { short: 's' }, assets: { archive: { url, hash, size: z.length } } });
  const o = { dir: path.join(tmp(), 'brew'), agent: 'test', fetch: async u => u.endsWith('/contents') ? Response.json([app('war', 'https://hbb1.oscwii.org/a.zip', createHash('md5').update(z).digest('hex')), app('bad', 'https://hbb1.oscwii.org/a.zip', '0'), app('../x', 'https://hbb1.oscwii.org/a.zip'), app('else', 'https://example.com/a.zip')]) : new Response(z) };
  const h = new Homebrew(o); assert.deepEqual((await h.list()).map(a => a.slug), ['war', 'bad']);
  await assert.rejects(h.install('bad'), /damaged/); await h.install('war'); assert.equal((await h.list())[0].here, true);
  const d = tmp(), exe = path.join(d, 'Dolphin.exe'); fs.writeFileSync(exe, ''); const ran = [], g = new Games({ homebrew: h, file: path.join(d, 'g.json'), env: {}, open() {}, started() {} }); g.spawn = (e, a) => { ran.push(a); return ''; }; g.add([exe]);
  assert.equal(g.list().items[0].kind, 'Homebrew'); g.launch('homebrew:war'); assert.equal(ran[0].at(-1), h.file('war')); assert.ok(ran[0].some(a => a.startsWith('Dolphin.General.WiiSDCardPath=' + o.dir)));
  h.remove('war'); assert.equal(h.installed().length, 0);
});
