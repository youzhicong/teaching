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
import { ratio } from './topic';

export function culture(t: Topic, tools: Tools, a: number) {
  const { g, rect, orb, line, link, cyl, curve, wheel } = tools;
  const x = ratio(t.x, a);
  const id = t.scene;
  const roof = 'rgb(38,79,87)';
  const grass = 'rgb(129,170,92)';
  function hall(cx: number, y: number, scale: number) {
    rect(cx, y, 4.3 * scale, 0.21, white, 0, 2.72 * scale);
    for (const sign of [-1, 1]) {
      for (let i = -2; i <= 2; i++) {
        cyl(
          cx + i * 0.78 * scale,
          y + 0.48,
          0.073,
          0.95,
          red,
          sign * 1.06 * scale,
        );
      }
      rect(cx, y + 0.27, 3.86 * scale, 0.08, brown, sign * 1.12 * scale, 0.09);
    }
    rect(cx, y + 0.87, 4.17 * scale, 0.16, brown, 0, 2.45 * scale);
    const tile = cyl(
      cx,
      y + 1.15,
      2.68 * scale,
      0.61,
      roof,
      0,
      1,
      0.62 * scale,
    );
    tile.scale.z = 0.62;
    for (let i = -6; i <= 6; i++) {
      const u = i * 0.35 * scale;
      line(u * 0.16, y + 1.44, u, y + 0.91, ink, 0.043, 0.52);
    }
    rect(cx, y + 1.49, 1.6 * scale, 0.1, gold, 0, 0.16);
    for (const sign of [-1, 1]) {
      curve(
        [
          [cx - 2.76 * scale, y + 1.24, sign * 1.26 * scale],
          [cx - 2.36 * scale, y + 0.87, sign * 1.23 * scale],
          [cx + 2.36 * scale, y + 0.87, sign * 1.23 * scale],
          [cx + 2.76 * scale, y + 1.24, sign * 1.26 * scale],
        ],
        gold,
        0.062,
      );
    }
  }
  function tree(u: number, v: number, z: number) {
    cyl(u, v + 0.46, 0.11, 1.22, brown, z);
    for (let i = 0; i < 3; i++) {
      cyl(
        u,
        v + 0.84 + i * 0.36,
        0.61 - i * 0.11,
        0.84,
        i === 1 ? grass : leaf,
        z,
        1,
        0,
      );
    }
  }
  switch (t.model) {
    case 'factory':
      rect(0, -1.22, 6.3, 0.45, ink, 0, 2.34);
      rect(-1.32, -0.27, 2.8, 1.66, brown, 0, 1.74);
      for (let i = 0; i < 3; i++) {
        rect(-2.17 + i * 0.83, -0.19, 0.53, 0.76, i === a ? gold : water, 0.89);
      }
      cyl(-2, 1.34, 0.34, 2, steel, 0, 1, 0.23);
      wheel(1.61, 0.19, 1.18, 0.69);
      link(
        [1.61, 0.19, 0.78],
        [1.61 + Math.cos(x * 4), 0.19 + Math.sin(x * 4), 0.78],
        0.12,
        red,
      );
      break;
    case 'landscape':
    case 'pavilion': {
      const season = ['autumn', 'gorge', 'mountain', 'tengwang'].includes(id);
      rect(0, -1.76, 7.5, 0.57, jade, 0, 3.59);
      rect(0, -1.47, 7.42, 0.14, water, 0.85, 1.85);
      for (let i = 0; i < 12; i++) {
        const u = Math.sin(i * 17) * 2.8;
        line(u, -1.38, u + 0.53, -1.38, white, 0.021, 0.17 + i * 0.124);
      }
      if (t.model === 'pavilion') {
        for (let level = 0; level < (id === 'tengwang' ? 3 : 2); level++) {
          hall(0, -1.36 + level * 1.11, 1 - 0.14 * level);
        }
        tree(-3, -1.51, 0.41);
      } else {
        for (let i = 0; i < 5; i++) {
          const h = 1.79 + Math.cos(i * 5 + x) * 0.68 + Number(i === 1) * 1.38;
          cyl(
            i * 1.34 - 2.71,
            -1.48 + h / 2,
            1.08,
            h,
            season ? ink : jade,
            -1.35,
            1,
            0.13,
          );
        }
        tree(-2.68, -1.53, 0.55);
        rect(1.43 * x - 0.35, -1.29, 1.51, 0.22, brown, 1, 0.55);
        cyl(1.43 * x - 0.35, -0.68, 0.039, 1.34, ink, 1);
        rect(1.43 * x - 0.02, -0.53, 0.58, 0.79, white, 1, 0.044);
      }
      orb(2.56, 1.28 + 0.82 * x, 0.66, season ? gold : white, -1.91);
      if (['autumn', 'mountain', 'tengwang'].includes(id)) {
        for (let i = 0; i < 3; i++) {
          const u = 1.33 + i * 0.72 - 1.5 * x;
          const h = 2.14 - i * 0.28;
          curve(
            [
              [u - 0.3, h + 0.08, 0.92],
              [u - 0.12, h + 0.12, 0.82],
              [u, h - 0.02, 0.88],
              [u + 0.24, h + 0.07, 0.98],
            ],
            ink,
            0.034,
          );
        }
      }
      break;
    }
    case 'route': {
      rect(0, -1.1, 7.7, 0.54, grass, 0, 4.76);
      curve(
        [
          [-3.4, -0.76, 1.76],
          [-2, -0.76, 0.37],
          [0, -0.76, 0.93],
          [1.93, -0.76, -0.5],
          [3.33, -0.76, -1.46],
        ],
        water,
        0.22,
      );
      const points = [
        [-2.7, -1.03],
        [0, 0.53],
        [2.62, -1.15],
      ];
      for (const [i, p] of points.entries()) {
        const [u = 0, z = 0] = p;
        const h = a === i ? 2.26 : 1.14;
        cyl(u, h / 2 - 0.78, 0.068, h, ink, z);
        orb(u, h - 0.77, a === i ? 0.43 : 0.26, a === i ? red : gold, z);
        const next = points[i + 1];
        if (next) {
          link([u, -0.61, z], [next[0] ?? 0, -0.61, next[1] ?? 0], 0.07, white);
        }
      }
      g.rotation.set(0.52, -0.17, 0);
      return true;
    }
    case 'scroll':
      rect(0, 0, 6.56, 4.15, white, 0, 0.16);
      for (const sign of [-1, 1]) {
        cyl(sign * 3.23, 0, 0.23, 4.92, brown);
        for (const end of [-1, 1]) {
          cyl(sign * 3.23, end * 2.24, 0.26, 0.19, gold);
        }
      }
      for (let k = 0; k < 3; k++) {
        rect(
          -1.91 + 1.91 * k,
          0,
          1.67,
          3.52,
          k === a ? gold : steel,
          0.12,
          0.065,
          0.47,
        );
        for (let j = 0; j < 5; j++) {
          line(
            1.91 * k - 2.51,
            1.34 - j * 0.54,
            1.91 * k - 1.33 - (j % 3) * 0.21,
            1.34 - j * 0.54,
            ink,
            0.053,
            0.2,
          );
        }
      }
      rect(-2.18 + 1.91 * a, -1.41, 0.42, 0.42, red, 0.25);
      break;
    case 'vessel': {
      const color = id === 'bronze' ? jade : white;
      cyl(0, -1.8, 0.96, 0.41, color);
      cyl(0, -0.87, 0.86, 1.55, color, 0, 1, 1.56);
      cyl(0, 0.54, 1.56, 1.29, color, 0, 1, 0.56);
      cyl(0, 1.61, 0.56, 0.88, color, 0, 1, 0.85);
      cyl(0, 2.11, 0.92, 0.14, gold);
      for (let i = 0; i < 5; i++) {
        cyl(
          0,
          -0.41 + i * 0.145,
          1.57 - 0.08 * Math.abs(i - 2),
          0.093,
          i === a ? gold : blue,
        );
      }
      break;
    }
    default:
      return false;
  }
  g.rotation.set(0.23, -0.33, 0);
  return true;
}
