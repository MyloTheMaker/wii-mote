/** Breaks the window and the saved file on purpose. node test/crash.mjs [path to the .exe] */
import { _electron } from 'playwright-core'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
const exe = process.argv[2], dir = fs.mkdtempSync(path.join(os.tmpdir(), 'wm crash ')), args = ['--user-data-dir=' + dir, ...(process.platform === 'linux' ? ['--no-sandbox'] : [])], wait = ms => new Promise(r => setTimeout(r, ms));
let bad = 0; const check = (t, ok) => { console.log((ok ? 'ok   ' : 'BAD  ') + t); if (!ok) bad++; };
const start = () => _electron.launch(exe ? { executablePath: exe, args } : { args: ['.', ...args] });
const ask = (app, js) => app.evaluate(({ BrowserWindow }, js) => BrowserWindow.getAllWindows().find(w => /:\d+\/$/.test(w.webContents.getURL())).webContents.executeJavaScript(js), js);
const end = async app => { const p = app.process(); await Promise.race([app.close().catch(() => {}), wait(6000)]); if (p.exitCode === null) p.kill('SIGKILL'); await wait(1000); };
let app = await start(); await wait(4000);
const keep = "(async () => { const c = await import('/core.js'); c.S.settings.accent = 3; await hub.ask('save', c.S); await hub.ask('save', c.S); return 1; })()"; await ask(app, keep);
await app.evaluate(({ BrowserWindow }) => { setTimeout(() => BrowserWindow.getAllWindows().find(w => /:\d+\/$/.test(w.webContents.getURL())).webContents.forcefullyCrashRenderer(), 100); }); await wait(5000);
check('comes back after a crash', await ask(app, "document.querySelectorAll('.tiles .tile').length") > 5);
check('and wrote it down', fs.readFileSync(path.join(dir, 'problems.txt'), 'utf8').includes('The window ended')); await end(app);
fs.writeFileSync(path.join(dir, 'wii-mote.json'), '\0'.repeat(300)); app = await start(); await wait(4000);
check('a damaged file loses nothing much', await ask(app, "import('/core.js').then(c => c.S.settings.met)") === true); await end(app); process.exit(bad ? 1 : 0);
