const test = require('node:test'), assert = require('node:assert'), fs = require('node:fs'), os = require('node:os'), path = require('node:path'), { repair } = require('../src/shortcuts');
test('leads old and broken shortcuts here, and leaves the rest', async () => {
  const r = fs.mkdtempSync(path.join(os.tmpdir(), 'lnk')), p = f => path.join(r, f), exe = p('new/Wii-mote.exe'), to = { 'a.lnk': p('gone/Wii-mote.exe'), 'b.lnk': p('old/Wii-mote (1).exe'), 'c.lnk': p('newer/Wii-mote.exe'), 'd.lnk': exe, 'e.lnk': p('old/Other.exe'), 'f.lnk': p('tmp/x/Wii-mote.exe'), 'g.lnk': p('old/Wii-mote-Setup.exe') }, wrote = [];
  for (const f of ['old/Wii-mote (1).exe', 'newer/Wii-mote.exe', 'tmp/x/Wii-mote.exe', 'old/Other.exe', 'old/Wii-mote-Setup.exe', ...Object.keys(to).map(k => 'desk/' + k)]) { fs.mkdirSync(path.dirname(p(f)), { recursive: true }); fs.writeFileSync(p(f), ''); }
  const n = await repair({ exe, version: '1.0.16', temp: p('tmp'), folders: [p('desk')], ask: async l => l.map(f => f.includes('newer') ? '1.0.20' : '1.0.12'), shell: { readShortcutLink: f => ({ target: to[path.basename(f)] }), writeShortcutLink: (f, how, o) => { assert.equal(o.target, exe); wrote.push(path.basename(f)); return true; } } });
  assert.equal(n, 3); assert.deepEqual(wrote.sort(), ['a.lnk', 'b.lnk', 'f.lnk']);
});
