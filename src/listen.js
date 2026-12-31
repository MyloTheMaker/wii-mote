'use strict';
const { EventEmitter } = require('node:events'), { spawn } = require('node:child_process');
/**
 * What's playing in other programs, and what they have to say. Windows only tells that through an interface PowerShell can
 * reach without anything to install. It runs only while one of the two is switched on, and reads: nothing is stored or sent.
 */
const SCRIPT = String.raw`
$ErrorActionPreference = 'Stop'; [Console]::OutputEncoding = New-Object System.Text.UTF8Encoding $false
Add-Type -AssemblyName System.Runtime.WindowsRuntime
$as = ([System.WindowsRuntimeSystemExtensions].GetMethods() | ? { $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation${'`'}1' })[0]
function Await($op, $type) { $t = $as.MakeGenericMethod($type).Invoke($null, @($op)); if (-not $t.Wait(8000)) { throw 'timeout' }; $t.Result }
function Say($o) { [Console]::Out.WriteLine((ConvertTo-Json $o -Compress -Depth 4)); [Console]::Out.Flush() }
$notes = $env:WM_NOTES -eq '1'; $media = $env:WM_MEDIA -eq '1'
if ($notes) { try {
  $null = [Windows.UI.Notifications.Management.UserNotificationListener, Windows.UI.Notifications.Management, ContentType = WindowsRuntime]; $null = [Windows.UI.Notifications.UserNotification, Windows.UI.Notifications, ContentType = WindowsRuntime]
  $l = [Windows.UI.Notifications.Management.UserNotificationListener]::Current; $may = [string]$l.GetAccessStatus()
  if ($may -ne 'Allowed') { try { $may = [string](Await $l.RequestAccessAsync() ([Windows.UI.Notifications.Management.UserNotificationListenerAccessStatus])) } catch { } }
  Say @{ access = $may }; if ($may -ne 'Allowed') { $notes = $false } } catch { Say @{ access = 'Missing' }; $notes = $false } }
if ($media) { try { $M = [Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager, Windows.Media.Control, ContentType = WindowsRuntime]; $man = Await ($M::RequestAsync()) $M; $P = [Windows.Media.Control.GlobalSystemMediaTransportControlsSessionMediaProperties, Windows.Media.Control, ContentType = WindowsRuntime] } catch { $media = $false } }
$seen = @{}; $first = $true; $was = ''; $reader = New-Object System.IO.StreamReader ([Console]::OpenStandardInput()); $in = $reader.ReadLineAsync(); $turn = 0
function Pick { $a = @($man.GetSessions() | ? { $_.SourceAppUserModelId -notmatch 'wiimote|wii-mote' }); $b = @($a | ? { [string]$_.GetPlaybackInfo().PlaybackStatus -eq 'Playing' }); if ($b.Count) { $b[0] } elseif ($a.Count) { $a[0] } }
while ($true) {
  if ($in.IsCompleted) { $c = $in.Result; if ($null -eq $c) { exit }; $in = $reader.ReadLineAsync()
    if ($media) { try { $s = Pick; if ($s) { $op = switch ($c) { 'toggle' { $s.TryTogglePlayPauseAsync() } 'pause' { $s.TryPauseAsync() } 'next' { $s.TrySkipNextAsync() } 'previous' { $s.TrySkipPreviousAsync() } }; if ($op) { $null = Await $op ([bool]) } } } catch { } ; $turn = 0; Start-Sleep -Milliseconds 250 } }
  if ($media -and $turn % 8 -eq 0) { try { $s = Pick; $o = @{ media = $null }; if ($s) { $x = Await $s.TryGetMediaPropertiesAsync() $P; if ($x.Title) { $o = @{ media = @{ app = $s.SourceAppUserModelId; title = $x.Title; artist = $x.Artist; on = ([string]$s.GetPlaybackInfo().PlaybackStatus -eq 'Playing') } } } }; $j = ConvertTo-Json $o -Compress; if ($j -ne $was) { $was = $j; Say $o } } catch { } }
  if ($notes -and $turn % 12 -eq 0) { try {
    $r = Await $l.GetNotificationsAsync([Windows.UI.Notifications.NotificationKinds]::Toast) ([System.Collections.Generic.IReadOnlyList[Windows.UI.Notifications.UserNotification]]); $ids = @{}
    foreach ($u in $r) { $ids[$u.Id] = 1; if ($seen[$u.Id]) { continue }; $seen[$u.Id] = 1; $t = @(); try { $t = @($u.Notification.Visual.GetBinding('ToastGeneric').GetTextElements() | % { [string]$_.Text }) } catch { }; $n = ''; try { $n = $u.AppInfo.DisplayInfo.DisplayName } catch { }
      Say @{ note = @{ id = $u.Id; app = $n; title = [string]$t[0]; text = (($t | select -Skip 1) -join ' '); at = $u.CreationTime.ToUnixTimeMilliseconds(); old = $first } } }
    foreach ($k in @($seen.Keys)) { if (-not $ids[$k]) { $seen.Remove($k); Say @{ gone = $k } } }; $first = $false } catch { } }
  $turn++; Start-Sleep -Milliseconds 250
}`;
/** Events: media({ app, title, artist, on } or null), note({ id, app, title, text, at, old }), gone(id), access(text) */
class Listener extends EventEmitter {
  constructor() { super(); this.want = ''; this.child = null; this.falls = 0; this.media = null; this.notes = []; this.access = ''; }
  set({ notes, media }) { const w = `${notes ? 1 : 0}${media ? 1 : 0}`; if (w === this.want) return; this.want = w; this.falls = 0; this.stop(); if (w !== '00') this.run(); }
  run() {
    if (process.platform !== 'win32') return;
    const c = this.child = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', SCRIPT], { windowsHide: true, stdio: ['pipe', 'pipe', 'ignore'], env: { ...process.env, WM_NOTES: this.want[0], WM_MEDIA: this.want[1] } });
    let rest = ''; c.stdout.setEncoding('utf8'); c.stdin.on('error', () => {});
    c.stdout.on('data', d => { rest += d; const l = rest.split(/\r?\n/); rest = l.pop(); for (const x of l) try { this.got(JSON.parse(x)); } catch { /* not for us */ } });
    const over = () => { if (this.child !== c) return; this.child = null; if (++this.falls < 4) setTimeout(() => { if (!this.child && this.want !== '00' && this.want) this.run(); }, 5000 * this.falls); };
    c.on('error', over); c.on('exit', over);
  }
  got(x) {
    if ('media' in x) { this.media = x.media; this.emit('media', x.media); }
    if (x.access) { this.access = x.access; this.emit('access', x.access); }
    if (x.note) { const n = { ...x.note, app: String(x.note.app || 'Windows').slice(0, 60), title: String(x.note.title || '').slice(0, 120), text: String(x.note.text || '').slice(0, 400) }; if (this.notes.some(o => o.id === n.id)) return; this.notes = [n, ...this.notes].sort((a, b) => b.at - a.at).slice(0, 60); this.emit('note', n); }
    if ('gone' in x) { this.notes = this.notes.filter(n => n.id !== +x.gone); this.emit('gone', +x.gone); }
  }
  say(what) { if (this.child && ['toggle', 'pause', 'next', 'previous'].includes(what)) this.child.stdin.write(what + '\n'); }
  stop() { const c = this.child; this.child = null; this.media = null; this.notes = []; this.access = ''; if (c) { c.stdin.end(); setTimeout(() => c.kill(), 1500); } }
}
module.exports = { Listener, SCRIPT };
