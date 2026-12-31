'use strict';
const fs = require('node:fs');
/** Keeps what went wrong, for whoever has to find out why. Nobody gets it unless they're given it. */
class Log {
  constructor(file, home) { this.file = file; this.home = home; this.last = ''; this.n = 0; }
  add(what) {
    const t = String(what?.stack || what).slice(0, 2000).split(this.home || '\0').join('~'); // no user names
    if (t === this.last && ++this.n > 3) return; if (t !== this.last) { this.last = t; this.n = 0; }
    try { if (fs.existsSync(this.file) && fs.statSync(this.file).size > 2e5) fs.renameSync(this.file, this.file + '.old'); fs.appendFileSync(this.file, `${new Date().toISOString()} ${t}\n`); } catch { /* a full disk, say */ }
  }
}
module.exports = { Log };
