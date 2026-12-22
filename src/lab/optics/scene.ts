import type { Rail } from './model';

import * as T from 'three';

import { gold, ink, jade, steel, water, white } from '../course/graphics';
import { box, ring, rod, solid } from '../geometry';
import { observe, pupil, radius, ray, screenHalf, sourceHalf } from './model';
import { dark, project, target } from './projection';

const horizontal = (d: number) => (d - 50) * 0.117;
const vertical = 0.185;
function face(g: T.Group, r: Rail, screen: boolean, x: number, y: number) {
  const size = (screen ? 2 * screenHalf : 5) * vertical;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 384;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return;
  }
  if (screen) {
    project(ctx, r, 0, 0, 384);
  } else {
    ctx.fillStyle = dark;
    ctx.fillRect(0, 0, 384, 384);
    ctx.translate(192, 192);
    ctx.scale(384 / 5, 384 / 5);
    target(ctx);
  }
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  const plane = new T.Mesh(
    new T.PlaneGeometry(size, size),
    new T.MeshBasicMaterial({ map, side: T.DoubleSide }),
  );
  plane.rotation.y = -Math.PI / 2;
  plane.position.set(x - 0.066, y, 0);
  g.add(plane);
}
export function opticalScene(g: T.Group, r: Rail) {
  const sx = horizontal(r.source);
  const lx = horizontal(r.lens);
  const px = horizontal(r.screen);
  const sy = r.rise * vertical;
  const py = r.lift * vertical;
  g.rotation.set(0.16, 0.53, 0);
  g.position.y = 0.34;
  box(g, [0, -2.34, 0], [12.5, 0.32, 0.82], ink);
  for (const side of [-1, 1]) {
    box(g, [0, -2.14, 0.29 * side], [12.3, 0.08, 0.14], steel);
    box(g, [side * 5.25, -2.59, 0], [0.71, 0.22, 1.8], ink);
  }
  for (let i = 0; i <= 100; i += 2) {
    const h = i % 10 === 0 ? 0.19 : 0.085;
    box(g, [horizontal(i), -2.2 - h / 2, 0.42], [0.022, h, 0.012], white);
  }
  for (const [x, y, color] of [
    [sx, sy, gold],
    [lx, 0, water],
    [px, py, jade],
  ] as const) {
    box(g, [x, -2, 0], [0.51, 0.24, 1.12], color);
    const base = x === px ? screenHalf * vertical : 0.49;
    rod(g, [x, -1.95, 0], [x, y - base, 0], 0.064, steel);
    rod(g, [x, -2.02, 0.56], [x, -2.02, 0.72], 0.094, ink);
  }
  box(g, [sx, sy, 0], [0.12, 1, 1], gold);
  face(g, r, false, sx, sy);
  box(g, [px, py, 0], [0.12, 2.34, 2.34], jade);
  face(g, r, true, px, py);
  const lens = solid(
    g,
    new T.SphereGeometry(radius * vertical, 36, 26),
    [lx, 0, 0],
    water,
    0.42,
  );
  lens.scale.x = 0.21;
  const rim = ring(g, [lx, 0, 0], radius * vertical, ink, 0.052);
  rim.rotation.set(0, Math.PI / 2, 0);
  if (r.mask !== 'open') {
    const gap = r.mask === 'closed' ? Math.PI * 2 : Math.PI;
    const start = r.mask === 'lower' ? Math.PI : 0;
    const blocker = solid(
      g,
      new T.CircleGeometry(radius * vertical, 48, start, gap),
      [lx - 0.13, 0, 0],
      ink,
    );
    blocker.rotation.y = -Math.PI / 2;
  }
  if (!r.rays) {
    return;
  }
  const t = observe(r);
  const [low, high] = pupil(r.mask);
  const origin = r.rise + sourceHalf;
  for (const h of [low, (low + high) / 2, high]) {
    rod(g, [sx, origin * vertical, 0], [lx, h * vertical, 0], 0.016, gold);
    if (r.mask === 'closed') {
      break;
    }
    const slope = (h - origin) / t.u - h / r.f;
    let d = t.s;
    if (slope) {
      const bound = slope > 0 ? 11 : -11;
      d = Math.min(d, (bound - h) / slope);
    }
    rod(
      g,
      [lx, h * vertical, 0],
      [horizontal(r.lens + d), ray(origin, h, t.u, r.f, d) * vertical, 0],
      0.016,
      gold,
    );
  }
}
