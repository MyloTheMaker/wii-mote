const test = require('node:test'), assert = require('node:assert'), net = require('node:net'), fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const { Mail, words, body, brief, kind, sender } = require('../src/mail');
const HEAD = [['Sam Hill <sam@example.org>', 'Dinner on Friday?'], ['Shop <no-reply@shop.example>', 'Your package was delivered'], ['Weekly <news@weekly.example>', '=?utf-8?B?U3Vubnkg4piA?=', 'List-Unsubscribe: <x>\r\n']];
const FULL = 'From: a\r\nContent-Type: multipart/alternative; boundary="e"\r\n\r\n--e\r\nContent-Type: text/plain; charset=utf-8\r\nContent-Transfer-Encoding: quoted-printable\r\n\r\nCaf=C3=A9 at 7?=\r\n Yes!\r\n--e\r\nContent-Type: text/html\r\n\r\n<b>no</b>\r\n--e--\r\n';
const said = [];
const server = net.createServer(s => { s.write('* OK hello\r\n'); let b = ''; s.on('error', () => {}); s.on('data', d => { b += d; for (let i; (i = b.indexOf('\r\n')) >= 0; b = b.slice(i + 2)) { const l = b.slice(0, i), [tag, ...r] = l.split(' '), c = r.join(' '); said.push(c); const ok = t => s.write(`${t || ''}${tag} OK done\r\n`);
  if (/^LOGIN/.test(c)) { if (c === 'LOGIN "me@example.org" "abcd\\"efgh"') ok(); else s.write(`${tag} NO [AUTHENTICATIONFAILED] Invalid credentials\r\n`); }
  else if (/^UID SEARCH/.test(c)) ok('* SEARCH 5 6 7\r\n');
  else if (/HEADER/.test(c)) { const t = HEAD.map(([f, sub, more = ''], i) => { const h = `From: ${f}\r\nSubject: ${sub}\r\nDate: Wed, 30 Dec 2026 1${i}:00:00 +0000\r\n${more}\r\n`; return `* ${i + 1} FETCH (UID ${i + 5} BODY[HEADER.FIELDS (FROM)] {${Buffer.byteLength(h)}}\r\n${h})\r\n`; }).join('') + `${tag} OK done\r\n`; s.write(t.slice(0, 90)); setTimeout(() => s.write(t.slice(90)), 20); }
  else if (/BODY\.PEEK\[\]/.test(c)) ok(`* 1 FETCH (UID 5 BODY[]<0> {${FULL.length}}\r\n${FULL})\r\n`); else ok(); } }); });
test('reads new mail, and only reads', async t => {
  await new Promise(r => server.listen(0, '127.0.0.1', r)); t.after(() => server.close());
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'mail')), 'mail.bin'), o = { file, lock: s => Buffer.from(s).reverse(), open: b => Buffer.from(b).reverse().toString(), imap: { connect: () => net.connect(server.address().port, '127.0.0.1') } };
  const m = new Mail(o);
  await assert.rejects(m.add({ kind: 'gmail', user: 'me@example.org', pass: 'wrong' }), /Invalid credentials/); assert.ok(!fs.existsSync(file));
  await m.add({ kind: 'gmail', user: 'me@example.org', pass: 'abcd" efgh' });
  assert.deepEqual(m.items.map(x => [x.name, x.subject, x.kind]), [['Sam Hill', 'Dinner on Friday?', 'person'], ['Shop', 'Your package was delivered', 'parcel'], ['Weekly', 'Sunny ☀', 'rest']]);
  assert.equal(m.state().brief, "Sam Hill wrote to you. There's news about a parcel. One more is a newsletter or the like.");
  assert.equal(await m.read({ box: m.list[0].id, uid: 5 }), 'Café at 7? Yes!');
  assert.ok(!JSON.stringify(m.state()).includes('efgh')); assert.ok(!fs.readFileSync(file, 'latin1').includes('me@example'));
  assert.ok(said.includes('EXAMINE INBOX')); assert.ok(!said.some(c => /SELECT|STORE|COPY|DELETE|APPEND|BODY\[/.test(c)));
  assert.equal(new Mail(o).list.length, 1); m.remove(m.list[0].id); assert.ok(!fs.existsSync(file)); assert.equal(m.items.length, 0);
});
test('no commands can hide in what somebody types', async () => { const m = new Mail({ file: '/nowhere', lock: x => x, open: x => x, imap: { connect: () => net.connect(1, '127.0.0.1') } }); await assert.rejects(m.add({ kind: 'other', host: 'x y', user: 'a', pass: 'b' }), /mail server/); });
test('strange mails', () => { assert.equal(words('=?iso-8859-1?Q?Gr=FC=DFe?= =?utf-8?Q?_you?='), 'Grüße you'); assert.equal(body(Buffer.from('Content-Type: text/html\n\n<style>x</style><p>Hi &amp; bye</p><img src=x>')).html, 'Hi & bye'); assert.equal(body(Buffer.from('nothing')).text, ''); assert.equal(sender('"Hill, Sam" <S@x.org>').name, 'Hill, Sam'); assert.equal(sender('x@y.org').name, 'x'); assert.equal(brief([]), 'Nothing new in your mail.'); assert.equal(kind({ mail: 'john.info@x.org', subject: '' }), 'rest'); assert.equal(kind({ mail: 'maria@x.org', subject: 'invoice' }), 'person'); });
