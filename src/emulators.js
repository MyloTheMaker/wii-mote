'use strict';
const fs = require('node:fs'), path = require('node:path');
// Mesen's first settings: the same keys as mGBA's, by Mesen's own numbers for them. X is A, Z is B; on a Super Nintendo A is Y and S is X.
const PAD = { Up: 24, Down: 26, Left: 23, Right: 25, A: 67, B: 69, Start: 6, Select: 2 };
const MESEN = { Nes: { Port1: { Type: 'NesController', Mapping1: PAD } }, Snes: { Port1: { Type: 'SnesController', Mapping1: { ...PAD, Y: 44, X: 62 } } } };
/** Which emulator plays what. id: its name in winget. run: how it's told to start a game full screen. */
const EMULATORS = {
  mgba: { id: 'JeffreyPfau.mGBA', name: 'mGBA', plays: 'Game Boy, Game Boy Color and Game Boy Advance', files: ['.gb', '.gbc', '.gba'], run: f => ['-f', f] },
  mesen: { id: 'SourMesen.Mesen2', name: 'Mesen', plays: 'NES and Super Nintendo', files: ['.nes', '.fds', '.unf', '.sfc', '.smc'], run: f => ['--fullscreen', f], ready: dir => { const f = path.join(dir, 'settings.json'); if (!fs.existsSync(f)) try { fs.writeFileSync(f, JSON.stringify(MESEN)); } catch { /* then it asks once */ } } },
  ares: { id: 'ares-emulator.ares', name: 'ares', plays: 'Nintendo 64, Mega Drive, Master System and more', files: ['.n64', '.z64', '.v64', '.md', '.gen', '.sms', '.gg', '.pce', '.ngp', '.ngc', '.ws', '.wsc'], run: f => ['--fullscreen', f] },
  melonds: { id: 'melonDS.melonDS', name: 'melonDS', plays: 'Nintendo DS', files: ['.nds', '.dsi'], run: f => ['-f', f] },
  ppsspp: { id: 'PPSSPPTeam.PPSSPP', name: 'PPSSPP', plays: 'PSP', files: ['.cso', '.pbp'], run: f => ['--fullscreen', f] },
  duckstation: { id: 'Stenzek.DuckStation', name: 'DuckStation', plays: 'PlayStation', files: ['.cue', '.chd', '.m3u'], run: f => ['-batch', '-fullscreen', f] },
  pcsx2: { id: 'PCSX2Team.PCSX2', name: 'PCSX2', plays: 'PlayStation 2', files: [], run: f => ['-batch', '-fullscreen', f] },
  cemu: { id: 'Cemu.Cemu', name: 'Cemu', plays: 'Wii U', files: ['.wua', '.wud', '.wux', '.rpx'], run: f => ['-f', '-g', f] },
};
const SYSTEM = { '.gb': 'Game Boy', '.gbc': 'Game Boy Color', '.gba': 'Game Boy Advance', '.nes': 'NES', '.fds': 'NES', '.unf': 'NES', '.sfc': 'Super Nintendo', '.smc': 'Super Nintendo', '.n64': 'Nintendo 64', '.z64': 'Nintendo 64', '.v64': 'Nintendo 64', '.md': 'Mega Drive', '.gen': 'Mega Drive', '.sms': 'Master System', '.gg': 'Game Gear', '.pce': 'PC Engine', '.nds': 'Nintendo DS', '.dsi': 'Nintendo DS', '.cso': 'PSP', '.pbp': 'PSP', '.cue': 'PlayStation', '.chd': 'PlayStation', '.m3u': 'PlayStation', '.wua': 'Wii U', '.wud': 'Wii U', '.wux': 'Wii U', '.rpx': 'Wii U' };
const FOR = Object.fromEntries(Object.entries(EMULATORS).flatMap(([k, e]) => e.files.map(x => [x, k])));
const which = file => FOR[path.extname(file).toLowerCase()] || '';

/**
 * The Wii Remote held sideways, as keys: the D-pad is at the left hand, 1 and 2 are at the right.
 * These are mGBA's own keys: arrows, X and Z, A and S, Enter, Backspace.
 */
const SIDEWAYS = { up: 0x25, down: 0x27, left: 0x28, right: 0x26, 2: 0x58, 1: 0x5A, a: 0x41, b: 0x53, plus: 0x0D, minus: 0x08 };
module.exports = { EMULATORS, SYSTEM, which, SIDEWAYS, FILES: Object.keys(FOR) };
