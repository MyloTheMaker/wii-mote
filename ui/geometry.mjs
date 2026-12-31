/** Which of these boxes is next in that direction? Boxes: { left, right, top, bottom }. Gives back an index, or -1. */
export function next(from, boxes, dir) {
  const side = dir === 'left' || dir === 'right', back = dir === 'left' || dir === 'up';
  const a = side ? ['left', 'right', 'top', 'bottom'] : ['top', 'bottom', 'left', 'right'];
  const mid = (b, p, q) => (b[p] + b[q]) / 2;
  let best = -1, least = Infinity;
  boxes.forEach((b, i) => {
    const gap = back ? from[a[0]] - b[a[1]] : b[a[0]] - from[a[1]];
    const ahead = back ? mid(from, a[0], a[1]) - mid(b, a[0], a[1]) : mid(b, a[0], a[1]) - mid(from, a[0], a[1]);
    if (ahead <= 1 || gap < -Math.min(from[a[1]] - from[a[0]], b[a[1]] - b[a[0]]) / 2) return;
    const apart = Math.max(0, b[a[2]] - from[a[3]], from[a[2]] - b[a[3]]);
    if (side && apart > 0) return; // left and right stay in their row
    const score = Math.max(0, gap) * 3 + apart * 2 + Math.abs(b[a[2]] - from[a[2]]) * .5;
    if (score < least) { least = score; best = i; }
  });
  return best;
}

/** Where the pointer goes when the remote moves. w, h: the screen. */
export class Aim {
  constructor() { this.reset(); }
  reset() { this.x = this.y = .5; this.centre = null; }
  /** m: { gyro, turn: [right, up], tilt: [right, up] | null } in degrees */
  move(m, w, h, speed = 1, flip = false) {
    const up = flip ? -1 : 1;
    if (m.gyro) {
      this.centre = null;
      this.x += m.turn[0] * speed / 38;
      this.y -= up * m.turn[1] * speed / 38 * w / h;
    } else if (m.tilt) {
      this.centre ||= [m.tilt[0] - (this.x - .5) * 50 / speed, m.tilt[1] + up * (this.y - .5) * 34 / speed];
      this.x += (.5 + (m.tilt[0] - this.centre[0]) * speed / 50 - this.x) * .25;
      this.y += (.5 - up * (m.tilt[1] - this.centre[1]) * speed / 34 - this.y) * .25;
    }
    this.x = Math.max(0, Math.min(1, this.x)); this.y = Math.max(0, Math.min(1, this.y));
    return [this.x * w, this.y * h];
  }
}

/** Turns leaning into steps: one when it passes 18 degrees, then faster the further it leans, until it's back under 11. */
export class Steps {
  constructor() { this.reset(); }
  reset() { this.centre = null; this.dir = ''; this.at = 0; }
  move(tilt, now, speed = 1, flip = false) {
    if (!tilt) return '';
    this.centre ||= [...tilt];
    const x = (tilt[0] - this.centre[0]) * speed, y = (tilt[1] - this.centre[1]) * speed * (flip ? -1 : 1);
    const far = Math.max(Math.abs(x), Math.abs(y));
    if (far < 11) { this.dir = ''; return ''; }
    if (far < 18 && !this.dir) return '';
    const dir = Math.abs(x) > Math.abs(y) ? (x > 0 ? 'right' : 'left') : (y > 0 ? 'up' : 'down');
    const wait = dir !== this.dir ? 0 : Math.max(130, 620 - (far - 11) * 16);
    if (now - this.at < wait) return '';
    this.dir = dir; this.at = now;
    return dir;
  }
}
