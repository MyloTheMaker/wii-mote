'use strict';
const fs = require('node:fs'), path = require('node:path');
const { spawn, execFileSync } = require('node:child_process');

const { EMULATORS, SYSTEM, which, FILES } = require('./emulators');
const DISC = ['.iso', '.gcm', '.gcz', '.ciso', '.wbfs', '.wia', '.rvz', '.wad', '.tgc', '.dol', '.elf'];
/** Where a disc's own header sits in each kind of file. The others are squeezed together, header and all. */
const HEADER = { '.iso': 0, '.gcm': 0, '.wbfs': 0x200, '.ciso': 0x8000, '.rvz': 0x58, '.wia': 0x58 };
const RUNS = ['.exe', '.lnk', '.url', '.bat', '.cmd', '.jar'];

const read = f => { try { return fs.readFileSync(f, 'utf8').replace(/^\uFEFF/, ''); } catch { return ''; } };
const dir = d => { try { return fs.readdirSync(d, { withFileTypes: true }); } catch { return []; } };
const there = f => { try { return !!f && fs.existsSync(f); } catch { return false; } };
const ini = (text, key) => (new RegExp('^\\s*' + key + '\\s*=\\s*(.*?)\\s*$', 'mi').exec(text) || [])[1] || '';
const name = f => path.basename(f, path.extname(f)).replace(/\s*[([][^)\]]*[)\]]/g, '').replace(/_/g, ' ').trim() || path.basename(f);

/** The six letters every GameCube and Wii disc has, such as RMCE01, or '' */
function discId(file) {
  const at = HEADER[path.extname(file).toLowerCase()];
  if (at === undefined) return '';
  let h;
  try { h = fs.openSync(file, 'r'); const b = Buffer.alloc(32); fs.readSync(h, b, 0, 32, at); const id = b.toString('latin1', 0, 6); return (b.readUInt32BE(0x18) === 0x5D1C9EA3 || b.readUInt32BE(0x1C) === 0xC2339F3D) && /^[A-Z0-9]{6}$/.test(id) ? id : ''; } catch { return ''; } finally { if (h !== undefined) fs.closeSync(h); }
}
const cover = id => id ? `https://art.gametdb.com/wii/cover/${{ E: 'US', J: 'JA', K: 'KO', W: 'ZH' }[id[3]] || 'EN'}/${id}.png` : '';
function registry(key, value) {
  if (process.platform !== 'win32') return '';
  try { return (/REG_\w+\s+(.+)/.exec(execFileSync('reg', ['query', key, '/v', value], { encoding: 'utf8', windowsHide: true, stdio: ['ignore', 'pipe', 'ignore'] })) || [])[1]?.trim() || ''; } catch { return ''; }
}

class Games {
  /** o: { homebrew, home: the user's folder, file: where the list is kept, env, documents, open(file or address), started(child) } */
  // o.pc: the free games for the PC
  constructor(o) { this.o = { env: process.env, ...o }; this.found = new Map(); try { this.d = JSON.parse(fs.readFileSync(o.file, 'utf8')); } catch { this.d = {}; } this.d.added ||= []; this.d.played ||= {}; this.d.apps ||= {}; this.d.folders ||= []; }
  save() { fs.writeFileSync(this.o.file, JSON.stringify(this.d)); }
  /** A program: the one somebody pointed at, or in the usual places. */
  app(id, ...usual) {
    if (there(this.d.apps[id])) return this.d.apps[id];
    const e = this.o.env, bases = [e.LOCALAPPDATA && path.join(e.LOCALAPPDATA, 'Programs'), e.LOCALAPPDATA, e.ProgramFiles, e['ProgramFiles(x86)'], e.APPDATA].filter(Boolean);
    for (const b of bases) for (const u of usual) { const f = path.join(b, u); if (there(f)) return f; }
    return '';
  }

  // ---- Dolphin
  dolphin() {
    let exe = this.app('dolphin', 'Dolphin/Dolphin.exe', 'Dolphin Emulator/Dolphin.exe', 'Dolphin-x64/Dolphin.exe');
    const homes = this.homes = [exe && there(path.join(path.dirname(exe), 'portable.txt')) && path.join(path.dirname(exe), 'User'), registry('HKCU\\Software\\Dolphin Emulator', 'UserConfigPath'),
      this.o.documents && path.join(this.o.documents, 'Dolphin Emulator'), this.o.env.APPDATA && path.join(this.o.env.APPDATA, 'Dolphin Emulator')].filter(Boolean);
    const text = homes.map(h => read(path.join(h, 'Config', 'Dolphin.ini'))).find(Boolean) || '';
    const n = Math.min(100, +ini(text, 'ISOPaths') || 0), deep = /true/i.test(ini(text, 'RecursiveISOPaths')), files = [];
    const look = (d, more) => { for (const f of dir(d)) { if (files.length > 3000) return; const p = path.join(d, f.name); if (f.isDirectory()) { if (more > 0) look(p, more - 1); } else if (DISC.includes(path.extname(f.name).toLowerCase())) files.push(p); } };
    for (let i = 0; i < n; i++) { const d = ini(text, 'ISOPath' + i); if (d) look(d, deep ? 5 : 0); }
    return { exe, files, known: !!text };
  }
  /** Where Dolphin may keep what's inside its Wii */
  wiis() { this.dolphin(); return this.homes.flatMap(h => [ini(read(path.join(h, 'Config', 'Dolphin.ini')), 'NANDRootPath'), path.join(h, 'Wii')]).filter(Boolean); }
  disc(file) { return { key: 'disc:' + file, kind: 'Dolphin', name: name(file), pic: cover(discId(file)), run: () => this.emulate(file) }; }
  brew(a) { return { key: 'homebrew:' + a.slug, kind: 'Homebrew', name: a.name, pic: a.icon, run: () => this.emulate(a.file, a) }; }
  emulate(file, brew) {
    const { exe } = this.dolphin();
    if (!exe) return 'Where is Dolphin? Choose “Add”, then pick Dolphin.exe.';
    // -b: close Dolphin together with the game. The rest is only for this start, Dolphin's own settings stay.
    return this.spawn(exe, ['-b', '-C', 'Dolphin.Display.Fullscreen=True', '-C', 'Dolphin.Interface.ConfirmStop=False',
      // homebrew keeps its files on an SD card: one of its own, never the one Dolphin has
      ...(brew ? ['-C', 'Dolphin.Core.WiiSDCard=True', '-C', 'Dolphin.Core.WiiSDCardAllowWrites=True', '-C', 'Dolphin.Core.WiiSDCardEnableFolderSync=True', '-C', 'Dolphin.General.WiiSDCardPath=' + brew.card, '-C', 'Dolphin.General.WiiSDCardSyncFolder=' + brew.sd + path.sep] : []),
      '-e', file]);
  }

  // ---- Minecraft: launchers that can start one instance when asked from outside
  minecraft() {
    const l = [], a = this.o.env.APPDATA || '';
    const mmc = (id, exe, data, cfg) => {
      if (!exe) return;
      const root = there(path.join(path.dirname(exe), 'portable.txt')) || !data ? path.dirname(exe) : data, set = ini(read(path.join(root, cfg)), 'InstanceDir') || 'instances', at = path.resolve(root, set);
      for (const f of dir(at)) if (f.isDirectory()) { const c = read(path.join(at, f.name, 'instance.cfg')); if (c) l.push({ key: `${id}:${f.name}`, kind: 'Minecraft', name: ini(c, 'name') || f.name, run: () => this.spawn(exe, ['--launch', f.name]) }); }
    };
    mmc('prism', this.app('prism', 'PrismLauncher/prismlauncher.exe'), a && path.join(a, 'PrismLauncher'), 'prismlauncher.cfg');
    mmc('multimc', this.app('multimc', 'MultiMC/MultiMC.exe'), '', 'multimc.cfg');
    const at = this.app('atlauncher', 'ATLauncher/ATLauncher.exe');
    if (at) for (const f of dir(path.join(path.dirname(at), 'instances'))) { let j; try { j = JSON.parse(read(path.join(path.dirname(at), 'instances', f.name, 'instance.json'))); } catch { continue; } l.push({ key: 'atlauncher:' + f.name, kind: 'Minecraft', name: j.launcher?.name || f.name, run: () => this.spawn(at, ['--launch', f.name]) }); }
    l.push(...this.curseforge());
    // The others can only be opened
    for (const [key, title, ...usual] of [['curseforge', 'CurseForge', 'CurseForge Windows/CurseForge.exe', 'CurseForge/CurseForge.exe'], ['modrinth', 'Modrinth App', 'Modrinth App/Modrinth App.exe'], ['mojang', 'Minecraft Launcher', 'Minecraft Launcher/MinecraftLauncher.exe']]) {
      const exe = this.app(key, ...usual);
      if (exe) l.push({ key: 'app:' + key, kind: 'Minecraft', name: title, run: () => this.spawn(exe, []) });
    }
    return l;
  }

  /** Its instances start with the link that its own "Create Desktop Shortcut" makes. */
  curseforge() {
    let root = '';
    try { let s = JSON.parse(read(path.join(this.o.env.APPDATA || '', 'CurseForge', 'storage.json')))['minecraft-settings']; if (typeof s === 'string') s = JSON.parse(s); root = s.minecraftRoot || ''; } catch { /* never changed */ }
    const at = [root, this.o.home && path.join(this.o.home, 'curseforge', 'minecraft'), this.o.documents && path.join(this.o.documents, 'curseforge', 'minecraft')].filter(Boolean).map(r => path.join(r, 'Instances')).find(there), l = [];
    if (at) for (const f of dir(at)) {
      let j; try { j = JSON.parse(read(path.join(at, f.name, 'minecraftinstance.json'))); } catch { continue; }
      if (!/^[0-9a-f-]{4,64}$/i.test(j.guid || '') || (j.gameTypeID && j.gameTypeID !== 432)) continue;
      let pic = j.installedModpack?.thumbnailUrl || '';
      try { if (j.profileImagePath && fs.statSync(j.profileImagePath).size < 2e6) pic = 'data:image/png;base64,' + fs.readFileSync(j.profileImagePath, 'base64'); } catch { /* then without */ }
      l.push({ key: 'curseforge:' + j.guid, kind: 'Minecraft', name: (j.name || f.name).replace(/\s+/g, ' ').trim(), pic: /^(https:|data:)/.test(pic) ? pic : '', run: () => { this.o.open(`curseforge://launch-game?instanceId=${j.guid}&gameId=432`); return ''; } });
    }
    return l;
  }

  // ---- Steam
  steam() {
    const root = this.o.steam || registry('HKCU\\Software\\Valve\\Steam', 'SteamPath');
    if (!root) return [];
    const libs = new Set([path.resolve(root)]);
    for (const m of read(path.join(root, 'steamapps', 'libraryfolders.vdf')).matchAll(/"path"\s+"([^"]+)"/g)) libs.add(path.resolve(m[1].replace(/\\\\/g, '\\')));
    const l = [];
    for (const d of libs) for (const f of dir(path.join(d, 'steamapps'))) {
      if (!/^appmanifest_\d+\.acf$/.test(f.name)) continue;
      const t = read(path.join(d, 'steamapps', f.name)), id = (/"appid"\s+"(\d+)"/.exec(t) || [])[1], n = (/"name"\s+"([^"]+)"/.exec(t) || [])[1];
      if (id && n && !/^(Steamworks|Proton|Steam Linux)/.test(n)) l.push({ key: 'steam:' + id, kind: 'Steam', name: n, pic: `https://cdn.cloudflare.steamstatic.com/steam/apps/${id}/header.jpg`, run: () => { this.o.open('steam://rungameid/' + id); return ''; } });
    }
    return l;
  }

  // ---- old consoles
  rom(file, title, pic, key) { const k = which(file); return { key: key || 'rom:' + file, kind: 'Retro', name: title || name(file), pic, system: SYSTEM[path.extname(file).toLowerCase()] || '', run: () => this.play(k, file) }; }
  play(k, file) {
    const e = EMULATORS[k], exe = e && this.o.pc && this.o.pc.exe(e.id);
    if (!e) return 'No emulator here plays that.';
    if (!exe) return `This needs ${e.name}. Install it under Get games, Emulators.`;
    e.ready?.(path.dirname(exe)); // spares its questions at the first start
    return this.spawn(exe, e.run(file), true);
  }
  /** What's in the folders somebody pointed at. A PlayStation 2 disc looks like a Wii one from the outside, so those go by what's inside. */
  owned() {
    const l = [], look = (d, more) => { for (const f of dir(d)) { if (l.length > 3000) return; const p = path.join(d, f.name), x = path.extname(f.name).toLowerCase(); if (f.isDirectory()) { if (more) look(p, more - 1); } else if (which(p)) l.push(this.rom(p)); else if (DISC.includes(x)) { if (x === '.iso' && !discId(p)) l.push({ key: 'rom:' + p, kind: 'Retro', name: name(p), system: 'PlayStation 2', run: () => this.play('pcsx2', p) }); else l.push(this.disc(p)); } } };
    for (const d of this.d.folders) look(d, 4);
    return l;
  }
  addFolder(d) { if (!this.d.folders.includes(d)) this.d.folders.push(d); this.save(); return this.owned().length; }
  dropFolder(d) { this.d.folders = this.d.folders.filter(x => x !== d); this.save(); }

  file(f) { return which(f) ? this.rom(f) : DISC.includes(path.extname(f).toLowerCase()) ? this.disc(f) : { key: 'file:' + f, kind: 'Added', name: name(f), run: () => {
    if (!there(f)) return "It isn't there any more. It may have been moved.";
    if (path.extname(f).toLowerCase() === '.exe') return this.spawn(f, []);
    this.o.open(f); return '';
  } }; }
  /** keys: the Wii Remote is its controller, as a keyboard */
  spawn(exe, args, keys = false) {
    const c = spawn(exe, args, { cwd: path.dirname(exe), detached: true, stdio: 'ignore' });
    c.on('error', () => { if (!args.length) this.o.open(exe); else this.o.started(null); }); // it may want administrator rights: Windows asks then
    c.unref();
    this.o.started(c, keys);
    return '';
  }

  list() {
    const dolphin = this.dolphin(), all = [...this.d.added.map(f => ({ ...this.file(f), added: true })), ...this.minecraft(), ...(this.o.homebrew ? this.o.homebrew.installed().map(a => this.brew(a)) : []), ...(this.o.pc ? this.o.pc.installed().map(g => ({ key: 'pc:' + g.id, kind: 'PC', name: g.name, run: () => { this.o.open(g.file); return ''; } })) : []), ...(this.o.retro ? this.o.retro.installed().map(a => this.rom(a.file, a.name, a.icon, 'retro:' + a.slug)) : []), ...this.owned(), ...dolphin.files.map(f => this.disc(f)), ...this.steam()];
    this.found = new Map();
    for (const g of all) if (!this.found.has(g.key)) this.found.set(g.key, g);
    const items = [...this.found.values()].map(({ run, ...g }) => ({ ...g, played: this.d.played[g.key] || 0 }));
    items.sort((a, b) => b.played - a.played || a.name.localeCompare(b.name, undefined, { numeric: true }));
    return { items, dolphin: { found: !!dolphin.exe, known: dolphin.known } };
  }
  /** The last few that were played */
  recent() { return this.list().items.filter(g => g.played).slice(0, 24).map(g => ({ ...g, used: this.d.used?.[g.key] || { s: 1, at: g.played } })); }
  /** Every time counts one, and a time two weeks ago half. */
  count(key) { const t = Date.now(), u = (this.d.used ||= {})[key]; this.d.used[key] = { s: (u ? u.s * .5 ** ((t - u.at) / 12096e5) : 0) + 1, at: t }; this.d.played[key] = t; this.save(); }
  launch(key) {
    if (key === 'app:steam') { this.o.open('steam://open/bigpicture'); return ''; }
    const g = this.found.get(key);
    if (!g) return "It isn't there any more.";
    const e = g.run();
    if (!e) this.count(key);
    return e;
  }
  /** Files somebody picked. Launchers and Dolphin aren't games: they bring theirs along. */
  add(files) {
    let last = '';
    for (const f of files) {
      const app = { 'dolphin.exe': 'dolphin', 'prismlauncher.exe': 'prism', 'multimc.exe': 'multimc', 'atlauncher.exe': 'atlauncher' }[path.basename(f).toLowerCase()];
      if (app) { this.d.apps[app] = f; last = 'Found it. Its games are in the list now'; }
      else if ([...RUNS, ...DISC, ...FILES].includes(path.extname(f).toLowerCase())) { if (!this.d.added.includes(f)) this.d.added.push(f); last = `Added ${name(f)}`; }
    }
    if (last) this.save();
    return last;
  }
  remove(key) { const n = this.d.added.length; this.d.added = this.d.added.filter(f => this.file(f).key !== key); this.save(); return this.d.added.length < n; }
}
module.exports = { FILES, Games, RUNS, DISC, discId };
