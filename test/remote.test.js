const test = require('node:test'), assert = require('node:assert');
const { Remote } = require('../src/remote/protocol');

/** Answers the way a real remote does, with or without a MotionPlus inside. */
function rig(plus) {
  let t = 0; const sent = [], log = [];
  const r = new Remote({ write: b => { sent.push(b); } }, 0, () => t);
  r.on('down', b => log.push('+' + b)); r.on('up', b => log.push('-' + b));
  const rep = (...b) => r.take(Uint8Array.from([...b, ...Array(22 - b.length).fill(0)]));
  let awake = false, mode = 0x30;
  const step = ms => {
    t += ms; r.tick();
    while (sent.length) {
      const s = sent.shift();
      if (s[0] === 0x15) rep(0x20, 0, 0, awake ? 2 : 0, 0, 0, 160);
      if (s[0] === 0x12) mode = s[2];
      if (s[0] === 0x17 && s[2] === 0xA6) plus && !awake ? rep(0x21, 0, 0, 0, 0, 0xFE, 0) : rep(0x21, 0, 0, 7, 0, 0xFE);
      if (s[0] === 0x16 && s[2] === 0xA6 && s[4] === 0xFE && plus) { awake = true; rep(0x20, 0, 0, 2, 0, 0, 160); }
      if (s[0] === 0x16 && s[2] === 0xA4 && s[4] === 0xF0 && awake) { awake = false; rep(0x20, 0, 0, 0, 0, 0, 160); }
      if (s[0] === 0x17 && s[2] === 0xA4 && s[4] === 0xFA) rep(0x21, 0, 0, 0x50, 0, 0xFA, 0, 0, 0xA4, 0x20, 4, 5);
    }
  };
  return { r, log, rep, step, mode: () => mode };
}
test('says what is pressed, once', () => {
  const { r, log, rep, step } = rig(false);
  r.start(); step(10);
  assert.equal(r.battery, 80);
  rep(0x30, 8, 0); rep(0x30, 8, 0); rep(0x30, 0, 8); rep(0x30, 0, 0); rep(0x30, 0, 0x80);
  assert.deepEqual(log, ['+up', '-up', '+a', '-a', '+home']);
  r.close();
  assert.equal(log.at(-1), '-home');
});
test('motion is off until asked for', () => {
  const { r, step, mode } = rig(false);
  r.start(); step(10); step(10);
  assert.equal(mode(), 0x30);
  r.aim(true); step(10);
  assert.equal(mode(), 0x31);
  r.aim(false); step(10);
  assert.equal(mode(), 0x30);
});
test('tilt: flat is zero, right and up are positive', () => {
  const { r, rep, step } = rig(false);
  r.start(); step(10); r.aim(true); step(10);
  const lie = (x, y, z) => { for (let i = 0; i < 60; i++) { rep(0x31, 0, 0, 128 + x * 26, 128 + y * 26, 128 + z * 26); step(10); } return r.motion().tilt; };
  let [x, y] = lie(0, 0, 1);
  assert.ok(Math.abs(x) < 1 && Math.abs(y) < 1);
  [x, y] = lie(.5, 0, .87); assert.ok(x > 27 && x < 33, x);
  [x, y] = lie(0, -.5, .87); assert.ok(y > 27 && y < 33, y);
});
test('wakes a MotionPlus, counts degrees, and puts it back to sleep', () => {
  const { r, rep, step, mode } = rig(true);
  r.start(); step(10); r.aim(true);
  for (let i = 0; i < 12; i++) step(60);
  assert.equal(r.gyro, true); assert.equal(mode(), 0x35);
  const send = v => rep(0x35, 0, 0, 128, 128, 154, v[0] & 255, v[1] & 255, v[2] & 255, (v[0] >> 6 & 0xFC) | 3, (v[1] >> 6 & 0xFC) | 2, (v[2] >> 6 & 0xFC) | 2);
  for (let i = 0; i < 60; i++) { step(10); send([8200, 8190, 8180]); }
  r.motion();
  for (let i = 0; i < 100; i++) { step(10); send([8200 + 725, 8190, 8180]); } // 45 degrees a second, for one second
  const { turn } = r.motion();
  assert.ok(turn[0] > 40 && turn[0] < 50, turn[0]); assert.ok(Math.abs(turn[1]) < 2);
  r.aim(false); for (let i = 0; i < 12; i++) step(60);
  assert.equal(r.gyro, false); assert.equal(mode(), 0x30);
});
test('an older remote falls back to tilt', () => {
  const { r, step } = rig(false);
  r.start(); step(10); r.aim(true);
  for (let i = 0; i < 12; i++) step(60);
  assert.equal(r.plus, 'none');
});
test('a remote that never answers is let go', () => {
  let t = 0, why;
  const r = new Remote({ write() {} }, 0, () => t);
  r.on('gone', w => { why = w; }); r.start();
  for (let i = 0; i < 400; i++) { t += 50; r.tick(); }
  assert.match(why, /answer/);
});
test('only listens while a game has it', () => {
  const sent = [], log = [], r = new Remote({ write: b => sent.push(b) }, 0, () => 0);
  r.on('down', b => log.push(b)); r.hush(true); r.start(); r.tick();
  r.take(Uint8Array.from([0x37, 0, 0x80, ...Array(19).fill(0)])); r.take(Uint8Array.from([0x3D, 255, 255, ...Array(19).fill(255)]));
  assert.deepEqual(log, ['home']); assert.equal(sent.length, 0); assert.equal(r.alive, true);
  r.hush(false); assert.equal(sent[0][0], 0x15);
});
test('a Nunchuk and a Classic Controller join in', () => {
  const { extra } = require('../src/remote/protocol');
  assert.deepEqual(extra('nunchuk', [128, 128, 0, 0, 0, 3], 0), []); assert.deepEqual(extra('nunchuk', [30, 128, 0, 0, 0, 2], 0), ['left', 'a']); assert.deepEqual(extra('nunchuk', [128, 230, 0, 0, 0, 1], 0), ['up', 'b']);
  assert.deepEqual(extra('classic', [0xA0, 0x20, 0x10, 0, 0xFF, 0xEF], 0), ['a']); assert.equal(extra('nunchuk', Array(6).fill(255), 0), null);
  let t = 0; const sent = [], log = [], r = new Remote({ write: b => sent.push([...b]) }, 0, () => t); r.on('down', b => log.push(b)); r.start();
  r.take(Uint8Array.from([0x20, 0, 0, 2, 0, 0, 160, ...Array(15).fill(0)]));
  for (let i = 0; i < 6 && !r.ext; i++) { t += 70; r.tick(); if (sent.at(-1)[0] === 0x17) r.take(Uint8Array.from([0x21, 0, 0, 0x50, 0, 0xFA, 0, 0, 0xA4, 0x20, 0, 0, ...Array(10).fill(0)])); }
  assert.equal(r.ext, 'nunchuk'); assert.equal(r.kind(), 0x32); r.take(Uint8Array.from([0x32, 0, 0, 230, 128, 0, 0, 0, 3, 0, 0, 0])); assert.deepEqual(log, ['right']);
});
