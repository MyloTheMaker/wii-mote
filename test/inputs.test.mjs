import test from 'node:test'; import assert from 'node:assert'; import os from 'node:os'; import path from 'node:path'; import fs from 'node:fs'; import { createRequire } from 'node:module';
const { Phone } = createRequire(import.meta.url)('../src/phone.js');
globalThis.navigator ??= {}; const { read, nameOf } = await import('../ui/gamepads.js');
const pad = (id, on, axes = [0, 0], mapping = 'standard') => ({ id, axes, mapping, buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: on.includes(i) })) });
test('controllers become buttons, and Nintendo has A and B the other way round', () => {
  const xbox = 'Xbox 360 Controller (XInput STANDARD GAMEPAD)', pro = 'Pro Controller (STANDARD GAMEPAD Vendor: 057e Product: 2009)';
  assert.deepEqual([...read(pad(xbox, [0, 12]), false)], ['a', 'up']); assert.deepEqual([...read(pad(pro, [0]), false)], ['b']); assert.deepEqual([...read(pad(xbox, [0]), true)], ['b']);
  assert.deepEqual([...read(pad(xbox, [8, 9]), false)], ['home']); assert.deepEqual([...read(pad(xbox, [9]), false)], ['start']); assert.deepEqual([...read(pad(xbox, [], [.2, -.9]), false)], ['up']);
  assert.equal(nameOf(pro), 'Switch Pro Controller'); assert.equal(nameOf('Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)'), 'PlayStation 5 controller');
});
test('a phone needs the secret, and never leaves a button down', async () => {
  const f = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'ph')), 'p'), p = new Phone({ file: f, port: 0 }), l = []; p.on('pad', x => l.push(x.b + x.down)); p.on('text', t => l.push(t)); await p.start();
  const at = `http://127.0.0.1:${p.server.address().port}/`, post = (u, m) => fetch(u, { method: 'POST', body: JSON.stringify(m) }).then(r => r.status);
  assert.equal(await post(at + 'x'.repeat(20), { b: 'a', down: true }), 404); assert.equal((await fetch(at)).status, 404); assert.equal((await fetch(at + p.secret)).status, 200);
  assert.equal(await post(at + p.secret, { b: 'a', down: true }), 204); await post(at + p.secret, { text: 'hi' }); await post(at + p.secret, { b: 'evil', down: true }); p.stop();
  assert.deepEqual(l, ['atrue', 'hi', 'afalse']);
});
