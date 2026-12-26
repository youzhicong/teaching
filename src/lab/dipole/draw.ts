import type { Point } from '../workshop/drawing';
import type { Setup } from './model';

import { Vector3 } from 'three';

import { Desk } from '../workshop/drawing';
import { axes, chain, molecules } from './model';

export const width = 928;
export const height = 452;
export const home = { yaw: 0, tilt: 0.35 };
export interface View {
  yaw: number;
  tilt: number;
}
export interface Hit {
  x: number;
  y: number;
  index: number;
}
const hues = ['rgb(110 224 254)', 'rgb(147 246 179)', 'rgb(246 170 249)'];
const gold = 'rgb(255 211 99)';
const white = 'rgb(234 247 255)';
const ice = 'rgb(180 212 230)';
const navy = 'rgb(9 30 49)';
const silver = [
  'rgb(82 122 154)',
  'rgb(216 247 255)',
  'rgb(168 215 238)',
  'rgb(71 110 132)',
];
const palette = {
  C: ['rgb(201 226 241)', 'rgb(95 131 155)', 'rgb(55 80 105)', 'rgb(17 33 55)'],
  H: ['white', 'rgb(224 241 254)', 'rgb(199 219 239)', 'rgb(116 160 187)'],
  O: ['rgb(255 212 185)', 'rgb(248 110 80)', 'rgb(189 58 53)', 'rgb(98 30 48)'],
  N: [
    'rgb(172 231 255)',
    'rgb(78 154 252)',
    'rgb(40 85 204)',
    'rgb(16 46 108)',
  ],
};
function text(
  c: CanvasRenderingContext2D,
  message: string,
  x: number,
  y: number,
  size: number,
  color = white,
) {
  c.font = '600 ' + size + 'px "Microsoft YaHei",sans-serif';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillStyle = color;
  c.fillText(message, x, y);
}
function point(x: number, y: number): Point {
  return { x, y, depth: 0 };
}
function arrow(d: Desk, u: Point, v: Point, color: string, thick = 5) {
  const dist = Math.hypot(u.x - v.x, u.y - v.y);
  if (dist < 4) {
    return;
  }
  const x = (v.x - u.x) / dist;
  const y = (v.y - u.y) / dist;
  const head = Math.min(16, dist * 0.48);
  const base = point(v.x - x * head, v.y - y * head);
  d.line(u, base, thick, color);
  d.polygon(
    [
      v,
      point(base.x - y * head * 0.56, base.y + x * head * 0.56),
      point(base.x + y * head * 0.56, base.y - x * head * 0.56),
    ],
    color,
  );
}
function side(
  c: CanvasRenderingContext2D,
  s: Setup,
  view: View,
  progress: null | number,
) {
  const d = new Desk(c, width, height, view.yaw, view.tilt, 1);
  c.fillStyle = 'rgb(6 25 43)';
  c.beginPath();
  c.roundRect(555, 16, 357, 420, 18);
  c.fill();
  text(c, '箭头首尾相接', 733, 52, 24);
  if (progress === null) {
    text(c, '?', 733, 193, 86, gold);
    text(c, '先画箭头，判断极性', 733, 280, 23);
    text(c, '记录后由老师揭晓', 733, 320, 21, ice);
    return;
  }
  const t = chain(s);
  const points = t.points.map((p) => d.project(p));
  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  const dx = Math.max(...xs) - Math.min(...xs);
  const dy = Math.max(...ys) - Math.min(...ys);
  const scale = Math.min(150, 220 / (dx || 1), 188 / (dy || 1));
  const centerX = (Math.max(...xs) + Math.min(...xs)) / 2;
  const centerY = (Math.max(...ys) + Math.min(...ys)) / 2;
  const steps = points.map((p) =>
    point(733 + (p.x - centerX) * scale, 205 + (p.y - centerY) * scale),
  );
  const first = steps[0];
  const last = steps.at(-1);
  if (!first || !last) {
    return;
  }
  for (let i = -4; i <= 4; i++) {
    d.line(
      point(733 + i * 33, 80),
      point(733 + i * 33, 327),
      1,
      'rgb(34 62 80)',
    );
    d.line(
      point(583, 205 + i * 29),
      point(883, 205 + i * 29),
      1,
      'rgb(34 62 80)',
    );
  }
  const projected = Math.hypot(first.x - last.x, first.y - last.y);
  const closed = projected < 0.01;
  const done = progress >= 1;
  // 同一直线上往返的两条箭头保留各自的方向。用宽底色及窄顶色区分重叠线。
  for (const [i, p] of steps.entries()) {
    const q = steps[i + 1];
    const part = Math.min(1, Math.max(0, progress * (steps.length - 1) - i));
    if (!q || !part || !s.directions[i]) {
      continue;
    }
    const tip = point(p.x + (q.x - p.x) * part, p.y + (q.y - p.y) * part);
    const color = hues[i] ?? ice;
    const dist = Math.hypot(q.x - p.x, q.y - p.y);
    if (dist < 1) {
      continue;
    }
    arrow(d, p, tip, color, i === 0 ? 8 : 4.5);
    const sideX = ((q.y - p.y) * 22) / dist;
    const sideY = ((p.x - q.x) * 22) / dist;
    text(
      c,
      String(i + 1),
      (q.x + p.x) / 2 + sideX,
      (q.y + p.y) / 2 + sideY,
      20,
      color,
    );
  }
  if (done && t.complete && !closed) {
    arrow(d, first, last, gold, 4);
  }
  d.dot(first, 7, navy, gold, 3);
  if (done && t.complete) {
    d.dot(last, 4, gold);
  }
  if (!done) {
    text(c, '按编号依次平移', 733, 360, 22, ice);
  } else if (!t.complete) {
    text(c, '有箭头未画', 733, 360, 22, gold);
  } else if (closed && t.polar) {
    text(c, '投影闭合，空间仍有合量', 733, 360, 21, gold);
  } else if (!t.polar) {
    text(c, '起点与终点重合', 733, 360, 22, gold);
  } else {
    text(c, '黄箭头为合向量的投影', 733, 360, 21, gold);
  }
  const value = done && t.complete ? t.magnitude.toFixed(2) : '—';
  text(c, '空间合量  ' + value, 733, 401, 25, white);
}
export function draw(
  c: CanvasRenderingContext2D,
  s: Setup,
  view: View,
  progress: null | number,
) {
  const d = new Desk(c, width, height, view.yaw, view.tilt, 1);
  const m = molecules[s.kind];
  c.fillStyle = d.gradient(0, 0, 0, height, ['rgb(24 68 89)', 'rgb(7 30 51)']);
  c.beginPath();
  c.roundRect(0, 0, width, height, 24);
  c.fill();
  const hits: Hit[] = [];
  const vectors = axes(s.kind, s.angle);
  const points = [new Vector3(), ...vectors];
  const projected = points.map((p) => d.project(p));
  const xs = projected.map((p) => p.x);
  const ys = projected.map((p) => p.y);
  const midX = (Math.max(...xs) + Math.min(...xs)) / 2;
  const midY = (Math.max(...ys) + Math.min(...ys)) / 2;
  const scale = Math.min(
    193,
    383 / (Math.max(...xs) - Math.min(...xs) || 1),
    205 / (Math.max(...ys) - Math.min(...ys) || 1),
  );
  d.cx = 274 - (midX - width / 2) * scale;
  d.cy = 218 - (midY - height / 2) * scale;
  d.scale = scale;
  const origin = d.point(0, 0, 0);
  const ends = vectors.map((v) => d.project(v));
  const centerRadius = 45;
  const endRadius = s.kind === 'co2' ? 38 : 32;
  const layers: { depth: number; paint: () => void }[] = [];
  d.shadow(point(278, 373), 193, 17);
  if (s.kind === 'ammonia') {
    d.polygon(ends, 'rgba(130,212,255,.10)', 'rgba(160,224,252,.46)', 1.7);
  }
  // 沿前两根键所在的平面画角弧，转动后保留正交投影的形变。
  const [left, right] = vectors;
  if (left && right) {
    const bisector = left.clone().add(right).normalize();
    if (!bisector.lengthSq()) {
      bisector.set(0, -1, 0);
    }
    const across = right.clone().sub(left).normalize();
    const arc = Array.from({ length: 41 }, (_, i) => {
      const t = ((i / 40 - 0.5) * s.angle * Math.PI) / 180;
      const v = bisector
        .clone()
        .multiplyScalar(0.45 * Math.cos(t))
        .addScaledVector(across, 0.45 * Math.sin(t));
      return d.project(v);
    });
    d.polygon([origin, ...arc], 'rgba(255,211,99,.08)');
    for (const [i, p] of arc.entries()) {
      const q = arc[i + 1];
      if (q) {
        d.line(p, q, 2.3, 'rgba(255,211,99,.80)');
      }
    }
  }
  for (const [i, p] of [origin, ...ends].entries()) {
    const element = i ? m.end : m.center;
    layers.push({
      depth: p.depth,
      paint: () => {
        d.jewel(p, i ? endRadius : centerRadius, palette[element]);
        text(
          c,
          element,
          p.x,
          p.y + 2,
          i ? 30 : 38,
          element === 'H' ? navy : 'white',
        );
      },
    });
  }
  for (const [i, p] of ends.entries()) {
    const n = Math.hypot(p.x - origin.x, p.y - origin.y);
    const vx = (p.x - origin.x) / (n || 1);
    const vy = (p.y - origin.y) / (n || 1);
    const mid = point((origin.x + p.x) / 2, (origin.y + p.y) / 2);
    const color = hues[i] ?? ice;
    const sign = s.directions[i] ?? 0;
    const tag = point(mid.x + vy * 31, mid.y - vx * 31);
    const u = point(origin.x + vx * 32, origin.y + vy * 32);
    const v = point(p.x - vx * (endRadius - 10), p.y - vy * (endRadius - 10));
    if (n < 62) {
      continue;
    }
    layers.push({
      depth: p.depth / 2,
      paint: () => {
        for (const shift of s.kind === 'co2' ? [-8, 8] : [0]) {
          const offset = (a: Point) =>
            point(a.x - vy * shift, a.y + vx * shift);
          d.metal(offset(u), offset(v), s.kind === 'co2' ? 10 : 15, silver);
        }
        if (n > centerRadius + endRadius + 13) {
          const a = point(
            origin.x + vx * (centerRadius + 4),
            origin.y + vy * (centerRadius + 4),
          );
          const b = point(
            p.x - vx * (endRadius + 4),
            p.y - vy * (endRadius + 4),
          );
          if (sign) {
            d.line(a, b, 11, navy);
            arrow(d, sign === 1 ? a : b, sign === 1 ? b : a, color, 5);
          }
        }
      },
    });
    if (n > 82) {
      hits.push(
        { index: i, x: mid.x, y: mid.y },
        { index: i, x: tag.x, y: tag.y },
      );
      layers.push({
        depth: 5,
        paint: () => {
          d.dot(tag, 15, navy, color, 2);
          text(c, String(i + 1), tag.x, tag.y, 19, color);
        },
      });
    }
  }
  for (const piece of layers.sort((a, b) => a.depth - b.depth)) {
    piece.paint();
  }
  text(c, m.formula + '   ·   ' + s.angle + '°', 274, 41, 26);
  for (const [i, dir] of s.directions.entries()) {
    const x = 274 + (i - (m.count - 1) / 2) * 162;
    const message =
      dir === 1 ? m.center + ' → ' + m.end : m.end + ' → ' + m.center;
    text(c, i + 1 + '   ' + (dir ? message : '未画'), x, 412, 22, hues[i]);
  }
  side(c, s, view, progress);
  return hits;
}
