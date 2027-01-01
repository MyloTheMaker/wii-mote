/**
 * Runs the app and walks through it with button presses, saving a picture of every screen.
 *   node test/shots.mjs <folder> [--live] [path to the .exe]
 * Without --live, YouTube is played by stand-ins. With it, the real one is asked.
 */
import { _electron } from 'playwright-core';
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import os from 'node:os';
const args = process.argv.slice(2), live = args.includes('--live'), [out, exe] = args.filter(a => !a.startsWith('--'));
mkdirSync(out, { recursive: true });
const extra = ['--user-data-dir=' + path.join(os.tmpdir(), 'wm' + Date.now()), ...(process.platform === 'linux' ? ['--no-sandbox'] : [])];
const app = await _electron.launch(exe ? { executablePath: exe, args: extra } : { args: ['.', ...extra] });
const page = await app.firstWindow();
const bad = [];
page.on('pageerror', e => bad.push(e.message)); page.on('console', m => (m.type() === 'error' || m.text().startsWith('player')) && console.log('console:', m.text()));
await page.waitForSelector('.panel h1');
await app.evaluate(({ BrowserWindow }) => { const w = BrowserWindow.getAllWindows().find(w => /:\d+\/$/.test(w.webContents.getURL())); w.setFullScreen(false); w.setContentSize(1280, 720); });
if (!live) {
  await app.evaluate(({ ipcMain }) => {
    const T = ['Building a treehouse with only hand tools', 'The quietest room in the world', 'Speedrunning a game nobody finished', 'Four hours of rain on a tin roof', 'Why old arcades smelled like that', 'I restored a 1980s synthesizer', 'Every bridge in one city, ranked by how much I like walking over it on a cold morning', 'Tiny kitchen, big soup'];
    const items = Array.from({ length: 24 }, (_, i) => ({ kind: 'video', id: 'fake' + String(i).padStart(7, '0'), title: T[i % 8], channel: ['Workshop Nine', 'Field Notes', 'Late Pixel'][i % 3], channelId: 'UC' + i % 3, len: ['12:04', '8:31', '1:02:19'][i % 3], live: i === 5, info: '124K views · 3 days ago', face: '' }));
    ipcMain.removeHandler('yt');
    globalThis.ad = null; globalThis.clicks = 0; globalThis.me = '';
    ipcMain.removeHandler('player'); ipcMain.handle('player', () => globalThis.ad);
    ipcMain.removeHandler('click'); ipcMain.handle('click', () => { globalThis.clicks++; });
    ipcMain.removeHandler('signin'); ipcMain.handle('signin', () => { globalThis.me = 'Test Person'; return true; });
    ipcMain.handle('yt', (e, { what }) => what === 'sponsors' ? [[300, 360]] : what === 'account' ? { name: globalThis.me } : what === 'suggest' ? ['lofi beats', 'lofi radio', 'lofi rain'] : { items: what === 'more' ? [] : items, more: '', title: 'Workshop Nine', about: null });
  });
  await page.route(/ytimg/, r => { const n = +/fake0*(\d+)/.exec(r.request().url())[1]; r.fulfill({ contentType: 'image/svg+xml', body: `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="360"><rect width="640" height="360" fill="hsl(${n * 47} 45% 45%)"/><circle cx="${120 + n * 20}" cy="180" r="110" fill="hsl(${n * 47 + 40} 60% 65%)"/></svg>` }); });
  await page.route(/iframe_api/, r => r.fulfill({ contentType: 'text/javascript', body: `
    window.YT = { Player: class { constructor(e, o) { this.t = o.playerVars.start || 0; this.s = 1; const f = document.createElement('div'); f.style.background = 'linear-gradient(120deg,#355,#a75)'; e.replaceWith(f); this.f = f; window.fakePlayer = this; this.o = o;
      setTimeout(() => { if (o.videoId.endsWith('3')) o.events.onError({ data: 100 }); else { o.events.onReady(); this.say(1); } }, 50); setInterval(() => { if (this.s === 1) this.t += .1; }, 100); }
      say(s) { this.s = s; this.o.events.onStateChange({ data: s }); } getPlayerState() { return this.s; } getCurrentTime() { return this.t; } getDuration() { return 724; } playVideo() { this.say(1); } pauseVideo() { this.say(2); } seekTo(t) { this.t = t; } setVolume() {} unMute() {} setPlaybackRate() {} destroy() { this.f.remove(); } } };
    window.onYouTubeIframeAPIReady();` }));
}
const wait = ms => new Promise(r => setTimeout(r, ms));
const send = (what, data) => app.evaluate(({ BrowserWindow }, [w, d]) => BrowserWindow.getAllWindows().find(w => /:\d+\/$/.test(w.webContents.getURL())).webContents.send(w, d), [what, data]);
const press = async (...l) => { for (const b of l) { await send('pad', { b, down: true }); await wait(30); await send('pad', { b, down: false }); await wait(130); } };
const shot = async n => { await wait(500); await page.screenshot({ path: path.join(out, n + '.png') }); };
const on = () => page.evaluate(() => document.querySelector('[data-f].on')?.innerText.split('\n').filter(Boolean).slice(0, 3).join(' | ') || '');
const check = (what, ok) => { console.log((ok ? 'ok   ' : 'BAD  ') + what); if (!ok) bad.push(what); };
const until = async (f, ms = 20000) => { const end = Date.now() + ms; while (Date.now() < end) { if (await f()) return true; await wait(250); } return false; };
const act = async (what, text) => page.locator(what + ':visible', text ? { hasText: text } : {}).first().evaluate(e => e.act());
const cards = () => page.locator('.grid:visible .card').count();

await wait(1000);
check('welcomes new people', /Welcome/.test(await page.locator('.panel h1').innerText())); await shot('00-welcome');
await act('.row', 'What the buttons do'); await wait(200); await shot('00-buttons'); await press('b'); await press('b'); await wait(400);
await shot('01-hub');
check('starts on YouTube', await on() === 'YouTube');
check('dark from the start', await page.evaluate(() => document.documentElement.classList.contains('night')));
await act('.chip', 'Remotes'); await wait(300); check('opens the remotes page', await page.locator('.panel h1').innerText() === 'Remotes'); await shot('02-remote'); await press('b');
if (exe) { // really ask Windows about its Bluetooth
  const r = await page.evaluate(() => hub.ask('pair')); console.log('pairing says', JSON.stringify(r)); check('pairing runs without crashing', !r.error);
  const s = await page.evaluate(() => hub.ask('remotes')); console.log('controllers', JSON.stringify(s)); check('controllers can be read', !s.problem);
}
await send('remotes', { remotes: [{ slot: 0, battery: 82, gyro: false }], problem: '' });
await act('.tile.youtube');
check('videos show up', await until(async () => await cards() > 7)); await wait(1500);
await shot('03-youtube');
if (live) console.log((await page.locator('.card').allInnerTexts()).slice(0, 5).map(t => t.replace(/\n+/g, ' | ')).join('\n'));
await press('right', 'down'); await shot('04-youtube-down');
if (!live) {
  await press('1');
  for (let i = 0; i < 20; i++) await send('motion', { gyro: false, turn: [0, 0], tilt: [0, 0] });
  for (let i = 0; i < 60; i++) { await send('motion', { gyro: false, turn: [0, 0], tilt: [12, 4] }); await wait(8); }
  await shot('05-tilt'); check('the pointer shows', await page.evaluate(() => !document.querySelector('#pointer').hidden)); await press('1');
}
await press('2');
if (live) await page.keyboard.type('nasa', { delay: 60 }); else await press('a', 'right', 'a', 'down', 'a');
await wait(1500); await shot('06-search'); console.log('typed', await page.locator('.field').innerText());
check('suggestions', await page.locator('.tip').count() > 1);
await press('plus'); check('results', await until(async () => await page.locator('.scroll:visible .card').count() > 7)); await wait(1500); await shot('07-results');
if (live) await page.locator('.scroll:visible .card:not(.chan)').first().evaluate(e => { e.scrollIntoView(); e.click(); }); else await press('a');
const where = () => page.evaluate(() => document.querySelector('.line span')?.textContent || '');
const plays = await until(async () => parseInt((await where()).split(':')[1]) > 1, live ? 40000 : 6000);
if (live) { console.log('playing for real:', plays, await where(), await page.evaluate(() => (document.querySelector('.note.over.on')?.innerText || '') + ' ' + (document.querySelector('webview')?.src || document.querySelector('iframe')?.src || ''))); }
else check('plays', plays);
if (live) for (const id of ['aqz-KE-bpKQ', 'jNQXAC9IVRw']) { // two that surely may be embedded: what does YouTube's player itself say?
  console.log('embed', id, await app.evaluate(async ({ BrowserWindow }, id) => {
    const w = BrowserWindow.getAllWindows().find(w => /:\d+\/$/.test(w.webContents.getURL())).webContents;
    await w.executeJavaScript(`document.querySelectorAll('iframe,webview').forEach(e => e.remove()); { const f = document.createElement('iframe'); f.src = 'https://www.youtube.com/embed/${id}?autoplay=1&mute=1'; f.allow = 'autoplay'; f.style = 'position:fixed;inset:0;width:100%;height:100%'; document.body.append(f); } 0`);
    await new Promise(r => setTimeout(r, 12000));
    const f = w.mainFrame.framesInSubtree.find(x => x.url.includes('/embed/'));
    return f ? await f.executeJavaScript(`JSON.stringify({ t: document.querySelector('video')?.currentTime, error: document.querySelector('.ytp-error')?.innerText, status: document.getElementById('movie_player')?.getPlayerResponse?.()?.playabilityStatus?.reason })`) : 'no frame';
  }, id));
}
await shot('08-player');
if (!live) {
  await press('right', 'right', 'right'); await wait(700); console.log('after three hops', await where()); check('skips 30 seconds', /^0:3\d/.test(await where()));
  // a skippable ad in the middle, with everything YouTube says around it
  const ad = a => app.evaluate((_, a) => { globalThis.ad = a; }, a), over = () => page.locator('.later').isVisible();
  await ad({ ad: true, skip: null, left: 14, s: 1 }); await wait(500);
  check('says an ad is on', /Ad, 0:1/.test(await page.locator('.ad-note').innerText()));
  await page.evaluate(() => { fakePlayer.t = 34; fakePlayer.say(0); }); await wait(900); check('an ad that ends is not the end of the video', !await over());
  await ad({ ad: true, skip: { x: 900, y: 600 }, left: 9, s: 1 }); await wait(500); await shot('16-ad');
  await press('a'); await wait(200); check('A skips it', await app.evaluate(() => globalThis.clicks) > 0);
  await ad(null); await page.evaluate(() => fakePlayer.say(0)); await wait(700); check('the video goes on by itself after an ad', await page.evaluate(() => fakePlayer.s) === 1 && !await over());
  await page.evaluate(() => fakePlayer.say(2)); await wait(5000); check('and is woken if YouTube leaves it paused', await page.evaluate(() => fakePlayer.s) === 1);
  await page.evaluate(() => { fakePlayer.t = 34; }); await wait(400);
  await page.evaluate(() => { fakePlayer.t = 301; }); await wait(900); check('skips a sponsor', await page.evaluate(() => fakePlayer.t) >= 360); await page.evaluate(() => { fakePlayer.t = 34; }); await wait(500);
  await press('up'); check('buttons open', await on() === 'Pause'); await shot('09-player-buttons');
  await press('down'); check('next videos below', /ago/.test(await on())); await press('b'); await press('a'); await shot('10-paused'); await press('a');
  await page.evaluate(() => { fakePlayer.t = 724; fakePlayer.say(0); }); await wait(900); await shot('11-next'); check('offers the next one', await page.locator('.later').isVisible());
  await press('a'); await wait(600); check('plays the next one', await page.locator('.later').isHidden());
  await wait(500); await press('right', 'right', 'right', 'right'); await wait(900);
  await press('b'); check('back to results', await page.locator('.scroll:visible h1').innerText() !== '');
  await press('right', 'right', 'right', 'a'); await wait(500); await shot('12-gone'); check('says when a video is gone', await page.locator('.note.over.on').isVisible()); await press('a');
  await press('home'); await wait(700); await shot('13-hub-again'); check('hub offers to keep watching', await page.locator('.recent .card').count() > 0); check('the most used is first', await page.locator('.tiles .tile').first().innerText() === 'YouTube');
  await act('.chip', 'Light mode'); await wait(200); await shot('15-hub-light'); check('light mode', !await page.evaluate(() => document.documentElement.classList.contains('night'))); await act('.chip', 'Dark mode');
  await act('.chip', 'Settings'); await wait(200); await act('.row', 'YouTube account'); await wait(900); check('signs in from Settings', /Test Person/.test(await page.locator('.panel').innerText())); await shot('14-settings');
  await press('b'); await wait(200); await act('.tile.youtube'); await wait(900); console.log('chips', (await page.locator('.scroll:visible .chips').innerText()).replace(/\n/g, ' ')); check('subscriptions show up', /Subscriptions/.test(await page.locator('.scroll:visible .chips').innerText())); await shot('17-signed-in');
  // an update
  await press('home'); await app.evaluate(({ ipcMain }) => { ipcMain.removeHandler('update'); ipcMain.handle('update', () => ({ version: '', busy: false, percent: 0, problem: '' })); });
  await page.locator('.chip', { hasText: 'Check for updates' }).evaluate(e => e.act()); await wait(400); check('checks for updates', /up to date/.test(await page.locator('#toast').innerText())); await shot('24-check'); await send('update', { version: '9.9.9', busy: false, percent: 0, problem: '' }); check('offers an update', await page.locator('.chip', { hasText: 'Update to 9.9.9' }).isVisible()); await shot('20-update');
  await send('update', { version: '9.9.9', busy: true, percent: 42, problem: '' }); check('shows the download', await page.locator('.chip', { hasText: 'Downloading 42%' }).isVisible()); await send('update', { version: '', busy: false, percent: 0, problem: '' });
  // the menu, saved videos, the sleep timer
  await app.evaluate(({ ipcMain }) => { ipcMain.removeHandler('recent-games'); ipcMain.handle('recent-games', () => [{ key: 'k1', kind: 'Dolphin', name: 'A Wii game' }]); });
  await page.locator('.chip', { hasText: 'Settings' }).evaluate(e => e.act()); await page.locator('.row', { hasText: 'Main menu' }).evaluate(e => e.act()); await page.locator('.row', { hasText: 'Add a website' }).evaluate(e => e.act()); await wait(200);
  await page.keyboard.type('archive.org/details/movies'); await shot('25-website'); await press('plus'); await page.locator('.row:visible', { hasText: 'Kick' }).evaluate(e => e.act()); await shot('26-menu'); await press('home'); await wait(500);
  const names = await page.locator('.tile').allInnerTexts(); console.log(names.join(', ')); check('own website and hidden tile', names.includes('Archive.org') && !names.includes('Kick')); if (!names.includes('A Wii game')) { await press('minus'); await wait(300); names.push(...await page.locator('.tiles .tile').allInnerTexts()); await press('home'); await wait(300); } check('a played game has a tile', names.some(n => /A Wii game/.test(n))); await shot('27-hub-own');
  await page.locator('.tile.youtube').evaluate(e => e.act()); await wait(1200); await page.locator('.scroll:visible .card').nth(6).evaluate(e => e.act()); await wait(900); await press('up');
  await page.locator('.hud .chip', { hasText: 'Save' }).evaluate(e => e.act()); await page.locator('.hud .chip', { hasText: 'Sleep timer' }).evaluate(e => e.act()); await wait(300); await shot('28-player');
  check('sleep timer', /Sleep in 15 min/.test(await page.locator('.hud .chips').innerText())); await press('b', 'b'); await wait(500); check('saved videos', /Saved/.test(await page.locator('.scroll:visible .chips').innerText())); await press('home'); await wait(300);
  await page.locator('.chip', { hasText: 'Turn off' }).evaluate(e => e.act()); await wait(200); await shot('29-off'); await press('b');
  // Miis
  await app.evaluate(({ ipcMain }) => {
    const d = { favorite_color: 5, face_color: 1 }; globalThis.mine = null; const h = (n, f) => { ipcMain.removeHandler(n); ipcMain.handle(n, f); };
    h('miis', () => ({ me: globalThis.mine, own: [{ id: 'o', name: 'Mylo', data: { ...d, favorite_color: 0 } }], dolphin: ['Ada', 'Ben', 'Cleo'].map((name, i) => ({ id: 'wii:' + i, name, creator: 'Me', data: { ...d, favorite_color: i + 3 } })) }));
    h('mii-use', (e, m) => globalThis.mine = m);
  });
  await press('home'); await wait(300); await page.locator('.tile.miis').evaluate(e => e.act()); await wait(900); await shot('32-miis'); await press('a'); await wait(500); await shot('33-mii'); await press('a'); await wait(400); check('the Mii is in the menus', /Mylo/.test(await page.locator('#me').innerText()));
  await page.locator('.row:visible', { hasText: 'Change' }).evaluate(e => e.act()); await wait(300); await press('plus', 'plus', 'right', 'right'); await shot('34-editor'); check('the editor changes a part', /36 of 132/.test(await page.locator('.parts').innerText())); await press('b', 'b', 'home'); await wait(400); await shot('35-hub-mii');
  // games
  // more tiles than fit: pages
  await press('home'); await wait(200); await act('.chip', 'Settings'); await act('.row', 'Main menu'); await wait(200); for (const n of ['Plex', 'PBS', 'TED', 'Odysee', 'NASA+']) await act('.row', n);
  await press('home'); await wait(500); await page.locator('.tiles .tile').nth(3).evaluate(e => e.dispatchEvent(new MouseEvent('click', { bubbles: false }))); for (let i = 0; i < 5; i++) await press('right'); await wait(400);
  check('the home page has a second page', await page.locator('.dots i').count() === 2 && await page.locator('.dots i.on').evaluate(e => [...e.parentElement.children].indexOf(e)) === 1); await shot('39-page-two'); await press('home'); await wait(300); check('HOME goes back to the first', await page.locator('.tiles .tile').count() === 12);
  // options of a tile, searching everything, going to sleep, backups
  const tiles = async () => (await page.locator('.tiles .tile').allInnerTexts());
  await page.locator('.tile.tubi').evaluate(async e => (await import('/core.js')).focus(e, true));
  await press('b'); await wait(200); check('B opens the options of a tile', await page.locator('.options:visible h1').innerText() === 'Tubi'); await act('.row', 'Keep at the front'); await act('.row', 'Colour'); await act('.row', 'Rename'); await wait(100); for (let i = 0; i < 4; i++) await press('b'); await page.keyboard.type('Films'); await press('plus'); await wait(200); await shot('50-options');
  await press('b'); await wait(400); check('pinned and renamed', (await tiles())[0] === 'Films'); check('coloured', await page.locator('.tiles .tile').first().evaluate(e => getComputedStyle(e).backgroundColor) === 'rgb(36, 95, 158)'); await shot('51-pinned');
  await press('home'); await press('2'); await wait(300); await page.keyboard.type('sn'); await wait(500); await shot('52-find'); check('finds an arcade game', /^Snake/.test(await page.locator('.tip:visible').first().innerText())); await page.keyboard.press('Enter'); await wait(400); check('and opens it', await page.locator('.cabinet:visible').count() === 1); await press('home'); await wait(300);
  await act('.chip', 'Turn off'); await wait(200); await act('.row', 'Sleep by itself'); await act('.row', 'Sleep by itself'); await wait(300); await shot('53-sleep'); check('the timer runs', await page.evaluate(() => hub.ask('timer')) === 30); check('and stops', await page.evaluate(() => hub.ask('timer', 0)) === 0); await press('home'); await wait(300);
  await act('.chip', 'Settings'); await wait(200); await act('.row', 'Help'); await wait(300); await shot('54-help'); await act('.row', "What's new"); await wait(200); await shot('55-news'); await press('b', 'b'); await act('.row', 'Backup'); await wait(200); await shot('56-backup');
  const bak = path.join(os.tmpdir(), 'wm-backup.json'); await app.evaluate(({ dialog }, f) => { dialog.showSaveDialog = async () => ({ canceled: false, filePath: f }); globalThis.wasOpen = dialog.showOpenDialog; dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [f] }); }, bak);
  await wait(600); await act('.row', 'Save a backup'); await wait(400); check('saves a backup', /Backup saved/.test(await page.locator('#toast').innerText()));
  await act('.row', 'Start over'); await act('.row', 'Start over'); await wait(2500); check('starting over is like new', /Welcome/.test(await page.locator('.panel h1').innerText())); await press('b'); await wait(300); check('nothing left', !(await tiles()).includes('Films'));
  await act('.chip', 'Settings'); await wait(200); await act('.row', 'Backup'); await wait(500); await act('.row', 'Bring one back'); await wait(2500); check('the backup is back', (await tiles())[0] === 'Films'); await send('remotes', { remotes: [{ slot: 0, battery: 82, gyro: false }], problem: '' });
  await app.evaluate(({ dialog }) => { dialog.showOpenDialog = globalThis.wasOpen; });
  // the personal ones
  if (exe) check('Windows can keep a password safe', (await page.evaluate(() => hub.ask('mail'))).able);
  await app.evaluate(({ ipcMain }) => {
    const h = (n, f) => { ipcMain.removeHandler(n); ipcMain.handle(n, (e, x) => f(x)); }, t = Date.now(); globalThis.post = { boxes: [], items: [], brief: '', at: 0, able: true };
    h('mail', () => globalThis.post); h('mail-read', () => ({ text: 'Hi Mylo,\n\nare you free on Friday? I found that old racing game we used to play, and the remote still works.\n\nSam' })); h('listen', o => ({ notes: [], media: null, access: o.notes ? 'Allowed' : '' }));
    h('mail-add', o => { globalThis.added = o; if (o.pass !== 'abcd efgh') return 'Refused: Invalid credentials'; globalThis.post = { able: true, at: t, brief: "Sam Hill and Grandma wrote to you. There's news about a parcel. The other 2 are newsletters and the like.", boxes: [{ id: 'b', user: o.user, bad: '' }], items: [['Sam Hill', 'Dinner on Friday?', 'person'], ['Grandma', 'Photos from Sunday', 'person'], ['A shop', 'Your package was delivered', 'parcel'], ['Weekly', 'Ten things to cook this week', 'rest'], ['Another', 'Sale', 'rest']].map(([name, subject, kind], i) => ({ box: 'b', uid: i + 1, name, mail: 'x@example.org', subject, kind, at: t - i * 4e6 })) }; return ''; });
  });
  await send('mail', { boxes: [], items: [], brief: '', at: 0, able: true });
  await act('.chip', 'Link apps'); await wait(300); await act('.two .row', 'Discord'); await act('.two .row', 'Spotify'); await shot('60-links'); await act('.row', 'Now playing'); await act('.row', 'Messages'); await wait(200); await act('.row', 'Messages from'); await wait(300); await shot('61-messages'); await press('b');
  await act('.row', 'Mail'); await wait(200); await shot('62-mail'); await act('.row', 'Link your mail'); await act('.row', 'Gmail'); await wait(200); await shot('63-gmail'); await act('.row', 'I have one'); await page.keyboard.type('mylo'); await act('.key', '@gmail.com'); await press('plus'); await wait(200);
  await page.keyboard.type('wrong'); await send('typed', ['x']); await shot('64-password'); check('the password is dots', /^•+g$/.test(await page.locator('.field:visible').innerText())); await press('plus'); await wait(300); check('says when it is refused', /Refused/.test(await page.locator('#toast').innerText())); for (let i = 0; i < 5; i++) await press('b'); await page.keyboard.type('abcd efgh'); await press('plus'); await wait(400);
  await send('mail', await app.evaluate(() => globalThis.post)); await wait(300); check('mail is linked', /mylo@gmail.com/.test(await page.locator('.panel:visible').innerText())); await press('home'); await wait(300);
  await send('media', { app: 'Spotify.exe', title: 'A quiet song', artist: 'Someone', on: true }); await send('note', { id: 7, app: 'Discord', title: 'Sam', text: 'are you there?', at: Date.now(), old: false }); await wait(300); check('a message shows up', /Discord: Sam, are you there/.test(await page.locator('#toast').innerText())); await send('note', { id: 8, app: 'Windows Security', title: 'x', text: 'y', at: Date.now(), old: false }); check('others do not', !/Security/.test(await page.locator('#toast').innerText()));
  check('the tile says it', /5 new mails/.test(await page.locator('.tile.today').innerText())); check('Discord has a tile', await page.locator('.tile.discord').count() + await page.evaluate(() => 0) === 1 || (await press('minus'), await wait(300), await page.locator('.tile.discord').count() === 1)); await press('home');
  // files of one's own, the lock and the new year
  await press('home'); await wait(200); await act('.tile.library').catch(async () => { await press('minus'); await wait(300); await act('.tile.library'); }); await wait(300); await shot('80-library-empty');
  await app.evaluate(({ dialog }, f) => { globalThis.wasOpen = dialog.showOpenDialog; dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [f] }); }, path.resolve('test/files'));
  await act('.chip', 'Choose a folder'); await wait(500); await app.evaluate(({ dialog }) => { dialog.showOpenDialog = globalThis.wasOpen; }); await act('.folder', 'files'); await wait(1500); await shot('81-folder'); check('finds own files', await page.locator('.files:visible .card').count() === 5);
  const vid = () => page.evaluate(() => { const v = document.querySelector('.own video'); return v && { t: v.currentTime, d: v.duration, on: !v.paused, words: v.textTracks[0]?.activeCues?.[0]?.text, shown: v.textTracks[0]?.mode }; });
  await act('.card', 'The boat trip'); await wait(2500); await press('right', 'right'); await wait(700); const f1 = await vid(); console.log('film', JSON.stringify(f1)); check('a film plays, with subtitles', f1.on && f1.t > 20 && f1.words === 'Look, a whale!' && f1.shown === 'showing'); await press('down'); await wait(300); await shot('82-film'); await press('b', 'b'); await wait(400);
  await act('.card', 'The boat trip'); await wait(1200); check('goes on where it stopped', (await vid()).t > 20); await press('b'); await wait(300);
  await act('.chip', 'Play all'); await wait(1200); await shot('83-music'); check('music plays', /Song 1/.test(await page.locator('.tunes h1').innerText()) && await page.evaluate(() => import('/tunes.js').then(m => m.songs().on && m.songs().t > 0))); await act('.chip', 'Next'); await wait(500); await press('b'); check('and goes on', await page.evaluate(() => import('/tunes.js').then(m => m.songs().on && m.songs().at === 1)));
  await act('.chip', 'Slideshow'); await wait(1200); await shot('84-photo'); check('shows photos', await page.locator('.photos img.on').count() === 1); await press('b'); await page.evaluate(() => import('/tunes.js').then(m => m.tune('stop')));
  await press('home'); await wait(300); await act('.chip', 'Settings'); await act('.row', 'Lock'); await act('.row', 'Make a code'); await press('up', 'up', 'left', 'plus', 'a'); await wait(300); await press('up', 'up', 'left', 'plus', 'a'); await wait(400); check('makes a code', await page.evaluate(() => import('/core.js').then(c => !!c.S.settings.lock && !JSON.stringify(c.S.settings.lock).includes('up'))));
  await press('home'); await wait(300); await page.evaluate(() => import('/core.js').then(c => { c.S.settings.locked = ['youtube']; })); await act('.tile.youtube').catch(() => {}); await wait(300); await press('up', 'down', 'up', 'down', 'a'); await wait(200); check('a wrong code stays out', /not it/.test(await page.locator('.locked:visible').innerText())); await press('up', 'up'); await shot('85-lock'); await press('left', 'plus', 'a'); await wait(900); check('the right one opens it', await page.locator('.locked').count() === 0 && await page.locator('.tile.youtube:visible').count() === 0);
  await press('home'); await wait(300); await act('.chip', 'Settings'); await wait(200); check('settings ask again', await page.locator('.locked:visible').count() === 1); await press('b'); await wait(400); await shot('86-locked-tile'); check('a locked tile shows it', await page.locator('.tile.youtube .lock').count() === 1); await page.evaluate(() => import('/core.js').then(c => { c.S.settings.lock = null; c.S.settings.locked = []; }));
  await page.evaluate(() => import('/party.js').then(m => { const y = new Date().getFullYear(); m.tick(new Date(y, 11, 31, 23, 20).getTime()); })); check('counts down the year', /40 min to/.test(await page.locator('#eve').innerText())); await page.evaluate(() => import('/party.js').then(m => { const y = new Date().getFullYear(); m.tick(new Date(y, 11, 31, 23, 59, 53).getTime()); })); await shot('87-seven'); await page.evaluate(() => import('/party.js').then(m => m.tick(new Date(new Date().getFullYear() + 1, 0, 1, 0, 0, 0, 5).getTime()))); await wait(2200); await shot('88-newyear'); check('and celebrates', /Happy New Year/.test(await page.locator('#party').innerText()));
  // Discord
  await app.evaluate(({ ipcMain }) => {
    const h = (n, f) => { ipcMain.removeHandler(n); ipcMain.handle(n, (e, x) => f(x)); }, v = { id: '1', name: 'Late night crew', count: 14, people: [['Sam', 'online', '', 'Lounge'], ['Robin with a rather long name', 'dnd', '', 'Lounge'], ['Ben', 'online', 'Minecraft', ''], ['Zoe', 'idle', '', ''], ['Kim', 'online', 'Mario Kart Wii', ''], ['Alex', 'online', '', '']].map(([name, status, doing, room]) => ({ name, status, doing, room, face: '' })) };
    h('discord', () => [v]); h('discord-find', t => { globalThis.typed = t; return v; }); h('discord-state', () => ({ state: 'on', name: 'mylo' })); h('discord-show', id => { globalThis.shown = id; });
  });
  await press('home'); await act('.chip', 'Link apps'); await wait(200); await act('.row', 'Discord'); await wait(200); await shot('70-discord-empty'); await act('.row', 'Link a server'); await act('.row', 'Type it'); await page.keyboard.type('discord.gg/AbC12'); await page.keyboard.press('Enter'); await wait(600); check('keeps big letters', await app.evaluate(() => globalThis.typed) === 'discord.gg/AbC12'); check('shows who is online', await page.locator('.friend:visible').count() === 6); await wait(2600); await shot('71-discord');
  await act('.row', 'Show what'); await wait(200); await act('.row', 'Show it'); await wait(400); check('shows it on the profile', await app.evaluate(() => globalThis.shown) === true && /Connected as mylo/.test(await page.locator('.panel:visible').innerText())); await shot('72-profile'); await press('home'); await wait(300);
  await act('.tile.today'); await wait(300); await act('.chip', 'Your name'); await page.keyboard.type('mylo'); await press('plus'); await wait(400); check('says hello', /, Mylo$/.test(await page.locator('.today h1').innerText())); await wait(2500); await shot('65-today');
  await act('.row', 'Dinner'); await wait(400); await shot('66-letter'); check('opens a mail', /racing game/.test(await page.locator('.letter').innerText())); await press('b', 'b'); await wait(300); await shot('67-hub'); await send('media', null);
  // the new things
  await press('home'); await wait(300); await act('.chip', 'Settings'); await wait(150); await act('.row', 'Look and sound'); await wait(200); await press('right', 'right'); await shot('40-look'); check('another colour', await page.evaluate(() => document.documentElement.style.getPropertyValue('--led')) === '#6fd97a'); await press('left', 'left', 'home'); await wait(300);
  await app.evaluate(({ ipcMain }) => { for (const [n, f] of [['phone', () => ({ on: true, url: 'http://192.168.1.20:47810/0123456789abcdef0123', code: 'data:image/svg+xml;base64,' + btoa('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 9 9"><rect width="9" height="9" fill="#fff"/><path d="M1 1h3v3H1zM5 1h3v3H5zM1 5h3v3H1zM6 6h1v2H6z"/></svg>') })]]) { ipcMain.removeHandler(n); ipcMain.handle(n, f); } });
  await act('.chip', 'Remotes'); await wait(200); await act('.row', 'Phone'); await wait(500); await shot('41-phone'); await press('home'); await wait(300);
  await act('.tile.arcade'); await wait(300); await shot('42-arcade');
  for (const [i, id] of ['snake', 'bricks', 'targets', 'merge', 'four', 'pairs'].entries()) { await act('.game-' + id); await wait(500); if (id === 'bricks') await press('a'); if (id === 'four') { await press('a'); await wait(1800); await press('right', 'a'); } if (id === 'merge') await press('left', 'down', 'right', 'down', 'left', 'down'); if (id === 'pairs') { await press('a', 'right', 'a'); } await wait(id === 'targets' ? 2500 : 900); await shot(`43-${i}-${id}`); check(id + ' runs', await page.locator('.cabinet:visible').count() === 1); await press('b'); await wait(200); }
  await press('home'); await wait(300);
  check('Games has a tile', await page.locator('.tile.games').count() === 1); await page.locator('.tile.games').evaluate(e => e.dispatchEvent(new MouseEvent('mousemove')));
  if (!exe) await app.evaluate(({ ipcMain }) => { ipcMain.removeHandler('games'); ipcMain.handle('games', () => ({ dolphin: { found: true }, items: [['Minecraft', 'Encore test'], ['Minecraft', 'Padventure dev'], ['Dolphin', 'A Wii game'], ['Dolphin', 'A GameCube game'], ['Steam', 'Some PC game'], ['Steam', 'Another one'], ['Added', 'My shortcut']].map(([kind, name], i) => ({ key: 'k' + i, kind, name, added: i === 5 })) })); });
  await act('.tile.games'); await wait(1500); await shot('18-games');
  await app.evaluate(({ ipcMain }) => { ipcMain.removeHandler('homebrew'); ipcMain.handle('homebrew', () => ['A block game', 'Space thing', 'Chess'].map((name, i) => ({ slug: 's' + i, name, author: 'Someone', category: 'games', about: 'A small game', long: 'A small game.\n\nWith a longer text.', icon: '', size: 1.2e6, version: '1.' + i, here: i === 2 }))); });
  check('Steam is not among the games', !/Steam|Some PC game/.test(await page.locator('.scroll:visible').innerText()));
  await press('home'); await wait(300); await page.locator('.tile.freetv').evaluate(e => e.act()); await wait(200); check('free TV', await page.locator('.shelf .tile').count() > 20); await shot('30-free-tv'); await press('home'); await wait(300);
  if (!exe) { await page.locator('.tile.steam').evaluate(e => e.act()); await wait(500); check('Steam has a place of its own', await page.locator('.scroll:visible .game').count() === 2); await shot('31-steam'); await press('home'); await wait(300); }
  await page.locator('.tile.games').evaluate(e => e.act()); await wait(1200);
  if (!exe) await app.evaluate(({ ipcMain }) => { ipcMain.removeHandler('pc-games'); ipcMain.handle('pc-games', () => [['games', 'SuperTuxKart'], ['games', 'Clone Hero'], ['games', 'osu!'], ['games', 'OpenTTD'], ['games', 'Veloren'], ['games', 'Hedgewars'], ['launchers', 'Steam'], ['launchers', 'itch.io']].map(([kind, name], i) => ({ kind, name, id: 'x' + i, about: 'Kart racing with items', here: i === 1, busy: '' }))); });
  await page.locator('.chip:visible', { hasText: 'Get games' }).evaluate(e => e.act()); await wait(900); await shot('36-get'); check('games to install', await page.locator('.get').count() >= 8); await page.locator('.get').nth(1).evaluate(e => e.act()); await wait(200); await shot('37-get-one'); await press('b'); await wait(300);
  await app.evaluate(({ ipcMain }) => { ipcMain.removeHandler('retro'); ipcMain.handle('retro', () => ({ more: false, items: ['Dangan', 'Moon rover', 'Tiny quest', 'Frog jump'].map((name, i) => ({ slug: 'r' + i, name, author: 'Someone', about: 'Puzzle, Open Source', long: '', icon: '', size: 0, version: '', here: i === 1 })) })); });
  await page.locator('.chip:visible', { hasText: 'Retro games' }).evaluate(e => e.act()); await wait(700); await shot('38-retro'); check('retro games', await page.locator('.game:visible').count() === 4); await press('b'); await wait(400);
  await page.locator('.chip:visible', { hasText: 'Homebrew' }).evaluate(e => e.act()); await wait(700); check('shows homebrew', await page.locator('.brew').count() === 3); await shot('21-homebrew'); await press('a'); await wait(300); await shot('22-one'); check('offers the download', /Download/.test(await page.locator('.panel:visible').innerText())); await press('b', 'b', 'b'); await wait(500);
  if (exe) {
    const w = await page.evaluate(async () => { const l = await hub.ask('screens'); await hub.ask('volume', 1); await hub.ask('volume', -1); await hub.ask('screen', l[0].id); return l; }); console.log('screens', JSON.stringify(w)); check('volume and screens', w.length > 0 && w.some(x => x.on));
    await app.evaluate(({ dialog }) => {
      dialog.showOpenDialog = async () => ({ canceled: false, filePaths: ['C:\\Windows\\System32\\notepad.exe'] });
      const M = process.mainModule.require('./remote/manager').Manager, old = M.prototype.report;
      M.prototype.report = function () { globalThis.wii = this; return old.call(this); };
    });
    await page.locator('.chip:visible', { hasText: 'Add a game' }).evaluate(e => e.act()); await wait(800); await page.locator('.row:visible', { hasText: 'Look for a file' }).evaluate(e => e.act()); await wait(2500);
    const hubState = () => app.evaluate(({ BrowserWindow }) => ({ front: BrowserWindow.getAllWindows().find(w => /:\d+\/$/.test(w.webContents.getURL())).isFocused(), quiet: globalThis.wii.quiet }));
    console.log('before', await hubState());
    await page.locator('.game', { hasText: 'notepad' }).first().evaluate(e => e.act()); await wait(4000);
    const a = await hubState(); console.log('in the game', a); check('the hub only listens while a game runs', !a.front && a.quiet);
    await app.evaluate(() => globalThis.wii.emit('pad', { b: 'home', down: true })); await wait(2200); await app.evaluate(() => globalThis.wii.emit('pad', { b: 'home', down: false }));
    const b = await hubState(); console.log('after holding HOME', b); check('holding HOME brings the hub back', b.front && b.quiet);
    check('asks about the running game', /still running/.test(await page.locator('.panel h1').innerText())); await shot('19-still-running');
    await press('down', 'a'); await wait(4000); const c = await hubState(); console.log('after closing', c); check('closes the game and takes the remote back', !c.quiet && await page.locator('.panel h1').count() === 0);
    await page.locator('.game', { hasText: 'notepad' }).first().evaluate(e => e.act()); await wait(4000);
    await app.evaluate(() => globalThis.wii.emit('pad', { b: 'home', down: true })); await wait(5600); await app.evaluate(() => globalThis.wii.emit('pad', { b: 'home', down: false })); await wait(3000);
    const e = await hubState(); console.log('after holding HOME for 5', e, await on()); check('holding HOME for 5 seconds closes it and shows the main menu', e.front && !e.quiet && await page.locator('.hub').isVisible() && await page.locator('#stage > div').count() === 1);
  }
}
await app.close();
if (bad.length) { console.log('PROBLEMS\n' + bad.join('\n')); process.exit(1); }
