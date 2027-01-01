import { S, h, pick, go, back, save, toast, now, legend, blip } from './core.js';
/** A code made of buttons. It keeps small hands out of what somebody locked; it isn't a safe. */
const SIGN = { up: '▲', down: '▼', left: '◀', right: '▶', plus: '+', minus: '−', 2: '2' };
let open = false, wrong = 0, waitTill = 0;
/** Back on the home page everything is locked again. */
export const relock = () => { open = false; };
const hash = async (code, salt) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(salt + code.join())))].map(b => b.toString(16).padStart(2, '0')).join('');
function code(title, said, done) {
  let l = []; const dots = h('div.code-dots'), p = h('p.big', said), draw = () => dots.replaceChildren(...(l.length ? l.map(() => h('i')) : [h('span.quiet', 'Press the buttons')]));
  const s = { el: h('div.panel.scroll.locked', h('h1', title), p, dots, h('p.quiet', 'The arrows, +, − and 2 count. A when you’re done, B to take one back.')), secret: true, legend: () => [['a', 'Done'], ['b', l.length ? 'Take back' : 'Cancel']],
    pad(b, again) { if (again) return true; if (b === 'b') { if (!l.length) return false; l.pop(); } else if (b === 'a') { if (l.length) { const c = l; l = []; done(c, t => { p.textContent = t; }); } } else if (b in SIGN) { if (l.length < 12) l.push(b); blip('move'); } else return b !== 'home'; draw(); legend(); return true; } };
  draw(); return s;
}
/** Runs f, after the code when one of these is locked */
export function guard(keys, f) {
  const k = S.settings.lock; if (!k || open || !keys.some(x => x === 'settings' || S.settings.locked.includes(x))) return f();
  const s = code('Locked', 'Press the code to go on.', async (c, say) => {
    if (Date.now() < waitTill) return say(`Too many tries. Wait ${Math.ceil((waitTill - Date.now()) / 1000)} seconds.`);
    if (await hash(c, k.salt) !== k.hash) { blip('end'); if (++wrong % 5 === 0) waitTill = Date.now() + 30e3; return say('That’s not it.'); }
    wrong = 0; if (now() !== s) return; back(); open = true; f();
  });
  go(s);
}
export default function locks() {
  const o = S.settings, rows = h('div.rows'), note = h('p.quiet');
  const choose = () => go(code('A new code', 'Four buttons or more.', (a, say) => { if (a.length < 4) return say('That’s too short. Four buttons or more.'); back(); const two = code('Once more', 'The same buttons again.', async (b, say2) => { if (a.join() !== b.join()) { back(); return toast('They weren’t the same. Try again'); } const salt = crypto.randomUUID(); o.lock = { salt, hash: await hash(a, salt) }; open = true; save(); back(); toast('The lock is on'); }); go(two); }));
  const s = { el: h('div.panel.scroll', h('h1', 'Lock'), h('p.big', 'A code of buttons for what not everybody here should open.'), rows, note), show() {
    rows.replaceChildren(pick('button.row', choose, h('span', o.lock ? 'Change the code' : 'Make a code')), o.lock ? pick('button.row', () => { o.lock = null; save(); toast('The lock is off'); s.show(); legend(); }, h('span', 'Take the lock off')) : '');
    note.textContent = o.lock ? `Settings, Link apps and the options of tiles ask for it now. To lock a tile, press B on it. Locked: ${o.locked.length || 'none yet'}.` : ''; s.focus = rows.firstChild;
  } };
  s.show(); return s;
}
