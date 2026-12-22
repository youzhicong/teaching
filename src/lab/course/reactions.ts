import type { Tools } from './graphics';
import type { Topic } from './topic';

import {
  blue,
  gold,
  ink,
  jade,
  purple,
  red,
  steel,
  water,
  white,
} from './graphics';

export function reactions(t: Topic, pen: Tools, a: number, b: number) {
  const { g, line, orb, arrow, rect, curve, circle, cyl } = pen;
  const v = t.read(a, b);
  const id = t.scene;
  function jar(u: number, h: number, color: string, r = 1.03) {
    cyl(u, 0, r, 4, water, 0, 0.19);
    cyl(u, -2 + h / 2, r - 0.07, Math.max(h, 0.006), color, 0, 0.74);
    for (let i = 1; i < 16; i++) {
      line(
        u - r * 0.57,
        -2 + 0.25 * i,
        u - r * 0.57 + (i % 4 ? 0.23 : 0.44),
        -2 + 0.25 * i,
        ink,
        0.018,
        r,
      );
    }
    cyl(u, -2.04, r + 0.05, 0.12, steel);
    cyl(u, 2, r + 0.05, 0.07, steel);
  }
  switch (t.model) {
    case 'flame': {
      cyl(0, -1.17, 0.93, 1.77, water, 0, 0.47, 0.38);
      cyl(0, -0.17, 0.34, 0.33, ink);
      const color = [gold, purple, jade][a] ?? gold;
      for (let i = 0; i < 4; i++) {
        const r = 0.25 + i * 0.21;
        const fire = orb((i - 1.5) * 0.14, r + 0.28, r * 0.67, color);
        fire.scale.y = 1.56;
        fire.material.emissive.set(color).multiplyScalar(0.37);
      }
      line(-3.42, 1.57, 0, 0.9, steel, 0.069, 0.13);
      circle(-0.18, 0.96, 0.17, steel, 0.36);
      break;
    }
    case 'gasjar': {
      const oxygen = id === 'gasoxygen';
      jar(0, !oxygen && a === 2 ? 1.9 : 0.025, white, 1.58);
      if (a === 0) {
        for (let i = 0; i < 18; i++) {
          orb(
            0.96 * Math.sin(i * 4.27),
            -1.56 + 0.17 * i,
            0.12,
            oxygen ? red : ink,
            Math.cos(i),
          );
        }
        if (oxygen) {
          rect(0, 0, 4.73, 0.21, blue, 0, 3.3, 0.52);
          g.rotation.z = Math.PI;
        } else {
          arrow(2.03, -1.08, 2.03, 1.8, jade);
        }
      } else if (a === 1 || oxygen) {
        line(0, 0.43, 1.07, 2.67, ink, 0.089);
        if (oxygen) {
          orb(0, 0.74, 0.48, gold).scale.y = a === 1 ? 1.35 : 1.9;
          orb(0, 0.48, 0.27, red, 0.34);
        } else {
          curve(
            [
              [0, 0.42, 0],
              [-0.28, 0.8, 0],
              [-0.2, 1.1, 0],
              [-0.65, 1.68, 0],
            ],
            steel,
          );
        }
      } else {
        for (let i = 0; i < 23; i++) {
          orb(Math.sin(3.47 * i), -1.74 + i * 0.061, 0.103, white, Math.cos(i));
        }
      }
      break;
    }
    case 'gasrate': {
      for (const d of [-1, 1]) {
        let n = d < 0 ? t.read(a, 1) : v;
        if (id === 'respiration') {
          n = (d < 0 ? t.read(a, 20) : v) * 6;
        } else if (id === 'ratetemp') {
          n = (d < 0 ? 1 : v) * 2;
        }
        const h = Math.min(3.5, 0.02 + n * 0.058);
        jar(1.48 * d, h, d < 0 ? blue : gold);
        for (let i = 0; i < Math.floor(h * 5); i++) {
          orb(
            d * 1.48 + 0.52 * Math.sin(i * 4.53),
            -1.86 + i * 0.18,
            0.084,
            white,
            0.43,
          );
        }
      }
      break;
    }
    case 'graduation': {
      jar(-0.88, 2, blue);
      curve(
        [
          [-1.84, 0.16, 0],
          [-1.59, 0.04, 0],
          [-0.88, 0, 0],
          [-0.17, 0.04, 0],
          [0.08, 0.16, 0],
        ],
        blue,
      );
      const h = 1.84 * (1 - a);
      orb(3.03, h, 0.36, white);
      orb(2.77, h, 0.151, ink, 0.19);
      line(-0.88, 0, 2.74, h, red, 0.038, 1.16);
      line(-0.88, 0, 2.74, 0, jade, 0.023, 1.1);
      orb(0.15, (h * 1.03) / 3.62, 0.108, gold, 1.16);
      return true;
    }
    case 'mixing': {
      for (const d of [-1, 1]) {
        const w = d < 0 ? t.read(a, 1) : v;
        jar(1.62 * d, 3.13, water, 1.27);
        for (let i = 0; i < 37; i++) {
          const r = 0.06 + w * 0.16;
          orb(
            1.62 * d + r * Math.sin(i * 61.74),
            -0.36 + 1.16 * r * Math.cos(0.72 * i),
            0.064,
            purple,
            r * Math.cos(i * 6.97),
          );
        }
      }
      break;
    }
    case 'solvent': {
      let color = water;
      if (id === 'carbonic') {
        color = a === 1 ? red : purple;
      } else if (id === 'saltph') {
        color = [jade, gold, blue][a] ?? blue;
      } else if (a === 1) {
        color = gold;
      }
      jar(0, 2.53, color, 1.63);
      if (id === 'solvent') {
        if (a === 1) {
          for (let i = 0; i < 23; i++) {
            rect(
              Math.sin(i * 1.72),
              -1.77 + i * 0.013,
              0.24,
              0.24,
              white,
              Math.cos(i * 4.87),
              0.24,
            ).rotation.y = i;
          }
        } else if (a === 2) {
          cyl(0, 0.96, 1.56, 0.84, gold, 0, 0.86);
        }
      } else if (id === 'carbonic' && a !== 0) {
        for (let i = 0; i < 13; i++) {
          orb(
            Math.sin(i * 4),
            i * 0.17 - 1.8 + (a === 2 ? 1.22 : 0),
            0.09,
            white,
            0.59,
          );
        }
      }
      break;
    }
    case 'still': {
      jar(-2.42, (3.35 * (100 - a)) / 100, blue);
      jar(2.42, (3.35 * a) / 100, water);
      cyl(-2.42, 2.01, 1.04, 0.21, ink);
      curve(
        [
          [-2.42, 2, 0],
          [-2.42, 2.7, 0],
          [-1.62, 2.65, 0],
          [1.4, 2.15, 0],
          [2.42, 1.83, 0],
          [2.42, 1.22, 0],
        ],
        steel,
        0.087,
      );
      line(-1.26, 2.59, 1.23, 2.16, water, 0.27);
      if (a > 0) {
        orb(2.42, 0.94, 0.12, blue);
      }
      for (let i = 0; i < 2 * b; i++) {
        orb(-2.94 + 0.11 * i, -1.68, 0.052, white, 0.63);
      }
      break;
    }
    default:
      return false;
  }
  g.rotation.x = 0.19;
  return true;
}
