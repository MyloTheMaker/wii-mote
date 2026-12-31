'use strict';
const { EventEmitter } = require('node:events');

/**
 * One Wii Remote. It knows nothing about how the bytes get here: `link` only needs write(array).
 * Feed every incoming report to take(), and call tick() about 20 times a second.
 *
 * Events: down(button), up(button), status({ battery, gyro }), gone(reason)
 */
const CORE = [
  [1, 1, 'left'], [1, 2, 'right'], [1, 4, 'down'], [1, 8, 'up'], [1, 16, 'plus'],
  [2, 1, '2'], [2, 2, '1'], [2, 4, 'b'], [2, 8, 'a'], [2, 16, 'minus'], [2, 128, 'home'],
];
const buttons = r => CORE.filter(([at, mask]) => r[at] & mask).map(c => c[2]);
/** What a Nunchuk or a Classic Controller adds, from its six bytes. null when this report skipped it. */
function extra(kind, r, at) {
  const e = r.slice(at, at + 6), l = [];
  if (e.length < 6 || e.every(v => v === 0xFF) || e.every(v => v === 0)) return null;
  const way = (x, y) => { if (Math.max(Math.abs(x), Math.abs(y)) > .5) l.push(Math.abs(x) > Math.abs(y) ? (x > 0 ? 'right' : 'left') : y > 0 ? 'up' : 'down'); };
  if (kind === 'nunchuk') { way((e[0] - 128) / 95, (e[1] - 128) / 95); if (!(e[5] & 1)) l.push('a'); if (!(e[5] & 2)) l.push('b'); return l; }
  way(((e[0] & 63) - 32) / 24, ((e[1] & 63) - 32) / 24);
  const p = ~e[4], q = ~e[5];
  for (const [v, m, b] of [[p, 128, 'right'], [p, 64, 'down'], [p, 32, 'minus'], [p, 16, 'minus'], [p, 8, 'home'], [p, 4, 'plus'], [p, 2, 'plus'], [q, 64, 'b'], [q, 32, '2'], [q, 16, 'a'], [q, 8, '1'], [q, 2, 'left'], [q, 1, 'up']]) if (v & m) l.push(b);
  return l;
}
const deg = v => v * 180 / Math.PI;

class Remote extends EventEmitter {
  constructor(link, slot = 0, now = () => performance.now()) {
    super();
    this.link = link; this.slot = slot; this.now = now;
    this.held = new Set();
    this.alive = false; this.closed = false; this.battery = -1; this.rumble = false;
    this.heard = now(); this.idle = 0; this.askedAt = 0; this.modeAt = 0;
    this.aiming = false; this.quiet = false;
    this.ext = ''; this.asking = 0; this.askAt = 0; this.more = []; // what's plugged in
    this.lean = 0; this.tiltX = 0; this.tiltY = 0; this.tilts = 0;
    // MotionPlus (built into newer remotes): off, looking, starting, on, none
    this.plus = 'off'; this.plusAt = -1e4; this.turnedAt = 0; this.fell = 0; this.wake = 0;
    this.zero = [[8192, 8192, 8192], [8192, 8192, 8192]];
    this.unit = [Array(3).fill(270 / 4352), Array(3).fill(1200 / 4352)];
    this.rest = [0, 0, 0]; this.calm = 0; this.known = false;
    this.low = [0, 0, 0]; this.high = [0, 0, 0]; this.sum = [0, 0, 0];
    this.aimX = 0; this.aimY = 0;
  }

  // ---- sending
  send(kind, ...b) {
    if (this.closed || this.quiet) return;
    const r = Array(22).fill(0);
    r[0] = kind;
    b.forEach((v, i) => { r[i + 1] = v; });
    if (this.rumble) r[1] |= 1; // every report says whether it buzzes
    try { Promise.resolve(this.link.write(r)).catch(e => this.close(e.message)); } catch (e) { this.close(e.message); }
  }
  start() { this.askedAt = this.now(); this.send(0x15, 0); }
  /** Only listen: somebody else, such as Dolphin, is telling it what to do. */
  hush(on) {
    if (this.quiet === on) return;
    if (on) this.aim(false);
    this.quiet = on;
    if (!on && !this.closed) { this.heard = this.now(); this.idle = 0; this.start(); }
  }
  light() { this.send(0x11, 0x10 << (this.slot & 3)); }
  /** Buttons only while nobody aims: the motion sensor costs battery. */
  kind() { return this.plus === 'on' ? 0x35 : this.ext ? this.aiming ? 0x35 : 0x32 : this.aiming ? 0x31 : 0x30; }
  mode() { this.modeAt = this.now(); this.send(0x12, this.aiming ? 4 : 0, this.kind()); }
  buzz(ms) {
    this.rumble = true; this.light();
    setTimeout(() => { this.rumble = false; this.light(); }, ms);
  }
  close(why = 'closed') {
    if (this.closed) return;
    this.closed = true;
    for (const b of this.held) this.emit('up', b);
    this.held.clear();
    this.emit('gone', why);
  }

  // ---- aiming
  aim(on) {
    if (this.aiming === on) return;
    this.aiming = on; this.tilts = 0; this.fell = 0; this.aimX = this.aimY = 0;
    if (!on && this.plus === 'none') this.plus = 'off';
    if (!on && this.plus === 'on') this.sleep();
    if (this.alive) this.mode();
  }
  get gyro() { return this.plus === 'on'; }
  /** What moved since the last time somebody asked. turn: degrees right and up. tilt: which way it leans, in degrees, or null while unknown. */
  motion() {
    const turn = [this.aimX, this.aimY];
    this.aimX = this.aimY = 0;
    return { gyro: this.gyro, turn, tilt: this.tilts > 12 ? [this.tiltX, this.tiltY] : null };
  }
  poke6(at, v) { this.send(0x16, 4, 0xA6, 0, at, 1, v); }
  sleep() { this.plus = 'off'; this.plusAt = this.now() + 600; this.send(0x16, 4, 0xA4, 0, 0xF0, 1, 0x55); this.wake = this.now() + 350; }
  setPlus(s) { this.plus = s; this.plusAt = this.now(); }

  tick() {
    if (this.closed || this.quiet) return;
    const now = this.now();
    // Silence is normal while no button is pressed, so ask whether it's still there.
    if (now - this.heard > 5000) {
      if (++this.idle > 3) return this.close("it doesn't answer");
      this.heard = now - 3500;
      this.send(0x15, 0);
    }
    if (this.alive && now - this.askedAt > 60000) this.start(); // the battery, once a minute
    if (this.wake && now > this.wake) { this.wake = 0; this.send(0x15, 0); }
    if (this.asking && now - this.askAt > 60) {
      this.askAt = now;
      if (this.asking === 1) this.send(0x16, 4, 0xA4, 0, 0xF0, 1, 0x55); // no scrambling, please
      else if (this.asking === 2) this.send(0x16, 4, 0xA4, 0, 0xFB, 1, 0);
      else if (this.asking % 8 === 3) this.send(0x17, 4, 0xA4, 0, 0xFA, 0, 6); // who are you?
      if (++this.asking > 40) this.asking = 0;
    }
    if (!this.aiming || !this.alive || this.ext || this.asking) return;
    const since = now - this.plusAt;
    if (this.plus === 'off' && since > 400) { this.setPlus('looking'); this.send(0x17, 4, 0xA6, 0, 0xFE, 0, 1); }
    else if (this.plus === 'looking' && since > 700) this.setPlus('none');
    else if (this.plus === 'starting' && since > 2500) { this.setPlus(++this.fell > 3 ? 'none' : 'off'); this.send(0x15, 0); }
    else if (this.plus === 'none' && since > 6000 && this.fell <= 3) this.setPlus('off'); // one may have been put on since
    else if (this.plus === 'on' && now - this.turnedAt > 1500) { this.setPlus(++this.fell > 3 ? 'none' : 'off'); this.send(0x15, 0); }
  }

  // ---- receiving
  take(r) {
    if (this.closed || r.length < 3) return;
    const kind = r[0], now = this.now();
    if (kind < 0x20 || kind > 0x3F) return;
    this.heard = now; this.idle = 0;
    if (kind >= 0x30 && kind !== this.kind() && now - this.modeAt > 250) this.mode();
    if (kind === 0x3D) return; // no buttons in this one
    if (this.quiet && !this.alive) { this.alive = true; this.emit('status', { battery: -1, gyro: false }); }
    if (this.ext && this.plus !== 'on' && !this.quiet) { if (kind === 0x32 || kind === 0x35) this.more = extra(this.ext, r, kind === 0x32 ? 3 : 6) || this.more; } else this.more = [];
    this.press([...buttons(r), ...this.more]);
    if (this.quiet) return;
    if (kind === 0x20) this.status(r);
    else if (kind === 0x21) this.memory(r);
    else if (kind === 0x31 || kind === 0x35) {
      this.lean3(r);
      if (kind === 0x35 && this.plus === 'on') {
        const c = r[11], nothing = r[6] === 0xFF && r[7] === 0xFF && c === 0xFF;
        if (!nothing && c & 2) this.turn(r, 6);
      }
    }
  }
  press(list) {
    const n = new Set(list);
    for (const b of this.held) if (!n.has(b)) { this.held.delete(b); this.emit('up', b); }
    for (const b of n) if (!this.held.has(b)) { this.held.add(b); this.emit('down', b); }
  }
  /** Also comes by itself when something is plugged in or out, and then nothing else comes until the mode is set again. */
  status(r) {
    const first = !this.alive, plugged = (r[3] & 2) !== 0;
    this.alive = true;
    this.battery = Math.min(100, Math.round(r[6] / 2));
    if (this.plus === 'starting' && plugged) { this.light(); this.mode(); this.send(0x17, 4, 0xA4, 0, 0xFA, 0, 6); }
    else {
      if (this.plus === 'on' && !plugged) this.setPlus('off');
      if (!plugged) { this.ext = ''; this.asking = 0; this.more = []; } else if (this.plus !== 'on' && !this.ext && !this.asking) { this.asking = 1; this.askAt = this.now(); }
      this.light(); this.mode();
    }
    if (first) this.buzz(160);
    this.emit('status', { battery: this.battery, gyro: this.gyro });
  }
  memory(r) {
    const bad = (r[3] & 15) !== 0, at = r[5];
    if (r[4] !== 0) return;
    if (this.plus === 'looking' && at === 0xFE) {
      if (bad) return this.setPlus('none');
      this.setPlus('starting');
      this.poke6(0xF0, 0x55); this.poke6(0xFE, 4);
    } else if (this.plus === 'starting' && at === 0xFA && !bad && r[11] === 5) {
      this.setPlus('on');
      this.turnedAt = this.now(); this.calm = 0; this.known = false; this.rest = [0, 0, 0];
      this.mode();
      this.send(0x17, 4, 0xA4, 0, 0x20, 0, 32);
      this.emit('status', { battery: this.battery, gyro: true });
    } else if (this.asking && at === 0xFA) {
      const id = r[10] << 8 | r[11];
      if (bad || id === 0xFFFF) return;
      this.asking = 0; this.ext = id === 0 ? 'nunchuk' : r[11] === 1 ? 'classic' : '';
      this.mode(); this.emit('status', { battery: this.battery, gyro: this.gyro });
    } else if (this.plus === 'on' && r[3] === 0xF0 && (at === 0x20 || at === 0x30)) this.numbers(r, at === 0x20 ? 1 : 0);
  }
  /** Its factory calibration: first for fast turning, then for slow. */
  numbers(r, k) {
    const full = r[18] * 6;
    for (let i = 0; i < 3; i++) {
      const z = (r[6 + i * 2] << 8 | r[7 + i * 2]) / 4, w = (r[12 + i * 2] << 8 | r[13 + i * 2]) / 4 - z;
      if (z > 5000 && z < 11400 && Math.abs(w) > 1500 && full >= 90 && full <= 3000) { this.zero[k][i] = z; this.unit[k][i] = full / w; }
    }
    this.calm = 0;
  }
  /** Gravity tells which way it leans, as long as nobody is shaking it. */
  lean3(r) {
    if ([0, 255].some(v => r[3] === v && r[4] === v && r[5] === v)) return;
    const x = (r[3] - 128) / 26, y = (r[4] - 128) / 26, z = (r[5] - 128) / 26, g = Math.hypot(x, y, z);
    if (g < .7 || g > 1.35) return;
    if (Math.hypot(x, z) > .35) { const d = Math.atan2(-x, z) - this.lean; this.lean += Math.atan2(Math.sin(d), Math.cos(d)) * .12; }
    const k = this.tilts++ ? .22 : 1;
    this.tiltX += (deg(Math.atan2(x, Math.max(.2, z))) - this.tiltX) * k;
    this.tiltY += (deg(Math.atan2(-y, Math.hypot(x, z))) - this.tiltY) * k;
  }
  /** Six bytes from a MotionPlus: three speeds, each either fine or fast. */
  turn(r, at) {
    const now = this.now(), a = r[at + 3], b = r[at + 4], c = r[at + 5];
    const v = [r[at] | (a & 0xFC) << 6, r[at + 1] | (b & 0xFC) << 6, r[at + 2] | (c & 0xFC) << 6];
    const fine = [(a & 2) !== 0, (b & 2) !== 0, (a & 1) !== 0];
    const dt = Math.min(.04, (now - this.turnedAt) / 1000);
    this.turnedAt = now;
    for (let i = 0; i < 3; i++) v[i] -= this.zero[fine[i] ? 0 : 1][i];
    // Lying still tells what zero really is; it wanders with the warmth of a hand.
    let still = fine.every(Boolean);
    for (let i = 0; i < 3 && still; i++) {
      if (!this.calm) this.low[i] = this.high[i] = v[i];
      this.low[i] = Math.min(this.low[i], v[i]); this.high[i] = Math.max(this.high[i], v[i]);
      if (this.high[i] - this.low[i] > (this.known ? 60 : 110) || Math.abs(v[i] - this.rest[i]) > (this.known ? 90 : 420)) still = false;
    }
    if (!still) { this.calm = 0; this.sum = [0, 0, 0]; }
    else {
      this.calm++;
      for (let i = 0; i < 3; i++) this.sum[i] += v[i];
      if (this.calm >= (this.known ? 100 : 40)) { this.rest = this.sum.map(s => s / this.calm); this.sum = [0, 0, 0]; this.calm = 0; this.known = true; }
    }
    const d = v.map((q, i) => { const s = (q - this.rest[i]) * this.unit[fine[i] ? 0 : 1][i]; return Math.abs(s) < .35 ? 0 : s; });
    const cos = Math.cos(this.lean), sin = Math.sin(this.lean);
    this.aimX += (d[0] * cos - d[2] * sin) * dt;
    this.aimY += (d[0] * sin + d[2] * cos) * dt;
  }
}
module.exports = { Remote, buttons, extra };
