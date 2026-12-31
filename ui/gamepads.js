/**
 * Xbox, PlayStation, Switch and other controllers. The browser brings them into one order; this turns that into the
 * hub's own buttons. report(b, down) gets every change, changed() is called when one comes or goes.
 */
const MAP = { 0: 'a', 1: 'b', 2: '2', 4: 'minus', 5: 'plus', 6: 'minus', 7: 'plus', 12: 'up', 13: 'down', 14: 'left', 15: 'right' };
export const nameOf = id => /054c/i.test(id) ? /0ce6|0df2/i.test(id) ? 'PlayStation 5 controller' : /05c4|09cc/i.test(id) ? 'PlayStation 4 controller' : 'PlayStation controller' : /057e/i.test(id) ? /2009/i.test(id) ? 'Switch Pro Controller' : /200[67e]/i.test(id) ? 'Joy-Con' : 'Nintendo controller' : /xinput|045e|xbox/i.test(id) ? 'Xbox controller' : /28de/i.test(id) ? 'Steam controller' : id.replace(/\s*\(.*$/, '').trim() || 'Controller';
/** What's pressed on one, as the hub's buttons. Nintendo's A sits where the others have B. */
export function read(p, swap) {
  const s = new Set(), on = i => p.buttons[i]?.pressed, nin = /057e/i.test(p.id) !== swap;
  if (p.mapping === 'standard') {
    for (const [i, b] of Object.entries(MAP)) if (on(i)) s.add(nin && b === 'a' ? 'b' : nin && b === 'b' ? 'a' : b);
    if (on(16) || (on(8) && on(9))) s.add('home'); else if (on(9)) s.add('start');
  } else { if (on(0)) s.add(swap ? 'b' : 'a'); if (on(1)) s.add(swap ? 'a' : 'b'); if (on(2)) s.add('2'); if (on(9)) s.add('start'); if (on(8) && on(9)) { s.delete('start'); s.add('home'); } }
  const [x = 0, y = 0] = p.axes;
  if (Math.max(Math.abs(x), Math.abs(y)) > .55) s.add(Math.abs(x) > Math.abs(y) ? (x > 0 ? 'right' : 'left') : y > 0 ? 'down' : 'up');
  return s;
}
export function watch(report, changed, swap = () => false) {
  const held = new Map(); let timer;
  const all = () => [...navigator.getGamepads()].filter(p => p?.connected);
  const look = () => {
    const l = all();
    for (const [i, was] of held) if (!l.some(p => p.index === i)) { for (const b of was) report(b, false); held.delete(i); }
    for (const p of l) { const n = read(p, swap()), was = held.get(p.index) || new Set(); for (const b of was) if (!n.has(b)) report(b, false); for (const b of n) if (!was.has(b)) report(b, true); held.set(p.index, n); }
    if (!l.length) { clearInterval(timer); timer = null; }
  };
  const seen = () => { if (all().length && !timer) timer = setInterval(look, 16); changed(all().map(p => ({ name: nameOf(p.id) }))); };
  addEventListener('gamepadconnected', seen); addEventListener('gamepaddisconnected', seen); seen();
}
