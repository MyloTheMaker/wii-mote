'use strict';
/**
 * Pairs Wii Remotes on Windows. The "PIN" one wants can't be typed: it's the six bytes of this computer's own Bluetooth
 * address. A program can hand Windows those bytes, and that's what this does.
 * Runs as a process of its own (searching blocks for seconds): { seconds } or { forget: true } in, { say } and { done } out.
 */
const path = require('node:path');

function windows() {
  const koffi = require('koffi');
  const k = koffi.load('kernel32.dll'), b = koffi.load(path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'bthprops.cpl'));
  const f = (lib, name, ret, ...args) => lib.func('__stdcall', name, ret, args);
  // Handles go in and out as plain 64-bit numbers.
  return {
    closeHandle: f(k, 'CloseHandle', 'int', 'int64'),
    firstRadio: f(b, 'BluetoothFindFirstRadio', 'int64', 'void *', 'void *'),
    nextRadio: f(b, 'BluetoothFindNextRadio', 'int', 'int64', 'void *'),
    radioClose: f(b, 'BluetoothFindRadioClose', 'int', 'int64'),
    radioInfo: f(b, 'BluetoothGetRadioInfo', 'uint32', 'int64', 'void *'),
    firstDevice: f(b, 'BluetoothFindFirstDevice', 'int64', 'void *', 'void *'),
    nextDevice: f(b, 'BluetoothFindNextDevice', 'int', 'int64', 'void *'),
    deviceClose: f(b, 'BluetoothFindDeviceClose', 'int', 'int64'),
    authenticate: f(b, 'BluetoothAuthenticateDevice', 'uint32', 'int64', 'int64', 'void *', 'void *', 'uint32'),
    services: f(b, 'BluetoothEnumerateInstalledServices', 'uint32', 'int64', 'void *', 'void *', 'void *'),
    setService: f(b, 'BluetoothSetServiceState', 'uint32', 'int64', 'void *', 'void *', 'uint32'),
    remove: f(b, 'BluetoothRemoveDevice', 'uint32', 'void *'),
    deviceInfo: f(b, 'BluetoothGetDeviceInfo', 'uint32', 'int64', 'void *'),
  };
}
const sleep = ms => new Promise(r => setTimeout(r, ms));
const HID = Buffer.from('241100000000001080000080 5F9B34FB'.replace(' ', ''), 'hex');

// BLUETOOTH_DEVICE_INFO
const INFO = 560;
const dev = {
  address: i => i.subarray(8, 16), who: i => i.readBigUInt64LE(8), kind: i => i.readUInt32LE(16),
  connected: i => i.readInt32LE(20) !== 0, remembered: i => i.readInt32LE(24) !== 0, paired: i => i.readInt32LE(28) !== 0,
  name: i => i.toString('utf16le', 64, INFO).split('\0')[0],
};
const isRemote = i => dev.name(i).startsWith('Nintendo RVL-') || (!dev.name(i) && [0x002504, 0x000508].includes(dev.kind(i)));

function radios(w) {
  const l = [], p = Buffer.alloc(4), r = Buffer.alloc(8);
  p.writeUInt32LE(4);
  const find = w.firstRadio(p, r);
  if (!Number(find)) return l;
  do l.push(r.readBigInt64LE()); while (w.nextRadio(find, r));
  w.radioClose(find);
  return l;
}
/** Everything near or remembered. seconds > 0 also looks for new ones, that long. */
function devices(w, radio, seconds) {
  const p = Buffer.alloc(40), i = Buffer.alloc(INFO), l = [];
  p.writeUInt32LE(40);
  for (let a = 4; a <= 16; a += 4) p.writeInt32LE(1, a);
  p.writeInt32LE(seconds > 0 ? 1 : 0, 20);
  p.writeUInt8(Math.min(48, Math.ceil(seconds / 1.28)), 24);
  p.writeBigInt64LE(radio, 32);
  i.writeUInt32LE(INFO);
  const find = w.firstDevice(p, i);
  if (!Number(find)) return l;
  do { l.push(Buffer.from(i)); i.fill(0); i.writeUInt32LE(INFO); } while (w.nextDevice(find, i));
  w.deviceClose(find);
  return l;
}
/** Does Windows use it as a controller already? */
function ready(w, radio, i) {
  const n = Buffer.alloc(4), all = Buffer.alloc(32 * 16);
  n.writeUInt32LE(32);
  if (w.services(radio, i, n, all) !== 0) return false;
  for (let a = 0; a < Math.min(32, n.readUInt32LE()); a++) if (all.subarray(a * 16, a * 16 + 16).equals(HID)) return true;
  return false;
}
/** "Error 87" can mean that it's on already, or that it has to be switched off first. */
async function enable(w, radio, i) {
  let e = 0;
  for (let go = 0; go < 3; go++) {
    e = w.setService(radio, i, HID, 1);
    if (e === 0 || (dev.paired(i) && ready(w, radio, i))) return 0;
    await sleep(250);
    if (go > 0) w.setService(radio, i, HID, 0);
    w.deviceInfo(radio, i);
  }
  return e;
}
function authenticate(w, radio, i, mine) {
  const key = Buffer.alloc(14);
  for (let a = 0; a < 6; a++) key.writeUInt16LE(mine[a], a * 2); // already back to front, the way the remote wants it
  const e = w.authenticate(0n, radio, i, key, 6);
  if (e === 0) w.services(radio, i, Buffer.alloc(4), null); // asking what it can do makes the remote remember this computer
  return e;
}
const NONE = "Bluetooth is off, or this PC doesn't have it. Turn it on in Windows settings and try again.";

async function pair(w, seconds, say) {
  const rs = radios(w), tried = new Map();
  if (!rs.length) { say(NONE); return 0; }
  try {
    // half-made pairings from trying it with the PIN window stand in the way
    for (const r of rs) for (const i of devices(w, r, 0)) if (isRemote(i) && dev.remembered(i) && !dev.connected(i) && !dev.paired(i)) w.remove(dev.address(i));
    const end = Date.now() + seconds * 1000;
    while (Date.now() < end) for (const r of rs) {
      const info = Buffer.alloc(520);
      info.writeUInt32LE(520);
      if (w.radioInfo(r, info) !== 0) continue;
      const mine = info.subarray(8, 14), found = devices(w, r, 3);
      await sleep(0);
      for (const i of found) {
        if (!isRemote(i)) continue;
        const who = dev.who(i), again = () => { const n = (tried.get(who) || 0) + 1; tried.set(who, n); return n; };
        if (dev.connected(i) && dev.paired(i) && ready(w, r, i)) { if (tried.has(who)) return 1; continue; } // it's there and working
        if (!dev.connected(i) && dev.paired(i)) { // known from before, but silent: maybe just another one that's off
          if (again() >= 3) { w.remove(dev.address(i)); say('Cleared an old pairing. Press SYNC once more.'); }
          continue;
        }
        say('Found it. Pairing…');
        const no = dev.paired(i) ? 0 : authenticate(w, r, i, mine);
        w.deviceInfo(r, i);
        const e = await enable(w, r, i);
        if (e === 0) return 1;
        if (again() % 2 === 0) w.remove(dev.address(i));
        say(`Windows refused it (error ${no ? no + ', ' : ''}${e}). Press SYNC once more, I'm still trying.`);
      }
    }
    return 0;
  } finally { rs.forEach(r => w.closeHandle(r)); }
}
function forget(w) {
  let n = 0;
  for (const r of radios(w)) { for (const i of devices(w, r, 0)) if (isRemote(i) && dev.remembered(i) && w.remove(dev.address(i)) === 0) n++; w.closeHandle(r); }
  return n;
}

if (process.parentPort) process.parentPort.once('message', async ({ data }) => {
  const send = m => process.parentPort.postMessage(m);
  try {
    if (process.platform !== 'win32') throw new Error('Pairing from here only works on Windows.');
    const w = windows();
    send({ done: true, count: data.forget ? forget(w) : await pair(w, data.seconds, say => send({ say })) });
  } catch (e) { send({ done: true, count: 0, error: e.message }); }
});
module.exports = { windows, radios, devices };
