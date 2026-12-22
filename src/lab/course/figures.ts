import type { Point } from '../geometry';
import type { Tools } from './graphics';
import type { Topic } from './topic';

import { blue, gold, ink, jade, red, steel, water } from './graphics';
import { ratio } from './topic';

export function sample(t: Topic, b: number) {
  const [, , min, max, , step = 1] = t.x;
  const n = Math.min(120, Math.round((max - min) / step));
  const values = Array.from({ length: n + 1 }, (_, i) =>
    t.read(min + ((max - min) * i) / n, b),
  );
  const lo = Math.min(...values, 0);
  const hi = Math.max(...values, 0) || Number(lo === 0);
  return {
    lo,
    hi,
    values,
    normalize: (v: number) => (v - lo) / (hi - lo || 1),
  };
}
export function figures(t: Topic, tools: Tools, a: number, b: number) {
  const { g, rect, orb, line, link, circle, curve, arrow } = tools;
  const x = ratio(t.x, a);
  const y = ratio(t.y, b);
  const angle = (Math.PI * a) / 180;
  const id = t.scene;
  const full = Math.PI * 2;
  switch (t.model) {
    case 'balls': {
      let n = id === 'probability' ? a + b : 4;
      if (id === 'inherit') {
        n = 2;
      }
      for (let i = 0; i < n; i++) {
        const col = Math.min(5, n);
        let selected = i < a;
        if (id === 'inherit') {
          selected = i >= a;
        }
        if (id === 'mendel') {
          selected = i < 2 ? i < x * 2 : i - 2 < y * 2;
        }
        orb(
          ((i % col) - (col - 1) / 2) * 1.3,
          ((Math.ceil(n / col) - 1) / 2 - Math.floor(i / col)) * 1.23,
          0.57,
          selected ? red : blue,
        );
      }
      break;
    }
    case 'bars':
    case 'graph': {
      if (t.evidence) {
        const heights = id === 'richness' ? [4, 2, 6] : [2, 4, 3];
        heights.forEach((h, i) =>
          rect(
            2 * i - 2,
            h * 0.4 - 2,
            1.25,
            h * 0.8,
            i === a ? gold : jade,
            0,
            1.5,
          ),
        );
        break;
      }
      const { values, normalize } = sample(t, b);
      const pos = (v: number) => 4.4 * normalize(v) - 2.2;
      const zero = pos(0);
      line(-3.6, zero, 3.6, zero, ink);
      const origin = Math.max(-3.4, -3.4 + 6.8 * ratio(t.x, 0));
      line(origin, -2.55, origin, 2.55, ink);
      for (let i = -2; i <= 2; i++) {
        line(-3.6, i, 3.6, i, steel, 0.012, -0.06);
      }
      const points: Point[] = values.map((v, i) => [
        (6.8 * i) / (values.length - 1) - 3.4,
        pos(v),
        0.12,
      ]);
      if (t.model === 'bars') {
        for (const [i, p] of points.entries()) {
          if (values.length < 40 || i % 5 === 0) {
            rect(
              p[0],
              (p[1] + zero) / 2,
              Math.min(0.42, 5.2 / Math.min(22, values.length)),
              Math.abs(p[1] - zero) + 0.006,
              jade,
              0.08,
              0.58,
            );
          }
        }
      } else {
        curve(points, jade, 0.062);
      }
      const px = 6.8 * x - 3.4;
      const py = pos(t.read(a, b));
      line(px, zero, px, py, red, 0.025, 0.46);
      orb(px, py, 0.16, red, 0.46);
      break;
    }
    case 'orbit': {
      if (id === 'coulomb') {
        const d = 0.74 + x * 1.6;
        orb(-d, 0, 0.53, red);
        orb(d, 0, 0.53, b < 0 ? blue : red);
        for (const sign of [-1, 1]) {
          if (b) {
            arrow(sign * d, 0, sign * (d + Math.sign(b) * 0.94), 0, gold, 0.61);
          }
        }
      } else {
        const r = 1 + y * 1.5;
        circle(0, 0, r, steel);
        const q = x * full;
        orb(r * Math.cos(q), r * Math.sin(q), 0.28, jade);
        arrow(r * Math.cos(q), r * Math.sin(q), 0, 0, red);
      }
      break;
    }
    case 'polygon': {
      const r = 1.54 + y * 0.94;
      const s = id === 'ellipse' ? (r * b) / a : r;
      circle(0, 0, r, blue).scale.y = s / r;
      orb(0, 0, 0.09, ink);
      if (id === 'ellipse') {
        for (const sign of [-1, 1]) {
          orb(sign * Math.sqrt(r * r - s * s), 0, 0.133, red);
        }
      } else if (id === 'polygon') {
        for (let i = 0; i < a; i++) {
          const p = (full * i) / a;
          const q = (full * (i + 1)) / a;
          line(
            r * Math.cos(p),
            r * Math.sin(p),
            r * Math.cos(q),
            r * Math.sin(q),
            gold,
            0.063,
          );
          line(0, 0, r * Math.cos(p), r * Math.sin(p), jade, 0.028);
        }
      } else if (id === 'chord') {
        const h = (r * a) / b;
        const u = Math.sqrt(r * r - h * h);
        line(-u, h, u, h, red, 0.063);
        line(0, 0, 0, h, jade);
        line(0, 0, u, h, gold);
      } else {
        const u = r * Math.cos(angle);
        const v = r * Math.sin(angle);
        line(-3, 0, 3, 0, ink);
        line(0, -2.7, 0, 2.7, ink);
        line(0, 0, u, v, jade, 0.068, 0.12);
        if (id === 'sector') {
          for (let k = 0; k < a; k += 5) {
            const q = (k * Math.PI) / 180;
            line(0, 0, r * Math.cos(q), r * Math.sin(q), gold, 0.046);
          }
        } else {
          line(u, 0, u, v, red);
          line(0, v, u, v, gold);
        }
        orb(u, v, 0.14, red, 0.12);
      }
      break;
    }
    case 'solid': {
      const r = 0.65 + x * 1.67;
      if (id === 'sphere') {
        const shell = orb(0, 0, r, water);
        shell.material.transparent = true;
        shell.material.opacity = 0.38;
        orb(0, 0, (r * b) / a, gold);
        circle(0, 0, r, jade);
        arrow(0, 0, r, 0, red);
      } else {
        const scale = 4 / Math.max(a, b);
        const d = (scale * a) / 2;
        const h = (scale * b) / 2;
        const top = id === 'pyramid' ? 0 : d;
        rect(0, -h, 2 * d, 0.08, jade, 0, 2 * d);
        for (const i of [-1, 1]) {
          for (const j of [-1, 1]) {
            link([i * d, -h, j * d], [i * top, h, j * top], 0.05, gold);
            link([i * top, h, j * top], [-i * top, h, j * top], 0.04, blue);
            link([i * top, h, j * top], [i * top, h, -j * top], 0.04, blue);
          }
        }
        line(0, -h, 0, h, red);
        g.rotation.set(0.44, -0.55, 0);
        return true;
      }
      break;
    }
    case 'vector': {
      if (id === 'triangle') {
        const z = (Math.PI * b) / 180;
        const scale = Math.min(5, 4 * Math.sin(angle + z));
        const k = (scale * Math.sin(z)) / Math.sin(angle + z);
        const u = k * Math.cos(angle) - scale / 2;
        const h = k * Math.sin(angle);
        line(-scale / 2, -h / 2, scale / 2, -h / 2, jade, 0.074);
        line(-scale / 2, -h / 2, u, h / 2, red, 0.074);
        line(u, h / 2, scale / 2, -h / 2, blue, 0.074);
      } else if (['dot', 'forces'].includes(id)) {
        const d = id === 'forces' ? 1.4 + 0.75 * y : 1.6;
        const r = id === 'forces' ? d : 0.75 + 1.6 * y;
        const u = r * Math.cos(angle);
        const v = r * Math.sin(angle);
        arrow(-0.6, -1, d - 0.6, -1, blue);
        arrow(-0.6, -1, u - 0.6, v - 1, red);
        if (id === 'forces') {
          line(d - 0.6, -1, d + u - 0.6, v - 1, steel);
          line(u - 0.6, v - 1, d + u - 0.6, v - 1, steel);
          arrow(-0.6, -1, d + u - 0.6, v - 1, jade, 0.17);
        } else {
          line(u - 0.6, v - 1, u - 0.6, -1, gold);
        }
      } else if (id === 'reflex') {
        for (let i = 0; i < 3; i++) {
          orb(-2.5 + 2.5 * i, i === 1 ? 1 : -1, 0.56, a === i ? gold : jade);
        }
        arrow(-2.1, -0.64, -0.46, 0.64, blue);
        arrow(0.46, 0.64, 2.1, -0.64, blue);
      } else {
        const d = id === 'similar' ? Math.max(a, b) : Math.max(0.05, a);
        const h = id === 'similar' ? a / b : b;
        const s = 5 / Math.max(d, h * 1.15, id === 'similar' ? 1.15 : 0.5);
        const px = (s * d) / 2;
        const py = (s * h) / 2;
        line(-px, -py, px, -py, blue);
        const base = px - s * a;
        line(base, -py, base, py, red);
        line(base, py, px, -py, jade, 0.074);
        if (id === 'similar') {
          line(px - b * s, -py, px - b * s, -py + s, gold, 0.07);
          line(px - b * s, -py + s, px, -py, gold, 0.026);
        }
      }
      break;
    }
    default:
      return false;
  }
  g.rotation.set(0.13, -0.15, 0);
  return true;
}
