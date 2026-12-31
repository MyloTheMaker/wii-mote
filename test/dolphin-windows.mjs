/** Windows only: real homebrew from the Open Shop Channel, in a real Dolphin. Argument: Dolphin's folder */
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { execFileSync } from 'node:child_process'; import { createRequire } from 'node:module';
const need = createRequire(import.meta.url), { Homebrew } = need('../src/homebrew.js'), { Games } = need('../src/games.js'), { YouTube } = need('../src/youtube.js'), wait = ms => new Promise(r => setTimeout(r, ms));
let bad = 0; const check = (t, ok) => { console.log((ok ? 'ok   ' : 'BAD  ') + t); if (!ok) bad++; };
const root = fs.mkdtempSync(path.join(os.tmpdir(), 'wm brew ')), user = path.join(process.argv[2], 'User'), exe = path.join(process.argv[2], 'Dolphin.exe');
const h = new Homebrew({ fetch, dir: path.join(root, 'homebrew'), agent: 'Wii-mote test (Open Shop Channel client; https://github.com/MyloTheMaker/wii-mote)' });
const l = await h.list(), kinds = {}; for (const a of l) kinds[a.category] = (kinds[a.category] || 0) + 1;
console.log(l.length, 'apps', kinds, l[0]); check('the library is there', l.length > 50 && kinds.games > 10);
const small = l.filter(a => a.category === 'games' && a.size > 5e4 && a.size < 5e6).sort((a, b) => a.size - b.size); let slug = '';
for (const a of small.slice(0, 5)) try { await h.install(a.slug); slug = a.slug; break; } catch (e) { console.log(a.slug, e.message); }
check('downloads one: ' + slug, !!h.file(slug));
// Dolphin's own SD card mustn't change
fs.writeFileSync(path.join(process.argv[2], 'portable.txt'), ''); fs.mkdirSync(path.join(user, 'Load'), { recursive: true }); fs.mkdirSync(path.join(user, 'Config'), { recursive: true });
const own = [path.join(user, 'Load', 'WiiSD.raw'), path.join(user, 'Wii', 'sd.raw')]; for (const f of own) { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, Buffer.alloc(1 << 20, 7)); }
fs.writeFileSync(path.join(user, 'Config', 'Dolphin.ini'), '[Core]\nGFXBackend = Null\n[Analytics]\nPermissionAsked = True\nEnabled = False\n[AutoUpdate]\nUpdateTrack = \n');
let child; const g = new Games({ homebrew: h, file: path.join(root, 'g.json'), documents: root, open() {}, started: c => { child = c; } }); g.add([exe]); g.list();
console.log('launch', JSON.stringify(g.launch('homebrew:' + slug)));
let gone = null; child.on('exit', c => { gone = c; }); await wait(25000);
console.log('running', gone === null, gone, fs.readdirSync(path.join(root, 'homebrew', slug)));
check('Dolphin runs it', gone === null); check('with an SD card of its own', fs.existsSync(path.join(root, 'homebrew', slug, 'sd.raw')));
check("and Dolphin's SD card is untouched", own.every(f => fs.readFileSync(f).every(b => b === 7)));
try { execFileSync('taskkill', ['/PID', String(child.pid), '/T', '/F']); } catch { /* gone */ } await wait(1500);
check('its files are still there afterwards', !!h.file(slug));
console.log('sponsors', await new YouTube(fetch).sponsors({ id: 'uqKGREZs6-w' }));
process.exit(bad ? 1 : 0);
