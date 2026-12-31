/** Windows only: downloads the latest real release and lets it take the place of an old one, both ways. */
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { execFileSync } from 'node:child_process'; import { createRequire } from 'node:module';
const { Updater } = createRequire(import.meta.url)('../src/update.js'), wait = ms => new Promise(r => setTimeout(r, ms));
const get = (u, o = {}) => fetch(u, u.startsWith('https://api.github.com/') ? { ...o, headers: { ...o.headers, Authorization: 'Bearer ' + process.env.GH_TOKEN } } : o);
const running = () => execFileSync('tasklist', ['/FO', 'CSV', '/NH'], { encoding: 'utf8' }).split('\n').filter(l => /wii-mote/i.test(l)).length;
const stop = async () => { for (const n of ['Wii-mote.exe', 'My Wii-mote & co.exe']) try { execFileSync('taskkill', ['/IM', n, '/F', '/T'], { stdio: 'ignore' }); } catch { /* not there */ } await wait(1500); };
const until = async (f, ms) => { const end = Date.now() + ms; while (Date.now() < end) { if (f()) return true; await wait(500); } return false; };
let bad = 0; const check = (t, ok) => { console.log((ok ? 'ok   ' : 'BAD  ') + t); if (!ok) bad++; };
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'wm update ')), old = path.join(tmp, 'My Wii-mote & co.exe');
await stop();
fs.writeFileSync(old, 'old'); const busy = fs.openSync(old, 'r'); // still in use for a moment
let u = new Updater({ version: '1.0.0', fetch: get, dir: path.join(tmp, 'new'), portable: old });
console.log('latest is', await u.check()); await u.get(); const size = fs.statSync(u.file).size;
u.install(); await wait(3000); fs.closeSync(busy);
check('the single .exe is replaced', await until(() => fs.existsSync(old) && fs.statSync(old).size === size, 60000));
check('and starts again', await until(() => running() > 1, 60000)); await stop();
u = new Updater({ version: '1.0.0', fetch: get, dir: path.join(tmp, 'new'), portable: '' });
await u.check(); await u.get(); u.install();
const at = path.join(process.env.LOCALAPPDATA, 'Programs', 'wii-mote', 'Wii-mote.exe');
check('the installed one is replaced', await until(() => fs.existsSync(at), 120000)); check('and starts again, too', await until(() => running() > 1, 60000));
await stop(); process.exit(bad ? 1 : 0);
