/** Windows only: opens Edge on a page of our own and checks that the Wii Remote's buttons get there. */
import http from 'node:http'; import os from 'node:os'; import path from 'node:path'; import { createRequire } from 'node:module';
import { Aim, Steps } from '../ui/geometry.mjs';
const { MUSIC, Services, SERVICES, browser } = createRequire(import.meta.url)('../src/services.js');
const heard = [], wait = ms => new Promise(r => setTimeout(r, ms));
const page = n => `<!doctype html><title>${n}</title><body style="margin:0;background:#123"><style>a{position:absolute;width:20vw;height:20vh;background:#fff}</style>
<a id=one href="/two" style="left:10vw;top:10vh">1</a><a id=two href="#x" style="left:40vw;top:10vh">2</a><a id=three href="#y" style="left:40vw;top:50vh">3</a>
<input id=box style="position:absolute;left:70vw;top:10vh;width:20vw;height:20vh"><script>const say = t => fetch('/say?' + encodeURIComponent(t)); say('open ${n} ' + innerWidth + 'x' + innerHeight + ' of ' + screen.width + 'x' + screen.height);
addEventListener('focusin', e => say('focus ' + e.target.id)); addEventListener('click', e => say('click ' + e.target.id)); addEventListener('keydown', e => say('key ' + e.key)); addEventListener('input', e => say('box ' + e.target.value)); addEventListener('mousemove', () => say('mouse'), { once: true }); addEventListener('pageshow', e => e.persisted && say('open again ${n}'));</script>`;
const server = http.createServer((q, a) => { if (q.url.startsWith('/say?')) { heard.push(decodeURIComponent(q.url.slice(5))); a.end(); return; } a.setHeader('Content-Type', 'text/html'); a.end(page(q.url === '/two' ? 'second' : 'first')); });
await new Promise(r => server.listen(0, '127.0.0.1', r));
SERVICES.test = `http://127.0.0.1:${server.address().port}/`;
const koffi = createRequire(import.meta.url)('koffi'), metric = koffi.load('user32.dll').func('__stdcall', 'GetSystemMetrics', 'int', ['int']);
const size = { x: 0, y: 0, width: metric(0), height: metric(1) };
const s = new Services({ dir: path.join(os.tmpdir(), 'edge' + Date.now()), Aim, Steps, screen: () => size, settings: () => ({ style: 'pointer', speed: 1 }) });
s.on('failed', t => console.log('failed:', t));
let bad = 0; const check = (t, ok) => { console.log((ok ? 'ok   ' : 'BAD  ') + t); if (!ok) bad++; };
const until = async (f, ms = 8000) => { const end = Date.now() + ms; while (Date.now() < end) { if (f()) return true; await wait(100); } return false; };
const press = async (...l) => { for (const b of l) { s.pad({ b, down: true }); await wait(40); s.pad({ b, down: false }); await wait(350); } };
console.log(browser(), size, s.start({ id: 'test' }, true));
check('opens', await until(() => heard.some(t => t.startsWith('open first')), 40000)); await wait(5000);
const win = s.w.of(s.child.pid); console.log('window', win.map(h => s.w.box(h)), 'in front', s.w.front() === s.child?.pid);
check('is in front', s.w.front() === s.child?.pid); check('is full screen', win.length > 0 && s.full(win[0]));
await press('right', 'right', 'down'); console.log(heard.join(' | '));
check('arrows move from thing to thing', heard.filter(t => t.startsWith('focus')).length >= 2);
await press('1'); for (let i = 0; i < 5; i++) s.motion({ tilt: [0, 0] });
for (let i = 0; i < 80; i++) { s.motion({ tilt: [-15, 10.2] }); await wait(5); }
check('tilt moves the mouse', await until(() => heard.includes('mouse')));
heard.length = 0; await press('a'); check('A clicks what the pointer is on', await until(() => heard.includes('click one'))); check('and follows the link', await until(() => heard.some(t => t.startsWith('open second'))));
await wait(1500); await press('b'); check('B goes back', await until(() => heard.some(t => /^open (again )?first/.test(t))));
await press('2'); check('2 is the space bar', await until(() => heard.includes('key  ')));
console.log(heard.join(' | '));
// typing: put the caret in the box with the pointer, then use the remote's keyboard
for (let i = 0; i < 90; i++) { s.motion({ tilt: [13, 11] }); await wait(5); } await press('a'); await wait(300);
s.pad({ b: '2', down: true }); await wait(700); s.pad({ b: '2', down: false }); check('holding 2 opens the keyboard', !!s.board);
await press('right', 'a', 'down', 'a'); s.board.at = [4, 0]; await press('a'); s.board.at = [2, 9]; await press('a'); s.board.at = [2, 9]; await press('a', 'b');
console.log(heard.filter(t => t.startsWith('box')).join(' | ')); check('types into the page', heard.includes('box ws?@') && heard.filter(t => t.startsWith('box')).at(-1) === 'box ws?');
await press('2'); check('2 closes it', !s.board);
const closed = new Promise(r => s.once('open', on => r(!on))); await press('home');
check('HOME closes it', await Promise.race([closed, wait(9000).then(() => false)]));
// music stays when HOME is pressed
MUSIC.push('tune'); SERVICES.tune = SERVICES.test; await wait(1000); heard.length = 0; s.start({ id: 'tune' }, true); await until(() => heard.some(t => t.startsWith('open first')), 20000); await wait(4000); const pid = s.child?.pid;
await press('home'); check('HOME puts music out of sight', !s.active && s.parked?.child.pid === pid && s.parked.child.exitCode === null);
s.start({ id: 'tune' }, true); await wait(1500); check('and it comes back as it was', s.child?.pid === pid && s.w.front() === pid); heard.length = 0; await press('right'); await wait(500); check('with working buttons', heard.length > 0);
await press('home'); const c = s.parked.child; s.endParked(); check('and it can be ended', await until(() => c.exitCode !== null || c.signalCode !== null, 9000));
s.stop(); server.close(); process.exit(bad ? 1 : 0);
