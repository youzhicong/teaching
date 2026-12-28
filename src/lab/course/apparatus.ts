import type { Point } from '../geometry';
import type { Tools } from './graphics';
import type { Topic } from './topic';

import { liftApparatus } from '../lift/apparatus';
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

export function apparatus(t: Topic, tools: Tools, a: number, b: number) {
  const { g, rect, orb, line, link, circle, cyl, curve, arrow, wheel } = tools;
  const x = ratio(t.x, a);
  const y = ratio(t.y, b);
  const v = t.read(a, b);
  const id = t.scene;
  const rad = Math.PI / 180;
  function ticks(cx: number, cy: number, n: number, width: number, z: number) {
    for (let i = 0; i <= n; i++) {
      const px = cx + width * (i / n - 0.5);
      line(px, cy, px, cy + (i % 5 ? 0.15 : 0.32), ink, 0.016, z);
    }
  }
  function gauge(cx: number, cy: number, p: number) {
    const angle = Math.PI * (0.88 - 0.76 * p);
    circle(cx, cy, 0.8, ink, 0, 0.085);
    cyl(cx, cy, 0.79, 0.1, white, -0.07).rotation.x = Math.PI / 2;
    for (let i = 0; i <= 10; i++) {
      const u = Math.PI * (0.88 - i * 0.076);
      line(
        cx + 0.58 * Math.cos(u),
        cy + 0.58 * Math.sin(u),
        cx + 0.69 * Math.cos(u),
        cy + 0.69 * Math.sin(u),
        ink,
        0.023,
        0.03,
      );
    }
    line(
      cx,
      cy - 0.16,
      cx + 0.55 * Math.cos(angle),
      cy + 0.55 * Math.sin(angle),
      red,
      0.045,
      0.09,
    );
    orb(cx, cy - 0.16, 0.1, ink, 0.1);
  }
  switch (t.model) {
    case 'block':
      rect(0, -1.23, 7.5, 0.35, ink, 0, 2.3);
      rect(0, -0.42, 1.65 + 1.5 * y, 1.3, brown, 0, 1.65);
      if (id === 'pressure') {
        arrow(0, 2.2, 0, 1.7 - 1.4 * x, red);
      } else {
        arrow(0, 0.73, 0.25 + 3 * x, 0.73, red);
        arrow(0, 0.73, -0.25 - 3 * y, 0.73, blue);
      }
      break;
    case 'circuit':
    case 'parallel': {
      // 电流表串入干路，电压表跨接被测元件，避免导线穿过仪表。
      const dual = id === 'parallel';
      const series = ['series', 'voltmeter'].includes(id);
      const measureVoltage = [
        'capacitor',
        'power',
        'resistance',
        'voltmeter',
      ].includes(id);
      const top = 1.78;
      const bottom = measureVoltage ? 0 : -1.52;
      const load = (u: number, h: number, fraction: number) => {
        const length = 0.84 + fraction * 0.91;
        rect(u, h, length, 0.51, white, 0, 0.5);
        for (const i of [-1, 0, 1]) {
          rect(
            u + (i * length) / 4,
            h,
            0.092,
            0.53,
            i === 0 ? red : brown,
            0,
            0.54,
          );
        }
      };
      for (const sign of [-1, 1]) {
        line(3 * sign, bottom, 3 * sign, top, jade, 0.074);
        orb(3 * sign, bottom, 0.119, gold);
      }
      line(-3, top, -2, top, jade, 0.074);
      line(-0.69, top, 0.72, top, jade, 0.074);
      line(2.17, top, 3, top, jade, 0.074);
      cyl(-1.4, top, 0.37, 1.2, ink).rotation.z = Math.PI / 2;
      cyl(-0.76, top, 0.35, 0.18, gold).rotation.z = Math.PI / 2;
      let current = x;
      if (['ohm', 'parallel', 'series'].includes(id)) {
        current = v / 3;
      } else if (['electrolysis', 'power', 'resistance'].includes(id)) {
        current = b / t.y[3];
      } else if (id === 'capacitor') {
        current = 1 - v / 6;
      } else if (id === 'voltmeter') {
        current = 2 / (a + b);
      } else if (id === 'electrolyte') {
        current = Number(a === 1) * 0.7;
      }
      gauge(1.44, top, current);
      const center = series ? -1.43 : 0;
      if (id === 'capacitor') {
        for (const sign of [-1, 1]) {
          line(3 * sign, bottom, 0.23 * sign, bottom, jade, 0.076);
          rect(0.23 * sign, bottom, 0.12, 1.03, sign > 0 ? red : blue, 0, 0.81);
        }
      } else {
        line(-3, bottom, 3, bottom, jade, 0.076);
        if (id === 'power') {
          orb(0, 0, 0.56, 'hsl(42,90%,' + (27 + v * 10) + '%)');
          circle(0, 0, 0.66, gold);
        } else if (['battery', 'electrolysis', 'electrolyte'].includes(id)) {
          cyl(0, -1.42, 1.24, 1.9, water, 0, 0.58);
          for (const sign of [-1, 1]) {
            rect(0.76 * sign, -1.23, 0.24, 1.79, sign === 1 ? brown : steel);
          }
        } else {
          load(center, bottom, series || dual ? x : y);
          if (series) {
            load(1.46, bottom, y);
          }
        }
      }
      if (dual) {
        line(-3, 0.16, 3, 0.16, jade, 0.074);
        load(0, 0.16, y);
      }
      if (measureVoltage) {
        const voltage = ['power', 'resistance'].includes(id) ? a : v;
        for (const sign of [-1, 1]) {
          const u = center + sign * 1.28;
          line(u, 0, u, -1.81, blue, 0.051);
          line(u, -1.81, center + sign * 0.76, -1.81, blue, 0.051);
          orb(u, 0, 0.11, red);
        }
        gauge(center, -1.81, voltage / 6);
      }
      break;
    }
    case 'coil':
      rect(0, -1.5, 7, 0.27, ink, 0, 2);
      cyl(0, 0, 0.54, 5.5, steel).rotation.z = Math.PI / 2;
      curve(
        Array.from({ length: 201 }, (_, i) => [
          -2.3 + i * 0.023,
          0.75 * Math.sin(i * Math.PI * (0.1 + 0.08 * y)),
          0.75 * Math.cos(i * Math.PI * (0.1 + 0.08 * y)),
        ]),
        brown,
        0.085,
      );
      if (v !== 0) {
        arrow(0, 1.38, Math.sign(v) * (1 + x * 2), 1.38, red);
      }
      break;
    case 'lens': {
      const u = id === 'lens' ? (3.35 * a) / Math.max(v, a) : 3;
      const d =
        id === 'lens'
          ? (3.35 * v) / Math.max(v, a)
          : 2 + (a === 0 ? 0 : a - 1.5);
      const h = 1.85 / Math.max(1, d / u);
      const lens = orb(0, 0, 2.1, water);
      lens.scale.set(0.13, 1, 0.83);
      lens.material.transparent = true;
      lens.material.opacity = 0.54;
      lens.material.depthWrite = false;
      if (id === 'lens') {
        const f = (u * d) / (u + d);
        for (const dir of [-1, 1]) {
          orb(dir * f, 0, 0.075, ink);
          line(dir * f, -0.11, dir * f, 0.11, ink, 0.026);
        }
        rect(d, 0, 0.065, 4, white, 0, 1.89, 0.44);
      }
      line(-3.7, 0, 3.7, 0, ink, 0.025);
      arrow(-u, 0, -u, h, red);
      arrow(d, 0, d, (-h * d) / u, jade);
      line(-u, h, d, (-h * d) / u, gold, 0.029, 0.42);
      line(-u, h, 0, h, red, 0.029, 0.42);
      line(0, h, d, (-h * d) / u, red, 0.029, 0.42);
      if (id === 'vision') {
        rect(2, 0, 0.08, 3.63, blue);
      }
      break;
    }
    case 'mirror':
    case 'refraction': {
      if (id === 'mirror') {
        rect(0, 0, 0.13, 4.8, water, 0, 3, 0.65);
        arrow(-0.55 - x * 2.55, -1, -0.55 - x * 2.55, 0.3 + y * 1.66, red);
        arrow(0.55 + x * 2.55, -1, 0.55 + x * 2.55, 0.3 + y * 1.66, jade);
        break;
      }
      const reflected = id === 'reflection';
      let theta = a * rad;
      let beta = v * rad;
      if (id === 'glass') {
        beta = b * rad;
      } else if (id === 'totalreflection') {
        theta = v * rad;
        beta = Math.PI / 2;
      } else if (reflected) {
        theta = (a - b) * rad;
        beta = theta;
      }
      rect(
        0,
        reflected ? -0.08 : -1.3,
        7.4,
        reflected ? 0.16 : 2.6,
        water,
        0,
        1.5,
        0.42,
      );
      line(0, -2.4, 0, 2.65, ink, 0.022);
      arrow(-2.65 * Math.sin(theta), 2.65 * Math.cos(theta), 0, 0, red, 0.08);
      arrow(
        0,
        0,
        2.65 * Math.sin(beta),
        2.65 * Math.cos(beta) * (reflected ? 1 : -1),
        gold,
        0.08,
      );
      break;
    }
    case 'prism':
      cyl(0, 0, 1.45, 2.6, water, 0, 0.62, 0.04);
      line(-3.5, 0, 0, 0, gold, 0.105);
      for (const [i, color] of [red, gold, leaf, blue, purple].entries()) {
        line(0, 0, 3.48, (i - 2) * (0.35 + x * 0.51), color, 0.058);
      }
      break;
    case 'projectile': {
      let f = Math.sqrt(x);
      if (id === 'projectile') {
        f = x;
      } else if (id === 'fall') {
        f = Math.sqrt(v / 45);
      }
      const offset = id === 'projectile' ? (5.6 * b) / 12 : 0;
      const start = offset ? -2.8 : 0;
      rect(0, -2.45, 7, 0.16, steel, 0, 1.5);
      for (let i = 0; i <= 10; i++) {
        const p = i / 10;
        orb(start + offset * p, 2.05 - 4 * p * p, 0.064, blue);
      }
      orb(start + offset * f, 2.05 - 4 * f * f, 0.31, red);
      if (offset) {
        orb(start, 2.05 - 4 * f * f, 0.23, jade);
      }
      break;
    }
    case 'pulley': {
      rect(0, 2.5, 5, 0.3, steel);
      const k = -0.22 - 0.38 * x;
      wheel(0, k, 0.62);
      curve(
        [
          [-0.73, 2.4, 0],
          [-0.73, k, 0],
          [-0.5, k - 0.53, 0],
          [0, k - 0.73, 0],
          [0.5, k - 0.53, 0],
          [0.73, k, 0],
          [0.73, 1.55, 0],
        ],
        brown,
        0.045,
      );
      arrow(0.73, 1.45, 0.73, 2.13, red);
      line(0, k, 0, k - 1.26, ink);
      cyl(0, k - 1.55, 0.42 + x * 0.56, 0.62, jade);
      break;
    }
    case 'ruler': {
      rect(0, -0.66, 7.6, 1.15, gold, 0, 0.27);
      ticks(0, -0.6, 60, 7.2, 0.15);
      const l = id === 'ruler' ? b * 0.6 - 3.6 : -3.6;
      const r = id === 'ruler' ? a * 0.6 - 3.6 : 7 * x - 3.2;
      line(l, 0.45, r, 0.45, jade, id === 'ruler' ? 0.21 : 0.06 + y * 0.22);
      for (const pos of [l, r]) {
        line(pos, -0.65, pos, 1.2, red, 0.035, 0.24);
        orb(pos, 1.2, 0.095, red, 0.24);
      }
      break;
    }
    case 'scale':
      rect(0, -2, 5.1, 0.46, ink, 0, 1.8);
      cyl(0, -0.5, 0.47, 2.7, steel, 0, 1, 0.18);
      rect(0, 0.75, 6, 0.22, brown);
      gauge(0, 1.35, id === 'balance' ? 0.5 : 0.5 - y * 0.25);
      for (const sign of [-1, 1]) {
        const k = sign * 2.56;
        cyl(k, -0.78, 1.03, 0.16, gold);
        for (const d of [-1, 1]) {
          link([k, 0.8, 0], [k + d * 0.92, -0.73, 0], 0.027, ink);
        }
        cyl(k, -0.65 + 0.42 * x, 0.5, 0.1 + 0.84 * x, sign < 0 ? jade : steel);
      }
      rect(y * 2.4 - 1.2, 0.67, 0.39, 0.54, red, 0.32);
      break;
    case 'spring': {
      if (id === 'weight') {
        liftApparatus(tools, b, t.read(0, b), v);
        break;
      }
      const end = id === 'shm' ? -0.45 + v / 7 : -0.2 - 1.45 * x;
      rect(0, 2.55, 3.8, 0.22, ink, 0, 1.3);
      curve(
        Array.from({ length: 145 }, (_, i) => [
          0.36 * Math.sin((i * Math.PI) / 8),
          2.44 + ((end - 2.44) * i) / 144,
          0.36 * Math.cos((i * Math.PI) / 8),
        ]),
        steel,
        0.076,
      );
      cyl(0, end - 0.46, 0.4 + y * 0.3, 0.88, jade);
      rect(1.16, 0, 0.26, 4.8, white);
      for (let i = 0; i <= 20; i++) {
        line(
          1,
          2.3 - i * 0.23,
          i % 5 ? 1.25 : 1.45,
          2.3 - i * 0.23,
          ink,
          0.015,
          0.21,
        );
      }
      arrow(0.35, end, 1.1, end, red, 0.33);
      break;
    }
    case 'track': {
      const k = 4.4 * x - 2.65;
      rect(0, -1.3, 8, 0.26, steel, 0, 1.8);
      ticks(0, -1.4, 40, 7.8, 0.93);
      function cart(pos: number, color: string, load: number) {
        rect(pos, -0.6, 1.46, 0.52, color, 0, 1.06);
        rect(pos, -0.34 + load / 2, 0.92, load + 0.08, gold, 0, 0.7);
        for (const d of [-1, 1]) {
          wheel(pos + 0.47 * d, -0.89, 0.27, 0.56);
          wheel(pos + 0.47 * d, -0.89, 0.27, -0.56);
        }
      }
      cart(k, jade, y);
      if (id === 'momentum') {
        cart(3.05, red, 0.46);
      }
      arrow(k, 1.1, k + 0.55 + 1.1 * x, 1.1, red);
      break;
    }
    case 'wave': {
      if (id === 'interference') {
        const space = 0.12 + Math.min(0.8, v * 0.18);
        rect(0, 0, 7.7, 3.9, ink);
        for (let i = -20; i <= 20; i++) {
          if (Math.abs(i * space) < 3.77) {
            rect(
              i * space,
              0,
              space * 0.42,
              3.5,
              x < 0.3 ? purple : gold,
              0.3,
              0.04,
            );
          }
        }
        break;
      }
      let freq = 1 + x * 3;
      if (id === 'wave') {
        freq = Math.min(12, 4 / v);
      } else if (id === 'ac') {
        freq = 2;
      } else if (id === 'sound') {
        freq = v / 190;
      }
      let height = id === 'resonance' ? 0.28 * v : 1 + y * 0.4;
      if (id === 'ac') {
        height = b * 0.21;
      }
      line(-3.6, 0, 3.6, 0, steel);
      const points: Point[] = Array.from({ length: 151 }, (_, i) => [
        (i * 7) / 150 - 3.5,
        height * Math.sin((i / 150) * Math.PI * 2 * freq),
        0,
      ]);
      curve(points, jade, 0.067);
      if (id === 'ac') {
        orb(7 * x - 3.5, v * 0.21, 0.18, red);
      } else {
        orb(0, points[75]?.[1] ?? 0, 0.18, red);
      }
      break;
    }
    default:
      return false;
  }
  g.rotation.set(0.17, -0.18, 0);
  return true;
}
