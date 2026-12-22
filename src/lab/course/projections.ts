import type { Point } from '../geometry';
import type { Tools } from './graphics';
import type { Topic } from './topic';

import {
  blue,
  brown,
  gold,
  ink,
  jade,
  leaf,
  red,
  steel,
  water,
  white,
} from './graphics';

export function projections(t: Topic, pen: Tools, a: number, b: number) {
  const { g, line, link, orb, arrow, rect, curve, circle, cyl } = pen;
  switch (t.model) {
    case 'arcangle': {
      const rad = Math.PI / 180;
      const px = 2.51 * Math.cos(b * rad);
      const py = 2.51 * Math.sin(b * rad);
      circle(0, 0, 2.51, ink);
      for (const d of [-1, 1]) {
        const x = 2.51 * Math.cos((a * rad) / 2);
        const y = d * 2.51 * Math.sin((a * rad) / 2);
        line(0, 0, x, y, red);
        line(px, py, x, y, blue);
        orb(x, y, 0.11, jade);
      }
      orb(px, py, 0.145, gold);
      orb(0, 0, 0.11, red);
      break;
    }
    case 'branch': {
      cyl(0, -1.72, 1.19, 1.53, water, 0, 0.4);
      const h = 1.22 - t.read(a, b) * 0.4;
      cyl(0, -2.48 + h / 2, 1.12, h, blue, 0, 0.73);
      line(0, -2.46, 0, 2.39, brown, 0.087);
      for (let i = 0; i < b; i++) {
        const u = i % 2 === 0 ? 1 : -1;
        const y = Math.floor(i / 2) * 0.72 - 0.62;
        line(0, y, 1.28 * u, y + 0.52, brown);
        const o = orb(u * 1.56, y + 0.58, 1, leaf);
        o.scale.set(0.9, 0.32, 0.22);
        o.rotation.z = u * 0.29;
      }
      break;
    }
    case 'joint': {
      line(-3, 1.55, -0.34, 0.11, white, 0.5);
      orb(-0.41, 0, 1.09, a === 0 ? gold : white);
      curve(
        [
          [0, -1.41, 0],
          [0.83, -0.81, 0],
          [1, 0, 0],
          [0.71, 0.91, 0],
          [0.26, 1.24, 0],
        ],
        white,
        0.26,
      );
      line(0.89, -0.38, 3.23, -1.42, white, 0.49);
      circle(-0.27, 0, 1.81, a === 1 ? gold : steel, 0.39, 0.15);
      curve(
        [
          [0.04, -1.16, 0],
          [0.59, -0.63, 0],
          [0.76, 0, 0],
          [0.62, 0.76, 0],
          [0.22, 1.06, 0],
        ],
        a === 2 ? gold : blue,
        0.111,
      );
      break;
    }
    case 'ordered': {
      const rows = t.scene === 'median' ? [1, 2, 3, b, a] : [a, 50, b];
      const s = 4.27 / Math.max(...rows);
      rows.forEach((n, i) => {
        const h = n * s;
        rect(
          (i - (rows.length - 1) / 2) * 1.33,
          h / 2 - 2.13,
          0.89,
          h,
          i === rows.length - 1 ? gold : jade,
        );
      });
      if (t.scene === 'median') {
        const m = (3 + t.read(a, b)) * s - 2.13;
        line(-3.57, m, 3.57, m, red, 0.042, 0.32);
        line(-3.57, 3 * s - 2.13, 3.57, 3 * s - 2.13, blue, 0.042, 0.32);
      }
      break;
    }
    case 'polyhedron': {
      for (let i = 0; i < a; i++) {
        const point = (k: number, d: number): Point => [
          2 * Math.cos((k * 2 * Math.PI) / a),
          b * d * 0.31,
          2 * Math.sin((k * 2 * Math.PI) / a),
        ];
        for (const d of [-1, 1]) {
          const p = point(i, d);
          link(p, point(i + 1, d), 0.058, jade);
          orb(p[0], p[1], 0.114, gold, p[2]);
        }
        link(point(i, 1), point(i, -1), 0.052, blue);
      }
      g.rotation.set(0.43, -0.32, 0);
      break;
    }
    case 'quadrat': {
      rect(0, 0, 5.4, 5.4, leaf, -0.38, 0.15);
      for (let i = 0; i < b; i++) {
        const u = 2.36 * Math.sin(i * 2.52);
        const v = 2.36 * Math.cos(i * 3.37);
        orb(u, v, 0.139, [gold, blue, white][i % 3] ?? ink);
      }
      const w = 0.52 * Math.sqrt(a);
      for (const d of [-1, 1]) {
        line(-w, d * w, w, d * w, red, 0.054, 0.28);
        line(d * w, -w, d * w, w, red, 0.054, 0.28);
      }
      break;
    }
    case 'secant': {
      const s = 4.14 / Math.max(4, (b + a) ** 2);
      const point = (x: number): Point => [x * 1.2, x * x * s - 2, 0];
      arrow(-3.72, -2, 3.8, -2, ink);
      arrow(0, -2.44, 0, 2.46, ink);
      const bound = Math.sqrt(4.5 / s);
      curve(
        Array.from({ length: 61 }, (_, i) => point(bound * (i / 30 - 1))),
        jade,
      );
      const p = point(b);
      const q = point(b + a);
      const delta = 1.28 / (1 + Math.abs(b) * s);
      line(
        p[0] - 1.2 * delta,
        p[1] - 2 * b * s * delta,
        p[0] + 1.2 * delta,
        p[1] + 2 * b * s * delta,
        red,
      );
      const m = (t.read(a, b) * s) / 1.2;
      line(
        p[0] - 0.41,
        p[1] - 0.41 * m,
        q[0] + 0.26,
        q[1] + 0.26 * m,
        blue,
        0.051,
        0.087,
      );
      orb(p[0], p[1], 0.105, red, 0.14);
      orb(q[0], q[1], 0.105, blue, 0.14);
      break;
    }
    case 'shadow': {
      const h = t.read(a, b);
      const s = 3.55 / Math.max(a, b, h, 1.5);
      const len = Math.max(a, b);
      for (const d of [-1, 1]) {
        const x = -(len * s) / 2;
        const y = -1.72;
        const w = d < 0 ? a : b;
        const r = d < 0 ? 1.5 : h;
        link([x, y, d], [x, y + r * s, d], 0.06, brown);
        link([x, y, d], [x + w * s, y, d], 0.082, ink);
        link([x, y + r * s, d], [x + w * s, y, d], 0.042, gold);
        if (d > 0) {
          orb(x, y + r * s * 0.78, s * h * 0.21, leaf, d);
        }
      }
      g.rotation.set(0.42, 0.67, 0);
      break;
    }
    case 'stem': {
      const colors = [brown, leaf, jade, gold, white];
      for (const [i, r] of [2.51, 2.25, 1.82, 1.71, 0.56].entries()) {
        cyl(0, 0, r, 1 + 0.1 * i, colors[i] ?? ink, i * 0.067).rotation.x =
          Math.PI / 2;
      }
      const r = [2.38, 2.03, 1.22][a] ?? 1;
      circle(0, 0, r, red, 1.39, 0.069);
      for (let i = 0; i < 24; i++) {
        const u = (i * Math.PI) / 12;
        orb(1.35 * Math.cos(u), 1.35 * Math.sin(u), 0.094, brown, 0.87);
      }
      g.rotation.set(0.13, -0.16, 0);
      break;
    }
    case 'views': {
      const s = 0.57;
      const box = rect(-2, 0, 6 * s, 4 * s, jade, 0, 3 * s, 0.75);
      box.rotation.set(0.34, -0.53, 0);
      const h = a === 2 ? 3 : 4;
      const w = a === 1 ? 3 : 6;
      rect(2.53, 0, w * s, h * s, gold, 0, 0.08);
      if (a === 2) {
        arrow(-2, 2.72, -2, 1.58, red);
      } else if (a === 1) {
        arrow(-4.31, 0.65, -3.16, 0.33, red, 1.82);
      } else {
        arrow(-1.01, -1.93, -1.62, -0.67, red, 1.82);
      }
      break;
    }
    default:
      return false;
  }
  return true;
}
