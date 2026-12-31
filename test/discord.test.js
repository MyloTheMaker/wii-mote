const test = require('node:test'), assert = require('node:assert'), net = require('node:net'), os = require('node:os'), path = require('node:path');
const { Servers, Presence } = require('../src/discord'), ID = '123456789012345678';
test('who is online in a server', async () => {
  const asked = [], w = { name: 'My\u202e server', presence_count: 3, channels: [{ id: '9', name: 'Lounge' }], members: [{ username: 'zoe', status: 'online', avatar_url: 'http://evil/x' }, { username: 'ben', status: 'idle', game: { name: 'Minecraft' }, avatar_url: 'https://cdn.discordapp.com/a' }, { username: 'sam', status: 'dnd', channel_id: '9' }] };
  const s = new Servers({ fetch: async u => { asked.push(u); const [c, d] = /invites\/gone/.test(u) ? [404, {}] : /invites/.test(u) ? [200, { guild: { id: ID, name: 'My server' } }] : /9999/.test(u) ? [403, { code: 50004 }] : [200, w]; return { status: c, json: async () => d }; } });
  const r = await s.find('https://discord.gg/AbC-1'); assert.equal(r.id, ID); assert.equal(r.name, 'My server'); assert.deepEqual(r.people.map(p => [p.name, p.room, p.doing, p.face]), [['sam', 'Lounge', '', ''], ['ben', '', 'Minecraft', 'https://cdn.discordapp.com/a'], ['zoe', '', '', '']]);
  assert.match((await s.find('gone')).problem, /invite/); assert.match((await s.find('https://evil.com/x')).problem, /invite/); const off = await s.find('99999999999999999'); assert.ok(off.off && off.id);
  const n = asked.length; await s.look(ID); assert.equal(asked.length, n); assert.ok(asked.every(u => u.startsWith('https://discord.com/api/')));
});
test('shows on Discord what is going on', async t => {
  const at = process.platform === 'win32' ? '\\\\.\\pipe\\wm-test-' + process.pid : path.join(os.tmpdir(), 'wm-test-' + process.pid), got = [];
  const send = (s, op, d) => { const b = Buffer.from(JSON.stringify(d)), h = Buffer.alloc(8); h.writeUInt32LE(op, 0); h.writeUInt32LE(b.length, 4); s.write(h); s.write(b); };
  const server = net.createServer(s => { let b = Buffer.alloc(0); s.on('error', () => {}); s.on('data', x => { b = Buffer.concat([b, x]); while (b.length >= 8 && b.length >= 8 + b.readUInt32LE(4)) { const op = b.readUInt32LE(0), d = JSON.parse(b.toString('utf8', 8, 8 + b.readUInt32LE(4))); b = b.subarray(8 + b.readUInt32LE(4)); got.push([op, d]); if (op === 0) send(s, d.client_id === ID ? 1 : 2, d.client_id === ID ? { cmd: 'DISPATCH', evt: 'READY', data: { user: { username: 'mylo' } } } : { code: 4000, message: 'Invalid Client ID' }); } }); }); await new Promise(r => server.listen(at, r)); t.after(() => server.close());
  const wait = async f => { for (let i = 0; i < 100 && !f(); i++) await new Promise(r => setTimeout(r, 20)); assert.ok(f()); }, p = new Presence({ door: i => i === 2 ? at : at + '-no' + i });
  p.show({ details: 'Playing Tetris' }); p.use(ID); await wait(() => got.length === 2); assert.equal(p.name, 'mylo'); assert.equal(got[1][1].args.activity.details, 'Playing Tetris');
  p.show({ details: 'Playing Tetris' }); p.show(null); await wait(() => got.length === 3); assert.equal(got[2][1].args.activity, null);
  p.use('99999999999999999'); await wait(() => p.state === 'wrong'); p.use(''); assert.equal(p.state, 'off');
});
