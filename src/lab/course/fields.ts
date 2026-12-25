import type { Point } from '../geometry';
import type { Tools } from './graphics';
import type { Topic } from './topic';

import { blue, gold, ink, jade, red, steel, water, white } from './graphics';
import { ratio } from './topic';

export function fields(t: Topic, pen: Tools, a: number, b: number) {
  const { g, line, orb, arrow, rect, curve, circle, cyl, wheel } = pen;
  const x = ratio(t.x, a);
  const y = ratio(t.y, b);
  const v = t.read(a, b);
  const id = t.scene;
  switch (t.model) {
    case 'beam': {
      for (const d of [-1, 1]) {
        const color = d === 1 ? red : blue;
        rect(0, d * 2, 4, 0.19, a ? color : steel, 0, 1.3);
      }
      if (a) {
        for (let i = -2; i <= 2; i++) {
          arrow(i, 1.84, i, -1.84, steel);
        }
      }
      line(-3.81, 0, -2, 0, gold);
      curve(
        Array.from({ length: 49 }, (_, i): Point => [
          -2 + i / 12,
          v * 0.1 * (i / 48) ** 2,
          0.21,
        ]),
        gold,
        0.062,
      );
      orb(2, 0.1 * v, 0.16, ink, 0.22);
      break;
    }
    case 'capillary': {
      rect(0, -1.69, 6.55, 1.28, water, 0, 2.52, 0.72);
      for (const d of [-1, 1]) {
        const r = d < 0 ? 0.5 : a;
        const h = d < 0 ? t.read(0.5, b) : v;
        cyl(d * 1.36, 0.35, 0.49 * r + 0.13, 4.55, water, 0, 0.24);
        const length = 0.69 + 0.042 * h;
        cyl(d * 1.36, -1.74 + length / 2, 0.49 * r + 0.09, length, blue);
      }
      g.rotation.x = 0.14;
      break;
    }
    case 'chargepair': {
      rect(0, 2, 6.47, 0.25, steel);
      for (const d of [-1, 1]) {
        const u = d * (a === 1 ? 2.41 : 0.85);
        line(d * 1.67, 1.96, u, -0.81, ink);
        const neutral = a === 2 && d === 1;
        const color = a === 0 && d === 1 ? blue : red;
        orb(u, -0.81, 0.67, neutral ? steel : color);
        if (neutral) {
          orb(u - 0.26, -0.81, 0.17, blue, 0.63);
          orb(u + 0.26, -0.81, 0.17, red, 0.63);
        } else {
          line(u - 0.27, -0.81, u + 0.27, -0.81, white, 0.06, 0.68);
          if (color === red) {
            line(u, -1.1, u, -0.52, white, 0.06, 0.68);
          }
        }
      }
      break;
    }
    case 'doppler': {
      const w = 0.37 + 0.32 * (1 - y);
      for (let i = 1; i <= 4; i++) {
        circle(-0.93 - (i * w * a) / 340, 0, w * i, blue);
      }
      orb(-0.93, 0, 0.25, red);
      arrow(-0.93, 0, -0.93 + a / 92, 0, gold, 0.3);
      orb(3.31, 0.55, 0.38, ink);
      rect(3.31, -0.36, 0.49, 1.05, jade);
      break;
    }
    case 'engine': {
      const phase = (a * b * Math.PI) / 30;
      const u = 0.86 * Math.sin(phase);
      const v0 = 0.86 * Math.cos(phase);
      const h = v0 - 1.25 + Math.sqrt(2.25 ** 2 - u ** 2);
      wheel(0, -1.25, 0.86);
      line(u, v0 - 1.25, 0, h, steel, 0.17, 0.28);
      orb(u, v0 - 1.25, 0.19, red, 0.41);
      rect(0, h, 1.79, 0.41, jade, 0, 1.31);
      rect(0, (h + 2.55) / 2, 1.78, 2.55 - h, water, 0, 1.28, 0.4);
      for (const d of [-1, 1]) {
        rect(d, 1.17, 0.2, 3.09, ink, 0, 1.34);
      }
      line(-0.99, 2.64, 0.99, 2.64, steel, 0.16);
      arrow(1.71, -2, 1.71, -2 + 4 * x, gold);
      break;
    }
    case 'fault': {
      const fault = id === 'fault';
      const dark = a === 1;
      const live = dark ? steel : gold;
      line(-3, -1.7, 3, -1.7, ink, 0.076);
      for (const d of [-1, 1]) {
        line(d * 3, -1.71, d * 3, 0.65, ink, 0.075);
        line(d * 3, 0.65, d * 2.16, 0.65, ink, 0.075);
        const center = d * 1.41;
        if (!fault && d < 0) {
          rect(center, 0.65, 1.54, 0.41, [steel, white, ink][a] ?? ink);
        } else {
          const off = fault && a === 2 && d < 0;
          const bulb = orb(center, 0.65, 0.68, off ? steel : live);
          if (!off && !dark) {
            bulb.material.emissive.set(
              fault && a === 2 ? 'rgb(224 160 21)' : 'rgb(137 68 14)',
            );
          }
          circle(center, 0.65, 0.73, ink);
          if (fault && a === 2 && d < 0) {
            line(-2.18, 0.65, -2.18, -0.54, red);
            line(-2.18, -0.54, -0.64, -0.54, red);
            line(-0.64, -0.54, -0.64, 0.65, red);
          }
        }
      }
      line(-0.74, 0.65, 0.74, 0.65, ink, 0.074);
      rect(0, -1.7, 1.92, 0.72, jade);
      rect(0.73, -1.7, 0.47, 0.71, gold, 0.12);
      if (!dark) {
        arrow(2.66, -1.28, 2.66, a === 2 && !fault ? -0.8 : 0.19, red);
      }
      break;
    }
    case 'field': {
      if (id === 'equipotential') {
        for (let i = 0; i < 12; i++) {
          const u = (i * Math.PI) / 6;
          arrow(0, 0, 2.61 * Math.cos(u), 2.61 * Math.sin(u), blue);
        }
        for (let i = 1; i <= 4; i++) {
          circle(0, 0, i * 0.62, steel);
        }
        orb(0, 0, 0.16 + y * 0.27, red);
        circle(0, 0, a * 0.062, gold, 0.17, 0.07);
        orb(a * 0.062, 0, 0.13, jade, 0.25);
      } else {
        rect(-0.85, -1.11, 1.7, 0.68, blue);
        rect(0.85, -1.11, 1.7, 0.68, red);
        for (const d of [-1, 1]) {
          for (let i = 0; i < 3; i++) {
            const h = (1.3 + i * 0.84) * d;
            curve(
              [
                [1.55, -1.11, 0],
                [1.84 + i * 0.48, -1.11 + h * 0.51, 0],
                [0, -1.11 + h, 0],
                [-1.84 - i * 0.48, -1.11 + h * 0.51, 0],
                [-1.55, -1.11, 0],
              ],
              steel,
              0.024,
            );
          }
        }
        const px = a * 0.74;
        const py = b * 0.74 - 1.11;
        const u = (v * Math.PI) / 180;
        circle(px, py, 0.56, ink, 0.43);
        arrow(
          px,
          py,
          px + 0.51 * Math.cos(u),
          py + 0.51 * Math.sin(u),
          red,
          0.45,
        );
        line(
          px,
          py,
          px - 0.49 * Math.cos(u),
          py - 0.49 * Math.sin(u),
          blue,
          0.055,
          0.45,
        );
        g.position.y = 0.49;
        g.scale.setScalar(0.85);
      }
      break;
    }
    case 'film': {
      cyl(0, -0.76, 2.97, 0.51, water, 0, 0.63);
      cyl(
        0,
        -0.47 + v * 0.18,
        2.68 * Math.sqrt(b / 1000),
        0.02 + v * 0.36,
        gold,
      );
      g.rotation.x = 0.52;
      break;
    }
    case 'immersion': {
      rect(0, 0, 5.7, 4.86, water, 0, 2.61, 0.23);
      line(-2.84, 2.43, 2.84, 2.43, blue);
      const h = 2.43 - 0.1 * a;
      const w = 1.39 + 1.8 * y;
      rect(0, h + 0.5, w, 1, gold, 0, w * 0.68);
      for (let i = -1; i <= 1; i++) {
        const u = i * w * 0.32;
        arrow(u, h + 1 + 0.041 * (a - 10), u, h + 1, red, 1.12);
        arrow(u, h - 0.041 * a, u, h, blue, 1.12);
      }
      g.scale.setScalar(0.79);
      g.position.y = 0.39;
      break;
    }
    case 'orbitfield': {
      for (let i = -3; i <= 3; i++) {
        for (let j = -2; j <= 2; j++) {
          line(
            i - 0.11,
            j - 0.11,
            i + 0.11,
            j + 0.11,
            steel,
            0.016 + y * 0.034,
          );
          line(
            i - 0.11,
            j + 0.11,
            i + 0.11,
            j - 0.11,
            steel,
            0.016 + y * 0.034,
          );
        }
      }
      const r = v * 0.062;
      circle(0, 0, r, blue);
      orb(r, 0, 0.123, red, 0.1);
      arrow(r, 0, r, 1.33, gold);
      arrow(r, 0, 0, 0, jade);
      break;
    }
    case 'thermalrod': {
      for (let i = 0; i < 28; i++) {
        const color = 'hsl(' + (216 - 214 * x * (1 - i / 27)) + ',78%,54%)';
        rect(-3.24 + i * 0.24, 0, 0.24, 0.97, color, 0, 1.16);
      }
      arrow(-3.2, 1.35, -3.2 + (6.4 * v) / 24, 1.35, red);
      for (const d of [-1, 1]) {
        rect(3.46 * d, 0, 0.54, 2.74, d < 0 ? red : blue, 0, 1.84);
      }
      break;
    }
    case 'trolleys': {
      line(-3.75, -1.32, 3.75, -1.32, steel, 0.12);
      for (const d of [-1, 1]) {
        const c = d * 1.38;
        const color = d < 0 ? blue : jade;
        for (const sign of [-1, 1]) {
          wheel(c + sign * 0.74, -0.91, 0.32, 0.43);
        }
        rect(c, -0.26, 2.32, 0.67, color, 0, 0.78);
        let size = 1;
        if (id !== 'collision') {
          size = d > 0 ? b : 1;
          if (id === 'thirdlaw' && d < 0) {
            size = a;
          }
        }
        rect(c, 0.11 + 0.073 * size, 1.4, 0.146 * size, gold, 0, 0.65);
        let length = 1.83;
        if (id === 'actionpair') {
          length = 2.6 * x;
        }
        if (id === 'collision') {
          const speed = d < 0 ? b - v : v;
          arrow(c - 0.9, 1.24, c - 0.9 + speed * 0.4, 1.24, color);
        } else {
          arrow(0, 1.92, length * d, 1.92, color);
        }
      }
      line(-0.26, -0.26, 0.26, -0.26, red, 0.12);
      break;
    }
    default:
      return false;
  }
  return true;
}
