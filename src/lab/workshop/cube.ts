import type { Desk, Point } from './drawing';
import type { Section } from './section';

import { Vector3 } from 'three';

import { clipFace, corners, edges, faces } from './section';

export interface Extras {
  open: boolean;
  labels: boolean;
  sphere: boolean;
  split: boolean;
  trace: number;
}

const metal = ['#003849', '#16657a', '#8fe8ed', '#308899', '#104359'];

// 左右平移两块，保留相同的观察方向，让两个切口可以直接对照。
function pieces(d: Desk, section: Section, extra: Extras, amount: number) {
  const center = d.cx;
  const size = Math.min(1.1, Math.max(0.62, d.scale / 120));
  const cuts: Point[][] = [];
  for (const side of [1, -1]) {
    d.cx = center - amount * side * d.scale * 1.58;
    const surface = faces
      .map((face) => {
        const depth =
          face.reduce<number>(
            (sum, i) => sum + (corners[i] as Vector3).dot(d.eye),
            0,
          ) / 4;
        return {
          depth,
          points: clipFace(face, section, side).map((v) => d.project(v)),
        };
      })
      .filter((f) => f.points.length >= 3);
    const cap = section.points.map((v) => d.project(v));
    const origin = d.project(section.center);
    cuts.push(cap);
    const all = surface.flatMap((f) => f.points);
    const left = Math.min(...all.map((p) => p.x));
    const right = Math.max(...all.map((p) => p.x));
    d.shadow(
      { ...origin, x: (left + right) / 2, y: d.cy + d.scale * 1.32 },
      (right - left) * 0.73,
      d.scale * 0.27,
    );
    for (const f of surface) {
      d.polygon(f.points, f.depth > 0 ? '#8bd8ec48' : '#04667212');
      if (f.depth <= 0) {
        for (const [i, p] of f.points.entries()) {
          const next = f.points[(i + 1) % f.points.length];
          if (next) {
            d.line(p, next, 1.6, '#22557377', true);
          }
        }
      }
    }
    const facing = side * section.normal.dot(d.eye) <= 0;
    if (!facing) {
      glow(d, cap, section, extra);
    }
    for (const f of surface) {
      if (f.depth > 0) {
        for (const [i, p] of f.points.entries()) {
          const next = f.points[(i + 1) % f.points.length];
          if (next) {
            d.metal(p, next, size * 5.2, metal);
            d.jewel(p, size * 5.4);
          }
        }
      }
    }
    if (facing) {
      glow(d, cap, section, extra);
    }
    for (const [i, p] of cap.entries()) {
      d.dot(p, size * 5, '#ff7409', '#fffbea', 1.6);
      if (extra.labels) {
        const angle = Math.atan2(p.y - origin.y, p.x - origin.x);
        d.text(
          p,
          String.fromCharCode(69 + i),
          '#ae3905',
          16 * size,
          Math.cos(angle) * 14,
          Math.sin(angle) * 14,
          true,
        );
      }
    }
  }
  d.cx = center;
  return cuts;
}

function glassSphere(d: Desk) {
  const c = d.ctx;
  const p = d.point(0, 0, 0);
  const r = d.scale * Math.sqrt(3);
  const glass = c.createRadialGradient(d.cx, d.cy, 0, d.cx, d.cy, r);
  glass.addColorStop(0, '#81eaff07');
  glass.addColorStop(0.8, '#73cced29');
  glass.addColorStop(0.98, '#50b6dd60');
  glass.addColorStop(1, '#edffffce');
  d.dot(p, r, glass, '#1b8999bb', 1.4);
  c.beginPath();
  c.ellipse(p.x, p.y, r * 0.965, r * 0.965, 0, 3.53, 4.52);
  c.lineWidth = 5;
  c.strokeStyle = '#ffffffbd';
  c.stroke();
  c.beginPath();
  c.ellipse(p.x, p.y, r, Math.abs(d.eye.y) * r, 0, 0, Math.PI * 2);
  c.strokeStyle = '#125c8188';
  c.lineWidth = 1.3;
  c.setLineDash([5, 5]);
  c.stroke();
  c.setLineDash([]);
}

function glow(d: Desk, vertices: Point[], section: Section, extra: Extras) {
  const c = d.ctx;
  const origin = d.project(section.center);
  const r = d.scale;
  c.save();
  // 沿外法线平移半透明刀片，使截面之外也能看出切割平面的方向。
  if (extra.trace < 1 && !extra.split && !extra.sphere) {
    const n = section.normal;
    const axis = new Vector3(1, 0, 0).cross(n).normalize();
    const across = n.clone().cross(axis);
    const plane = [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ] as const;
    const blade = plane.map(([x, y]) =>
      d.project(
        n
          .clone()
          .multiplyScalar(section.offset)
          .addScaledVector(axis, x * 1.68)
          .addScaledVector(across, y * 1.68),
      ),
    );
    c.globalAlpha = Math.sin(Math.PI * extra.trace);
    d.polygon(blade, '#ffbb3b47', '#d06500bd', 1.5);
    c.globalAlpha = 1;
  }
  c.shadowBlur = 22;
  c.shadowColor = '#fb8b0aab';
  const amber = d.gradient(origin.x - r, origin.y - r, 1.5 * r, 2 * r, [
    '#ffda46ed',
    '#ff9d18cd',
    '#f7710fdc',
  ]);
  d.polygon(vertices, amber, '#fffbcb', 3);
  c.restore();
  for (const [i, a] of vertices.entries()) {
    const b = vertices[(i + 1) % vertices.length];
    if (!b) {
      continue;
    }
    if (extra.split && i < Math.ceil(((extra.trace - 0.58) / 0.42) * 6)) {
      d.polygon(
        [a, b, origin],
        i % 2 ? '#fff6a663' : '#e655051a',
        '#fff7cf',
        1.8,
      );
    }
    d.line(a, b, 5, '#d9550a');
    d.line(a, b, 2.6, '#fff782');
    if (extra.trace < 1) {
      const progress = Math.max(
        0,
        Math.min(1, extra.trace * vertices.length - i),
      );
      d.line(
        a,
        {
          x: a.x + (b.x - a.x) * progress,
          y: a.y + (b.y - a.y) * progress,
          depth: 0,
        },
        4.5,
        '#fffdf4',
      );
    }
  }
}

export function drawCube(d: Desk, section: Section, extra: Extras, amount = 0) {
  const r = d.scale;
  const at = d.project(section.center);
  const normal = d.project(section.normal.clone().add(section.center));
  if (amount > 0) {
    return { cuts: pieces(d, section, extra, amount), at, normal };
  }
  const size = Math.min(1.18, Math.max(0.7, r / 128));
  const points = corners.map((p) => d.project(p));
  const poly = section.points.map((p) => d.project(p));
  const sortedFaces = faces
    .map((face) => {
      const projected = face.map((i) => points[i] as Point);
      const depth = projected.reduce((sum, p) => sum + p.depth, 0) / 4;
      return { face, depth, projected };
    })
    .sort((a, b) => a.depth - b.depth);
  const front = sortedFaces.filter((f) => f.depth > 0.0001);
  const outer = edges.filter(([i, j]) =>
    front.some(
      (f) => f.face.some((k) => k === i) && f.face.some((k) => k === j),
    ),
  );
  const cornerLabel = ['A', 'B', 'C', 'D', 'A₁', 'B₁', 'C₁', 'D₁'];
  const center = d.point(0, 0, 0);
  d.shadow(
    { ...center, y: d.cy + 1.28 * r, x: d.cx + 0.16 * r },
    r * 1.8,
    r * 0.34,
  );
  if (extra.sphere) {
    glassSphere(d);
  }
  for (const f of sortedFaces) {
    const alpha = f.depth > 0 ? '#d4f5ff27' : '#0466720e';
    d.polygon(f.projected, alpha);
  }
  // 虚线画背面棱，切面在前棱之前绘制，保持前后的深度关系。
  for (const edge of edges) {
    const [i, j] = edge;
    if (!outer.includes(edge)) {
      d.line(
        points[i] as Point,
        points[j] as Point,
        2.1 * size,
        '#2c68878e',
        true,
      );
    }
  }
  for (const [i, p] of points.entries()) {
    if (!front.some((f) => f.face.some((k) => k === i))) {
      d.jewel(p, 3.3 * size);
    }
  }
  glow(d, poly, section, extra);
  if (extra.split) {
    d.ctx.globalAlpha = 0.16;
  }
  for (const [i, j] of outer) {
    const a = points[i] as Point;
    const b = points[j] as Point;
    d.line(a, b, 6.5 * size, '#083f5099');
    d.metal(a, b, 5.4 * size, metal);
  }
  for (const [i, p] of points.entries()) {
    const visible = front.some((f) => f.face.some((k) => k === i));
    if (visible) {
      d.jewel(p, 5.7 * size);
    }
    if (extra.labels && visible && !extra.split) {
      const direction = Math.atan2(p.y - center.y, p.x - center.x);
      d.text(
        p,
        cornerLabel[i] ?? '',
        '#123948',
        18 * size,
        Math.cos(direction) * 17,
        Math.sin(direction) * 17,
        true,
      );
    }
  }
  d.ctx.globalAlpha = 1;
  if (extra.sphere) {
    const start = d.point(1, -1, -1);
    const end = d.point(-1, 1, 1);
    d.line(start, end, 2.3, '#215cd7', true);
    d.text(d.point(-0.56, 0.56, 0.56), 'R', '#215cd7', 18 * size, 13, 3, true);
  }
  if (extra.sphere || extra.split || section.regular) {
    d.dot(center, 5, '#153f70', 'white', 1.6);
    d.text(center, 'O', '#0b3e64', 17 * size, 14, -10, true);
  }
  for (const [i, p] of poly.entries()) {
    d.dot(p, 10 * size, '#ff9c2844');
    d.dot(p, 5.6 * size, '#ff7409', '#fffbea', 2);
    if (extra.labels) {
      const start = d.project(section.center);
      const theta = Math.atan2(p.y - start.y, p.x - start.x);
      const x = 15 * Math.cos(theta);
      const y = 15 * Math.sin(theta);
      if (!points.some((q) => Math.hypot(p.x + x - q.x, p.y + y - q.y) < 24)) {
        d.text(
          p,
          String.fromCharCode(69 + i),
          '#ae3905',
          17 * size,
          x,
          y,
          true,
        );
      }
    }
  }
  return { cuts: [poly], at, normal };
}

export function shapePath(points: Point[]) {
  const path = new Path2D();
  for (const p of points) {
    path.lineTo(p.x, p.y);
  }
  path.closePath();
  return path;
}
