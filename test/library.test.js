const test = require('node:test'), assert = require('node:assert'), fs = require('node:fs'), os = require('node:os'), path = require('node:path'), http = require('node:http');
const { Library, vtt, part } = require('../src/library');
test('own files: lists, serves and remembers', async t => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'lib')), m = path.join(d, 'Films'); fs.mkdirSync(path.join(m, 'Trip'), { recursive: true });
  for (const [n, c] of [['Film 10.mp4', '0123456789'], ['Film 2.mp4', 'x'], ['Film 2.en.srt', '1\r\n00:00:01,500 --> 00:00:02,000\r\nHi\r\n'], ['a.txt', 'secret'], ['Trip/p.jpg', 'jpg'], ['.hidden.mp4', 'x']]) fs.writeFileSync(path.join(m, n), c); fs.writeFileSync(path.join(d, 'out.mp4'), 'no');
  const l = new Library({ file: path.join(d, 'library.json') }), root = l.add([m]).constructor === Promise ? await l.list('') : 0, r = await l.list(root.items[0].id);
  assert.deepEqual(r.items.map(x => [x.kind, x.name]), [['folder', 'Trip'], ['video', 'Film 2'], ['video', 'Film 10']]); assert.equal(r.items[1].subs[0].name, 'en'); assert.ok(!JSON.stringify(r).includes(d));
  const s = http.createServer((q, a) => l.serve(q, a, q.url.slice(7))); await new Promise(r => s.listen(0, '127.0.0.1', r)); t.after(() => { s.closeAllConnections(); s.close(); }); const get = (u, h) => fetch(`http://127.0.0.1:${s.address().port}/media/${u}`, { headers: h });
  const big = r.items[2].id; assert.equal(await (await get(big)).text(), '0123456789'); const p = await get(big, { range: 'bytes=2-4' }); assert.equal(p.status, 206); assert.equal(p.headers.get('content-range'), 'bytes 2-4/10'); assert.equal(await p.text(), '234'); assert.equal((await get(big, { range: 'bytes=99-' })).status, 416);
  assert.match(await (await get(r.items[1].subs[0].id + '/words')).text(), /^WEBVTT\n\n1\n00:00:01\.500 --> /); for (const u of ['nothing', '..%2fout.mp4', r.items[1].subs[0].id, root.items[0].id]) assert.equal((await get(u)).status, 404, u);
  l.seen({ id: big, t: 50, d: 100 }); assert.equal((await new Library({ file: path.join(d, 'library.json') }).d.seen[path.join(m, 'Film 10.mp4')]).t, 50); l.seen({ id: big, t: 99, d: 100 }); assert.deepEqual(l.d.seen, {});
  assert.equal((await l.photos()).length, 1); assert.equal((await l.drop(root.items[0].id)).items.length, 0);
});
test('parts of a file', () => { assert.equal(part('', 9), null); assert.deepEqual(part('bytes=0-', 9), [0, 8]); assert.deepEqual(part('bytes=-3', 9), [6, 8]); assert.deepEqual(part('bytes=3-99', 9), [3, 8]); assert.equal(part('bytes=5-2', 9), false); assert.ok(vtt('WEBVTT\n\nx').startsWith('WEBVTT\n\nx')); });
