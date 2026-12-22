import type { Cylinder } from './model';

import * as T from 'three';

import {
  gold,
  ink,
  jade,
  red,
  steel,
  tools,
  water,
  white,
} from '../course/graphics';
import { lettering, ring, solid } from '../geometry';
import { read, rim, stoneHeight, topMark } from './model';

export function cylinderScene(g: T.Group, s: Cylinder) {
  const { cyl, rect, line, orb, link } = tools(g);
  const t = read(s);
  const base = -2.8;
  const unit = 0.071;
  const y = (v: number) => base + v * unit;
  const r = 0.72;
  const h = rim * unit;
  cyl(0, base - 0.09, 1.16, 0.18, steel);
  cyl(0, base - 0.02, 1.03, 0.1, jade);
  solid(
    g,
    new T.CylinderGeometry(r + 0.035, r + 0.035, h, 64, 1, true),
    [0, base + h / 2, 0],
    steel,
    0.14,
  );
  ring(g, [0, y(rim), 0], r + 0.025, steel, 0.035);
  cyl(0, base + (t.level * unit) / 2, r, t.level * unit, water, 0, 0.48);
  const curve = [];
  for (let i = 0; i <= 12; i++) {
    const k = i / 12;
    curve.push(
      new T.Vector2(
        r * k,
        y(t.level) + Math.min(0.075, (rim - t.level) * unit) * k ** 7,
      ),
    );
  }
  solid(g, new T.LatheGeometry(curve, 56), [0, 0, 0], water, 0.62);
  const front = r + 0.037;
  for (let i = 1; i <= topMark; i++) {
    const w = i % 5 ? 0.12 : 0.28;
    const depth = Math.sqrt(front ** 2 - w ** 2);
    link([-w, y(i), depth], [0, y(i), front], i % 5 ? 0.008 : 0.014, ink);
    link([0, y(i), front], [w, y(i), depth], i % 5 ? 0.008 : 0.014, ink);
    if (i % 10 === 0) {
      const tag = new T.Group();
      tag.position.set(-0.43, y(i), 0.65);
      tag.rotation.x = Math.PI / 2;
      tag.rotation.z = 0.54;
      lettering(tag, String(i), [0, 0, 0], 0.245);
      g.add(tag);
    }
  }
  // 将放大图的视线延伸至筒外，交近侧刻度于当前视读值。旋转模型只改变观察方向。
  const color = s.eye ? red : jade;
  const ray = (d: number): [number, number, number] => [
    0,
    y(t.level + d * s.eye),
    d * front,
  ];
  for (let i = 0; i < 22; i++) {
    link(ray(i / 6), ray((i + 0.62) / 6), 0.017, color);
  }
  orb(0, y(t.level), 0.052, jade);
  if (t.inRange) {
    orb(0, y(t.visible), 0.054, color, front);
  }
  const eye = new T.Group();
  eye.position.set(...ray(4));
  eye.rotation.y = -0.73;
  const face = tools(eye);
  face.orb(0, 0, 0.29, ink).scale.set(1, 0.64, 0.31);
  face.orb(0, 0, 0.26, white, 0.034).scale.set(1, 0.6, 0.35);
  face.orb(-0.068, 0, 0.124, jade, 0.111).scale.z = 0.52;
  face.orb(-0.068, 0, 0.081, ink, 0.156).scale.z = 0.36;
  face.orb(-0.04, 0.036, 0.025, white, 0.177);
  g.add(eye);
  if (s.mode === 'density') {
    rect(-1.78, 0.1, 0.11, 6.28, steel, -0.14, 0.11);
    rect(-1.78, -2.98, 1.1, 0.12, ink, 0, 1.6);
    rect(-0.82, 3.16, 2.03, 0.12, ink, 0, 0.13);
    const top = y(s.bottom + stoneHeight);
    line(0, 3.16, 0, top, ink, 0.014);
    const radius = r * Math.sqrt(Math.PI / (4 * Math.sqrt(2)));
    const rock = solid(
      g,
      new T.CylinderGeometry(radius, radius, stoneHeight * unit, 8),
      [0, y(s.bottom + stoneHeight / 2), 0],
      'rgb(125,102,76)',
    );
    rock.rotation.y = Math.PI / 8;
    rock.material.flatShading = true;
    for (let j = 0; j < 24; j++) {
      const a = j * 2.4;
      const yy = y(s.bottom + 1 + (18 * (j % 8)) / 7);
      const x = Math.cos(a) * radius;
      const z = Math.sin(a) * radius;
      orb(x, yy, 0.038, j % 3 ? steel : gold, z);
      if (s.bubbles && yy < y(t.level)) {
        orb(x, yy, 0.09 + 0.02 * (j % 3), white, z);
      }
    }
    if (s.lost) {
      cyl(0.92, base - 0.17, 0.5 + s.lost * 0.12, 0.015, water, 0.27, 0.76);
    }
  }
  const guide = s.mode === 'liquid' ? s.target : s.first?.value;
  if (guide !== undefined) {
    ring(g, [0, y(guide), 0], r + 0.055, red, 0.016);
  }
  g.rotation.set(0.036, 0.73, 0);
  g.scale.setScalar(s.mode === 'liquid' ? 1.26 : 0.94);
  g.position.set(
    s.mode === 'liquid' ? -0.94 : -0.27,
    s.mode === 'liquid' ? 0.89 : -0.12,
    0,
  );
}
