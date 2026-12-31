'use strict';
const fs = require('node:fs'), path = require('node:path'), { execFile } = require('node:child_process');
const { newer } = require('./update');
const OURS = /^wii-mote(?!-setup).*\.exe$/i;

/** Which version these programs are, in the same order. '' for the ones that don't say. */
const versions = files => new Promise(done => execFile('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', '$env:WM_FILES -split "\\|" | ForEach-Object { try { "" + (Get-Item -LiteralPath $_ -ErrorAction Stop).VersionInfo.ProductVersion } catch { "" } }'], { windowsHide: true, env: { ...process.env, WM_FILES: files.join('|') } }, (e, out) => done(e ? files.map(() => '') : out.split(/\r?\n/).map(l => (/\d+\.\d+\.\d+/.exec(l) || [''])[0]))));

/**
 * Shortcuts to an older Wii-mote, or to one that's gone, lead to this one from now on: on the desktop, in the Start menu,
 * on the taskbar and among the programs that start with Windows.
 * o: { shell, exe: this program, version, temp, folders }. Gives back how many it changed.
 */
async function repair({ shell, exe, version, temp, folders, ask = versions }) {
  const l = [], same = (a, b) => path.resolve(a).toLowerCase() === path.resolve(b).toLowerCase();
  const look = (d, deep) => { let a = []; try { a = fs.readdirSync(d, { withFileTypes: true }); } catch { return; } for (const f of a) { const p = path.join(d, f.name); if (f.isDirectory()) { if (deep) look(p, deep - 1); } else if (/\.lnk$/i.test(f.name)) try { const s = shell.readShortcutLink(p); if (s.target && OURS.test(path.basename(s.target)) && !same(s.target, exe)) l.push({ p, target: s.target }); } catch { /* not one that can be read */ } } };
  for (const d of folders) look(d, 2);
  if (!l.length) return 0;
  // The single .exe runs from a temporary folder. A shortcut that leads there won't work for long.
  const gone = x => !fs.existsSync(x.target) || path.resolve(x.target).toLowerCase().startsWith(path.resolve(temp).toLowerCase() + path.sep);
  const there = l.filter(x => !gone(x)), v = there.length ? await ask(there.map(x => x.target)) : [];
  let n = 0;
  for (const x of l) {
    const i = there.indexOf(x);
    if (i >= 0 && !(v[i] && newer(version, v[i]))) continue;
    try { if (shell.writeShortcutLink(x.p, 'update', { target: exe, cwd: path.dirname(exe), icon: exe, iconIndex: 0 })) n++; } catch { /* no permission: leave it */ }
  }
  return n;
}
module.exports = { repair };
