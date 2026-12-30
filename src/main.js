'use strict';
const { app, BrowserWindow, ipcMain, net, session, utilityProcess } = require('electron');
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { YouTube } = require('./youtube');
const { Manager } = require('./remote/manager');

if (!app.requestSingleInstanceLock()) app.quit();
let win, wii, origin;

// ---- what it remembers
const file = () => path.join(app.getPath('userData'), 'wii-mote.json');
const load = () => { try { return JSON.parse(fs.readFileSync(file(), 'utf8')); } catch { return {}; } };
function save(data) { const f = file(); fs.writeFileSync(f + '.new', JSON.stringify(data)); fs.renameSync(f + '.new', f); }

// ---- the pages. They come from a small local server, because YouTube's player refuses pages that are plain files (error 153).
const UI = path.join(__dirname, '..', 'ui');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.woff2': 'font/woff2', '.svg': 'image/svg+xml' };
const CSP = "default-src 'self'; script-src 'self' https://www.youtube.com; style-src 'self' 'unsafe-inline'; img-src 'self' https: data:; frame-src https://www.youtube.com; object-src 'none'; base-uri 'none'";
function serve() {
  const server = http.createServer((q, a) => {
    let name = '';
    try { name = decodeURIComponent(new URL(q.url, 'http://x').pathname); } catch { /* not found, below */ }
    const f = path.join(UI, name === '/' ? 'index.html' : name), type = TYPES[path.extname(f)];
    if (q.headers.host !== new URL(origin).host || !f.startsWith(UI + path.sep) || !type) { a.writeHead(404); a.end(); return; }
    fs.readFile(f, (e, b) => { a.writeHead(e ? 404 : 200, e ? {} : { 'Content-Type': type, 'Content-Security-Policy': CSP, 'Referrer-Policy': 'strict-origin-when-cross-origin', 'Cache-Control': 'no-store' }); a.end(b); });
  });
  return new Promise(r => server.listen(0, '127.0.0.1', () => { origin = 'http://127.0.0.1:' + server.address().port; r(); }));
}

// ---- the window
const youtube = u => { try { const h = new URL(u); return h.protocol === 'https:' && /(^|\.)(youtube|google)\.com$/.test(h.hostname); } catch { return false; } };
function open() {
  const settings = load().settings || {};
  win = new BrowserWindow({
    width: 1280, height: 720, minWidth: 800, minHeight: 500, show: false, title: 'Wii-mote', backgroundColor: '#e6ebee', autoHideMenuBar: true,
    fullscreen: settings.fullscreen !== false,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, sandbox: true, webviewTag: true, autoplayPolicy: 'no-user-gesture-required', backgroundThrottling: false },
  });
  win.removeMenu();
  win.once('ready-to-show', () => win.show());
  const tell = () => send('window', { fullscreen: win.isFullScreen() });
  win.on('enter-full-screen', tell); win.on('leave-full-screen', tell);
  const w = win.webContents;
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
const yt = new YouTube((u, o) => net.fetch(u, { ...o, credentials: 'omit' }));
answer('load', load);
answer('save', save);
answer('yt', async ({ what, args }) => {
  if (!['search', 'more', 'related', 'channel', 'suggest'].includes(what)) throw new Error('unknown');
  try { return await yt[what](args); } catch (e) { return { error: e.message }; }
});
answer('fullscreen', on => win.setFullScreen(!!on));
answer('quit', () => app.quit());
answer('aim', on => wii && wii.aim(!!on));
answer('remotes', () => wii ? wii.state() : { remotes: [], problem: '' });
answer('version', () => app.getVersion());

/** Things the embedded player can do that its public interface leaves out. */
const inPlayer = {
  look: `(() => {
    const p = document.getElementById('movie_player'), ad = !!p && p.classList.contains('ad-showing');
    const b = ad && [...document.querySelectorAll('.ytp-skip-ad-button, .ytp-ad-skip-button-modern, .ytp-ad-skip-button')].find(x => x.offsetWidth > 0 && getComputedStyle(x).opacity > .1);
    const r = b && b.getBoundingClientRect();
    return { ad, skip: r ? { x: r.x + r.width / 2, y: r.y + r.height / 2 } : null, captions: !!p && !!p.isSubtitlesOn && p.isSubtitlesOn() };
  })()`,
  captions: "(() => { const p = document.getElementById('movie_player'); p && p.toggleSubtitles && p.toggleSubtitles(); })()",
};
answer('player', async what => {
  const f = win.webContents.mainFrame.framesInSubtree.find(x => { try { return new URL(x.url).hostname === 'www.youtube.com' && x.url.includes('/embed/'); } catch { return false; } });
  if (!f || !inPlayer[what]) return null;
  try { return await f.executeJavaScript(inPlayer[what]); } catch { return null; }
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

function remotes() {
  try { wii = new Manager(require('node-hid')); } catch (e) { console.error('No Wii Remotes:', e.message); return; }
  wii.on('pad', p => {
    // Another program may be using the remote while we're in the background.
    if (!win || win.isDestroyed()) return;
    if (p.down && !win.isFocused()) { if (p.b === 'home') { if (win.isMinimized()) win.restore(); win.show(); win.focus(); } return; }
    send('pad', p);
  });
  wii.on('motion', m => { if (win && !win.isDestroyed() && win.isFocused()) send('motion', m); });
  wii.on('state', s => send('remotes', s));
  wii.start();
}

app.whenReady().then(async () => {
  const no = s => { s.setPermissionRequestHandler((_, what, ok) => ok(what === 'fullscreen')); };
  no(session.defaultSession); no(session.fromPartition('persist:youtube'));
  await serve();
  open();
  remotes();
});
app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
app.on('window-all-closed', () => app.quit());
app.on('will-quit', () => wii && wii.stop());
