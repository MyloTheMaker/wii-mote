'use strict';
const { EventEmitter } = require('node:events');
const { spawn, execFile } = require('node:child_process');
const fs = require('node:fs'), path = require('node:path');

/**
 * Some services only play their films in a browser that has been certified for it. So all of them open in Edge, which every
 * Windows has, full screen and with a profile of its own. Meanwhile the Wii Remote works as keys and mouse.
 */
const SERVICES = {
  tubi: 'https://tubitv.com/', pluto: 'https://pluto.tv/live-tv', plex: 'https://watch.plex.tv/live-tv', xumo: 'https://play.xumo.com/live-guide', popcornflix: 'https://popcornflix.com/',
  shout: 'https://watch.shout-tv.com/home', cw: 'https://www.cwtv.com/channels/', pbs: 'https://www.pbs.org/', archive: 'https://archive.org/details/movies',
  twitch: 'https://www.twitch.tv/', kick: 'https://kick.com/', redbull: 'https://www.redbull.tv/en_US', retrocrush: 'https://www.retrocrush.tv/home', asiancrush: 'https://www.asiancrush.com/home', bilibili: 'https://www.bilibili.tv/en',
  cbs: 'https://www.cbsnews.com/live/', abc: 'https://abcnews.com/live', haystack: 'https://www.haystack.tv/', newson: 'https://www.newson.us/', bloomberg: 'https://www.bloomberg.com/live/us',
  nasa: 'https://plus.nasa.gov/', ted: 'https://www.ted.com/talks', arte: 'https://www.arte.tv/en/', dailymotion: 'https://www.dailymotion.com/', odysee: 'https://odysee.com/',
  // apps with accounts
  discord: 'https://discord.com/channels/@me', whatsapp: 'https://web.whatsapp.com/', telegram: 'https://web.telegram.org/k/', messenger: 'https://www.messenger.com/', snapchat: 'https://www.snapchat.com/web/', teams: 'https://teams.live.com/v2/', slack: 'https://app.slack.com/client',
  instagram: 'https://www.instagram.com/', tiktok: 'https://www.tiktok.com/', reddit: 'https://www.reddit.com/', x: 'https://x.com/', bluesky: 'https://bsky.app/', pinterest: 'https://www.pinterest.com/',
  spotify: 'https://open.spotify.com/', ytmusic: 'https://music.youtube.com/', soundcloud: 'https://soundcloud.com/discover', applemusic: 'https://music.apple.com/',
  gmail: 'https://mail.google.com/', outlook: 'https://outlook.live.com/owa/?nlp=1', calendar: 'https://calendar.google.com/', photos: 'https://photos.google.com/login', notion: 'https://www.notion.so/login', trello: 'https://trello.com/login',
  xcloud: 'https://www.xbox.com/play', geforce: 'https://play.geforcenow.com/', chess: 'https://www.chess.com/',
  gmessages: 'https://messages.google.com/web/authentication', meet: 'https://meet.google.com/', zoom: 'https://app.zoom.us/wc/', facebook: 'https://www.facebook.com/', threads: 'https://www.threads.com/', tumblr: 'https://www.tumblr.com/',
  amazonmusic: 'https://music.amazon.com/', deezer: 'https://www.deezer.com/login', tidal: 'https://tidal.com/', pandora: 'https://www.pandora.com/', bandcamp: 'https://bandcamp.com/',
  netflix: 'https://www.netflix.com/browse', disney: 'https://www.disneyplus.com/home', prime: 'https://www.primevideo.com/', hulu: 'https://www.hulu.com/hub/home', hbomax: 'https://play.hbomax.com/', peacock: 'https://www.peacocktv.com/watch/home', paramount: 'https://www.paramountplus.com/home/', appletv: 'https://tv.apple.com/', crunchyroll: 'https://www.crunchyroll.com/', youtubetv: 'https://tv.youtube.com/', espn: 'https://www.espn.com/watch/',
  drive: 'https://drive.google.com/', proton: 'https://mail.proton.me/', yahoomail: 'https://mail.yahoo.com/', icloudweb: 'https://www.icloud.com/',
  luna: 'https://luna.amazon.com/', lichess: 'https://lichess.org/', modrinth: 'https://modrinth.com/', curse: 'https://www.curseforge.com/minecraft', steamchat: 'https://steamcommunity.com/chat/',
  github: 'https://github.com/', scratch: 'https://scratch.mit.edu/', duolingo: 'https://www.duolingo.com/', khan: 'https://www.khanacademy.org/', wikipedia: 'https://www.wikipedia.org/', canva: 'https://www.canva.com/',
};
/** These go on when somebody presses HOME. Each has a browser of its own for that. */
const MUSIC = ['spotify', 'ytmusic', 'soundcloud', 'applemusic', 'amazonmusic', 'deezer', 'tidal', 'pandora', 'bandcamp'];
const address = ({ id, video, url }) => id === 'site' ? (/^https?:\/\/[^\s"]+$/i.test(url || '') ? new URL(url).href : '') : id === 'youtube' && /^[\w-]{11}$/.test(video || '') ? 'https://www.youtube.com/watch?v=' + video : SERVICES[id];

function browser() {
  const e = process.env, at = [e['ProgramFiles(x86)'], e.ProgramFiles, e.LOCALAPPDATA].filter(Boolean);
  const l = [...at.map(a => path.join(a, 'Microsoft', 'Edge', 'Application', 'msedge.exe')), ...at.map(a => path.join(a, 'Google', 'Chrome', 'Application', 'chrome.exe'))];
  return l.find(f => fs.existsSync(f));
}

// Windows' numbers for keys
const KEY = { up: 0x26, down: 0x28, left: 0x25, right: 0x27, a: 0x0D, 2: 0x20, plus: 0xAF, minus: 0xAE }, BACK = 0xA6, F11 = 0x7A;
/** The keyboard that the remote types on. Long ones are what they're called. */
const ROWS = ['1234567890', 'qwertyuiop', 'asdfghjkl@', 'zxcvbnm.-_'].map(r => [...r]).concat([['Shift', 'Space', 'Tab', 'Delete', 'Enter', 'Close']]);
const ARROWS = ['up', 'down', 'left', 'right'], REPEATS = [...ARROWS, 'plus', 'minus'];

function windows() {
  const u = require('koffi').load('user32.dll'), f = (name, ret, ...args) => u.func('__stdcall', name, ret, args);
  const keybd = f('keybd_event', 'void', 'uint8', 'uint8', 'uint32', 'uint64'), mouse = f('mouse_event', 'void', 'uint32', 'uint32', 'uint32', 'int32', 'uint64');
  const top = f('GetTopWindow', 'int64', 'int64'), next = f('GetWindow', 'int64', 'int64', 'uint32'), visible = f('IsWindowVisible', 'int', 'int64');
  const owner = f('GetWindowThreadProcessId', 'uint32', 'int64', 'void *'), rect = f('GetWindowRect', 'int', 'int64', 'void *'), front = f('GetForegroundWindow', 'int64');
  const alive = f('IsWindow', 'int', 'int64'), called = f('GetClassNameW', 'int', 'int64', 'void *', 'int');
  const thread = require('koffi').load('kernel32.dll').func('__stdcall', 'GetCurrentThreadId', 'uint32', []), attach = f('AttachThreadInput', 'int', 'uint32', 'uint32', 'int'), up = f('BringWindowToTop', 'int', 'int64'), show = f('ShowWindow', 'int', 'int64', 'int');
  const pid = h => { const b = Buffer.alloc(4); owner(h, b); return b.readUInt32LE(); };
  const box = h => { const b = Buffer.alloc(16); rect(h, b); return [0, 4, 8, 12].map(i => b.readInt32LE(i)); };
  const post = f('PostMessageW', 'int', 'int64', 'uint32', 'uint64', 'int64'), raise = f('SetForegroundWindow', 'int', 'int64');
  const code = f('MapVirtualKeyW', 'uint32', 'uint32', 'uint32');
  const scan = f('VkKeyScanW', 'int16', 'uint16');
  const stay = require('koffi').load('kernel32.dll').func('__stdcall', 'SetThreadExecutionState', 'uint32', ['uint32']);
  return {
    /** Types a letter the way this keyboard's own layout makes it. */
    type(c) { const v = scan(c.charCodeAt(0)); if (v === -1) return; const m = [[1, 0x10], [2, 0x11], [4, 0x12]].filter(([b]) => v >> 8 & b).map(x => x[1]); for (const k of m) keybd(k, 0, 0, 0); keybd(v & 255, 0, 0, 0); keybd(v & 255, 0, 2, 0); for (const k of m.reverse()) keybd(k, 0, 2, 0); },
    /** A key that stays down until it's let go, the way games want it */
    hold(k, down) { const x = [0x25, 0x26, 0x27, 0x28].includes(k) ? 1 : 0; keybd(k, code(k, 0) & 255, x | (down ? 0 : 2), 0); },
    key: k => { const x = [0x25, 0x26, 0x27, 0x28, 0xA6, 0xAD, 0xAE, 0xAF].includes(k) ? 1 : 0; keybd(k, 0, x, 0); keybd(k, 0, x | 2, 0); },
    click: () => { mouse(2, 0, 0, 0, 0); mouse(4, 0, 0, 0, 0); }, wheel: n => mouse(0x800, 0, 0, n, 0), to: f('SetCursorPos', 'int', 'int', 'int'),
    /** Tells Windows that somebody's there. It doesn't count remotes by itself, and would turn the screen off. */
    awake: () => { stay(3); },
    front: () => pid(front()), owner: pid, raise, frontWindow: front, alive: h => alive(h) !== 0,
    /** Windows doesn't like programs that come forward by themselves. It allows it for one that shares its input with the one in front. */
    bring(h) {
      const at = front(), us = thread(), them = Number(at) ? owner(at, null) : 0, both = them && them !== us && attach(us, them, 1);
      try { up(h); raise(h); } finally { if (both) attach(us, them, 0); }
      if (Number(front()) !== Number(h)) { show(h, 6); show(h, 9); raise(h); }
      return Number(front()) === Number(h);
    },
    small: h => { show(h, 6); }, large: h => { show(h, 9); raise(h); },
    called: h => { const b = Buffer.alloc(256); const n = called(h, b, 127); return b.toString('utf16le', 0, n * 2); }, close: h => post(h, 0x10, 0, 0), box,
    of(id) { const l = []; let h = top(0); for (let i = 0; Number(h) && i < 2000; i++, h = next(h, 2)) if (visible(h) && pid(h) === id) { const [a, b, c, d] = box(h); if (c - a > 200 && d - b > 200) l.push(h); } return l; },
  };
}

/** Events: say(text), open(on), aim(on), failed(text) */
class Services extends EventEmitter {
  /** o: { dir: where its profile lives, screen(): { x, y, width, height } in real pixels, settings(), Aim, Steps } */
  constructor(o) { super(); this.o = o; this.child = null; this.tilt = false; this.held = {}; }
  get active() { return !!this.child; }
  start(what, dark) {
    const url = address(what), exe = browser();
    if (!url) throw new Error('unknown service');
    if (this.child) return 'Something is open already.';
    if (this.parked?.id === what.id) return this.unpark();
    if (process.platform !== 'win32' || !exe) return 'This needs Microsoft Edge or Google Chrome.';
    try { this.w ||= windows(); } catch (e) { return e.message; }
    const s = this.o.screen(), at = Date.now(), music = MUSIC.includes(what.id); if (music) this.endParked();
    const c = this.child = spawn(exe, ['--app=' + url, '--user-data-dir=' + this.o.dir + (music ? '-' + what.id : ''), '--no-first-run', '--no-default-browser-check', '--disable-background-mode', '--start-fullscreen', '--enable-spatial-navigation', '--autoplay-policy=no-user-gesture-required', `--window-position=${s.x},${s.y}`, ...(dark ? ['--force-dark-mode'] : [])], { stdio: 'ignore' });
    this.aim = new this.o.Aim(); this.steps = new this.o.Steps(); this.tilt = false; this.seen = false; this.board = null; this.id = what.id;
    const over = () => { if (this.parked?.child === c) this.parked = null; if (this.child !== c) return; this.child = null; clearInterval(this.watch); this.letGo(); this.emit('open', false); if (!this.seen) this.emit('failed', "The browser window didn't open. Try again."); };
    c.on('error', over); c.on('exit', over);
    let tried = false;
    this.look = () => setInterval(() => {
      const l = this.w.of(c.pid);
      if (l.length && !this.seen) { this.seen = true; this.seenAt = Date.now(); this.w.raise(l[0]); }
      else if (!l.length && (this.seen || Date.now() - at > 25000)) this.stop(); // closed by hand, or it never came
      if (l.length && !tried && Date.now() - this.seenAt > 2500) { tried = true; if (!this.full(l[0]) && this.w.front() === c.pid) this.w.key(F11); }
    }, 500);
    this.watch = this.look();
    this.emit('open', true);
    this.emit('say', 'HOME: back to the hub    A: choose    B: back    2: play or pause    Hold 2: type    1: tilt');
    return '';
  }
  full(h) { const [a, b, c, d] = this.w.box(h), s = this.o.screen(); return c - a >= s.width - 2 && d - b >= s.height - 2; }
  /** Music stays, out of sight. */
  park() {
    const c = this.child, l = c && this.w.of(c.pid); if (!l?.length || !MUSIC.includes(this.id)) return this.stop();
    clearInterval(this.watch); this.letGo(); if (this.board) this.setBoard(false); this.parked = { id: this.id, child: c, windows: l, look: this.look }; this.child = null; for (const h of l) this.w.small(h); this.emit('open', false);
  }
  unpark() {
    const p = this.parked; this.parked = null; this.child = p.child; this.id = p.id; this.look = p.look; this.seen = true; this.seenAt = Date.now(); this.tilt = false; for (const h of p.windows) this.w.large(h); this.watch = this.look(); this.emit('open', true); return '';
  }
  endParked() { const p = this.parked; if (!p) return; this.parked = null; for (const h of p.windows) if (this.w.alive(h)) this.w.close(h); setTimeout(() => { if (p.child.exitCode === null) execFile('taskkill', ['/PID', String(p.child.pid), '/T', '/F'], () => {}); }, 4000); }
  /** Asks it to close, so that sign-ins are saved, and only insists if it doesn't. */
  stop() {
    const c = this.child;
    if (!c || this.stopping === c) return;
    this.stopping = c; this.letGo();
    for (const h of this.w.of(c.pid)) this.w.close(h);
    setTimeout(() => { if (this.child === c) execFile('taskkill', ['/PID', String(c.pid), '/T', '/F'], () => {}); }, 4000);
  }
  /** Text from a phone */
  text(s) { if (this.child && this.w.front() === this.child.pid) for (const c of s) this.w.type(c); }
  keyName(k) { if (this.child && this.w.front() === this.child.pid) this.w.key(k === 'Enter' ? 0x0D : 8); }
  /** Typing: the arrows pick a letter, A types it, B deletes, 2 closes. */
  setBoard(on) { this.board = on ? { at: [1, 0], shift: false } : null; this.emit('keys', this.board); }
  typeWith(b) {
    const k = this.board; let [r, c] = k.at;
    if (b === '2') return this.setBoard(false);
    if (b === 'b') return this.w.key(8);
    const go = to => { c = Math.round((c + .5) / ROWS[r].length * ROWS[to].length - .5); r = to; c = Math.max(0, Math.min(ROWS[r].length - 1, c)); };
    if (b === 'left') c = (c + ROWS[r].length - 1) % ROWS[r].length; else if (b === 'right') c = (c + 1) % ROWS[r].length;
    else if (b === 'up') go((r + ROWS.length - 1) % ROWS.length); else if (b === 'down') go((r + 1) % ROWS.length);
    else if (b === 'a') {
      const x = ROWS[r][c];
      if (x === 'Close') return this.setBoard(false);
      if (x === 'Shift') k.shift = !k.shift;
      else if (x.length > 1) this.w.key({ Space: 0x20, Tab: 9, Delete: 8, Enter: 0x0D }[x]);
      else { this.w.type(k.shift ? { 1: '!', 2: '"', 3: '#', 4: '$', 5: '%', 6: '&', 7: '/', 8: '(', 9: ')', 0: '=', '@': '?', '.': ':', '-': '+', _: '*' }[x] || x.toUpperCase() : x); k.shift = false; }
    } else return;
    k.at = [r, c]; this.emit('keys', k);
  }
  letGo() { for (const t of Object.values(this.held)) clearTimeout(t); this.held = {}; }
  setTilt(on) { this.tilt = on; this.pointing = false; this.aim.reset(); this.steps.reset(); this.emit('aim', on); this.emit('say', on ? 'Tilt on. Hold 1 to centre the pointer' : 'Tilt off'); }

  pad({ b, down }) {
    clearTimeout(this.held[b]); delete this.held[b];
    if (b === '1') {
      if (down) { this.oneAt = Date.now(); if (this.tilt) this.held[b] = setTimeout(() => { this.aim.reset(); this.steps.reset(); this.emit('say', 'Centred'); }, 500); }
      else if (Date.now() - this.oneAt < 500) this.setTilt(!this.tilt);
      return;
    }
    if (b === '2' && !this.board) { // a tap is the space bar, holding it brings up the keyboard
      if (down) { this.twoAt = Date.now(); this.held[b] = setTimeout(() => this.setBoard(true), 500); } else if (Date.now() - this.twoAt < 500) this.press(b);
      return;
    }
    if (!down) return;
    if (b === 'home') return this.park();
    this.press(b);
    if (REPEATS.includes(b)) { const again = () => { this.press(b); this.held[b] = setTimeout(again, 110); }; this.held[b] = setTimeout(again, 400); }
  }
  /** Keys only ever go to the service's own window. */
  press(b) {
    if (!this.child || this.w.front() !== this.child.pid) return;
    if (this.board) return this.typeWith(b);
    if (ARROWS.includes(b)) this.pointing = false;
    if (b === 'a' && this.pointing) this.w.click(); else this.w.key(b === 'b' ? BACK : KEY[b]);
  }
  motion(m) {
    if (!this.tilt || !this.child || this.w.front() !== this.child.pid) return;
    const { style, speed = 1, flip } = this.o.settings();
    if (style === 'steps') { const d = this.steps.move(m.tilt, performance.now(), speed, flip); if (d) this.press(d); return; }
    if (!m.gyro && !m.tilt) return;
    const s = this.o.screen(), [x, y] = this.aim.move(m, s.width, s.height, speed, flip), was = this.last || [-1e3, -1e3];
    if (Math.hypot(x - was[0], y - was[1]) < (this.pointing ? 1.5 : s.width * .03)) return;
    this.pointing = true; this.last = [x, y];
    this.w.to(Math.round(s.x + Math.min(x, s.width - 1)), Math.round(s.y + Math.min(y, s.height - 1)));
    const edge = y < s.height * .04 ? 1 : y > s.height * .96 ? -1 : 0;
    if (edge && Date.now() - (this.wheelAt || 0) > 60) { this.wheelAt = Date.now(); this.w.wheel(edge * 60); }
  }
}
module.exports = { MUSIC, ROWS, windows, Services, SERVICES, address, browser };
