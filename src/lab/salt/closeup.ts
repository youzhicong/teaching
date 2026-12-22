import type { Reading } from './model';

import * as T from 'three';

import {
  blue,
  brown,
  ink,
  jade,
  red,
  steel,
  tools,
  water,
  white,
} from '../course/graphics';
import { ring, rod, solid } from '../geometry';

const full = Math.PI * 2;
// 固定分布使前后两次操作可比。颗粒放大显示，数量只表示相对变化。
function particles(
  g: T.Group,
  x: number,
  y: number,
  r: number,
  mass: number,
  mud: boolean,
  depth = 0,
  cone = 0,
) {
  if (!mass) {
    return;
  }
  const n = Math.ceil(mass / (mud ? 1.3 : 3));
  const geo = mud
    ? new T.DodecahedronGeometry(0.075)
    : new T.BoxGeometry(0.124, 0.124, 0.124);
  const mat = new T.MeshPhongMaterial({
    color: mud ? brown : 'rgb(231,244,252)',
    shininess: 42,
  });
  const grains = new T.InstancedMesh(geo, mat, n);
  const pose = new T.Object3D();
  for (let i = 0; i < n; i++) {
    const a = i * 2.39996;
    const d = Math.sqrt((i + 0.5) / n);
    const suspended = depth > 0 && i % 2;
    const rise = suspended ? (depth * ((i * 37) % 101)) / 101 : 0.04 * (i % 3);
    pose.position.set(
      x + r * d * Math.cos(a),
      y + rise + cone * d,
      r * d * Math.sin(a),
    );
    pose.rotation.set(i * 0.32, i * 0.14, i * 0.78);
    pose.scale.setScalar(0.8 + 0.1 * (i % 6));
    pose.updateMatrix();
    grains.setMatrixAt(i, pose.matrix);
  }
  // 与通用观察器的几何体清理周期同步释放实例缓冲。
  geo.addEventListener('dispose', () => grains.dispose());
  g.add(grains);
}

export function saltCloseup(g: T.Group, t: Reading) {
  const { cyl, rect, curve } = tools(g);
  g.rotation.set(0.22, -0.16, 0);
  function cup(x: number, y: number, r: number, h: number) {
    solid(
      g,
      new T.CylinderGeometry(r, r, h, 72, 1, true),
      [x, y + h / 2, 0],
      water,
      0.15,
    );
    cyl(x, y, r, 0.09, steel, 0, 0.47);
    ring(g, [x, y + h, 0], r, steel, 0.043);
    ring(g, [x, y, 0], r, steel, 0.036);
    for (let i = 1; i < 9; i++) {
      const level = y + (h * i) / 10;
      curve(
        [0.28, 0.38, i % 2 ? 0.5 : 0.66].map((a) => [
          x + r * Math.sin(a),
          level,
          r * Math.cos(a),
        ]),
        ink,
        0.013,
      );
    }
    const height = 0.22 + ((h - 0.48) * t.water) / 6000;
    if (t.water) {
      cyl(
        x,
        y + height / 2 + 0.04,
        r - 0.05,
        height,
        t.dirt ? brown : water,
        0,
        t.dirt ? 0.28 : 0.48,
      );
      ring(g, [x, y + height + 0.04, 0], r - 0.05, t.dirt ? brown : blue, 0.02);
    }
    particles(g, x, y + 0.11, r - 0.17, t.solid, false);
    particles(
      g,
      x,
      y + 0.14,
      r - 0.15,
      t.dirt,
      true,
      t.water ? height - 0.16 : 0,
    );
  }

  if (t.stage === 'mix') {
    cup(0, -2.22, 1.72, 3.72);
    rod(g, [-0.61, -2, 0.13], [1.47, 2.62, -0.3], 0.102, steel, 0.85);
    rod(g, [-0.61, -2, 0.23], [1.47, 2.62, -0.2], 0.018, white, 0.94);
    return;
  }
  if (t.stage === 'filter') {
    cup(1.05, -2.45, 1.24, 2.11);
    rect(-2.34, -2.43, 1.48, 0.18, ink, 0, 1.76);
    cyl(-2.34, 0, 0.085, 4.95, steel);
    rect(-2.34, 1.62, 0.39, 0.34, ink, 0, 0.45);
    rod(g, [-2.34, 1.62, 0], [-0.97, 1.62, 0], 0.071, steel);
    ring(g, [0, 1.62, 0], 1.03, ink, 0.065);
    solid(
      g,
      new T.CylinderGeometry(1.73, 0.14, 1.81, 60, 1, true),
      [0, 1.525, 0],
      water,
      0.18,
    );
    ring(g, [0, 2.43, 0], 1.73, steel, 0.04);
    cyl(0, -0.054, 0.135, 1.36, water, 0, 0.42);
    ring(g, [0, -0.734, 0], 0.135, steel, 0.018);
    const gap = t.torn ? 0.48 : 0;
    solid(
      g,
      new T.CylinderGeometry(1.47, 0.1, 1.49, 72, 1, true, gap / 2, full - gap),
      [0, 1.5, 0],
      white,
    );
    if (t.torn) {
      for (const dir of [-1, 1]) {
        rod(g, [0, 0.81, 0.1], [dir * 0.35, 2.25, 1.43], 0.025, red);
      }
    }
    particles(g, 0, 1.22, 0.63, t.lost, false, 0, 0.3);
    particles(g, 0, 1.26, 0.64, t.trapped, true, 0, 0.3);
    return;
  }
  g.rotation.x = 0.49;
  cyl(0, -1.18, 2.38, 0.32, ink);
  cyl(0, -1.01, 2.27, 0.09, steel);
  cyl(0, -0.85, 1.16, 0.21, white);
  const profile = [
    [0, -0.77],
    [0.92, -0.77],
    [1.36, -0.68],
    [1.98, -0.34],
    [2.4, 0.08],
    [2.72, 0.71],
    [2.65, 0.76],
    [2.3, 0.14],
    [1.91, -0.24],
    [1.31, -0.58],
    [0.9, -0.64],
    [0, -0.64],
  ];
  const bowl = new T.LatheGeometry(
    profile.map(([x, y]) => new T.Vector2(x, y)),
    96,
  );
  solid(g, bowl, [0, 0, 0], white);
  ring(g, [0, 0.73, 0], 2.7, jade, 0.03);
  if (t.water) {
    const h = 0.15 + (0.98 * t.water) / 6000;
    cyl(
      0,
      -0.635 + h / 2,
      1.01,
      h,
      t.dirt ? brown : water,
      0,
      0.52,
      1.35 + h * 0.93,
    );
  }
  particles(g, 0, -0.54, 1.76, t.solid, false, 0, 0.27);
  particles(g, 0, -0.49, 1.76, t.dirt, true, 0, 0.29);
}
