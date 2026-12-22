import type { Point } from '../geometry';
import type { Tools } from './graphics';
import type { Topic } from './topic';

import { blue, gold, ink, jade, red, steel } from './graphics';

export function construct(t: Topic, pen: Tools, a: number, b: number) {
  const { line, orb, arrow, cyl, g, curve } = pen;
  const id = t.scene;
  if (id === 'cylinder') {
    const s = 2.4 / Math.max(a, b, 2);
    cyl(0, 0, b * s, 3 * s, jade, 0, 0.73, a * s);
    for (const d of [-1, 1]) {
      line(d * b * s, -1.5 * s, d * a * s, 1.5 * s, ink);
    }
    line(0, -1.5 * s, 0, 1.5 * s, red);
    line(0, 1.5 * s, a * s, 1.5 * s, gold);
    line(0, -1.5 * s, b * s, -1.5 * s, gold);
    g.rotation.x = 0.39;
    return true;
  }
  if (t.model === 'numberline') {
    const bound = id === 'absolute' ? 16 : 10;
    const scale = 4 / bound;
    const point = (v: number) => v * scale;
    arrow(-4.3, 0, 4.3, 0, ink);
    for (let i = -bound; i <= bound; i++) {
      line(point(i), 0, point(i), i % 5 === 0 ? 0.34 : 0.15, ink, 0.025);
    }
    orb(0, 0, 0.108, ink);
    if (id === 'inequality') {
      const x = point(a / b);
      pen.circle(x, 0.55, 0.12, red);
      line(x, 0, x, 0.43, steel);
      arrow(x + 0.12, 0.55, 4.26, 0.55, red);
    } else if (id === 'bisection') {
      let left = 0;
      let right = b;
      for (let i = 0; i <= a; i++) {
        const y = 0.26 + i * 0.18;
        line(point(left), y, point(right), y, i === a ? red : jade, 0.045);
        const m = (left + right) / 2;
        if (m * m > b) {
          right = m;
        } else {
          left = m;
        }
      }
      orb(point(Math.sqrt(b)), 0, 0.12, red);
    } else {
      const x = point(a);
      const y = point(id === 'absolute' ? 2 * b - a : b);
      line(x, 0, x, 0.8, blue);
      line(y, 0, y, 0.8, red);
      line(x, 0.8, y, 0.8, jade);
      orb(x, 0, 0.17, blue);
      orb(y, 0, 0.17, red);
      if (id === 'absolute') {
        orb(point(b), 0.8, 0.16, gold);
      }
    }
    return true;
  }
  if (!['conic', 'transform', 'twolines'].includes(t.model)) {
    return false;
  }
  function axes() {
    arrow(-3.9, 0, 3.9, 0, ink, -0.05);
    arrow(0, -2.65, 0, 2.65, ink, -0.05);
    for (let i = -4; i <= 4; i++) {
      line(-3.8, i * 0.55, 3.8, i * 0.55, steel, 0.009, -0.12);
    }
    for (let i = -6; i <= 6; i++) {
      line(i * 0.55, -2.5, i * 0.55, 2.5, steel, 0.009, -0.12);
    }
  }
  if (id === 'midpoint') {
    const s = 0.57;
    const y = (b * s) / 2;
    const w = (a * s) / 2;
    line(-w, -y, w, -y, ink);
    for (const d of [-1, 1]) {
      line(d * w, -y, 0, y, jade);
      orb((d * w) / 2, 0, 0.12, gold);
    }
    line(-w / 2, 0, w / 2, 0, red, 0.07);
    return true;
  }
  axes();
  if (id === 'linear') {
    const s = 0.38;
    const len = Math.min(3.6, 2.5 / a);
    line(-len, -a * len, len, a * len, blue);
    const end = Math.min(3.65, b * s + 2.5);
    line(b * s - 2.5, 2.5, end, b * s - end, jade);
    const x = (s * b) / (1 + a);
    orb(x, a * x, 0.15, red);
  } else if (id === 'hyperbola') {
    const s = Math.min(3.45 / (a * Math.cosh(1.6)), 2.5 / (b * Math.sinh(1.6)));
    const h = Math.min(3.65, (2.5 * a) / b);
    for (const d of [-1, 1]) {
      line(-h, (-d * h * b) / a, h, (d * h * b) / a, blue, 0.025);
      curve(
        Array.from({ length: 61 }, (_, i): Point => {
          const u = (i * 3.2) / 60 - 1.6;
          return [s * d * a * Math.cosh(u), s * b * Math.sinh(u), 0.08];
        }),
        red,
        0.06,
      );
      orb(d * a * s, 0, 0.13, gold);
    }
  } else if (id === 'focus') {
    const s = Math.min(0.8, (3.5 * 2 * a) / 9);
    const x = (s * b * b) / (2 * a);
    const y = s * b;
    const f = (s * a) / 2;
    line(-f, -2.6, -f, 2.6, blue);
    curve(
      Array.from({ length: 61 }, (_, i): Point => {
        const v = i * 0.1 - 3;
        return [(s * v * v) / (2 * a), s * v, 0];
      }),
      jade,
      0.056,
    );
    line(x, y, f, 0, red);
    line(x, y, -f, y, red);
    orb(f, 0, 0.13, gold);
    orb(x, y, 0.13, red);
  } else if (id === 'symmetry') {
    const u = a * 0.44;
    const v = (2 * b - a) * 0.44;
    line(b * 0.44, -2.5, b * 0.44, 2.5, jade, 0.055);
    line(u, 1, v, 1, ink);
    orb(u, 1, 0.14, blue);
    orb(v, 1, 0.14, red);
  } else {
    const spin = id === 'rotate';
    const angle = spin ? (a * Math.PI) / 180 : 0;
    const r = spin ? b * 0.55 : 0.83;
    const dx = spin ? 0 : a * 0.48;
    const dy = spin ? 0 : b * 0.48;
    function mark(x: number, y: number, u: number, color: string, z: number) {
      const px = x + r * Math.cos(u);
      const py = y + r * Math.sin(u);
      const qx = x - r * 0.29 * Math.sin(u);
      const qy = y + r * 0.29 * Math.cos(u);
      line(x, y, px, py, color, 0.05, z);
      line(x, y, qx, qy, color, 0.05, z);
      line(px, py, qx, qy, color, 0.05, z);
      orb(px, py, 0.125, color, z);
    }
    if (spin && a > 0) {
      curve(
        Array.from({ length: 61 }, (_, i): Point => [
          r * Math.cos((i * angle) / 60),
          r * Math.sin((i * angle) / 60),
          0,
        ]),
        gold,
      );
    }
    if (!spin) {
      arrow(0, 0, dx, dy, jade);
    }
    mark(0, 0, 0, blue, 0.05);
    mark(dx, dy, angle, red, 0.16);
  }
  return true;
}
