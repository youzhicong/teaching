import type { Ray } from './model';

import * as T from 'three';

import { gold, ink, steel, white } from '../course/graphics';
import { box, solid } from '../geometry';
import { brush } from '../mistakes/paint';
import { dialFace, marker } from './draw';
import { degToRad, pairOf, prediction, trace } from './model';

function beam(g: T.Group, color: string, incoming = false) {
  const holder = new T.Group();
  g.add(holder);
  const length = incoming ? 1.64 : 2.44;
  const shaft = solid(
    holder,
    new T.CylinderGeometry(0.025, 0.025, length, 14),
    [0, length / 2, 0.22],
    color,
  );
  const glow = solid(
    holder,
    new T.CylinderGeometry(0.072, 0.072, length, 14),
    [0, length / 2, 0.22],
    color,
    0.24,
  );
  const tip = solid(
    holder,
    new T.ConeGeometry(0.088, 0.24, 20),
    [0, incoming ? 0.98 : 1.48, 0.22],
    color,
  );
  if (incoming) {
    tip.rotation.z = Math.PI;
  }
  for (const mesh of [shaft, tip, glow]) {
    mesh.material.emissive.set(color);
  }
  return (a: number, power: number) => {
    holder.rotation.z = -degToRad(a);
    holder.visible = power > 0;
    shaft.scale.x = shaft.scale.z = 0.48 + 0.52 * Math.sqrt(power);
    glow.material.opacity = 0.1 + 0.19 * Math.sqrt(power);
  };
}

export function rayScene(g: T.Group) {
  const disk = new T.Group();
  g.add(disk);
  const rim = solid(
    disk,
    new T.CylinderGeometry(3.28, 3.34, 0.31, 128),
    [0, 0, -0.17],
    ink,
  );
  rim.rotation.x = Math.PI / 2;
  solid(disk, new T.TorusGeometry(3.22, 0.06, 14, 128), [0, 0, 0.005], steel);
  const face = document.createElement('canvas');
  face.width = face.height = 1024;
  const c = face.getContext('2d');
  const map = new T.CanvasTexture(face);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  const material = new T.MeshBasicMaterial({ map, alphaTest: 0.5 });
  const label = new T.Mesh(new T.PlaneGeometry(6.4, 6.4), material);
  disk.add(label);
  const mirror = box(disk, [0, -0.08, 0.18], [4.96, 0.16, 0.37], steel);
  const upper = solid(
    disk,
    new T.CylinderGeometry(
      2.46,
      2.46,
      0.32,
      96,
      1,
      false,
      -Math.PI / 2,
      Math.PI,
    ),
    [0, 0, 0.17],
    'rgb(112,218,235)',
    0.2,
  );
  upper.rotation.x = -Math.PI / 2;
  const lower = solid(
    disk,
    upper.geometry.clone(),
    [0, 0, 0.17],
    'rgb(75,192,210)',
    0.21,
  );
  lower.rotation.x = Math.PI / 2;
  const pivot = new T.Group();
  disk.add(pivot);
  solid(
    pivot,
    new T.CylinderGeometry(0.163, 0.163, 0.53, 48),
    [0, 2.04, 0.24],
    gold,
  );
  for (const y of [1.73, 1.82, 2.25]) {
    solid(
      pivot,
      new T.CylinderGeometry(0.178, 0.178, 0.06, 36),
      [0, y, 0.24],
      ink,
    );
  }
  solid(
    pivot,
    new T.CylinderGeometry(0.085, 0.085, 0.17, 24),
    [0, 1.65, 0.24],
    white,
  );
  const cursor = new T.Group();
  disk.add(cursor);
  solid(
    cursor,
    new T.TorusGeometry(0.145, 0.031, 10, 36),
    [0, 2.32, 0.4],
    gold,
  );
  for (let i = 0; i < 10; i++) {
    box(cursor, [0, 0.18 + i * 0.203, 0.4], [0.014, 0.12, 0.015], gold);
  }
  const incoming = beam(disk, 'rgb(255,165,30)', true);
  const reflected = beam(disk, 'rgb(235,40,87)');
  const transmitted = beam(disk, 'rgb(28,211,248)');
  const tangent = new T.Group();
  const forecast = new T.Group();
  disk.add(tangent, forecast);
  for (let i = 0; i < 12; i++) {
    box(
      forecast,
      [0, 0.1 + i * 0.2, 0.35],
      [0.046, 0.12, 0.046],
      'rgb(204,130,255)',
    );
    box(
      tangent,
      [0.1 + i * 0.2, 0, 0.27],
      [0.12, 0.05, 0.05],
      'rgb(33,227,255)',
    );
  }
  g.rotation.set(-0.55, 0.12, 0);
  let previous = '';
  return (s: Ray) => {
    const stamp = [s.task, s.pair, s.turn, s.surface].join('/');
    if (c && previous !== stamp) {
      previous = stamp;
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.clearRect(0, 0, 1024, 1024);
      c.translate(512, 512);
      c.scale(512 / 234, 512 / 234);
      dialFace(brush(c), s);
      map.needsUpdate = true;
    }
    const relative = s.source - s.turn;
    const t = trace(s);
    disk.rotation.z = degToRad(s.turn);
    pivot.rotation.z = degToRad(relative);
    cursor.rotation.z = -degToRad(marker(s));
    const guess = prediction(s);
    forecast.visible = guess !== undefined;
    if (guess !== undefined) {
      forecast.rotation.z = -degToRad(marker(s, guess));
    }
    const [, , n1, n2] = pairOf(s);
    mirror.visible = s.task === 0;
    upper.visible = n1 > 1;
    lower.visible = n2 > 1;
    incoming(-relative, 1);
    reflected(relative, s.covered ? 0 : t.reflected);
    transmitted(180 - (t.output ?? 0), s.covered ? 0 : 1 - t.reflected);
    tangent.visible = !s.covered && t.kind === 'edge';
  };
}
