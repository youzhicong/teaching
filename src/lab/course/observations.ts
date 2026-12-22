import type { Point } from '../geometry';
import type { Tools } from './graphics';
import type { Topic } from './topic';

import {
  blue,
  gold,
  ink,
  jade,
  leaf,
  red,
  steel,
  water,
  white,
} from './graphics';
import { ratio } from './topic';

export function observations(t: Topic, pen: Tools, a: number, b: number) {
  const { g, line, orb, arrow, rect, curve, cyl } = pen;
  const id = t.scene;
  function oval(
    x: number,
    y: number,
    w: number,
    h: number,
    color: string,
    z = 0,
    d = 0.45,
  ) {
    const o = orb(x, y, 1, color, z);
    o.scale.set(w, h, d);
    return o;
  }
  switch (t.model) {
    case 'blockcell': {
      const size = 2.21 + ratio(t.x, a) * 1.38;
      if (id === 'diffusion') {
        const h = size * (1 - (2 * b) / a);
        rect(0, 0, size, size, jade, 0, size, 0.34);
        if (h > 0) {
          rect(0, 0, h, h, gold, 0, h);
        }
      } else {
        const r = size / b;
        for (let i = 0; i < b ** 3; i++) {
          const center = (b - 1) / 2;
          rect(
            ((i % b) - center) * r,
            ((Math.floor(i / b) % b) - center) * r,
            0.86 * r,
            0.86 * r,
            i % 2 ? blue : jade,
            (Math.floor(i / b ** 2) - center) * r,
            0.86 * r,
          );
        }
      }
      g.rotation.set(0.37, -0.53, 0);
      return true;
    }
    case 'fish': {
      const gill = id === 'gill';
      oval(-0.54, 0, 2.69, 1.21, a === 0 && !gill ? gold : water, 0, 0.91);
      for (const d of [-1, 1]) {
        oval(
          2.43,
          0.5 * d,
          1.16,
          0.46,
          a === 2 && !gill ? gold : blue,
          0,
          0.14,
        ).rotation.z = d * 0.48;
        oval(-2.34, 0.38, 0.18, 0.18, ink, d * 0.67, 0.12);
        oval(
          -0.26,
          -0.52,
          0.95,
          0.32,
          a === 1 && !gill ? gold : blue,
          d * 0.99,
          0.18,
        );
        for (let i = 0; i < 5; i++) {
          const x = -1.71 + 0.11 * i;
          curve(
            [
              [x - 0.15, 0.76, 0.61 * d],
              [x, 0, 0.94 * d],
              [x - 0.28, -0.65, 0.63 * d],
            ],
            a === 1 && gill ? gold : red,
            0.048,
          );
        }
      }
      if (gill) {
        arrow(-4, 0, -2.8, 0, a === 0 ? red : ink, 0.75);
        arrow(-1.95, 0, -1.09, 0, a === 1 ? red : ink, 1.19);
        arrow(-1.18, -0.1, -0.52, -1.82, a === 2 ? red : ink, 1.16);
      } else {
        line(-1.22, 0.26, 1.93, 0.26, blue, 0.028, 0.96);
      }
      break;
    }
    case 'flock': {
      rect(0, 0, 7.42, 4.83, water, -0.42, 0.17, 0.52);
      const mark = id === 'capture';
      const count = mark ? 20 : a + b;
      const cols = Math.ceil(Math.sqrt(count * 1.53));
      const rows = Math.ceil(count / cols);
      for (let i = 0; i < count; i++) {
        const x = (((i % cols) - (cols - 1) / 2) * 6.7) / cols;
        const y = (((rows - 1) / 2 - Math.floor(i / cols)) * 4.47) / rows;
        const color = i < (mark ? b : a) ? white : ink;
        for (const d of [-1, 1]) {
          line(x, y, x + 0.29 * d, y + 0.18, color, 0.075);
        }
        orb(x, y, 0.104, color);
        if (mark && i < b) {
          orb(x, y, 0.09, red, 0.095);
        }
      }
      break;
    }
    case 'pore': {
      const open = 1 - a / 2;
      for (const d of [-1, 1]) {
        const path: Point[] = Array.from({ length: 25 }, (_, i) => {
          const h = (i * Math.PI) / 24;
          const x = d * (0.62 + open * 0.91 * Math.sin(h));
          const y = 1.92 * Math.cos(h);
          if (i % 4 === 1) {
            orb(x + 0.12 * d, y, 0.135, jade, 0.54);
          }
          return [x, y, 0];
        });
        curve(path, leaf, 0.605);
        orb(d * (0.62 + 0.91 * open), 0, 0.26, gold, 0.45);
        for (const k of [-1, 0, 1]) {
          rect(d * 3, k * 1.82, 1.4, 1.7, water, -0.31, 0.32, 0.6);
        }
      }
      break;
    }
    case 'pulse': {
      for (let j = -3; j <= 3; j++) {
        line(-3.52, j * 0.6, 3.52, j * 0.6, steel, 0.012);
      }
      const n = Math.min(t.read(a, b) / 60, 6);
      const profile = [
        0, 0.04, 0.18, 0, 0, -0.35, 1.66, -0.6, 0, 0.2, 0.32, 0.15, 0,
      ];
      const points: Point[] = [];
      for (let i = 0; i <= Math.floor(n * 2); i++) {
        for (const [j, h] of profile.entries()) {
          const x = (3.46 * (i + j / profile.length)) / n - 3.46;
          if (x <= 3.46) {
            points.push([x, h, 0.12]);
          }
        }
      }
      curve(points, red, 0.04);
      break;
    }
    case 'tiers': {
      for (let i = 0; i < 3; i++) {
        const r = 2.74 * Math.sqrt((a / 10000) * (b / 100) ** i);
        cyl(0, i * 1.34 - 1.34, r, 1.18, [jade, blue, gold][i] ?? ink);
      }
      break;
    }
    default:
      return false;
  }
  g.rotation.set(0.14, -0.13, 0);
  return true;
}
