import { S, h, pick, go, back, now, save, toast, legend, focus, current, blip } from '../core.js';
import { slide, stuck, W, H, drop, four, think } from '../games.mjs';
import { portrait, anyone } from './miis.js';

const css = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
const best = (id, n) => { S.scores ||= {}; const was = S.scores[id] || 0; if (n > was) { S.scores[id] = n; save(); } return { top: Math.max(n, was), fresh: n > was && n > 0 }; };

/** A game on a canvas. g: { id, name, keys: legend, start(), tick(dt) with seconds, draw(c, w, h), pad(b, again), up(b), aim(x, y) from 0 to 1, score() }. It calls end() when it's over. */
function stage(g) {
  const cv = h('canvas'), top = h('b'), title = h('span', g.name), over = h('div.over'); let last = 0, run = 0, done = false, ask = 0;
  over.hidden = true;
  g.end = text => { if (done) return; done = true; const n = g.score(), b = best(g.id, n); blip(b.fresh ? 'win' : 'end'); over.replaceChildren(h('h1', text || 'Over'), h('p.big', b.fresh ? `${n}. That's your best!` : `${n}. Your best is ${b.top}`), h('p', h('kbd', 'A'), 'Again', h('kbd', 'B'), 'Back')); over.hidden = false; ask = performance.now(); };
  const again = () => { done = false; over.hidden = true; g.start(); };
  const frame = t => {
    if (now() !== s || !run) { run = 0; return; }
    const dt = Math.min(.05, (t - last) / 1000 || 0); last = t;
    if (!done) g.tick(dt);
    const r = devicePixelRatio || 1, w = cv.clientWidth, hh = cv.clientHeight; if (cv.width !== Math.round(w * r) || cv.height !== Math.round(hh * r)) { cv.width = Math.round(w * r); cv.height = Math.round(hh * r); }
    const c = cv.getContext('2d'); c.setTransform(r, 0, 0, r, 0, 0); c.clearRect(0, 0, w, hh); g.draw(c, w, hh); top.textContent = g.top ? g.top() : g.score();
    requestAnimationFrame(frame);
  };
  const s = {
    el: h('div.cabinet', h('div.score', title, top), cv, over),
    legend: () => g.keys,
    show() { if (!s.on) { s.on = true; g.start(); } run = 1; last = performance.now(); requestAnimationFrame(frame); }, hide() { run = 0; },
    pad(b, again2) {
      if (b === 'b' || b === 'home') return false;
      if (done) { if (b === 'a' && !again2 && performance.now() - ask > 500) again(); return true; }
      g.pad?.(b, again2); return true;
    },
    up(b) { if (!done) g.up?.(b); }, aim(x, y) { const q = cv.getBoundingClientRect(); if (!done) g.aim?.((x - q.left) / q.width, (y - q.top) / q.height); },
  };
  return s;
}
const box = (c, x, y, w, hh, r, fill) => { c.fillStyle = fill; c.beginPath(); c.roundRect(x, y, w, hh, r); c.fill(); };

function snake() {
  const X = 24, Y = 13; let l, dir, next, food, t, n;
  const put = () => { do food = [Math.floor(Math.random() * X), Math.floor(Math.random() * Y)]; while (l.some(p => p[0] === food[0] && p[1] === food[1])); };
  const D = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
  const g = { id: 'snake', name: 'Snake', keys: [['dpad', 'Turn'], ['b', 'Back']], score: () => n,
    start() { l = [[7, 6], [6, 6], [5, 6], [4, 6]]; dir = 'right'; next = []; t = 0; n = 0; put(); },
    pad(b, again) { if (again || !D[b]) return; const d = next.at(-1) || dir; if (b !== d && D[b][0] + D[d][0] || D[b][1] + D[d][1] && b !== d) { if (next.length < 3) next.push(b); } },
    tick(dt) { t += dt; const wait = Math.max(.065, .15 - n * .0025); if (t < wait) return; t = 0; dir = next.shift() || dir; const p = [l[0][0] + D[dir][0], l[0][1] + D[dir][1]]; const eat = p[0] === food[0] && p[1] === food[1]; if (p[0] < 0 || p[1] < 0 || p[0] >= X || p[1] >= Y || l.slice(0, eat ? undefined : -1).some(q => q[0] === p[0] && q[1] === p[1])) return g.end('Ouch!'); l.unshift(p); if (eat) { n++; blip('move'); if (l.length === X * Y) return g.end('You filled it all!'); put(); } else l.pop(); },
    draw(c, w, hh) { const z = Math.min(w / X, hh / Y), ox = (w - z * X) / 2, oy = (hh - z * Y) / 2; box(c, ox, oy, z * X, z * Y, z * .4, css('--card')); box(c, ox + food[0] * z + z * .16, oy + food[1] * z + z * .16, z * .68, z * .68, z * .34, '#ff6b4a'); l.forEach((p, i) => box(c, ox + p[0] * z + 1.5, oy + p[1] * z + 1.5, z - 3, z - 3, z * (i ? .25 : .42), i ? css('--led') : css('--ink'))); } };
  return stage(g);
}
function merge() {
  let b, n; const add = () => { const e = b.map((v, i) => v ? -1 : i).filter(i => i >= 0); b[e[Math.floor(Math.random() * e.length)]] = Math.random() < .9 ? 2 : 4; };
  const COL = ['#8fa3b0', '#6f9fb8', '#4a93c4', '#2f7fd0', '#4a62d8', '#7450d2', '#a043c0', '#c63b97', '#dd4561', '#e8663a', '#eb9422', '#d9b310'];
  const g = { id: 'merge', name: 'Doubles', keys: [['dpad', 'Slide'], ['b', 'Back']], score: () => n, start() { b = Array(16).fill(0); n = 0; add(); add(); }, tick() {},
    pad(d, again) { if (again || !['up', 'down', 'left', 'right'].includes(d)) return; const r = slide(b, d); if (!r.moved) return; b = r.board; n += r.won; if (r.won) blip('move'); add(); if (stuck(b)) g.end('No more moves'); },
    draw(c, w, hh) { const z = Math.min(w, hh) / 4.2, ox = (w - z * 4) / 2, oy = (hh - z * 4) / 2; c.textAlign = 'center'; c.textBaseline = 'middle'; b.forEach((v, i) => { const x = ox + i % 4 * z, y = oy + Math.floor(i / 4) * z; box(c, x + z * .04, y + z * .04, z * .92, z * .92, z * .16, v ? COL[Math.min(11, Math.log2(v) - 1)] : css('--card')); if (v) { c.fillStyle = '#fff'; c.font = `800 ${z * (v > 999 ? .28 : v > 99 ? .34 : .42)}px Rounded, sans-serif`; c.fillText(v, x + z / 2, y + z / 2 + z * .02); } }); } };
  return stage(g);
}
function bricks() {
  let p, vx, balls, wall, n, lives, level, held, wait; const PW = .15;
  const serve = () => { wait = true; balls = [{ x: p, y: .9, vx: 0, vy: 0 }]; }, build = () => { wall = []; for (let r = 0; r < 5; r++) for (let q = 0; q < 11; q++) wall.push({ x: q / 11, y: .07 + r * .06, r, hard: level > 1 && r === 0 ? 2 : 1 }); };
  const go2 = () => { if (!wait) return; wait = false; const a = (Math.random() - .5) * .8, v = .62 + level * .06; balls[0].vx = Math.sin(a) * v; balls[0].vy = -Math.cos(a) * v; };
  const g = { id: 'bricks', name: 'Bricks', keys: [['dpad', 'Move'], ['a', 'Shoot'], ['b', 'Back']], score: () => n, top: () => `${n}   ${'●'.repeat(Math.max(0, lives))}`,
    start() { p = .5; vx = 0; n = 0; lives = 3; level = 1; held = {}; build(); serve(); }, pad(b) { if (b === 'left' || b === 'right') held[b] = true; if (b === 'a' || b === 'up') go2(); }, up(b) { held[b] = false; }, aim(x) { p = Math.max(PW / 2, Math.min(1 - PW / 2, x)); },
    tick(dt) {
      const want = (held.right ? 1 : 0) - (held.left ? 1 : 0); vx += (want * 1.15 - vx) * Math.min(1, dt * 14); p = Math.max(PW / 2, Math.min(1 - PW / 2, p + vx * dt));
      if (wait) { balls[0].x = p; balls[0].y = .9; return; }
      for (const o of balls) for (let k = 0; k < 4; k++) {
        o.x += o.vx * dt / 4; o.y += o.vy * dt / 4; if (o.x < .008 || o.x > .992) { o.vx = Math.abs(o.vx) * (o.x < .5 ? 1 : -1); } if (o.y < .012) o.vy = Math.abs(o.vy);
        if (o.vy > 0 && o.y > .925 && o.y < .955 && Math.abs(o.x - p) < PW / 2 + .008) { const v = Math.hypot(o.vx, o.vy) * 1.012, a = (o.x - p) / (PW / 2) * 1.05; o.vx = Math.sin(a) * v; o.vy = -Math.cos(a) * v; blip('move'); }
        const i = wall.findIndex(q => o.x > q.x && o.x < q.x + 1 / 11 && o.y > q.y && o.y < q.y + .06);
        if (i >= 0) { const q = wall[i], fx = Math.min(o.x - q.x, q.x + 1 / 11 - o.x), fy = Math.min(o.y - q.y, q.y + .06 - o.y); if (fx < fy) o.vx *= -1; else o.vy *= -1; if (!--q.hard) { wall.splice(i, 1); n += 5 - q.r; if (Math.random() < .06 && balls.length < 3) balls.push({ x: o.x, y: o.y, vx: -o.vx, vy: o.vy }); } blip('move'); }
      }
      balls = balls.filter(o => o.y < 1.03); if (!balls.length) { if (--lives < 0) return g.end('Out of balls'); serve(); } if (!wall.length) { level++; n += 25; build(); serve(); toast(`Level ${level}`); }
    },
    draw(c, w0, hh) { const w = Math.min(w0, hh * 1.7), ox = (w0 - w) / 2, COL = ['#e2504a', '#ea8a32', '#d9b62a', '#4fae5a', '#3d8fd6']; box(c, ox, 0, w, hh, 18, css('--card')); for (const q of wall) { c.globalAlpha = q.hard > 1 ? 1 : .92; box(c, ox + q.x * w + 2, q.y * hh + 2, w / 11 - 4, hh * .06 - 4, 6, q.hard > 1 ? css('--soft') : COL[q.r]); } c.globalAlpha = 1; box(c, ox + (p - PW / 2) * w, hh * .935, PW * w, hh * .025, hh * .0125, css('--led')); c.fillStyle = css('--ink'); for (const o of balls) { c.beginPath(); c.arc(ox + o.x * w, o.y * hh, hh * .013, 0, 7); c.fill(); } } };
  return stage(g);
}
function targets() {
  let x, y, held, l, n, t, next, pops; const ASPECT = 1.7;
  const g = { id: 'targets', name: 'Targets', keys: [['dpad', 'Aim'], ['a', 'Shoot'], ['b', 'Back']], score: () => n, top: () => `${n}   ${Math.ceil(t)} s`,
    start() { x = y = .5; held = {}; l = []; pops = []; n = 0; t = 45; next = 0; },
    pad(b, again) { if (['up', 'down', 'left', 'right'].includes(b)) held[b] = true; if (b !== 'a' || again) return; const i = l.findLastIndex(o => Math.hypot((o.x - x) * ASPECT, o.y - y) < o.r + .02); if (i < 0) { n = Math.max(0, n - 1); blip('end'); return; } const o = l.splice(i, 1)[0], pts = o.bad ? -5 : Math.round(1 + (1 - Math.hypot((o.x - x) * ASPECT, o.y - y) / o.r) * 2 + (o.r < .06 ? 2 : 0)); n = Math.max(0, n + pts); pops.push({ x: o.x, y: o.y, s: pts > 0 ? '+' + pts : String(pts), t: .7 }); blip(pts > 0 ? 'choose' : 'end'); },
    up(b) { held[b] = false; }, aim(a, b) { x = Math.max(0, Math.min(1, a)); y = Math.max(0, Math.min(1, b)); },
    tick(dt) { t -= dt; if (t <= 0) return g.end('Time!'); const v = .85 * dt; x = Math.max(0, Math.min(1, x + ((held.right ? 1 : 0) - (held.left ? 1 : 0)) * v / ASPECT)); y = Math.max(0, Math.min(1, y + ((held.down ? 1 : 0) - (held.up ? 1 : 0)) * v)); next -= dt; if (next <= 0) { next = .45 + t * .009 + Math.random() * .3; const r = .05 + Math.random() * .05; l.push({ x: .07 + Math.random() * .86, y: .1 + Math.random() * .8, r, bad: Math.random() < .17, vx: (Math.random() - .5) * .16, vy: (Math.random() - .5) * .16, t: 2.6 + Math.random() }); } for (const o of l) { o.x += o.vx * dt; o.y += o.vy * dt; o.t -= dt; } l = l.filter(o => o.t > 0); pops = pops.filter(q => (q.t -= dt) > 0); },
    draw(c, w0, hh) { const w = Math.min(w0, hh * ASPECT), ox = (w0 - w) / 2, ring = (a, b, r, f) => { c.fillStyle = f; c.beginPath(); c.arc(ox + a * w, b * hh, r * hh, 0, 7); c.fill(); }; box(c, ox, 0, w, hh, 18, css('--card')); for (const o of l) { const r = o.r * Math.min(1, o.t * 3, (3.8 - o.t) * 4); if (o.bad) { ring(o.x, o.y, r, '#3a3f45'); c.strokeStyle = '#ff6b4a'; c.lineWidth = r * hh * .22; const q = r * hh * .45; c.beginPath(); c.moveTo(ox + o.x * w - q, o.y * hh - q); c.lineTo(ox + o.x * w + q, o.y * hh + q); c.moveTo(ox + o.x * w + q, o.y * hh - q); c.lineTo(ox + o.x * w - q, o.y * hh + q); c.stroke(); } else { ring(o.x, o.y, r, '#e2504a'); ring(o.x, o.y, r * .68, '#fff'); ring(o.x, o.y, r * .36, '#e2504a'); } } c.textAlign = 'center'; c.font = `800 ${hh * .05}px Rounded, sans-serif`; for (const q of pops) { c.globalAlpha = Math.min(1, q.t * 2); c.fillStyle = css('--ink'); c.fillText(q.s, ox + q.x * w, (q.y - (.7 - q.t) * .12) * hh); } c.globalAlpha = 1; c.strokeStyle = css('--led'); c.lineWidth = hh * .007; c.beginPath(); c.arc(ox + x * w, y * hh, hh * .032, 0, 7); c.moveTo(ox + x * w - hh * .05, y * hh); c.lineTo(ox + x * w + hh * .05, y * hh); c.moveTo(ox + x * w, (y - .05) * hh); c.lineTo(ox + x * w, (y + .05) * hh); c.stroke(); } };
  return stage(g);
}
function connect(two) {
  let b, turn, col, wins = [0, 0], line, wait, fall, first = 1, full; const MINE = ['', '#e2504a', '#d9b62a'];
  const g = { id: two ? 'four2' : 'four', name: two ? 'Four in a row, two players' : 'Four in a row', keys: [['dpad', 'Column'], ['a', 'Drop'], ['b', 'Back']], score: () => wins[0], top: () => two ? `Red ${wins[0]}   Yellow ${wins[1]}` : `You ${wins[0]}   Computer ${wins[1]}`,
    start() { b = Array(W * H).fill(0); turn = first; col = 3; line = null; fall = null; full = false; wait = turn === 2 && !two ? .6 : 0; },
    put(c) { const n = drop(b, c, turn); if (!n) { blip('end'); return; } const at = n.findIndex((v, i) => v !== b[i]); b = n; fall = { at, y: -1.2, v: 0 }; blip('choose'); line = four(b); full = b.every(Boolean); if (!line && !full) { turn = 3 - turn; if (turn === 2 && !two) wait = .75; } else { if (line) { wins[turn - 1]++; if (!two && turn === 1) best('four', wins[0]); } first = 3 - first; } },
    pad(d, again) { if (line || full) { if (d === 'a' && !again) g.start(); return; } if (turn === 2 && !two) return; if (d === 'left') { col = (col + W - 1) % W; blip('move'); } if (d === 'right') { col = (col + 1) % W; blip('move'); } if ((d === 'a' || d === 'down') && !again) g.put(col); },
    aim(x) { if (turn === 1 || two) col = Math.max(0, Math.min(W - 1, Math.floor((x - g.left) / g.wide * W))); }, left: 0, wide: 1,
    tick(dt) { if (fall) { fall.v += 34 * dt; fall.y += fall.v * dt; if (fall.y >= H - 1 - Math.floor(fall.at / W)) fall = null; } if (wait > 0 && !line && !full && (wait -= dt) <= 0) g.put(think(b, 2, 4)); },
    draw(c, w, hh) { const z = Math.min(w / W, hh / (H + 1.1)), ox = (w - z * W) / 2, oy = hh - z * H; g.left = ox / w; g.wide = z * W / w; box(c, ox - z * .12, oy - z * .06, z * W + z * .24, z * H + z * .06, z * .3, '#2f62b5'); const disc = (x, y, f) => { c.fillStyle = f; c.beginPath(); c.arc(ox + (x + .5) * z, oy + (y + .5) * z, z * .4, 0, 7); c.fill(); }; for (let i = 0; i < W * H; i++) { const x = i % W, y = H - 1 - Math.floor(i / W); disc(x, y, css('--bg')); if (b[i] && fall?.at !== i) { disc(x, y, MINE[b[i]]); if (line?.includes(i)) { c.strokeStyle = '#fff'; c.lineWidth = z * .08; c.stroke(); } } } if (fall) { c.save(); c.beginPath(); c.rect(ox, 0, z * W, hh); c.clip(); disc(fall.at % W, fall.y, MINE[b[fall.at]]); c.restore(); } if (!line && !full && (two || turn === 1)) disc(col, -1.02, MINE[turn]); if (line || full) { c.fillStyle = css('--ink'); c.textAlign = 'center'; c.font = `800 ${z * .42}px Rounded, sans-serif`; c.fillText(full && !line ? 'A draw. A: again' : `${two ? turn === 1 ? 'Red wins' : 'Yellow wins' : turn === 1 ? 'You win!' : 'The computer wins'}. A: again`, w / 2, oy - z * .4); } } };
  return stage(g);
}
function pairs() {
  const grid = h('div.pairs'), top = h('b'); let open = [], tries = 0, left = 8, busy = false, mark;
  const start = async () => {
    open = []; tries = 0; left = 8; top.textContent = '0 tries'; busy = true;
    const r = await hub.ask('miis'), l = [...r.own, ...r.dolphin].sort(() => Math.random() - .5).slice(0, 8);
    for (let i = l.length; i < 8; i++) l.push({ name: 'ABCDEFGH'[i], data: { ...anyone(), favorite_color: [0, 1, 2, 4, 5, 7, 8, 11][i] } });
    const cards = l.flatMap((m, i) => [[m, i], [m, i]]).sort(() => Math.random() - .5);
    grid.replaceChildren(...cards.map(([m, i]) => { const e = pick('button.flip', () => turn(e), portrait(m, false)); e.pair = i; return e; })); busy = false;
    if (now() === s) focus(grid.firstChild, true);
  };
  const turn = e => {
    if (busy || e.classList.contains('open')) return;
    e.classList.add('open'); open.push(e); if (open.length < 2) return;
    tries++; top.textContent = `${tries} ${tries === 1 ? 'try' : 'tries'}`; const [a, b] = open; open = [];
    if (a.pair === b.pair) { blip('win'); if (!--left) { const was = S.scores?.pairs, good = !was || tries < was; if (good) { (S.scores ||= {}).pairs = tries; save(); } toast(good ? `Done in ${tries} tries, your best!` : `Done in ${tries} tries. Your best is ${was}`); clearTimeout(mark); mark = setTimeout(() => { if (now() === s) start(); }, 3500); } return; }
    busy = true; setTimeout(() => { a.classList.remove('open'); b.classList.remove('open'); busy = false; }, 900);
  };
  const s = { el: h('div.cabinet', h('div.score', h('span', 'Mii pairs'), top), grid), legend: () => [['a', 'Turn'], ['b', 'Back']], show() { if (!s.on) { s.on = true; start(); } }, hide() { clearTimeout(mark); } };
  return s;
}
const ALL = [['snake', 'Snake', 'Eat, grow, and mind your tail', snake], ['bricks', 'Bricks', 'Knock down the wall. Works with tilt', bricks], ['targets', 'Targets', 'Shoot as many as you can. Made for tilt', targets], ['merge', 'Doubles', 'Slide equal numbers together', merge], ['four', 'Four in a row', 'Against the computer', () => connect(false)], ['four2', 'Four in a row for two', 'Take turns with one remote, or use two', () => connect(true)], ['pairs', 'Mii pairs', 'Find the faces that match, with your own Miis', pairs]];
export const cabinets = ALL.map(([, name, , make]) => ({ name, kind: 'Arcade', open: () => go(make()) }));
export default { id: 'arcade', name: 'Arcade', open: () => go({
  el: h('div.scroll', h('h1', 'Arcade'), h('div.shelf.games3', ALL.map(([id, name, about, make]) => { const n = h('small'), e = pick(`button.tile.game-${id}`, () => go(make()), h('b', name), h('small', about), n); e.n = n; e.key = id; return e; }))),
  legend: () => [['a', 'Play'], ['b', 'Back']],
  show() { for (const e of this.el.querySelectorAll('.tile')) { const v = S.scores?.[e.key]; e.n.textContent = v && e.key !== 'four2' ? e.key === 'four' ? `Most wins in one go: ${v}` : e.key === 'pairs' ? `Best: ${v} tries` : `Best: ${v}` : ''; } },
}) };
