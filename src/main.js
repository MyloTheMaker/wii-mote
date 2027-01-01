'use strict';
const { app, BrowserWindow, dialog, ipcMain, nativeImage, net, safeStorage, screen, session, shell, utilityProcess } = require('electron');
const { execFile } = require('node:child_process');
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { YouTube } = require('./youtube');
const { Manager } = require('./remote/manager');
const { Services, windows } = require('./services');
const { Retro } = require('./retro');
const { SIDEWAYS } = require('./emulators');
const { Games, RUNS, DISC, FILES } = require('./games');
const { PcGames, LIST } = require('./pcgames');
const { Miis } = require('./miis');
const { Homebrew } = require('./homebrew');
const { repair } = require('./shortcuts');
const { Phone } = require('./phone');
const { Updater } = require('./update');
const keep = require('./keep');
const { Log } = require('./log');
const { Library } = require('./library');
const { Mail } = require('./mail');
const { Listener } = require('./listen');
const { APP: DISCORD, Servers, Presence } = require('./discord');

// Right after an update the old one may still be on its way out, so wait for it.
let mine = app.requestSingleInstanceLock();
for (let i = 0; !mine && i < 40 && (process.env.WM_OLD || process.argv.includes('--updated')); i++) { Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 500); mine = app.requestSingleInstanceLock(); }
if (!mine) app.exit();
// Controllers have to be heard while a service covers the window, too.
app.commandLine.appendSwitch('disable-features', 'CalculateNativeWinOcclusion');
for (const k of ['WM_OLD', 'WM_NEW']) delete process.env[k];
const APP = 'dev.mylothemaker.wiimote', EXE = process.env.PORTABLE_EXECUTABLE_FILE || process.execPath;
app.setAppUserModelId(APP);
let win, wii, origin, services, probe, login, hint, phone, games, homebrew, retro, miis, pc, w32, mail, library, settings = {};
const listener = new Listener(), profile = new Presence();

// ---- what it remembers
const file = () => path.join(app.getPath('userData'), 'wii-mote.json');
const load = () => keep.read(file());
const save = data => keep.write(file(), data);
// ---- when something breaks: write it down and go on
const log = new Log(path.join(app.getPath('userData'), 'problems.txt'), app.getPath('home'));
process.on('uncaughtException', e => { console.error(e); log.add(e); });
process.on('unhandledRejection', e => { console.error(e); log.add(e); });
app.on('child-process-gone', (_, d) => { if (d.reason !== 'clean-exit' && d.reason !== 'killed') log.add(`${d.type} ${d.name || ''} ended: ${d.reason}`); });

// ---- the pages. They come from a small local server, because YouTube's player refuses pages that are plain files (error 153).
const UI = path.join(__dirname, '..', 'ui');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.woff2': 'font/woff2', '.svg': 'image/svg+xml' };
const CSP = "default-src 'self'; script-src 'self' https://www.youtube.com; style-src 'self' 'unsafe-inline'; img-src 'self' https: data:; frame-src https://www.youtube.com; object-src 'none'; base-uri 'none'";
function serve() {
  const server = http.createServer((q, a) => {
    let name = '';
    try { name = decodeURIComponent(new URL(q.url, 'http://x').pathname); } catch { /* not found, below */ }
    if (name === '/wallpaper' && q.headers.host === new URL(origin).host) {
      const d = app.getPath('userData'), w = fs.readdirSync(d).find(x => /^wallpaper\./.test(x));
      if (w) { a.writeHead(200, { 'Content-Type': PICTURES[path.extname(w)], 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'max-age=31536000' }); fs.createReadStream(path.join(d, w)).pipe(a); return; }
    }
    if (name.startsWith('/media/') && q.headers.host === new URL(origin).host && library) { library.serve(q, a, name.slice(7)).catch(() => a.destroy()); return; }
    const f = path.join(UI, name === '/' ? 'index.html' : name), type = TYPES[path.extname(f)];
    if (q.headers.host !== new URL(origin).host || !f.startsWith(UI + path.sep) || !type) { a.writeHead(404); a.end(); return; }
    fs.readFile(f, (e, b) => { a.writeHead(e ? 404 : 200, e ? {} : { 'Content-Type': type, 'Content-Security-Policy': CSP, 'Referrer-Policy': 'strict-origin-when-cross-origin', 'Cache-Control': 'no-store' }); a.end(b); });
  });
  return new Promise(r => server.listen(0, '127.0.0.1', () => { origin = 'http://127.0.0.1:' + server.address().port; r(); }));
}

// ---- the window
const youtube = u => { try { const h = new URL(u); return h.protocol === 'https:' && /(^|\.)(youtube|google)\.com$/.test(h.hostname); } catch { return false; } };
function open() {
  settings = load().settings || {};
  const at = screen.getAllDisplays().find(d => d.id === settings.display)?.workArea;
  win = new BrowserWindow({
    ...(at ? { x: at.x + Math.max(0, Math.round((at.width - 1280) / 2)), y: at.y + Math.max(0, Math.round((at.height - 720) / 2)) } : {}),
    width: 1280, height: 720, minWidth: 800, minHeight: 500, show: false, title: 'Wii-mote', backgroundColor: settings.dark === false ? '#e6ebee' : '#12191f', autoHideMenuBar: true,
    fullscreen: settings.fullscreen !== false,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, sandbox: true, webviewTag: true, autoplayPolicy: 'no-user-gesture-required', backgroundThrottling: false },
  });
  win.removeMenu();
  win.on('closed', () => { if (hint && !hint.isDestroyed()) hint.destroy(); if (services) { if (services.active) services.stop(); services.endParked(); } });
  // What a pin on the taskbar starts: the .exe itself, not the temporary copy it runs from.
  if (process.platform === 'win32' && app.isPackaged) win.setAppDetails({ appId: APP, appIconPath: EXE, appIconIndex: 0, relaunchCommand: `"${EXE}"`, relaunchDisplayName: 'Wii-mote' });
  win.once('ready-to-show', () => { win.show(); afterUpdate(); });
  const tell = () => send('window', { fullscreen: win.isFullScreen() });
  win.on('enter-full-screen', tell); win.on('leave-full-screen', tell);
  const w = win.webContents;
  const falls = [];
  w.on('render-process-gone', (_, d) => { log.add(`The window ended: ${d.reason}`); if (d.reason === 'clean-exit') return; falls.push(Date.now()); if (falls.filter(t => Date.now() - t < 60e3).length < 4) setTimeout(() => { if (!win.isDestroyed()) w.reload(); }, 500); });
  w.on('console-message', e => { if (e.level === 'error' && String(e.sourceId || '').startsWith(origin)) log.add(`${e.message} (${path.basename(e.sourceId)}:${e.lineNumber})`); });
  w.on('will-navigate', (e, u) => { if (new URL(u).origin !== origin) e.preventDefault(); });
  w.on('before-input-event', (e, i) => { if (i.type === 'keyDown' && i.key === 'F11') { win.setFullScreen(!win.isFullScreen()); e.preventDefault(); } });
  w.on('will-attach-webview', (e, prefs, params) => {
    delete prefs.preload;
    Object.assign(prefs, { nodeIntegration: false, contextIsolation: true, sandbox: true, autoplayPolicy: 'no-user-gesture-required' });
    if (!youtube(params.src)) e.preventDefault();
  });
  win.loadURL(origin + '/');
}
app.on('web-contents-created', (_, w) => {
  w.setWindowOpenHandler(() => ({ action: 'deny' }));
  if (w.getType() === 'webview') w.on('will-navigate', (e, u) => { if (!youtube(u)) e.preventDefault(); });
});
const send = (what, data) => { if (win && !win.isDestroyed()) win.webContents.send(what, data); };

// ---- what the pages may ask for. Only ours, not the ones inside them.
const answer = (name, f) => ipcMain.handle(name, (e, x) => {
  if (e.senderFrame !== win.webContents.mainFrame) throw new Error('not allowed');
  return f(x);
});
const cookies = () => session.defaultSession.cookies.get({ url: 'https://www.youtube.com' });
const yt = new YouTube((u, o) => net.fetch(u, { ...o, credentials: 'omit' }), cookies);
// Started with --unlock: for whoever forgot the code of the lock
answer('load', () => { const d = load(); if (process.argv.includes('--unlock') && d.settings) d.settings.lock = null; return d; });
answer('save', d => { settings = d.settings || {}; save(d); });
answer('yt', async ({ what, args }) => {
  if (!['search', 'more', 'related', 'channel', 'suggest', 'mine', 'account', 'sponsors'].includes(what)) throw new Error('unknown');
  try { return await yt[what](args); } catch (e) { return { error: e.message }; }
});
answer('fullscreen', on => win.setFullScreen(!!on));
// The single .exe unpacks itself somewhere else to run, so Windows has to be told about the .exe itself.
const itself = () => ({ path: process.env.PORTABLE_EXECUTABLE_FILE || process.execPath });
answer('autostart', on => { if (process.platform !== 'win32' || !app.isPackaged) return false; if (on !== undefined) app.setLoginItemSettings({ ...itself(), openAtLogin: !!on }); return app.getLoginItemSettings(itself()).openAtLogin; });
answer('buzz', ms => wii && wii.buzz(+ms || 0));
const power = what => {
  if (process.platform !== 'win32') return;
  if (what === 'sleep') require('koffi').load('powrprof.dll').func('__stdcall', 'SetSuspendState', 'uint8', ['uint8', 'uint8', 'uint8']).async(0, 0, 0, () => {});
  if (what === 'again') execFile('shutdown', ['/r', '/t', '3'], { windowsHide: true }, () => app.quit());
  if (what === 'off') execFile('shutdown', ['/s', '/t', '3'], { windowsHide: true }, () => app.quit());
};
answer('power', power);
// ---- the PC goes to sleep by itself, whatever is on the screen
let bed = 0, warned = false;
answer('timer', m => { if (m !== undefined) { bed = +m > 0 ? Date.now() + Math.min(600, +m) * 60e3 : 0; warned = false; } return bed ? Math.max(1, Math.round((bed - Date.now()) / 60e3)) : 0; });
setInterval(() => {
  if (!bed) return; const left = bed - Date.now();
  if (left < -120e3) { bed = 0; return; } // it slept through that, somebody woke it
  if (left <= 0) { bed = 0; power('sleep'); } else if (left <= 60e3 && !warned) { warned = true; tell('The PC goes to sleep in a minute. Press any button to keep it on'); }
}, 1000);
answer('volume', by => { if (w32) for (let i = 0; i < (by ? 2 : 1); i++) w32.key(by > 0 ? 0xAF : by < 0 ? 0xAE : 0xAD); });
// ---- which screen
answer('screens', () => { const here = screen.getDisplayMatching(win.getBounds()).id; return screen.getAllDisplays().map((d, i) => ({ id: d.id, on: d.id === here, name: `${d.label || 'Screen ' + (i + 1)}, ${Math.round(d.size.width * d.scaleFactor)} × ${Math.round(d.size.height * d.scaleFactor)}` })); });
answer('screen', id => {
  const d = screen.getAllDisplays().find(x => x.id === id); if (!d) return;
  const full = win.isFullScreen(), a = d.workArea, go = () => { win.setBounds({ x: a.x + Math.max(0, Math.round((a.width - 1280) / 2)), y: a.y + Math.max(0, Math.round((a.height - 720) / 2)), width: Math.min(1280, a.width), height: Math.min(720, a.height) }); if (full) setTimeout(() => win.setFullScreen(true), 150); };
  if (full) { win.once('leave-full-screen', () => setTimeout(go, 100)); win.setFullScreen(false); } else go();
});
// ---- everything it remembers, as a file
answer('backup', async () => {
  const r = await dialog.showSaveDialog(win, { title: 'Save a backup', defaultPath: path.join(app.getPath('documents'), `Wii-mote backup ${new Date().toISOString().slice(0, 10)}.json`), filters: [{ name: 'Wii-mote backup', extensions: ['json'] }] });
  if (r.canceled) return '';
  try { fs.writeFileSync(r.filePath, keep.pack({ main: load(), games: games.d, miis: miis.d })); return 'Backup saved'; } catch (e) { return `That didn't work: ${e.message}`; }
});
answer('restore', async () => {
  const r = await dialog.showOpenDialog(win, { title: 'Bring back a backup', properties: ['openFile', 'dontAddToRecent'], filters: [{ name: 'Wii-mote backup', extensions: ['json'] }] });
  if (r.canceled) return '';
  try {
    const d = fs.statSync(r.filePaths[0]).size < 2e8 && keep.unpack(fs.readFileSync(r.filePaths[0], 'utf8'));
    if (!d) return "That isn't a backup from Wii-mote";
    // Its screen and the phones that may in belong to the PC it came from.
    const { display, phone: p, wall, ...s } = d.main.settings; d.main.settings = { ...s, display: settings.display, phone: settings.phone, wall: settings.wall || '', ...(s.back === 'picture' && !settings.wall ? { back: 'glow' } : {}) };
    save(d.main); settings = d.main.settings; Object.assign(games.d, d.games); games.save(); games.load(); Object.assign(miis.d, d.miis); miis.save(); miis.load();
    return 'ok';
  } catch (e) { return `That didn't work: ${e.message}`; }
});
answer('reset', () => { settings = { met: false }; phone.stop(); mail.forget(); listener.set({}); profile.use(''); save({}); });
// ---- mail, messages from other programs and what they play. All of it only after somebody switched it on.
const lookAtMail = async () => { if (!mail.list.length) return; await mail.look(); send('mail', mail.state()); };
answer('mail', what => { if (what === 'look' || !mail.at) lookAtMail(); return mail.state(); });
answer('mail-add', async o => { try { await mail.add(o || {}); send('mail', mail.state()); return ''; } catch (e) { return e.refused ? `Refused: ${e.message || 'wrong address or password'}` : e.code ? 'Couldn’t reach the mail server' : e.message; } });
answer('mail-remove', id => { mail.remove(id); send('mail', mail.state()); });
answer('mail-read', async o => { try { return { text: await mail.read(o) }; } catch { return { error: 'Couldn’t get it right now.' }; } });
setInterval(lookAtMail, 10 * 60e3);
for (const e of ['media', 'note', 'gone', 'access']) listener.on(e, x => send(e, x));
answer('listen', o => { listener.set({ notes: !!o.notes, media: !!o.media }); return { notes: listener.notes, media: listener.media, access: listener.access }; });
// ---- Discord
const discord = new Servers({ fetch: (u, o) => net.fetch(u, { ...o, credentials: 'omit' }) });
answer('discord', ids => Promise.all((Array.isArray(ids) ? ids : []).slice(0, 10).map(id => discord.look(String(id)))));
answer('discord-find', async t => { try { return await discord.find(t); } catch { return { problem: 'Couldn’t reach Discord' }; } });
answer('discord-show', on => { profile.use(on === true ? DISCORD : ''); });
answer('discord-state', () => ({ state: profile.state, name: profile.name }));
/** What the profile says: the game that's in front, else what the pages report */
let doing = null, playing = '';
answer('doing', x => { doing = x ? { details: String(x.details || ''), state: String(x.state || '') } : null; });
setInterval(() => { if (profile.id && win && !win.isDestroyed()) profile.show(game && playing && !win.isFocused() ? { details: `Playing ${playing}` } : doing || (win.isFocused() ? { details: 'In the main menu' } : null)); }, 3000);
answer('media', what => listener.say(what));
answer('report', what => {
  if (what === 'log') { if (!fs.existsSync(log.file)) fs.writeFileSync(log.file, 'No problems so far.\n'); shell.showItemInFolder(log.file); return; }
  shell.openExternal('https://github.com/MyloTheMaker/wii-mote/issues/new?' + new URLSearchParams({ body: `What happened:\n\n\nWhat did you expect:\n\n\nWii-mote ${app.getVersion()}, Windows ${require('node:os').release()}` }));
});
answer('quit', () => app.quit());
answer('aim', on => wii && wii.aim(!!on));
answer('remotes', () => wii ? wii.state() : { remotes: [], problem: '' });
answer('version', () => app.getVersion());
// A game played with a remote looks to Windows like nobody's there. Four hours without a button from us, and it may think so.
let heard = 0, poked = 0;
function someone() { heard = Date.now(); if (warned) { bed = 0; warned = false; tell('The PC stays on'); } if (w32 && heard - poked > 20e3) { poked = heard; w32.awake(); } }
setInterval(() => { if (!w32 || !win || win.isDestroyed() || !game || win.isFocused() || Date.now() - heard > 4 * 3600e3) return; if (!['Progman', 'WorkerW'].includes(w32.called(w32.frontWindow()))) w32.awake(); }, 30e3);

/** Looks into the embedded player: its public interface says nothing about ads or captions. */
answer('player', async what => {
  const f = win.webContents.mainFrame.framesInSubtree.find(x => { try { return new URL(x.url).hostname === 'www.youtube.com' && x.url.includes('/embed/'); } catch { return false; } });
  const js = { look: probe.LOOK, captions: probe.CAPTIONS }[what];
  if (!f || !js) return null;
  try { return await f.executeJavaScript(js); } catch { return null; }
});
/** A mouse click inside our own window: how the remote presses YouTube's "Skip" button. */
answer('click', async ({ x, y }) => {
  // sendInputEvent doesn't reach into pages from another site; the debugger's mouse does.
  const w = win.webContents, z = w.getZoomFactor(), at = { x: Math.round(x * z), y: Math.round(y * z), clickCount: 1 };
  const mine = !w.debugger.isAttached();
  if (mine) w.debugger.attach();
  try { for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased']) await w.debugger.sendCommand('Input.dispatchMouseEvent', { type, ...at, button: type === 'mouseMoved' ? 'none' : 'left' }); }
  finally { if (mine) w.debugger.detach(); }
});

// ---- signing in, on Google's own page in a window of its own. Nothing here sees the password; what stays is the usual sign-in cookie.
const signedIn = async () => (await cookies()).some(c => c.name === 'LOGIN_INFO');
answer('signin', () => {
  if (login) { login.focus(); return false; }
  return new Promise(done => {
    const w = login = new BrowserWindow({ parent: win, width: 520, height: 720, title: 'Sign in to YouTube', autoHideMenuBar: true, webPreferences: { sandbox: true, contextIsolation: true } });
    w.removeMenu();
    const look = async (_, u) => { try { if (new URL(u).hostname === 'www.youtube.com' && await signedIn()) w.close(); } catch { /* not there yet */ } };
    w.webContents.on('did-navigate', look); w.webContents.on('did-navigate-in-page', look);
    w.webContents.on('did-finish-load', () => look(0, w.webContents.getURL()));
    w.on('closed', async () => { login = null; if (!win.isDestroyed()) win.focus(); done(await signedIn()); });
    w.loadURL('https://accounts.google.com/ServiceLogin?service=youtube&continue=' + encodeURIComponent('https://www.youtube.com/')).catch(() => {});
  });
});
answer('signout', () => session.defaultSession.clearStorageData({ storages: ['cookies'] }));

// ---- other services, in the browser
/** A line of text over whatever is on the screen. */
let hintTimer;
function tell(text) {
  const a = screen.getDisplayMatching(win.getBounds()).bounds;
  if (!hint || hint.isDestroyed()) { hint = new BrowserWindow({ show: false, frame: false, transparent: true, focusable: false, skipTaskbar: true, resizable: false, webPreferences: { sandbox: true } }); hint.setIgnoreMouseEvents(true); hint.setAlwaysOnTop(true, 'screen-saver'); }
  hint.setBounds({ x: a.x + Math.round(a.width / 2) - 450, y: a.y + 30, width: 900, height: 70 });
  hint.loadURL(origin + '/overlay.html#' + encodeURIComponent(text)).catch(() => {});
  hint.showInactive();
  clearTimeout(hintTimer); hintTimer = setTimeout(() => { if (!hint.isDestroyed()) hint.hide(); }, text.length > 50 ? 7000 : 2200);
}
/** The keyboard for typing in other programs. k: { at: [row, key], shift } or null */
function keyboard(k) {
  const a = screen.getDisplayMatching(win.getBounds()).bounds;
  clearTimeout(hintTimer);
  if (!k) { if (hint && !hint.isDestroyed()) hint.hide(); return; }
  if (!hint || hint.isDestroyed()) tell('');
  clearTimeout(hintTimer);
  hint.setBounds({ x: a.x + Math.round(a.width / 2) - 430, y: a.y + a.height - 390, width: 860, height: 370 });
  hint.loadURL(origin + '/overlay.html#keys:' + JSON.stringify(k)).catch(() => {});
  hint.showInactive();
}
async function prepare() {
  settings = load().settings || {};
  if (process.platform === 'win32') try { w32 = windows(); } catch (e) { console.error(e.message); }
  const agent = `Wii-mote/${app.getVersion()} (Open Shop Channel client; https://github.com/MyloTheMaker/wii-mote)`;
  homebrew = new Homebrew({ fetch: (u, o) => net.fetch(u, { ...o, credentials: 'omit' }), agent, dir: path.join(app.getPath('userData'), 'homebrew') });
  pc = new PcGames({ target: f => shell.readShortcutLink(f).target });
  retro = new Retro({ fetch: (u, o) => net.fetch(u, { ...o, credentials: 'omit' }), agent, dir: path.join(app.getPath('userData'), 'retro') });
  games = new Games({
    homebrew, retro, pc, home: app.getPath('home'),
    file: path.join(app.getPath('userData'), 'games.json'), documents: app.getPath('documents'),
    open: x => { (/^(steam|curseforge):\/\//.test(x) ? shell.openExternal(x).catch(e => send('service', { failed: e.message })) : shell.openPath(x).then(e => { if (e) send('service', { failed: e }); })); },
    started: (c, keys) => {
      if (c && keys && game) { game.keys = SIDEWAYS; game.pid = c.pid; quiet(); }
      if (!c) { game = null; send('service', { failed: "It wouldn't start." }); return; }
      const at = Date.now();
      // When a game we started ourselves is over, the hub is next. Launchers that only hand over are gone much sooner.
      c.on('exit', () => { if (Date.now() - at > 15000 && game && !(game.window && w32 && w32.alive(game.window)) && !services.active) { game = null; forward(); quiet(); } });
    },
  });
  probe = await import('../ui/probe.mjs');
  const { Aim, Steps } = await import('../ui/geometry.mjs');
  miis = new Miis({ fetch: (u, o) => net.fetch(u, { ...o, credentials: 'omit' }), dir: path.join(app.getPath('userData'), 'miis'), dolphin: () => games.wiis() });
  // The password for mail is kept by Windows' own means: only this user on this PC can open it.
  const safe = safeStorage.isEncryptionAvailable() && (process.platform !== 'linux' || safeStorage.getSelectedStorageBackend() !== 'basic_text');
  mail = new Mail({ file: path.join(app.getPath('userData'), 'mail.bin'), lock: safe ? s => safeStorage.encryptString(s) : null, open: b => safeStorage.decryptString(b) });
  library = new Library({ file: path.join(app.getPath('userData'), 'library.json'), thumb: async f => { if (process.platform === 'linux') return null; const i = await nativeImage.createThumbnailFromPath(f, { width: 480, height: 320 }); return i.isEmpty() ? null : i.toJPEG(82); } });
  phone = new Phone({ file: path.join(app.getPath('userData'), 'phone.txt') });
  phone.on('pad', p => route(p, 'phone'));
  phone.on('text', t => { if (services.active) services.text(t); else if (win.isFocused()) send('typed', [...t]); });
  phone.on('key', k => { if (services.active) services.keyName(k); else if (win.isFocused()) send('typed', [k]); });
  if (settings.phone) phone.start().catch(e => console.error(e.message));
  services = new Services({
    dir: path.join(app.getPath('userData'), 'browser'), Aim, Steps, settings: () => settings,
    screen: () => { const b = screen.getDisplayMatching(win.getBounds()).bounds; return process.platform === 'win32' ? screen.dipToScreenRect(null, b) : b; },
  });
  services.on('say', tell); services.on('keys', keyboard);
  services.on('aim', on => wii && wii.aim(on));
  services.on('failed', t => send('service', { failed: t }));
  services.on('open', on => { if (win.isDestroyed()) return; quiet(); send('service', { on }); if (!on) { if (hint && !hint.isDestroyed()) hint.hide(); forward(); } });
}
// ---- games. While one runs, the Wii Remote is its own: we only listen, for HOME being held.
let game = null; // { window } once we came back from it, { } while it's starting
const quiet = () => wii && wii.hush(!services.active && !login && !(game && game.keys) && (!win.isFocused() || !!(game && game.window && w32 && w32.alive(game.window))));
function forward() {
  if (win.isDestroyed()) return;
  const full = win.isFullScreen();
  if (win.isMinimized()) win.restore();
  win.show();
  if (w32) w32.bring(win.getNativeWindowHandle().readBigInt64LE());
  win.focus();
  if (full && !win.isFullScreen()) win.setFullScreen(true);
}
// Emulators get the Wii Remote as a keyboard, and only while their own window is in front.
const keysDown = new Set();
function letKeysGo() { for (const k of keysDown) w32.hold(k, false); keysDown.clear(); }
function type({ b, down }) {
  const k = game.keys[b];
  if (!k || !w32) return;
  if (!down) { if (keysDown.delete(k)) w32.hold(k, false); return; }
  if (w32.front() !== game.pid) return;
  keysDown.add(k); w32.hold(k, true);
}
function comeBack() {
  letKeysGo();
  const h = w32 && w32.frontWindow();
  forward();
  if (!game || !h || ['Progman', 'WorkerW', 'Shell_TrayWnd'].includes(w32.called(h))) return;
  game.window = h; quiet();
  send('game', { on: true });
}
setInterval(() => { if (!win || win.isDestroyed() || !game || !game.window || w32.alive(game.window)) return; game = null; send('game', { on: false }); quiet(); }, 1500);
/** HOME held for five seconds: everything that was opened from here closes, and the main menu is back. */
function closeAll() {
  letKeysGo();
  if (services.active) services.stop(); services.endParked();
  if (login) login.close();
  const h = game && game.window;
  if (h && w32.alive(h)) {
    const pid = w32.owner(h);
    w32.close(h);
    // It had its chance to save and leave by itself.
    setTimeout(() => { if (w32.alive(h) && w32.owner(h) === pid && pid !== process.pid) execFile('taskkill', ['/PID', String(pid), '/T', '/F'], { windowsHide: true }, () => {}); }, 8000);
  }
  forward();
  send('mainmenu');
}
answer('games', () => games.list());
answer('play', key => {
  if (game && game.window && w32.alive(game.window)) { send('game', { on: true }); return 'A game is still running.'; }
  game = {};
  if (!games.found.size) games.list();
  const e = games.launch(key); playing = games.found.get(key)?.name || '';
  if (e) game = null; else setTimeout(() => tell('Hold HOME to come back, or 5 seconds to close it'), 1500);
  return e;
});
answer('recent-games', () => games.recent());
answer('remove', key => games.remove(key));
answer('add', async () => {
  const r = await dialog.showOpenDialog(win, { title: 'Add games', buttonLabel: 'Add', properties: ['openFile', 'multiSelections', 'dontAddToRecent', 'noResolveAliases'], filters: [{ name: 'Games, shortcuts, launchers and discs', extensions: [...RUNS, ...DISC, ...FILES].map(x => x.slice(1)) }] });
  return r.canceled ? '' : games.add(r.filePaths);
});
answer('pc-games', () => pc.list());
answer('pc-change', o => pc.change(o.id, o.what === 'install' ? 'install' : 'uninstall'));
answer('pc-play', id => {
  const g = LIST.find(x => x.id === id), f = g && pc.file(g);
  if (!f) return "It isn't there any more.";
  if (game && game.window && w32.alive(game.window)) { send('game', { on: true }); return 'A game is still running.'; }
  playing = g.name; game = {}; if (g.kind === 'games') { games.count('pc:' + id); }
  shell.openPath(f).then(e => { if (e) { game = null; send('service', { failed: e }); } });
  setTimeout(() => tell('Hold HOME to come back, or 5 seconds to close it'), 1500);
  return '';
});
answer('start-menu', () => pc.start().map(a => ({ ...a, added: games.d.added.includes(a.file) })));
answer('add-shortcut', f => pc.start().some(a => a.file === f) ? games.add([f]) : '');
answer('gamepad', p => route({ b: String(p.b), down: !!p.down }, 'pad'));
const phoned = async () => { const x = phone.state(); if (x.url) { const q = require('qrcode-generator')(0, 'M'); q.addData(x.url); q.make(); x.code = 'data:image/svg+xml;base64,' + Buffer.from(q.createSvgTag({ cellSize: 8, margin: 24 })).toString('base64'); } return x; };
answer('phone', async what => { try { if (what === 'on') await phone.start(); if (what === 'off') phone.stop(); if (what === 'renew') { phone.renew(); } } catch (e) { return { on: false, problem: e.message }; } return phoned(); });
// ---- a picture of one's own behind everything
const PICTURES = { '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.gif': 'image/gif', '.bmp': 'image/bmp', '.avif': 'image/avif' };
answer('wallpaper', async () => {
  const r = await dialog.showOpenDialog(win, { title: 'A picture for the background', properties: ['openFile', 'dontAddToRecent'], filters: [{ name: 'Pictures', extensions: Object.keys(PICTURES).map(x => x.slice(1)) }] });
  if (r.canceled) return '';
  const x = path.extname(r.filePaths[0]).toLowerCase(), d = app.getPath('userData');
  if (!PICTURES[x]) return '';
  for (const f of fs.readdirSync(d)) if (/^wallpaper\./.test(f)) fs.rmSync(path.join(d, f));
  fs.copyFileSync(r.filePaths[0], path.join(d, 'wallpaper' + x));
  return 'wallpaper' + x + '?' + Date.now();
});
// ---- videos, music and photos of one's own
answer('library', id => library.list(String(id || '')));
answer('library-add', async what => {
  if (what === 'usual') return library.add(['videos', 'music', 'pictures'].map(k => app.getPath(k)));
  const r = await dialog.showOpenDialog(win, { title: 'A folder with videos, music or photos', properties: ['openDirectory', 'multiSelections', 'dontAddToRecent'] }); return r.canceled ? null : library.add(r.filePaths);
});
answer('library-drop', id => library.drop(String(id)));
answer('library-seen', x => library.seen(x || {}));
answer('library-photos', () => library.photos());
// ---- the weather
const ask = async u => { const r = await net.fetch(u, { credentials: 'omit', signal: AbortSignal.timeout(12000) }); if (!r.ok) throw new Error(String(r.status)); return r.json(); };
answer('city', async t => { try { const c = (await ask('https://geocoding-api.open-meteo.com/v1/search?count=1&language=en&name=' + encodeURIComponent(t))).results?.[0]; return c ? { name: c.name, land: c.admin1 || c.country || '', code: c.country_code, x: c.longitude, y: c.latitude } : null; } catch { return null; } });
answer('weather', async c => { try { const d = await ask(`https://api.open-meteo.com/v1/forecast?latitude=${+c.y}&longitude=${+c.x}&current=temperature_2m,weather_code&daily=temperature_2m_max,temperature_2m_min&forecast_days=1&timezone=auto${['US', 'LR', 'MM'].includes(c.code) ? '&temperature_unit=fahrenheit' : ''}`); return { now: Math.round(d.current.temperature_2m), code: d.current.weather_code, high: Math.round(d.daily.temperature_2m_max[0]), low: Math.round(d.daily.temperature_2m_min[0]) }; } catch { return null; } });
answer('miis', () => miis.list());
answer('mii-picture', async o => { try { return await miis.picture(o); } catch { return ''; } });
answer('mii-save', m => miis.put(m));
answer('mii-use', m => miis.use(m));
answer('mii-remove', id => miis.remove(id));
answer('mii-add', async () => { const r = await dialog.showOpenDialog(win, { title: 'Add a Mii', properties: ['openFile', 'multiSelections', 'dontAddToRecent'], filters: [{ name: 'Miis from a Wii', extensions: ['mii', 'miigx', 'mae', 'rcd', 'rsd', 'dat'] }] }); return r.canceled ? null : miis.add(r.filePaths); });
answer('retro', async o => { try { return await retro.page(o); } catch (e) { return { error: e.message }; } });
answer('retro-get', async slug => { try { await retro.install(slug); return ''; } catch (e) { return e.message; } });
answer('retro-remove', slug => retro.remove(slug));
answer('folders', () => games.d.folders);
answer('folder-add', async () => { const r = await dialog.showOpenDialog(win, { title: 'A folder with your games', properties: ['openDirectory', 'dontAddToRecent'] }); return r.canceled ? null : games.addFolder(r.filePaths[0]); });
answer('folder-drop', d => games.dropFolder(d));
answer('homebrew', async () => { try { return await homebrew.list(); } catch (e) { return { error: e.message }; } });
answer('homebrew-get', async slug => { try { await homebrew.install(slug); return ''; } catch (e) { return e.message; } });
answer('homebrew-remove', slug => homebrew.remove(slug));
answer('get-dolphin', () => shell.openExternal('https://dolphin-emu.org/download/'));
answer('resume', () => { if (game && game.window && w32.alive(game.window)) w32.raise(game.window); });
answer('endgame', () => { if (game && game.window && w32.alive(game.window)) w32.close(game.window); });

answer('service', x => services.start(x, settings.dark !== false));

// ---- updates
const update = { version: '', busy: false, percent: 0, problem: '' };
let updater;
const told = () => { send('update', update); return update; };
async function lookForUpdate() {
  if (!updater || update.busy) return update;
  try { update.version = await updater.check(); update.problem = ''; } catch (e) { update.problem = e.message; }
  return told();
}
answer('update', async what => {
  if (what === 'check') return lookForUpdate();
  if (what !== 'install' || !updater || update.busy) return update;
  if (!updater.next) await lookForUpdate();
  if (!updater.next) return update;
  Object.assign(update, { busy: true, percent: 0, problem: '' }); told();
  try {
    await updater.get(p => { const n = Math.floor(p * 100); if (n !== update.percent) { update.percent = n; told(); } });
    updater.install();
    setTimeout(() => app.quit(), 400);
  } catch (e) { Object.assign(update, { busy: false, problem: e.message }); told(); }
  return update;
});
/** The first start of a new version: come to the front, say so, and lead old shortcuts here. */
function afterUpdate() {
  if (!app.isPackaged || process.platform !== 'win32') return;
  const f = path.join(app.getPath('userData'), 'version.txt'), now = app.getVersion() + '\n' + EXE;
  let was = null; try { was = fs.readFileSync(f, 'utf8'); } catch { /* the very first start, or from before this was kept */ }
  if (was === now) return;
  fs.writeFileSync(f, now);
  if (was === null ? fs.existsSync(file()) : was.split('\n')[0] !== app.getVersion()) { forward(); setTimeout(() => { forward(); send('service', { failed: `Updated to ${app.getVersion()}` }); }, 1500); }
  const data = app.getPath('appData');
  repair({ shell, exe: EXE, version: app.getVersion(), temp: app.getPath('temp'), folders: [app.getPath('desktop'), path.join(process.env.PUBLIC || 'C:\\Users\\Public', 'Desktop'), path.join(data, 'Microsoft', 'Windows', 'Start Menu', 'Programs'), path.join(process.env.ProgramData || 'C:\\ProgramData', 'Microsoft', 'Windows', 'Start Menu', 'Programs'), path.join(data, 'Microsoft', 'Internet Explorer', 'Quick Launch', 'User Pinned')] })
    .then(n => { if (n) setTimeout(() => send('service', { failed: n === 1 ? 'Your shortcut leads to this version now' : `${n} shortcuts lead to this version now` }), 5000); }).catch(() => {});
}
function updates() {
  if (!app.isPackaged || process.platform !== 'win32') return;
  updater = new Updater({ version: app.getVersion(), fetch: (u, o) => net.fetch(u, o), dir: path.join(app.getPath('userData'), 'update'), portable: process.env.PORTABLE_EXECUTABLE_FILE || '' });
  setTimeout(lookForUpdate, 4000); setInterval(lookForUpdate, 4 * 3600e3);
}

// ---- pairing, in a process of its own
let pairing = null;
function pair(job) {
  if (pairing) return pairing;
  pairing = new Promise(done => {
    const p = utilityProcess.fork(path.join(__dirname, 'remote', 'pair.js'));
    let end = { count: 0, error: 'Pairing stopped unexpectedly.' };
    p.on('message', m => { if (m.say) send('pairing', m.say); if (m.done) { end = m; p.kill(); } });
    p.on('exit', () => { pairing = null; done(end); });
    p.postMessage(job);
  });
  return pairing;
}
answer('pair', () => pair({ seconds: 45 }));
answer('forget', () => pair({ forget: true }));

let holding, closing;
/** Every button of every remote comes through here. from: 'wii', 'phone' or 'pad' (Xbox, PlayStation and so on) */
function route(p, from) {
  if (!win || win.isDestroyed()) return;
  if (p.down) someone();
  const front = win.isFocused();
  if (p.b === 'start') { if (!front && !services.active) return; p = { ...p, b: 'home' }; }
  // In somebody else's game a controller belongs to the game.
  if (from === 'pad' && !front && !services.active && !login && !(game && p.b === 'home')) return;
  if (p.b === 'home') { clearTimeout(closing); if (p.down) closing = setTimeout(closeAll, 5000); }
  if (services.active) return services.pad(p);
  if (login) { if (p.down && (p.b === 'b' || p.b === 'home')) login.close(); return; }
  if (p.b === 'home') { clearTimeout(holding); if (p.down && !front) holding = setTimeout(comeBack, 1200); }
  if (game && game.keys && !front) { if (from !== 'pad') type(p); return; } // emulators know controllers themselves
  if (p.down && !front) return;
  send('pad', p);
}
function remotes() {
  try { wii = new Manager(require('node-hid')); } catch (e) { console.error('No Wii Remotes:', e.message); return; }
  wii.on('pad', p => route(p, 'wii'));
  wii.on('motion', m => { if (services.active) return services.motion(m); if (win && !win.isDestroyed() && win.isFocused()) send('motion', m); });
  wii.on('state', s => { if (!s.remotes.length) letKeysGo(); });
  wii.on('state', s => send('remotes', s));
  wii.start();
  win.on('blur', () => setTimeout(quiet, 300)); win.on('focus', () => setTimeout(quiet, 300));
  quiet();
}

app.whenReady().then(async () => {
  const no = s => { s.setPermissionRequestHandler((_, what, ok) => ok(what === 'fullscreen')); };
  no(session.defaultSession);
  await prepare();
  await serve();
  open();
  updates();
  remotes();
});
app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
app.on('window-all-closed', () => app.quit());
app.on('will-quit', () => { listener.stop(); profile.use(''); if (phone) phone.stop(); if (wii) wii.stop(); });
