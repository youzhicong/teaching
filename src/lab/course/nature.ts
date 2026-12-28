import type { Tools } from './graphics';
import type { Topic } from './topic';

import {
  blue,
  brown,
  gold,
  ink,
  jade,
  leaf,
  purple,
  red,
  steel,
  water,
  white,
} from './graphics';
import { ratio } from './topic';

export function nature(t: Topic, tools: Tools, a: number, b: number) {
  const { g, rect, orb, line, circle, cyl, curve, arrow } = tools;
  const x = ratio(t.x, a);
  const y = ratio(t.y, b);
  const id = t.scene;
  const pink = 'rgb(247,137,131)';
  function oval(
    u: number,
    v: number,
    w: number,
    h: number,
    color: string,
    z = 0,
  ) {
    const o = orb(u, v, 1, color, z);
    o.scale.set(w, h, 0.34);
    return o;
  }
  switch (t.model) {
    case 'cell': {
      if (id === 'membrane') {
        for (let i = -6; i <= 6; i++) {
          for (const side of [-1, 1]) {
            orb(i * 0.53, side * 1.25, 0.23, a === 0 ? gold : blue);
            for (const delta of [-0.1, 0.1]) {
              line(
                i * 0.53 + delta,
                side * 1.19,
                i * 0.53 + delta,
                side * 0.08,
                a === 1 ? red : steel,
                0.064,
              );
            }
          }
        }
        oval(0.54, 0, 0.77, 1.82, a === 2 ? gold : jade, 0.37);
      } else if (id === 'blood') {
        for (let i = 0; i < 10; i++) {
          const q = (i * Math.PI) / 5;
          circle(
            2.7 * Math.cos(q),
            1.97 * Math.sin(q),
            0.31,
            red,
            0,
            a === 0 ? 0.246 : 0.135,
          );
        }
        orb(-0.5, 0, a === 1 ? 1.06 : 0.72, white);
        orb(-0.5, 0, 0.46, purple, 0.72);
        for (let i = 1; i < 6; i++) {
          orb(
            1 + Math.cos(i) * 0.46,
            Math.sin(i) * 0.68,
            a === 2 ? 0.21 : 0.096,
            gold,
          );
        }
      } else if (['meiosis', 'mitosis'].includes(id)) {
        oval(0, 0, 3.3, 2.12, water, -0.32);
        for (const sign of [-1, 1]) {
          const u = sign * (a === 0 ? 0.36 : 1.52);
          if (a === 2 && id === 'mitosis') {
            circle(u, 0, 1.12, jade);
          }
          for (const offset of [-0.52, 0.52]) {
            const color = sign < 0 ? red : purple;
            line(
              u - 0.22,
              offset - 0.29,
              u + 0.22,
              offset + 0.29,
              color,
              0.098,
              0.27,
            );
            if (a === 0 || (id === 'meiosis' && a === 1)) {
              line(
                u + 0.22,
                offset - 0.29,
                u - 0.22,
                offset + 0.29,
                color,
                0.098,
                0.27,
              );
            }
            line(sign * 2.82, 0, u, offset, white, 0.026, 0.12);
          }
        }
      } else {
        rect(0, 0, 5.4, 3.83, leaf, -0.5, 0.44);
        const scale =
          id === 'osmosis'
            ? 0.59 + 0.33 * Number(a === 1) + 0.2 * Number(a === 2)
            : 0.88;
        if (id === 'osmosis') {
          rect(0, 0, 5.1, 3.56, white, -0.255, 0.03);
          for (const sign of [-1, 1]) {
            const direction = a === 0 ? 1 : -1;
            if (a === 2) {
              arrow(2.32 * sign, 0.28, 3.47 * sign, 0.28, blue, 0.64);
              arrow(3.47 * sign, -0.28, 2.32 * sign, -0.28, blue, 0.64);
            } else {
              arrow(
                (2.63 - direction * 0.8) * sign,
                0,
                (2.63 + direction * 0.8) * sign,
                0,
                blue,
                0.64,
              );
            }
          }
        }
        rect(0, 0, 5.4 * scale, 3.8 * scale, water, 0, 0.48);
        orb(0.65, 0, 0.6, purple, 0.35);
        for (let i = 0; i < 8; i++) {
          const u = (i * Math.PI) / 4;
          oval(
            2.09 * scale * Math.cos(u),
            1.54 * scale * Math.sin(u),
            0.32,
            0.19,
            jade,
            0.33,
          );
        }
        if (id === 'animalcell') {
          arrow(
            3.62,
            2.2,
            [0.8, 2.6, 1.82][a] ?? 0,
            [0.23, 1.23, 0][a] ?? 0,
            gold,
            0.9,
          );
        }
      }
      break;
    }
    case 'flower':
    case 'leaf': {
      if (id === 'pigment') {
        rect(0, 0, 3, 5, white);
        [gold, 'yellow', jade, leaf].forEach((c, i) =>
          rect(0, 1.69 - i * 1.08, 2.58, 0.43, c, 0.24),
        );
        arrow(2.74, 0, 1.35, [1.69, -1.55, -0.47][a] ?? 0, red, 0.33);
        break;
      }
      const h = -0.39 + x * 0.83;
      line(0, -2.43, 0, h + 0.94, jade, 0.096);
      for (const side of [-1, 1]) {
        const branch = oval(side * 0.99, h - 0.34, 1.44, 0.69, leaf);
        branch.rotation.z = side * 0.59;
        line(0, h - 1, side * 2.05, h + 0.36, jade, 0.046, 0.32);
        if (id === 'photosynthesis') {
          for (let i = 1; i <= 5; i++) {
            const u = 0.33 * i;
            for (const sign of [-1, 1]) {
              const v = h - 1 + u * 0.664;
              line(
                u * side,
                v,
                (u + 0.3 - sign * 0.32) * side,
                v + 0.19 + sign * 0.37,
                jade,
                0.019,
                0.303,
              );
            }
          }
        }
      }
      if (id === 'flower') {
        for (let i = 0; i < 6; i++) {
          const q = (i * Math.PI) / 3;
          oval(
            Math.cos(q) * 0.76,
            h + 1.04 + 0.76 * Math.sin(q),
            0.71,
            0.52,
            pink,
            0.22,
          ).rotation.z = q;
        }
        orb(0, h + 1.04, 0.49, gold, 0.52);
      } else if (id === 'root') {
        for (let i = -4; i <= 4; i++) {
          line(0, -1.56, i * 0.38, -2.53, brown, 0.06);
        }
      } else {
        orb(2.53, 1.81, 0.48 + x * 0.36, gold);
        if (id === 'starch' && a === 1) {
          rect(1.12, 0, 1.46, 2.03, ink, 0.6);
        }
      }
      break;
    }
    case 'heart':
      for (let i = 0; i < 4; i++) {
        const u = i % 2 === 0 ? -0.84 : 0.84;
        const v = i < 2 ? 0.72 : -0.71;
        const selected = i === [3, 2, 1][a];
        oval(u, v, 0.89, i < 2 ? 0.81 : 1.19, u < 0 ? blue : red);
        if (selected) {
          circle(u, v, 0.74, gold, 0.42, 0.08);
        }
      }
      curve(
        [
          [0.9, -0.49, 0.38],
          [0.14, 1.73, 0.21],
          [0.49, 2.28, 0],
          [1.9, 2.14, 0],
        ],
        red,
        0.2,
      );
      curve(
        [
          [-0.9, -0.49, 0.35],
          [-0.26, 1.61, 0.49],
          [-1, 1.98, 0],
          [-1.95, 1.88, 0],
        ],
        blue,
        0.18,
      );
      break;
    case 'lung':
      cyl(0, 1.57, 0.17, 1.83, steel);
      for (const sign of [-1, 1]) {
        line(0, 0.84, sign * 1.24, 0.12, steel, 0.16);
        oval(sign * 1.32, -0.28, 1.16 - x * 0.24, 1.59 - x * 0.43, pink, -0.26);
      }
      curve(
        [
          [-2.8, -2.17, 0],
          [0, -2.17 + x * 0.68, 0],
          [2.8, -2.17, 0],
        ],
        jade,
        0.12,
      );
      if (a < 2) {
        arrow(0, a === 0 ? 2.6 : 1, 0, a === 0 ? 1 : 2.6, blue, 0.35);
      }
      break;
    case 'scope':
      rect(0, -2.3, 4.7, 0.42, ink, 0, 2);
      curve(
        [
          [-0.66, -2.1, 0],
          [-1.67, -1, 0],
          [-1.7, 0.74, 0],
          [-0.57, 1.41, 0],
          [0.15, 1.41, 0],
        ],
        steel,
        0.27,
      );
      rect(0, -0.93, 3.3, 0.14, ink, 0, 1.67);
      rect(0, -0.8, 1.75, 0.08, water, 0, 0.8);
      cyl(0.26, 1.4, 0.46, 1.6, white);
      cyl(0.26, 2.26, 0.33, 0.36 + x * 0.5, ink);
      cyl(0.26, 0.24, 0.22, 0.66 + 0.64 * y, steel);
      orb(-1.73, 0, 0.38, ink, 0.32);
      break;
    case 'seed':
      if (id === 'germinate') {
        for (let i = 0; i < 20; i++) {
          const u = ((i % 5) - 2) * 1.4;
          const v = (1.5 - Math.floor(i / 5)) * 1.21;
          oval(u, v, 0.39, 0.23, brown);
          if (i < a) {
            line(u, v, u + 0.24, v + 0.52, leaf, 0.07, 0.16);
            oval(u + 0.34, v + 0.52, 0.22, 0.13, leaf);
          }
        }
      } else {
        for (const sign of [-1, 1]) {
          oval(sign * (0.9 + x * 0.81), 0, 1.32, 1.91, a === 0 ? brown : gold);
        }
        line(0, -1.28, -0.17, 0.73, jade, 0.14, 0.42);
        oval(-0.47, 0.81, 0.58, 0.28, leaf, 0.46);
      }
      break;
    default:
      return false;
  }
  g.rotation.set(0.19, -0.27, 0);
  return true;
}
