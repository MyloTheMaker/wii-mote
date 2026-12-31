'use strict';
const { EventEmitter } = require('node:events');
const { Remote } = require('./protocol');

const VENDOR = 0x057e, PRODUCTS = [0x0306, 0x0330]; // the first Wii Remote, and the one with MotionPlus inside

/** Finds Wii Remotes that Windows knows, and keeps looking for ones that come and go. */
class Manager extends EventEmitter {
  constructor(hid) {
    super();
    this.hid = hid; this.remotes = new Map(); this.later = new Map();
    this.quiet = false; this.aiming = false; this.aimer = null; this.looking = false; this.problem = '';
  }
  start() {
    this.timers = [setInterval(() => this.look(), 2000), setInterval(() => { for (const r of this.remotes.values()) r.tick(); }, 50), setInterval(() => this.report(), 16)];
    this.look();
  }
  stop() {
    (this.timers || []).forEach(clearInterval);
    for (const r of [...this.remotes.values()]) { r.aim(false); r.close('stopped'); }
  }
  async look() {
    if (this.looking) return;
    this.looking = true;
    try {
      const lists = await Promise.all(PRODUCTS.map(p => this.hid.devicesAsync(VENDOR, p)));
      this.problem = '';
      for (const d of lists.flat()) if (d.path && !this.remotes.has(d.path) && !((this.later.get(d.path) || 0) > Date.now())) await this.open(d.path);
    } catch (e) { this.problem = e.message; } finally { this.looking = false; }
  }
  async open(path) {
    let dev;
    // Windows lists remotes that are paired but switched off, too: those fail here or never answer.
    try { dev = await this.hid.HIDAsync.open(path); } catch { this.later.set(path, Date.now() + 4000); return; }
    let slot = 0;
    while ([...this.remotes.values()].some(r => r.slot === slot)) slot++;
    const r = new Remote({ write: b => dev.write(b) }, slot);
    this.remotes.set(path, r);
    dev.on('data', b => r.take(b));
    dev.on('error', e => r.close(e.message));
    r.on('gone', () => {
      this.remotes.delete(path); this.later.set(path, Date.now() + 3000);
      if (this.aimer === r) this.aimer = null;
      dev.removeAllListeners('data');
      Promise.resolve(dev.close()).catch(() => {});
      this.tell();
    });
    r.on('status', () => { if (!this.aimer) this.aimer = r; this.apply(); this.tell(); });
    r.on('down', b => { if (this.aimer !== r) { this.aimer = r; this.apply(); } this.emit('pad', { b, down: true }); });
    r.on('up', b => this.emit('pad', { b, down: false }));
    if (this.quiet) r.hush(true);
    r.start();
  }
  hush(on) { if (this.quiet === on) return; this.quiet = on; for (const r of this.remotes.values()) r.hush(on); if (!on) this.apply(); this.tell(); }
  /** Only the remote that was used last aims. */
  aim(on) { this.aiming = on; this.apply(); }
  buzz(ms) { if (!this.quiet && this.aimer?.alive) this.aimer.buzz(Math.min(500, ms)); }
  apply() { for (const r of this.remotes.values()) r.aim(!this.quiet && this.aiming && r === this.aimer); }
  report() { if (this.aiming && this.aimer && this.aimer.alive) this.emit('motion', this.aimer.motion()); }
  state() { return { remotes: [...this.remotes.values()].filter(r => r.alive).map(r => ({ slot: r.slot, battery: r.battery, gyro: r.gyro, ext: r.ext })), problem: this.problem, quiet: this.quiet }; }
  tell() { this.emit('state', this.state()); }
}
module.exports = { Manager };
