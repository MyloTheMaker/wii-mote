import { $, h, now, blip, stir } from './core.js';
/** The last hour of the year, and the first seconds of the next one */
const eve = h('span', { id: 'eve' }), box = h('div', { id: 'party', hidden: true }); $('#sky').before(eve); document.body.append(box);
export function left(t) { const next = new Date(new Date(t).getFullYear() + 1, 0, 1); return { s: Math.ceil((next - t) / 1000), year: next.getFullYear() }; }
let on = 0, last = 0;
export function celebrate(year, len = 22e3) {
  const c = h('canvas'), x = c.getContext('2d'), bits = [], mine = ++on, t0 = performance.now(); let next = 0, was = t0;
  box.replaceChildren(c, h('b', 'Happy New Year!'), h('span', String(year))); box.className = 'bang'; box.hidden = false; blip('win'); stir();
  const draw = t => {
    if (mine !== on) return; const dt = Math.min(.05, (t - was) / 1000); was = t;
    if (c.width !== innerWidth || c.height !== innerHeight) { c.width = innerWidth; c.height = innerHeight; }
    if (t > next && t - t0 < len - 3000) { next = t + 250 + Math.random() * 500; const a = c.width * (.1 + Math.random() * .8), b = c.height * (.12 + Math.random() * .5), hue = Math.random() * 360; for (let i = 0; i < 70; i++) { const w = Math.random() * 7, v = c.height * (.1 + Math.random() * .3); bits.push({ x: a, y: b, u: Math.cos(w) * v, v: Math.sin(w) * v, hue: hue + Math.random() * 40, l: 1 }); } }
    x.clearRect(0, 0, c.width, c.height);
    for (const p of bits) { p.l -= dt * .55; p.v += c.height * .22 * dt; p.u *= .985; p.v *= .985; p.x += p.u * dt; p.y += p.v * dt; if (p.l > 0) { x.fillStyle = `hsl(${p.hue} 95% 65% / ${p.l})`; x.beginPath(); x.arc(p.x, p.y, 1 + c.height * .005 * p.l, 0, 7); x.fill(); } }
    for (let i = bits.length; i--;) if (bits[i].l <= 0) bits.splice(i, 1);
    if (t - t0 < len) requestAnimationFrame(draw); else { box.hidden = true; box.replaceChildren(); }
  }; requestAnimationFrame(draw);
}
export function tick(t = Date.now()) {
  const d = new Date(t), { s, year } = left(t);
  eve.textContent = s <= 3600 ? `${Math.ceil(s / 60)} min to ${year}` : '';
  if (s <= 10 || (s <= 60 && !now()?.bare)) { stir(); box.className = s <= 10 ? 'ten' : 'soon'; box.hidden = false; box.replaceChildren(h('b', String(s))); if (s <= 10) blip('choose'); last = year; }
  else if (last && d.getFullYear() === last) { last = 0; celebrate(d.getFullYear()); }
}
const run = () => { tick(); setTimeout(run, 1000 - Date.now() % 1000 + 5); }; run();
