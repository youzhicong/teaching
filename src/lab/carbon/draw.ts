import type { Point } from '../workshop/drawing';
import type { Setup } from './model';

import { MathUtils, Vector3 } from 'three';

import { Desk } from '../workshop/drawing';
import { byOrder, fill, hydrogens, inspect, molecules, orders } from './model';

export const width = 960;
export const height = 450;
export const home = { yaw: 0.5, tilt: 0.32 };
const axis = new Vector3(1, 0, 0);
// 绕碳轴整体转动，避免初始斜视时前排氢正好挡住碳。
function orientation(s: Setup) {
  return s.order === 1 ? (2 * Math.PI) / 5 : 0;
}
export interface View {
  yaw: number;
  tilt: number;
  measure?: boolean;
}
export function angleView(s: Setup): View {
  return { yaw: 0, tilt: -orientation(s), measure: true };
}
export type Action =
  'addLeft' | 'addRight' | 'bond' | 'removeLeft' | 'removeRight';
export interface Hit {
  x: number;
  y: number;
  action: Action;
}
const ice = 'rgb(182 217 232)';
const light = 'rgb(238 249 254)';
const sky = 'rgb(106 224 249)';
const gold = 'rgb(255 204 103)';
const coral = 'rgb(255 145 122)';
const mint = 'rgb(114 237 182)';
const navy = 'rgb(8 29 45)';
const silver = [
  'rgb(82 122 154)',
  'rgb(216 247 255)',
  'rgb(168 215 238)',
  'rgb(71 110 132)',
];
const carbon = [
  'rgb(167 191 212)',
  'rgb(82 109 139)',
  'rgb(44 66 92)',
  'rgb(16 30 53)',
];
const hydrogen = [
  'white',
  'rgb(231 248 255)',
  'rgb(195 225 235)',
  'rgb(110 157 186)',
];

function point(x: number, y: number): Point {
  return { x, y, depth: 0 };
}
function text(
  c: CanvasRenderingContext2D,
  message: string,
  x: number,
  y: number,
  size: number,
  color = light,
) {
  c.fillStyle = color;
  c.font = '600 ' + size + 'px "Microsoft YaHei",sans-serif';
  c.textBaseline = 'middle';
  c.textAlign = 'center';
  c.fillText(message, x, y);
}
function rods(d: Desk, a: Point, b: Point, order: number, flat = false) {
  const angle = Math.atan2(b.y - a.y, b.x - a.x);
  for (let i = 0; i < order; i++) {
    const k = (i - (order - 1) / 2) * (flat ? 12 : 18);
    const shift = (p: Point) =>
      point(p.x - k * Math.sin(angle), p.y + k * Math.cos(angle));
    if (flat) {
      d.line(shift(a), shift(b), 5, gold);
    } else {
      d.metal(shift(a), shift(b), order === 1 ? 19 : 12, silver);
    }
  }
}

// 草图保留学生画出的每一个氢。增减氢时重新排布空位，碳碳键级不联动。
function sketch(d: Desk, s: Setup, masked: boolean, readonly: boolean) {
  const c = d.ctx;
  const hits: Hit[] = [];
  c.fillStyle = navy;
  c.beginPath();
  c.roundRect(540, 14, 406, 422, 20);
  c.fill();
  text(c, '结构草图 · ' + orders[s.order], 743, 50, 24);
  const mid = 194;
  const left = point(676, mid);
  const right = point(810, mid);
  rods(d, left, right, s.order, true);
  hits.push({ x: 743, y: mid, action: 'bond' });
  const info = inspect(s);
  for (const side of [-1, 1] as const) {
    const first = side < 0;
    const p = first ? left : right;
    const count = first ? s.left : s.right;
    const n = first ? info.left : info.right;
    const color = first ? sky : gold;
    const vertical = [point(p.x, mid - 88), point(p.x, mid + 88)];
    const outer = point(p.x + side * 88, mid);
    const slots = s.order === 3 ? [outer, ...vertical] : [...vertical, outer];
    for (const [i, q] of slots.entries()) {
      const occupied = i < count;
      const extra = !masked && occupied && i + s.order >= 4;
      const bad = !masked && !occupied && i + s.order < 4;
      if (occupied) {
        d.line(p, q, 5, extra ? coral : ice, extra);
        d.dot(q, 23, extra ? coral : light);
        text(c, 'H', q.x, q.y, 23, navy);
      } else {
        if (bad) {
          d.line(p, q, 3, coral, true);
        }
        if (!readonly || bad) {
          const tint = bad ? coral : 'rgb(105 152 175)';
          d.dot(q, 21, navy, tint, 2);
          text(c, '+', q.x, q.y, 26, tint);
        }
      }
      let action: Action = first ? 'addLeft' : 'addRight';
      if (occupied) {
        action = first ? 'removeLeft' : 'removeRight';
      }
      hits.push({ x: q.x, y: q.y, action });
    }
    d.dot(p, 28, 'rgb(31 61 83)', color, 3);
    text(c, 'C', p.x, p.y, 28, color);
    const x = 743 + side * 94;
    const label = first ? '左碳' : '右碳';
    if (masked) {
      text(c, label + '接 ' + count + ' H', x, 346, 21, color);
    } else {
      text(c, label + '成键 ' + n + ' / 4', x, 346, 22, n === 4 ? mint : coral);
    }
  }
  let hint = '点 H 拆氢，点 ＋ 接氢';
  if (readonly) {
    hint = '左侧为三维视图';
  }
  if (!masked && !info.balanced) {
    hint = '橙色虚线标出欠键或多余的键';
  }
  text(c, hint, 743, 399, 21, ice);
  return hits;
}

function angleGuide(c: CanvasRenderingContext2D, p: Point, s: Setup) {
  const h = hydrogens(s, -1)[0];
  if (!h) {
    return;
  }
  const theta = axis.angleTo(h);
  c.beginPath();
  c.moveTo(p.x, p.y);
  c.arc(p.x, p.y, 62, 0, -theta, true);
  c.closePath();
  c.fillStyle = 'rgb(255 204 103 / 22%)';
  c.fill();
  c.beginPath();
  c.arc(p.x, p.y, 62, 0, -theta, true);
  c.lineWidth = 4;
  c.strokeStyle = gold;
  c.stroke();
  const x = p.x + 107 * Math.cos(theta / 2);
  const y = p.y - 107 * Math.sin(theta / 2);
  text(c, Number(MathUtils.radToDeg(theta).toFixed(1)) + '°', x, y, 24, gold);
}
function spatial(d: Desk, s: Setup, masked: boolean, measure: boolean) {
  const c = d.ctx;
  const info = inspect(s);
  const m = molecules[byOrder[s.order]];
  const half = ({ 1: 0.77, 2: 0.67, 3: 0.6 } as const)[s.order];
  d.cx = 270;
  d.cy = 222;
  // 旋转到近竖直时，给上下读数留出空间。
  const bound = half * Math.abs(d.up.x) + 1.09;
  d.scale = Math.min(121, 138 / bound);
  d.shadow(point(270, 362), 199, 21);
  const layers: { depth: number; paint: () => void }[] = [];
  if (s.order === 2 && !masked && info.balanced) {
    d.scale = Math.min(
      d.scale,
      159 / (1.63 * Math.abs(d.up.x) + 1.21 * Math.abs(d.up.y)),
    );
    const plane = [
      [-1.63, -1.21],
      [1.63, -1.21],
      [1.63, 1.21],
      [-1.63, 1.21],
    ] as const;
    d.polygon(
      plane.map(([x, y]) => d.point(x, y, 0)),
      'rgb(107 228 245 / 13%)',
      'rgb(107 228 245 / 58%)',
      1.7,
    );
  }
  const left = d.point(-half, 0, 0);
  const right = d.point(half, 0, 0);
  // 球棍先于原子绘制，避免杆件遮住 C、H 符号。
  rods(d, left, right, s.order);
  for (const side of [-1, 1] as const) {
    const p = side < 0 ? left : right;
    const count = side < 0 ? s.left : s.right;
    const color = side < 0 ? sky : gold;
    layers.push({
      depth: p.depth,
      paint: () => {
        d.dot(p, 39, color);
        d.jewel(p, 36, carbon);
        text(c, 'C', p.x, p.y, 29);
      },
    });
    const directions = hydrogens(fill(s), side);
    for (const [i, v] of directions.entries()) {
      const q = d.project(
        v
          .applyAxisAngle(axis, orientation(s))
          .multiplyScalar(1.09)
          .add(new Vector3(side * half, 0, 0)),
      );
      if (i >= count) {
        if (!masked) {
          d.line(p, q, 3, coral, true);
          d.dot(q, 15, navy, coral, 2);
          text(c, '?', q.x, q.y, 19, coral);
        }
        continue;
      }
      d.metal(p, q, 13, silver);
      layers.push({
        depth: q.depth,
        paint: () => {
          d.dot(q, 26, color);
          d.jewel(q, 23, hydrogen);
          text(c, 'H', q.x, q.y, 20, navy);
        },
      });
    }
  }
  if (measure && !masked && info.balanced) {
    angleGuide(c, left, s);
  }
  for (const layer of layers.sort((a, b) => a.depth - b.depth)) {
    layer.paint();
  }
  let title = '空间预览';
  let tip = '按所选键级预览，待核对';
  if (!masked) {
    title = info.balanced ? m.name + '  ' + m.formula : '未满足四价 · 示意';
    if (info.balanced) {
      tip = 'H–C–C  ≈  ' + m.angle + '°';
    } else if (info.left > 4 || info.right > 4) {
      tip = '仅显示可用键位，多余氢见草图';
    } else {
      tip = '问号标出缺少的键位';
    }
  }
  text(c, title, 270, 40, 25, light);
  text(c, tip, 270, 409, 22, ice);
}
export function draw(
  c: CanvasRenderingContext2D,
  s: Setup,
  view: View,
  masked: boolean,
  readonly: boolean,
) {
  const d = new Desk(c, width, height, view.yaw, view.tilt, 1);
  c.fillStyle = d.gradient(0, 0, 0, height, ['rgb(24 69 88)', 'rgb(8 31 51)']);
  c.beginPath();
  c.roundRect(0, 0, width, height, 22);
  c.fill();
  spatial(d, s, masked, !!view.measure);
  return sketch(d, s, masked, readonly);
}
