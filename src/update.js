'use strict';
const fs = require('node:fs'), path = require('node:path'), { createHash } = require('node:crypto'), { spawn } = require('node:child_process');

const REPO = 'MyloTheMaker/wii-mote';
const newer = (a, b) => { const [x, y] = [a, b].map(v => v.split('.').map(Number)); for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); return false; };

/** Looks at the releases on GitHub, and puts a new one in place of this one. */
class Updater {
  /** o: { version, fetch, dir: where downloads go, portable: the .exe that was started, or '' when installed } */
  constructor(o) { this.o = o; this.next = null; }
  /** Gives back the newer version, or '' */
  async check() {
    const r = await this.o.fetch(`https://api.github.com/repos/${REPO}/releases/latest`, { headers: { Accept: 'application/vnd.github+json' }, signal: AbortSignal.timeout(15000) });
    if (!r.ok) throw new Error('GitHub answered with error ' + r.status);
    const d = await r.json(), version = /^v(\d+\.\d+\.\d+)$/.exec(d.tag_name || '')?.[1];
    const a = (d.assets || []).find(x => x.name === (this.o.portable ? 'Wii-mote.exe' : 'Wii-mote-Setup.exe'));
    this.next = null;
    if (!version || !newer(version, this.o.version) || !a) return '';
    const sum = /^sha256:([0-9a-f]{64})$/.exec(a.digest || '')?.[1];
    if (!sum || !a.browser_download_url.startsWith(`https://github.com/${REPO}/releases/download/`)) return '';
    this.next = { version, url: a.browser_download_url, size: a.size, sum };
    return version;
  }
  /** Downloads it. What arrives has to be exactly what GitHub says it published. */
  async get(progress = () => {}) {
    const n = this.next, file = path.join(this.o.dir, `Wii-mote-${n.version}${this.o.portable ? '' : '-Setup'}.exe`), part = file + '.part';
    fs.rmSync(this.o.dir, { recursive: true, force: true }); fs.mkdirSync(this.o.dir, { recursive: true });
    const r = await this.o.fetch(n.url);
    if (!r.ok) throw new Error('GitHub answered with error ' + r.status);
    const hash = createHash('sha256'), out = fs.openSync(part, 'w');
    let got = 0;
    try { for await (const b of r.body) { hash.update(b); fs.writeSync(out, b); got += b.length; progress(Math.min(1, got / n.size)); } } finally { fs.closeSync(out); }
    if (hash.digest('hex') !== n.sum) { fs.rmSync(part, { force: true }); throw new Error('The download was damaged'); }
    fs.renameSync(part, file);
    return this.file = file;
  }
  /** Starts putting it in place. That waits for this program to end, so end it right after. */
  install() {
    const quiet = { detached: true, stdio: 'ignore', windowsHide: true };
    if (!this.o.portable) { spawn(this.file, ['--updated', '/S', '--force-run'], quiet).unref(); return; }
    // A running .exe can't be replaced, so a small helper waits until it's free, swaps the files and starts it again.
    const job = '$ok = $false; for ($i = 0; $i -lt 120 -and -not $ok; $i++) { try { Move-Item -LiteralPath $env:WM_NEW -Destination $env:WM_OLD -Force -ErrorAction Stop; $ok = $true } catch { Start-Sleep -Milliseconds 500 } }; Start-Sleep -Milliseconds 700; for ($i = 0; $i -lt 3; $i++) { try { Start-Process -FilePath $env:WM_OLD -ArgumentList "--updated" -ErrorAction Stop; break } catch { Start-Sleep -Seconds 2 } }';
    // PowerShell ends at once without a console, so "start" gives it one, out of sight. Encoded, nothing in it can be misread on the way.
    const code = Buffer.from(job, 'utf16le').toString('base64');
    spawn('cmd.exe', ['/d', '/s', '/c', `"start "" /min powershell.exe -NoProfile -NonInteractive -WindowStyle Hidden -EncodedCommand ${code}"`], { ...quiet, windowsVerbatimArguments: true, cwd: this.o.dir, env: { ...process.env, WM_NEW: this.file, WM_OLD: this.o.portable } }).unref();
  }
}
module.exports = { Updater, newer };
