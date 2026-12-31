// Springs you can grab, redirect or throw at any moment. They always continue from the live value and velocity.
export const still = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

const running = new Set();
let last = 0;
function frame(now) {
  const dt = Math.max(0, Math.min(.2, (now - last) / 1000)); last = Math.max(last, now); // a frame can be stamped before the spring began
  for (const s of [...running]) s.step(dt);
  if (running.size) requestAnimationFrame(frame);
}

export const buzz = ms => { if (navigator.userActivation?.hasBeenActive) navigator.vibrate?.(ms); };

export class Spring {
  constructor(draw, x = 0, eps = .3) { Object.assign(this, { draw, x, eps, v: 0, target: x, rest: null }); }
  get moving() { return running.has(this); }
  set(x) { running.delete(this); this.x = this.target = x; this.v = 0; this.rest = null; this.draw(x); }
  // damping 1 settles without overshoot; below 1 only after a throw. response is seconds.
  to(target, { velocity = this.v, response = .36, damping = 1, rest = null } = {}) {
    if (still()) { this.set(target); rest?.(); return; }
    Object.assign(this, { target, v: velocity, rest, k: (2 * Math.PI / response) ** 2, c: 4 * Math.PI * damping / response });
    if (!running.size) { last = performance.now(); requestAnimationFrame(frame); }
    running.add(this);
  }
  step(dt) {
    for (let n = Math.ceil(dt * 240), h = dt / n; n-- > 0;) { this.v += (this.k * (this.target - this.x) - this.c * this.v) * h; this.x += this.v * h; }
    if (Math.abs(this.target - this.x) < this.eps && Math.abs(this.v) < this.eps * 20) {
      running.delete(this); this.x = this.target; this.v = 0; this.draw(this.x);
      const f = this.rest; this.rest = null; f?.();
    } else this.draw(this.x);
  }
}

// Where a flick would coast to.
export const project = (v, rate = .998) => v / 1000 * rate / (1 - rate);
// Past an edge, follow less and less.
export const rubber = (over, size, k = .55) => over * size * k / (size + k * Math.abs(over));
export const nearest = (x, points) => points.reduce((a, b) => Math.abs(b - x) < Math.abs(a - x) ? b : a);

export function tracker() {
  let p = [];
  return {
    add(x, y, t) { p.push([x, y, t]); while (p.length > 2 && t - p[0][2] > 90) p.shift(); },
    velocity(now) { // px/s; zero if the pointer paused before letting go
      const a = p[0], b = p.at(-1); if (!a || b[2] - a[2] < 8 || now - b[2] > 80) return [0, 0];
      const s = 1000 / (b[2] - a[2]); return [(b[0] - a[0]) * s, (b[1] - a[1]) * s];
    },
  };
}
