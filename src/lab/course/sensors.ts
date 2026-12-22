import type { Tools } from './graphics';
import type { Topic } from './topic';

import { blue, brown, gold, ink, jade, red, steel, white } from './graphics';
import { ratio } from './topic';

export function sensors(t: Topic, pen: Tools, a: number, b: number) {
  const { g, line, orb, arrow, rect, circle, cyl, curve } = pen;
  const x = ratio(t.x, a);
  const y = ratio(t.y, b);
  const value = t.read(a, b);
  const id = t.scene;
  switch (t.model) {
    case 'fringe': {
      const grating = id === 'grating';
      const wave = grating ? a : b;
      const hue = 'hsl(' + (270 - (wave - 400) * 0.9) + ',92%,52%)';
      const gap = grating
        ? 3.9 * Math.tan((value * Math.PI) / 180)
        : 0.06 * value;
      rect(3, 0, 0.19, 5.28, ink, 0, 1.8);
      if (grating) {
        for (let i = -3; i <= 3; i++) {
          rect(-2, i * (0.32 + 0.39 * y), 0.24, 0.18, steel, 0, 1.7);
        }
      } else {
        for (const d of [-1, 1]) {
          rect(-2, d * (1.25 + 0.48 * x), 0.24, 2.31, steel, 0, 1.65);
        }
      }
      line(-4, 0, -2, 0, hue, 0.12);
      for (const d of [-1, 0, 1]) {
        const h = d * Math.min(2.41, gap);
        line(-2, 0, 2.85, h, hue, 0.046);
        const w = d === 0 ? gap : gap * 0.27;
        rect(2.85, h, 0.22, grating ? 0.126 : w, hue, 0, 1.59);
      }
      g.rotation.set(0.21, 0.4, 0);
      break;
    }
    case 'ramp': {
      if (id === 'workpower') {
        for (let i = 0; i < 8; i++) {
          rect(
            i * 0.76 - 2.66,
            -2.25 + 0.24 * (i + 1),
            0.75,
            0.48 * (i + 1),
            i % 2 ? jade : blue,
            0,
            1.2,
          );
        }
        orb(2.65, 2, 0.32 + 0.21 * y, gold);
        arrow(-2.67, -1.34, 2.02, 1.97, red);
        arrow(-3.17, -2.21, -3.17, -2.21 + (3.5 * 4) / a, blue);
      } else {
        const angle = id === 'ramp' ? Math.asin(0.8 / a) : (a * Math.PI) / 180;
        const c = Math.cos(angle);
        const s = Math.sin(angle);
        const len = id === 'ramp' ? 1.1 * a : 4.13;
        const w = (len * c) / 2;
        const h = (len * s) / 2;
        line(-w, -h, w, -h, ink);
        line(w, -h, w, h, steel);
        rect(0, 0, len, 0.18, jade, 0, 1.42).rotation.z = angle;
        const u = -0.43 * s;
        const v = 0.43 * c;
        rect(u, v, 0.96, 0.68, gold, 0, 1).rotation.z = angle;
        const d = id === 'ramp' ? 1.3 : 0.7 + y;
        arrow(u, v, u, v - d, red, 0.61);
        arrow(u, v, u - d * s * c, v - d * s * s, blue, 0.61);
        if (id === 'incline') {
          arrow(u, v, u + d * c * s, v - d * c * c, jade, 0.61);
        } else {
          arrow(
            u,
            v,
            u + d * c * (s + b * c),
            v + d * s * (s + b * c),
            jade,
            0.61,
          );
        }
      }
      g.rotation.x = 0.19;
      break;
    }
    case 'sensor': {
      const light = id === 'nightlight';
      const lit = light ? value > 0 : a >= 25;
      rect(0, -1.7, 6.5, 0.4, ink, 0, 2.6);
      for (const d of [-1, 1]) {
        cyl(d * 2, -1.26, 0.64, 0.5, steel);
        cyl(d * 2, -0.79, 0.42, 0.45, ink);
        line(d * 2, -0.98, d * 2, -0.34, steel, 0.08);
      }
      orb(-2, 0.2, 0.72, light ? blue : red);
      for (let i = -2; i <= 2; i++) {
        line(-2.41, i * 0.19 + 0.2, -1.59, i * 0.19 + 0.2, gold, 0.046, 0.63);
      }
      if (light) {
        orb(-3.06, 2, 0.16 + 0.5 * x, gold);
        for (let i = 0; i < 3; i++) {
          arrow(-3.04 + i * 0.4, 1.53, -2.66 + i * 0.4, 0.95, gold);
        }
        const bulb = orb(2, 0.36, 0.94, lit ? gold : steel);
        if (lit) {
          bulb.material.emissive.set('rgb(218,131,13)');
          for (let i = 0; i < 7; i++) {
            const u = (i * Math.PI) / 6;
            line(
              2 + 1.15 * Math.cos(u),
              0.36 + 1.15 * Math.sin(u),
              2 + 1.51 * Math.cos(u),
              0.36 + 1.51 * Math.sin(u),
              gold,
            );
          }
        }
      } else {
        circle(2, 0.24, 0.94, ink, 0, 0.12);
        orb(2, 0.24, 0.91, white).scale.z = 0.13;
        const u = 2.8 - (2.46 * value) / t.read(0, 20);
        arrow(
          2,
          0.06,
          2 + 0.69 * Math.cos(u),
          0.06 + 0.69 * Math.sin(u),
          red,
          0.18,
        );
      }
      rect(0, 0, 0.48, 3.74, white, 0, 0.27);
      rect(
        0,
        -1.5 + 1.6 * x,
        0.26,
        3.2 * x + 0.02,
        light ? gold : red,
        0.21,
        0.16,
      );
      if (light) {
        line(
          -0.46,
          (3.2 * b) / 500 - 1.5,
          0.46,
          (3.2 * b) / 500 - 1.5,
          jade,
          0.075,
          0.4,
        );
      }
      g.rotation.set(0.14, -0.12, 0);
      break;
    }
    case 'slider': {
      const pos = 5 * x - 2.5;
      rect(0, -1, 6.7, 0.32, ink, 0, 1.62);
      for (const d of [-1, 1]) {
        rect(d * 2.86, 0, 0.24, 1.95, steel, 0, 1.2);
        orb(d * 2.86, 1.11, 0.2, red);
      }
      line(-2.82, 0.8, 2.82, 0.8, steel, 0.09);
      line(-2.75, -0.23, 2.75, -0.23, white, 0.53);
      for (let i = 0; i <= 40; i++) {
        const u = i / 8 - 2.5;
        circle(u, -0.23, 0.56, u <= pos ? red : brown, 0, 0.048).rotation.y =
          Math.PI / 2;
      }
      rect(pos, 0.84, 0.42, 0.45, jade, 0, 0.54);
      line(pos, 0.79, pos, 0.27, gold, 0.12);
      curve(
        [
          [-2.54, -0.23, 0],
          [-3.4, -0.57, 0],
          [-3.36, -1.86, 0],
          [-1, -2, 0],
        ],
        blue,
      );
      curve(
        [
          [2.86, 1.11, 0],
          [3.63, 0.91, 0],
          [3.52, -1.7, 0],
          [1, -2, 0],
        ],
        red,
      );
      line(-1, -2, 1, -2, steel, 0.09);
      line(-0.84, -2, 0.84, -2, gold, 0.19 + 0.14 * y);
      g.rotation.set(0.27, -0.22, 0);
      break;
    }
    case 'swing': {
      rect(-0.9, 2.35, 3.6, 0.18, ink);
      rect(-2.6, 0, 0.15, 4.86, steel);
      rect(-2, -2.46, 2.3, 0.18, ink, 0, 1.9);
      const l = (4.15 * a) / 150;
      line(0, 2.25, 0, 2.25 - l, brown, 0.034);
      orb(0, 2.25 - l, 0.29, gold);
      line(-0.67, 2.25, -0.67, 2.25 - l, red);
      for (const v of [2.25, 2.25 - l]) {
        line(-0.95, v, -0.42, v, red);
      }
      circle(2.13, 0, 1.17, ink, 0, 0.12);
      orb(2.13, 0, 1.14, white).scale.z = 0.18;
      for (let i = 0; i < 60; i += 5) {
        const u = (Math.PI * i) / 30;
        line(
          2.13 + Math.sin(u),
          Math.cos(u),
          2.13 + 0.83 * Math.sin(u),
          0.83 * Math.cos(u),
          ink,
          0.035,
          0.15,
        );
      }
      arrow(
        2.13,
        0,
        2.13 + 0.86 * Math.sin((b * Math.PI) / 30),
        0.86 * Math.cos((b * Math.PI) / 30),
        red,
        0.22,
      );
      break;
    }
    default:
      return false;
  }
  return true;
}
