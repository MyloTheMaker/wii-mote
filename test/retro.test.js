const test = require('node:test'), assert = require('node:assert'), fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const { EMULATORS } = require('../src/emulators'), { Retro } = require('../src/retro'), { Games } = require('../src/games'), { SIDEWAYS } = require('../src/emulators');
const root = fs.mkdtempSync(path.join(os.tmpdir(), 'retro')), e = (slug, o = {}) => ({ slug, title: slug, typetag: 'game', platform: 'GB', files: [{ filename: slug + '.gb', default: true, playable: true }], screenshots: ['1.png'], tags: [], ...o });
test('lists only free games, downloads, starts and removes', async () => {
  const r = new Retro({ dir: path.join(root, 'r'), agent: 't', fetch: async u => u.includes('search') ? Response.json({ page_current: 1, page_total: 2, entries: [e('good'), e('patched', { typetag: 'hackrom' }), e('adult', { tags: ['NSFW'] }), e('../x'), e('empty', { files: [] })] }) : new Response(Buffer.alloc(32768, 1)) });
  const p = await r.page({ platform: 'GB' }); assert.deepEqual(p.items.map(a => a.slug), ['good']); assert.equal(p.more, true);
  await r.install('good'); assert.match(r.file('good'), /game\.gb$/);
  const roms = path.join(root, 'mine'); fs.mkdirSync(roms); for (const f of ['Mine.gba', 'Two.nes', 'photo.jpg', 'ps2.iso']) fs.writeFileSync(path.join(roms, f), 'x');
  let has = false; const ran = [], g = new Games({ retro: r, file: path.join(root, 'g.json'), env: {}, open() {}, started() {}, pc: { installed: () => [], exe: () => has ? 'C:/mGBA.exe' : '' } }); g.spawn = (...a) => { ran.push(a); return ''; };
  assert.equal(g.addFolder(roms), 3); assert.deepEqual(g.list().items.map(x => [x.name, x.system]), [['good', 'Game Boy'], ['Mine', 'Game Boy Advance'], ['ps2', 'PlayStation 2'], ['Two', 'NES']]);
  assert.match(g.launch('retro:good'), /needs mGBA/); has = true; assert.equal(g.launch('retro:good'), ''); assert.deepEqual(ran[0], ['C:/mGBA.exe', ['-f', r.file('good')], true]);
  g.dropFolder(roms); assert.equal(g.list().items.length, 1); assert.ok(fs.existsSync(path.join(roms, 'Mine.gba'))); r.remove('good'); assert.equal(r.installed().length, 0);
});
test('held sideways, up on the D-pad is left', () => { assert.equal(SIDEWAYS.up, 0x25); assert.equal(SIDEWAYS.right, 0x26); });
test("Mesen gets its buttons, and keeps what somebody set", () => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'mesen')), f = path.join(d, 'settings.json'); EMULATORS.mesen.ready(d); assert.equal(JSON.parse(fs.readFileSync(f)).Nes.Port1.Mapping1.A, 67); fs.writeFileSync(f, 'mine'); EMULATORS.mesen.ready(d); assert.equal(fs.readFileSync(f, 'utf8'), 'mine'); });
