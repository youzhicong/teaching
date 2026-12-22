import type { Flask } from './model';

import * as T from 'three';

import { ink, jade, red, steel, tools } from '../course/graphics';
import { ring, solid } from '../geometry';
import { filled, lineHeight, outline, rim } from './shape';

const liquid = 'rgb(44,163,214)';
function label(g: T.Group, x: number) {
  const face = document.createElement('canvas');
  face.width = 240;
  face.height = 96;
  const ctx = face.getContext('2d');
  if (!ctx) {
    return;
  }
  ctx.fillStyle = 'rgb(249,250,238)';
  ctx.fillRect(0, 0, 240, 96);
  ctx.fillStyle = ink;
  ctx.textAlign = 'center';
  ctx.font = 'bold 52px sans-serif';
  ctx.fillText('250 mL', 120, 66);
  const map = new T.CanvasTexture(face);
  map.colorSpace = T.SRGBColorSpace;
  const mesh = new T.Mesh(
    new T.CylinderGeometry(3.57, 3.57, 1.75, 32, 1, true, -0.52, 1.24),
    new T.MeshBasicMaterial({ map }),
  );
  mesh.position.set(x, 3.4, 0);
  g.add(mesh);
}
export function flaskScene(g: T.Group, f: Flask) {
  const x = 3;
  const { cyl, rect } = tools(g);
  g.scale.setScalar(5.35 / rim);
  g.position.y = -2.86;
  g.position.x = -0.32;
  g.rotation.set(0.115, -0.19, 0);
  const profile = outline.map((p) => new T.Vector2(p.radius, p.height));
  solid(
    g,
    new T.LatheGeometry(profile, 80),
    [x, 0, 0],
    'rgb(117,184,200)',
    0.28,
  );
  label(g, x);
  cyl(x, -0.07, 3.3, 0.04, ink, 0, 0.15);
  cyl(x, 0, 2.8, 0.14, steel, 0, 0.55);
  ring(g, [x, 0, 0], 2.8, steel, 0.12);
  ring(g, [x, rim, 0], 0.41, steel, 0.09);
  ring(g, [x, lineHeight, 0], 0.42, red, 0.054);
  if (f.volume) {
    const body = filled(f.volume);
    const liquidProfile = body.map(
      (p) => new T.Vector2(p.radius - 0.025, p.height),
    );
    const top = body.at(-1);
    if (top) {
      liquidProfile.unshift(new T.Vector2(0, 0));
      liquidProfile.push(new T.Vector2(0, top.height));
      solid(g, new T.LatheGeometry(liquidProfile, 80), [x, 0, 0], liquid, 0.56);
      ring(g, [x, top.height + 0.024, 0], top.radius - 0.055, liquid, 0.044);
    }
  }
  if (f.mixed) {
    cyl(x, rim, 0.33, 1.1, jade, 0, 1, 0.42);
    rect(x, rim + 0.75, 1.6, 0.5, ink, 0, 0.75);
  }
  if (!f.basic) {
    cyl(-5, -0.07, 3.15, 0.04, ink, 0, 0.15);
    solid(
      g,
      new T.CylinderGeometry(2.8, 2.8, 7, 56, 1, true),
      [-5, 3.5, 0],
      'rgb(131,204,218)',
      0.22,
    );
    ring(g, [-5, 0, 0], 2.8, steel, 0.11);
    ring(g, [-5, 7, 0], 2.8, steel, 0.11);
    cyl(-5, 0, 2.8, 0.12, steel, 0, 0.45);
    const sample =
      { full: 125, film: 2.5, empty: 0 }[f.cup] / (Math.PI * 2.8 ** 2);
    if (sample) {
      cyl(-5, sample / 2 + 0.05, 2.74, sample, liquid, 0, 0.68);
    }
    for (let i = 1; i <= 6; i++) {
      rect(-5, i, i % 2 ? 0.45 : 0.88, 0.054, ink, 2.8, 0.05);
    }
  } else {
    g.position.x = -3 * g.scale.x;
  }
}
