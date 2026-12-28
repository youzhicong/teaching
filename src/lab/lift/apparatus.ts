import type { Tools } from '../course/graphics';

import * as T from 'three';

import { gold, ink, jade, steel, water, white } from '../course/graphics';
import { solid } from '../geometry';

const capacity = 1200;
const cyan = 'rgb(22,204,204)';
const orange = 'rgb(255,146,37)';
const loadX = -0.92;
const dialX = 1.78;
const dialY = 0.35;

function plate(
  g: T.Group,
  name: string,
  x: number,
  y: number,
  z: number,
  width: number,
  height: number,
  color: string,
) {
  if (typeof document === 'undefined') {
    return;
  }
  const face = document.createElement('canvas');
  face.width = 320;
  face.height = Math.round((320 * height) / width);
  const ctx = face.getContext('2d');
  if (!ctx) {
    return;
  }
  ctx.fillStyle = color;
  ctx.font =
    'bold ' +
    Math.round(face.height * 0.84) +
    'px "Microsoft YaHei",sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(name, face.width / 2, face.height / 2, face.width);
  const map = new T.CanvasTexture(face);
  map.colorSpace = T.SRGBColorSpace;
  const mesh = new T.Mesh(
    new T.PlaneGeometry(width, height),
    new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false }),
  );
  mesh.position.set(x, y, z);
  g.add(mesh);
}

function cabin({ rect, line, cyl }: Tools) {
  rect(0, -2.55, 7.1, 0.24, ink, 0, 2.56);
  rect(0, -2.4, 7.08, 0.06, steel, 0, 2.54);
  rect(0, 2.4, 7.1, 0.2, ink, 0, 2.56);
  rect(0, 2.27, 6.5, 0.06, white, 0.28, 0.68);
  rect(0, -0.04, 6.68, 4.68, water, -1.2, 0.08, 0.24);
  line(-3.32, 0, 3.32, 0, steel, 0.052, -1.06);
  for (const side of [-1, 1]) {
    const x = 3.42 * side;
    rect(x, 0, 0.19, 4.8, steel, 0, 2.48);
    rect(x, 0, 0.2, 4.8, ink, 1.26, 0.11);
    rect(3.78 * side, 0, 0.12, 6.28, steel, -0.3, 0.32);
    for (const y of [-1.92, 1.92]) {
      rect(3.64 * side, y, 0.3, 0.34, jade, -0.3, 0.5);
    }
    rect(0.69 * side, 2.58, 0.4, 0.18, gold, 0, 0.58);
    cyl(0.69 * side, 2.96, 0.07, 0.65, ink);
  }
}

function scale({ g, rect, curve, cyl }: Tools, mass: number, force: number) {
  const base = -2.18;
  // 秤盘高度由弹簧压缩量决定；零支持力时弹簧恢复自然长度。
  const gap = 0.87 - (0.44 * force) / capacity;
  rect(loadX, base - 0.1, 2.5, 0.2, ink, 0, 1.94);
  for (const sign of [-1, 1]) {
    const x = loadX + sign * 0.76;
    cyl(x, base + gap / 2, 0.06, gap, steel);
    curve(
      Array.from({ length: 81 }, (_, i) => [
        x + 0.2 * Math.cos((i * Math.PI) / 8),
        base + (gap * i) / 80,
        0.2 * Math.sin((i * Math.PI) / 8),
      ]),
      jade,
      0.035,
    );
  }
  const top = base + gap + 0.18;
  rect(loadX, top - 0.09, 2.48, 0.18, ink, 0, 1.9).name = '秤盘';
  rect(loadX, top - 0.08, 2.36, 0.07, cyan, 0.96, 0.03);
  const r = 0.57 + mass / 320;
  cyl(loadX, top + 0.09, r, 0.18, steel).name = '砝码底座';
  cyl(loadX, top + 0.84, r * 0.96, 1.32, ink, 0, 1, r * 0.8);
  cyl(loadX, top + 1.54, r * 0.81, 0.08, gold);
  curve(
    [
      [loadX - 0.33, top + 1.58, 0],
      [loadX - 0.33, top + 1.92, 0],
      [loadX, top + 2.04, 0],
      [loadX + 0.33, top + 1.92, 0],
      [loadX + 0.33, top + 1.58, 0],
    ],
    steel,
    0.09,
  );
  rect(loadX, top + 0.85, 1.24, 0.5, ink, r * 0.9, 0.06);
  plate(g, mass + ' kg', loadX, top + 0.85, r * 0.9 + 0.04, 1.15, 0.43, white);
}

function meter(
  { g, line, cyl, circle, orb, rect }: Tools,
  weight: number,
  force: number,
) {
  cyl(dialX, -1.56, 0.1, 1.6, steel, -0.28);
  rect(dialX, -2.29, 1.36, 0.16, ink, -0.28, 1.04);
  circle(dialX, dialY, 1.2, ink, 0.04, 0.09);
  cyl(dialX, dialY, 1.17, 0.3, white, -0.1).rotation.x = Math.PI / 2;
  // 量程覆盖原课的最大支持力 80 × (9.8 + 5) N。橙标表示同一砝码的静态读数。
  const angle = (value: number) => Math.PI * (1.2 - (1.4 * value) / capacity);
  for (let i = 0; i <= 24; i++) {
    const theta = angle(i * 50);
    const u = Math.cos(theta);
    const v = Math.sin(theta);
    const start = i % 4 ? 1.01 : 0.89;
    line(
      dialX + start * u,
      dialY + start * v,
      dialX + 1.1 * u,
      dialY + 1.1 * v,
      ink,
      i % 4 ? 0.015 : 0.027,
      0.07,
    );
  }
  plate(g, '0', dialX - 0.56, dialY - 0.7, 0.08, 0.27, 0.29, ink);
  plate(g, '1200', dialX + 0.42, dialY - 0.7, 0.08, 0.59, 0.27, ink);
  plate(g, 'N', dialX, dialY - 0.39, 0.08, 0.5, 0.4, ink);
  orb(
    dialX + 1.2 * Math.cos(angle(weight)),
    dialY + 1.2 * Math.sin(angle(weight)),
    0.1,
    orange,
    0.17,
  ).name = '静态标记';
  const theta = angle(force);
  line(
    dialX,
    dialY,
    dialX + 0.92 * Math.cos(theta),
    dialY + 0.92 * Math.sin(theta),
    jade,
    0.062,
    0.14,
  ).name = '秤指针';
  orb(dialX, dialY, 0.105, ink, 0.15);
  rect(dialX, -1.47, 2.4, 0.62, ink, 0, 0.22);
  plate(g, '重力', dialX - 0.56, -1.47, 0.12, 0.94, 0.4, orange);
  plate(g, '支持力', dialX + 0.48, -1.47, 0.12, 1.1, 0.4, cyan);
}

function forceArrow({ g, line }: Tools, force: number, up: boolean) {
  if (force <= 0) {
    return;
  }
  const length = force / 600;
  const tip = Math.min(0.28, length * 0.5);
  const y = up ? 1 : -1;
  const color = up ? cyan : orange;
  const x = -2.75;
  const start = 0.08;
  line(
    x,
    start,
    x,
    start + y * (length - tip),
    color,
    Math.min(0.078, tip / 3),
    0.5,
  );
  const head = solid(
    g,
    new T.ConeGeometry(tip * 0.62, tip, 24),
    [x, start + y * (length - tip / 2), 0.5],
    color,
  );
  head.rotation.z = up ? 0 : Math.PI;
  head.name = up ? '支持力' : '重力';
}

export function liftApparatus(
  tools: Tools,
  mass: number,
  weight: number,
  force: number,
) {
  cabin(tools);
  scale(tools, mass, force);
  meter(tools, weight, force);
  forceArrow(tools, weight, false);
  forceArrow(tools, force, true);
}
