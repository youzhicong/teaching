import type { Tools } from './graphics';

import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

import { solid } from '../geometry';
import {
  blue,
  brown,
  gold,
  ink,
  jade,
  red,
  steel,
  tools,
  white,
} from './graphics';

// 刻线合并为一个网格，调整角度时不为每一格创建材质。
function graduations(g: T.Group, length: number) {
  const vertices: number[] = [];
  for (let i = 0; i <= 50; i++) {
    const x = (i / 50 - 0.5) * (length - 0.14);
    const depth = i % 5 === 0 ? 0.09 : 0.043;
    const a = x - 0.007;
    const b = x + 0.007;
    const y = 0.052 - depth;
    vertices.push(
      a,
      0.052,
      0,
      b,
      0.052,
      0,
      b,
      y,
      0,
      a,
      0.052,
      0,
      b,
      y,
      0,
      a,
      y,
      0,
    );
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(vertices, 3));
  geo.computeVertexNormals();
  solid(g, geo, [0, 0, 0.753], ink);
}

export function inclineScene(
  pen: Tools,
  sliding: boolean,
  a: number,
  b: number,
) {
  const { g, cyl, rect, line, link, orb } = pen;
  const angle = sliding ? Math.asin(0.8 / a) : (a * Math.PI) / 180;
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  const len = sliding ? 1.25 * a : 5.4;
  const w = (len * c) / 2;
  const h = (len * s) / 2;
  const foot = Math.max(w + 0.4, 1.28);
  const baseY = -h - 0.28;
  const base = solid(
    g,
    new RoundedBoxGeometry(foot * 2, 0.22, 1.92, 2, 0.065),
    [0, baseY, 0],
    ink,
  );
  base.name = '斜面底座';
  rect(0, baseY + 0.11, 2 * foot - 0.14, 0.02, steel, 0, 1.78);
  for (const side of [-1, 1]) {
    for (const front of [-1, 1]) {
      cyl(side * (foot - 0.23), baseY - 0.16, 0.112, 0.15, ink, front * 0.73);
    }
    // 支撑柱铰点随调角移动，底座滑槽保持水平。
    rect(0, baseY + 0.125, 2 * foot - 0.3, 0.018, ink, side * 0.47, 0.09);
    const pos = (len / 2 - 0.14) * c + 0.09 * s;
    const top = (len / 2 - 0.14) * s - 0.09 * c;
    const bottom = baseY + 0.115;
    if (top > bottom + 0.17) {
      const z = side * 0.47;
      const mid = bottom + (top - bottom) * 0.53;
      link([pos, bottom, z], [pos, mid, z], 0.08, ink);
      link([pos, mid, z], [pos, top, z], 0.049, steel);
      cyl(pos, mid, 0.091, 0.075, gold, z);
      rect(pos, bottom + 0.026, 0.28, 0.052, steel, z, 0.21);
    }
    rect(-w, -h - 0.09, 0.22, 0.18, steel, side * 0.78, 0.115);
  }
  link([-w, -h, -0.9], [-w, -h, 0.9], 0.083, ink);
  link([-w, -h, 0.9], [-w, -h, 0.94], 0.06, gold);
  const table = new T.Group();
  table.rotation.z = angle;
  table.name = '倾斜导轨';
  g.add(table);
  const rail = tools(table);
  rail.rect(0, 0, len, 0.18, ink, 0, 1.48);
  rail.rect(0, 0.093, len, 0.024, sliding ? brown : steel, 0, 1.48);
  rail.rect(0, 0, len - 0.04, 0.12, white, 0.745, 0.012);
  graduations(table, len);
  for (const side of [-1, 1]) {
    rail.rect(0, 0.109, len, 0.014, white, 0.65 * side, 0.035);
    rail.rect(side * (len / 2 - 0.036), 0.16, 0.065, 0.11, ink, 0, 1.43);
  }
  if (!sliding) {
    // 半透明量角盘固定在底座上，指针绕前侧铰轴转动。
    const dial = new T.RingGeometry(0.37, 0.79, 54, 1, 0, Math.PI / 2);
    solid(g, dial, [-w, -h, 0.79], white, 0.65);
    for (let i = 0; i <= 18; i++) {
      const t = (i * Math.PI) / 36;
      const r = i % 3 === 0 ? 0.59 : 0.71;
      line(
        -w + r * Math.cos(t),
        -h + r * Math.sin(t),
        -w + 0.78 * Math.cos(t),
        -h + 0.78 * Math.sin(t),
        ink,
        0.009,
        0.82,
      );
    }
    line(-w, -h, -w + 0.8 * c, -h + 0.8 * s, red, 0.018, 0.85);
  }
  const half = Math.min(0.51, len * 0.29);
  const height = 0.63;
  const centre = 0.105 + height / 2;
  const load = solid(
    table,
    new RoundedBoxGeometry(half * 2, height, 0.93, 2, 0.046),
    [0, centre, 0],
    gold,
  );
  load.name = '贴合导轨的滑块';
  rail.rect(0, centre + height / 2, half * 1.6, 0.026, steel, 0, 0.69);
  for (const side of [-1, 1]) {
    rail.cyl(
      side * half * 0.55,
      centre + height / 2 + 0.018,
      0.046,
      0.029,
      ink,
    );
    rail.rect(
      0,
      centre - 0.235,
      half * 1.95,
      0.045,
      brown,
      side * 0.467,
      0.012,
    );
  }
  const x = -centre * s;
  const y = centre * c;
  // 箭长以同一比例分解，极小的分量也不会出现比箭杆长的箭头。
  const scale = sliding ? 1.34 : 0.16 * b;
  function vector(dx: number, dy: number, color: string) {
    const size = Math.hypot(dx, dy);
    if (size < 1e-6) {
      return;
    }
    const endX = x + dx;
    const endY = y + dy;
    const tip = Math.min(0.19, size * 0.39);
    const radius = Math.min(0.034, size * 0.08);
    line(x, y, endX, endY, color, radius, 0.98);
    for (const sign of [-1, 1]) {
      const theta = Math.atan2(dy, dx) + sign * 0.47;
      line(
        endX,
        endY,
        endX - tip * Math.cos(theta),
        endY - tip * Math.sin(theta),
        color,
        radius,
        0.98,
      );
    }
  }
  vector(0, -scale, red);
  vector(-scale * s * c, -scale * s * s, blue);
  if (sliding) {
    const pull = scale * (s + b * c);
    vector(pull * c, pull * s, jade);
  } else {
    vector(scale * c * s, -scale * c * c, jade);
  }
  orb(x, y, 0.052, ink, 0.98);
  g.rotation.y = -0.18;
}
