'use strict';
const fs = require('node:fs');
/** Files that must survive a power cut: the last good one stays next to it, as .old. */
const parse = f => { try { const d = JSON.parse(fs.readFileSync(f, 'utf8')); return d && typeof d === 'object' && !Array.isArray(d) ? d : null; } catch { return null; } };
function read(f) {
  const d = parse(f); if (d) return d;
  if (fs.existsSync(f)) try { fs.renameSync(f, f + '.broken'); } catch { /* then it gets replaced later */ }
  return parse(f + '.old') || {};
}
const kept = new Map();
function write(f, data) {
  // Once an hour is enough for the spare, and a damaged file never becomes one.
  if (Date.now() - (kept.get(f) || 0) > 3600e3 && parse(f)) { fs.copyFileSync(f, f + '.old'); kept.set(f, Date.now()); }
  const h = fs.openSync(f + '.new', 'w'); try { fs.writeFileSync(h, JSON.stringify(data)); fs.fsyncSync(h); } finally { fs.closeSync(h); }
  fs.renameSync(f + '.new', f);
}
/** What a backup is made of. Only what we know gets back in. */
const PARTS = { main: ['settings', 'used', 'scores', 'later', 'history', 'follows', 'searches'], games: ['added', 'played', 'apps', 'folders', 'used'], miis: ['own', 'me'] };
const LISTS = ['later', 'history', 'follows', 'searches', 'added', 'folders', 'own'];
const pack = d => JSON.stringify({ app: 'wii-mote', kind: 'backup', made: new Date().toISOString(), ...d });
function unpack(text) {
  let d; try { d = JSON.parse(text); } catch { d = null; }
  if (!d || d.app !== 'wii-mote' || d.kind !== 'backup' || !d.main?.settings) return null;
  const out = {};
  for (const [k, l] of Object.entries(PARTS)) { out[k] = {}; for (const n of l) { const v = d[k]?.[n]; if (v && typeof v === 'object' && Array.isArray(v) === LISTS.includes(n)) out[k][n] = v; } }
  return out;
}
module.exports = { read, write, pack, unpack };
