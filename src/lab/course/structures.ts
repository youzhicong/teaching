import type { Point } from '../geometry';
import type { Tools } from './graphics';
import type { Topic } from './topic';

import { blue, gold, ink, jade, red, steel, water, white } from './graphics';

export function structures(t: Topic, pen: Tools, a: number, b: number) {
  const { g, line, orb, link, rect, circle, cyl } = pen;
  const id = t.scene;
  const value = t.read(a, b);
  switch (t.model) {
    case 'benzene': {
      circle(-0.52, 0, 0.84, jade);
      for (let i = 0; i < 6; i++) {
        const u = (i * Math.PI) / 3;
        const x = -0.52 + 1.56 * Math.cos(u);
        const y = 1.56 * Math.sin(u);
        orb(x, y, 0.37, ink);
        line(
          x,
          y,
          -0.52 + 1.56 * Math.cos(u + Math.PI / 3),
          1.56 * Math.sin(u + Math.PI / 3),
          steel,
          0.085,
        );
        if (i === 0 && a > 0) {
          line(x, y, 2.43, 0, steel, 0.083);
          orb(2.43, 0, 0.38, a === 1 ? ink : red);
          if (a === 2) {
            line(2.43, 0, 2.87, 0.91, steel, 0.075);
            orb(2.87, 0.91, 0.22, white);
          } else {
            for (let j = 0; j < 3; j++) {
              const angle = (j * 2 * Math.PI) / 3;
              const p: Point = [2.82, Math.cos(angle), Math.sin(angle)];
              orb(p[0], p[1], 0.24, white, p[2]);
              link([2.43, 0, 0], p, 0.071, steel);
            }
          }
        } else {
          const v = -0.52 + 2.56 * Math.cos(u);
          const h = 2.56 * Math.sin(u);
          line(x, y, v, h, steel, 0.073);
          orb(v, h, 0.23, white);
        }
      }
      break;
    }
    case 'crystals':
    case 'piston': {
      const gas = t.model === 'piston';
      const h = gas ? value / 10 : (3.5 * (100 - a)) / 100;
      cyl(0, 0, 1.84, 4.58, water, 0, 0.19);
      cyl(0, -2.26, 1.86, 0.12, steel);
      if (gas) {
        cyl(0, h - 2.16, 1.75, 0.18, ink);
        cyl(0, h / 2 + 0.33, 0.21, 4.9 - h, steel);
        for (let i = 0; i < 32; i++) {
          orb(
            1.42 * Math.sin(i * 2.71),
            -2.03 + (((i * 7) % 32) / 32) * (h - 0.36),
            0.088,
            gold,
            0.65 * Math.sin(i),
          );
        }
      } else {
        cyl(0, h / 2 - 2.22, 1.78, h, blue, 0, 0.54);
        for (let i = 0; i < Math.ceil(value); i++) {
          rect(
            1.42 * Math.cos(2.36 * i),
            -2 + i * 0.012,
            0.38,
            0.36,
            white,
            0.68 * Math.sin(1.4 * i),
          ).rotation.y = i;
        }
      }
      break;
    }
    case 'isomer': {
      const points: Point[] = [
        [-3.1, -0.45, 0],
        [-1.55, 0.45, 0],
        [0, -0.45, 0],
        [1.55, 0.45, 0],
        [3.1, -0.45, 0],
      ];
      const parent = [0, 0, 1, 2, 3];
      if (a === 1) {
        points[4] = [-1.55, 1.43, 1.54];
        parent[4] = 1;
      } else if (a === 2) {
        points.splice(
          0,
          5,
          [0, 0, 0],
          [-1.16, 1.16, 1.16],
          [1.16, -1.16, 1.16],
          [-1.16, -1.16, -1.16],
          [1.16, 1.16, -1.16],
        );
        parent.fill(0);
      }
      for (const [i, p] of points.entries()) {
        orb(p[0], p[1], 0.5, ink, p[2]);
        const prev = points[parent[i] ?? 0];
        if (i > 0 && prev) {
          link(p, prev, 0.14, steel);
        }
      }
      break;
    }
    case 'particles': {
      rect(0, 0, 6.82, 4.83, water, 0, 2.22, 0.14);
      for (const d of [-1, 1]) {
        line(-3.4, d * 2.4, 3.4, d * 2.4, steel);
        line(d * 3.4, -2.4, d * 3.4, 2.4, steel);
      }
      const n = id === 'pure' ? 12 : 32;
      for (let i = 0; i < n; i++) {
        const w = id === 'pure' ? 4 : 8;
        let x = (((i % w) - (w - 1) / 2) * 6.4) / w;
        let y = ((Math.floor(i / w) - (n / w - 1) / 2) * 4.35) / (n / w);
        const z = Math.sin(8.31 * i) * 0.52;
        if (id === 'particles' && a !== 2) {
          x = ((i % 8) - 3.5) * 0.58;
          y = -2.08 + Math.floor(i / 8) * 0.56;
          if (a === 1) {
            x *= 1.14;
            y += 0.156 * Math.cos(i * 3);
          }
        } else {
          x += 0.17 * Math.cos(31.78 * i);
          y += 0.19 * Math.sin(19.47 * i);
        }
        if (id === 'pure') {
          const oxygen = a === 0 || (a === 2 && i % 2 === 0);
          orb(x, y, 0.31, red, z);
          if (oxygen) {
            orb(x + 0.4, y, 0.3, red, z);
          } else {
            for (const d of [-1, 1]) {
              orb(x + 0.31 * d, y - 0.24, 0.19, white, z);
            }
          }
        } else {
          let count = 0;
          if (['dissociation', 'halflife'].includes(id)) {
            count = Math.round((n * value) / 100);
          } else if (id === 'equilibriumconstant') {
            count = Math.round((n * a) / (a + b));
          }
          orb(x, y, 0.235, i < count ? red : blue, z);
        }
      }
      break;
    }
    case 'shell': {
      const n = id === 'ion' ? b : a;
      const core = id === 'ion' ? a : a + b;
      for (let i = 0; i < core; i++) {
        const v = (2 * i) / core - 1;
        const w = Math.sqrt(1 - v * v);
        orb(
          0.53 * w * Math.cos(2.4 * i),
          v * 0.53,
          0.22,
          i < a ? red : steel,
          0.53 * w * Math.sin(2.4 * i),
        );
      }
      for (const r of [1.37, 2.44]) {
        const count = r < 2 ? 2 : n - 2;
        if (!count) {
          continue;
        }
        circle(0, 0, r, jade);
        for (let i = 0; i < count; i++) {
          const u = (2 * Math.PI * i) / count;
          orb(Math.cos(u) * r, Math.sin(u) * r, 0.17, blue);
        }
      }
      break;
    }
    default:
      return false;
  }
  g.rotation.set(0.19, -0.24, 0);
  return true;
}
