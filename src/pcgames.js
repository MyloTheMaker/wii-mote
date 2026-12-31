'use strict';
const fs = require('node:fs'), path = require('node:path'), { spawn } = require('node:child_process');
/**
 * Free games and launchers for the PC. Windows' own package manager, winget, gets them from whoever makes them and checks
 * every download. id: winget's name. find: what its shortcut or program is called once it's there.
 */
const LIST = [
  ['games', 'SuperTuxKart.SuperTuxKart', 'SuperTuxKart', 'Kart racing with items, for up to eight on one screen', /supertuxkart/i],
  ['games', 'SuperTux.SuperTux', 'SuperTux', '2D jump and run through ice and forests', /supertux(?!kart)/i],
  ['games', 'CloneHeroTeam.CloneHero', 'Clone Hero', 'Rhythm game for guitar controllers and keyboards, with your own songs', /clone ?hero/i],
  ['games', 'ppy.osu', 'osu!', 'Rhythm game: click, slide and drum to the beat', /^osu!/i],
  ['games', 'osk.tetr', 'TETR.IO', 'Fast block stacking against others online', /tetr\.?io/i],
  ['games', 'Roblox.Roblox', 'Roblox', 'Millions of games that players made. Needs an account', /^roblox player/i],
  ['games', 'Veloren.Airshipper', 'Veloren', 'Open voxel world with quests, caves and gliding', /airshipper|veloren/i],
  ['games', 'OpenTTD.OpenTTD', 'OpenTTD', 'Build railways, roads and an empire of transport', /openttd/i],
  ['games', 'Hedgewars.Hedgewars', 'Hedgewars', 'Turn-based battles between hedgehogs', /hedgewars/i],
  ['games', 'EndlessSky.EndlessSky', 'Endless Sky', 'Trade, fight and explore in space', /endless ?sky/i],
  ['games', 'Warzone2100Project.Warzone2100', 'Warzone 2100', 'Real-time strategy with tanks you design', /warzone ?2100/i],
  ['games', 'Xonotic.Xonotic', 'Xonotic', 'Very fast arena shooter', /xonotic/i],
  ['games', 'OpenArena.OpenArena', 'OpenArena', 'Classic arena shooter', /openarena/i],
  ...Object.values(require('./emulators').EMULATORS).map(e => ['emulators', e.id, e.name, 'Plays ' + e.plays, new RegExp('^' + e.name, 'i')]),
  ['emulators', 'ScummVM.ScummVM', 'ScummVM', 'Plays classic point-and-click adventures', /^scummvm/i],
  ['launchers', 'Valve.Steam', 'Steam', 'With thousands of free games', /^steam$/i],
  ['launchers', 'EpicGames.EpicGamesLauncher', 'Epic Games', 'A free game every week', /^epic games launcher/i],
  ['launchers', 'ItchIo.Itch', 'itch.io', 'Small and unusual games, many of them free', /^itch/i],
  ['launchers', 'GOG.Galaxy', 'GOG Galaxy', 'Games without copy protection', /^gog galaxy/i],
  ['launchers', 'HeroicGamesLauncher.HeroicGamesLauncher', 'Heroic', 'Epic, GOG and Amazon games in one place', /^heroic/i],
  ['launchers', 'Playnite.Playnite', 'Playnite', 'All your games from every shop in one list', /^playnite/i],
  ['launchers', 'Mojang.MinecraftLauncher', 'Minecraft Launcher', 'The official one', /^minecraft( launcher)?$/i],
  ['launchers', 'Overwolf.CurseForge', 'CurseForge', 'Modpacks for Minecraft', /^curseforge/i],
  ['launchers', 'Modrinth.ModrinthApp', 'Modrinth App', 'Mods and modpacks for Minecraft', /^modrinth/i],
  ['launchers', 'PrismLauncher.PrismLauncher', 'Prism Launcher', 'Many Minecraft instances side by side', /^prism ?launcher/i],
  ['launchers', 'ATLauncher.ATLauncher', 'ATLauncher', 'Modpacks for Minecraft', /^atlauncher/i],
].map(([kind, id, name, about, find]) => ({ kind, id, name, about, find }));
const JUNK = /uninstall|unins\d|readme|read me|help|manual|website|web site|documentation|licen[sc]e|release notes|crash|report|setup|updater|redist/i;

class PcGames {
  /** o: { env, run(args): gives back the exit code } */
  constructor(o = {}) { this.o = { env: process.env, run, ...o }; this.busy = new Map(); }
  /** Everything in the Start menu */
  start() {
    const e = this.o.env, l = [], look = (d, deep) => { let a = []; try { a = fs.readdirSync(d, { withFileTypes: true }); } catch { return; } for (const f of a) { const p = path.join(d, f.name); if (f.isDirectory()) { if (deep) look(p, deep - 1); } else if (/\.(lnk|url)$/i.test(f.name) && !JUNK.test(f.name)) l.push({ name: f.name.replace(/\.\w+$/, ''), file: p }); } };
    for (const d of [e.APPDATA, e.ProgramData]) if (d) look(path.join(d, 'Microsoft', 'Windows', 'Start Menu', 'Programs'), 4);
    const seen = new Set();
    return l.filter(x => !seen.has(x.name.toLowerCase()) && seen.add(x.name.toLowerCase())).sort((a, b) => a.name.localeCompare(b.name));
  }
  /** What starts it: its shortcut, or the program itself for those that come without one */
  file(g, start = this.start()) {
    const s = start.find(x => g.find.test(x.name));
    if (s) return s.file;
    const root = path.join(this.o.env.LOCALAPPDATA || '', 'Microsoft', 'WinGet', 'Packages'), exes = [];
    const look = (d, deep) => { try { for (const f of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, f.name); if (f.isDirectory()) { if (deep) look(p, deep - 1); } else if (/\.exe$/i.test(f.name) && !JUNK.test(f.name)) exes.push(p); } } catch { /* not there */ } };
    try { for (const d of fs.readdirSync(root)) if (d.toLowerCase().startsWith(g.id.toLowerCase() + '_')) look(path.join(root, d), 3); } catch { /* nothing like that */ }
    const best = () => exes.find(f => path.basename(f, '.exe').toLowerCase() === g.name.toLowerCase()) || exes.find(f => g.find.test(path.basename(f, '.exe')));
    const own = best() || exes[0];
    if (own) return own;
    // some only leave a folder among the programs
    const e = this.o.env;
    for (const d of [e.ProgramFiles, e['ProgramFiles(x86)'], e.LOCALAPPDATA && path.join(e.LOCALAPPDATA, 'Programs')]) if (d) try { for (const f of fs.readdirSync(d)) if (g.find.test(f)) look(path.join(d, f), 2); } catch { /* not there */ }
    return best() || '';
  }
  /** The program itself, for those that have to be told what to open */
  exe(id) {
    const g = LIST.find(x => x.id === id), f = g ? this.file(g) : '';
    if (!/\.lnk$/i.test(f)) return f;
    try { const t = this.o.target(f); return t && fs.existsSync(t) ? t : ''; } catch { return ''; }
  }
  list() { const s = this.start(); return LIST.map(({ find, ...g }) => ({ ...g, here: !!this.file({ ...g, find }, s), busy: this.busy.get(g.id) || '' })); }
  installed() { const s = this.start(); return LIST.filter(g => g.kind === 'games').map(g => ({ ...g, file: this.file(g, s) })).filter(g => g.file); }
  async change(id, what) {
    const g = LIST.find(x => x.id === id);
    if (!g) throw new Error('unknown');
    if (this.busy.size) return 'One at a time: another one is still being worked on.';
    this.busy.set(id, what);
    try {
      const add = what === 'install', code = await this.o.run([add ? 'install' : 'uninstall', '--id', id, '--exact', '--source', 'winget', '--silent', '--disable-interactivity', '--accept-source-agreements', ...(add ? ['--accept-package-agreements'] : [])]);
      // some uninstallers go on for a moment after they've said they're done
      for (let i = 0; !add && code === 0 && i < 40 && this.file(g); i++) await new Promise(r => setTimeout(r, 500));
      if (code === 0 || (add && this.file(g))) return '';
      return `Windows couldn't ${what} ${g.name} (code ${(code >>> 0).toString(16)}).`;
    } catch (e) { return e.code === 'ENOENT' ? 'This needs “App Installer” from the Microsoft Store.' : e.message; } finally { this.busy.delete(id); }
  }
}
function run(args) { return new Promise((ok, no) => { const c = spawn('winget', args, { stdio: 'ignore', windowsHide: true }); c.on('error', no); c.on('exit', ok); }); }
module.exports = { PcGames, LIST };
