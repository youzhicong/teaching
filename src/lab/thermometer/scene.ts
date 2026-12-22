import type { Probe } from './model';

import * as T from 'three';

import {
  blue,
  gold,
  ink,
  red,
  steel,
  tools,
  water,
  white,
} from '../course/graphics';
import { lettering, ring, solid } from '../geometry';
import { bath, bulbRadius, liquidDepth } from './model';

export function thermometerScene(g: T.Group) {
  const { cyl, rect, orb } = tools(g);
  const r = 1.82;
  const u = 0.026;
  const radius = bulbRadius * u;
  const floor = -2.05;
  const base = floor + radius;
  const y = (depth: number) => base + (100 - depth) * u;
  const surface = y(liquidDepth);
  const rim = 0.52;
  const glass = r + 0.04;
  rect(0, floor - 0.26, 4.38, 0.34, ink, 0, 4.08);
  const plate = cyl(0, floor - 0.07, r + 0.11, 0.09, gold);
  const coil = ring(g, [0, floor - 0.04, 0], r - 0.18, gold, 0.041);
  cyl(0, floor - 0.015, r, 0.04, steel, 0, 0.48);
  solid(
    g,
    new T.CylinderGeometry(glass, glass, rim - floor, 64, 1, true),
    [0, (rim + floor) / 2, 0],
    steel,
    0.16,
  );
  ring(g, [0, rim, 0], glass, steel, 0.042);
  cyl(0, (surface + floor) / 2, r, surface - floor, water, 0, 0.35);
  ring(g, [0, surface, 0], r - 0.018, blue, 0.017);
  for (let i = 0; i < 10; i++) {
    const mark = new T.Group();
    const angle = 0.79;
    mark.position.set(
      Math.sin(angle) * glass,
      floor + 0.22 + i * 0.22,
      Math.cos(angle) * glass,
    );
    mark.rotation.y = angle;
    tools(mark).line(-0.085, 0, i % 2 ? 0.09 : 0.27, 0, ink, 0.014, 0.012);
    g.add(mark);
  }
  const body = new T.Group();
  // 支架和滑块固定在杯外，细线悬挂温度计，位置随拖动改变。
  rect(-2.65, floor - 0.26, 0.77, 0.32, ink, 0, 1.75);
  cyl(-2.65, 0.56, 0.067, 5.72, steel);
  rect(-0.35, 3.4, 4.78, 0.088, ink, 0, 0.1);
  const holder = rect(0, 3.4, 0.25, 0.19, gold, 0, 0.22);
  const cord = cyl(0, 0, 0.013, 1, ink);
  const pen = tools(body);
  const h = 2.58;
  pen.cyl(0, h / 2, 0.114, h, white, 0, 0.39);
  pen.orb(0, 0, radius, red);
  const column = pen.cyl(0, 0.5, 0.036, 1, red, 0.099);
  const at = (value: number) => 0.24 + (value + 20) * 0.0168;
  const marks = new T.Group();
  const fine = new T.Group();
  const ticks = tools(marks);
  const minor = tools(fine);
  for (let i = -20; i <= 110; i++) {
    const pen = i % 2 ? minor : ticks;
    pen.line(
      0.053,
      at(i),
      i % 10 ? 0.097 : 0.165,
      at(i),
      ink,
      i % 10 ? 0.003 : 0.009,
      0.105,
    );
    if (i % 20 === 0) {
      const label = new T.Group();
      label.position.set(0.27, at(i), 0.113);
      label.rotation.x = Math.PI / 2;
      lettering(label, String(i), [0, 0, 0], 0.135);
      marks.add(label);
    }
  }
  body.add(marks, fine);
  g.add(body);
  const bubbles = Array.from({ length: 27 }, (_, i) => {
    const a = i * 2.4;
    const distance = 0.35 + (i % 7) * 0.21;
    return orb(Math.cos(a) * distance, 0, 1, white, Math.sin(a) * distance);
  });
  g.rotation.set(0.22, -0.2, 0);
  g.position.y = -0.09;
  return (s: Probe) => {
    body.position.set((s.x / 100) * (r - radius), y(s.depth), 0);
    holder.position.x = body.position.x;
    const tip = body.position.y + h;
    cord.position.set(body.position.x, (tip + 3.4) / 2, 0);
    cord.scale.y = 3.4 - tip;
    const level = at(s.sensor);
    column.position.y = level / 2;
    column.scale.y = level;
    fine.visible = s.division === 1;
    plate.material.color.set(s.task === 1 ? blue : gold);
    coil.material.color.set(s.task === 1 ? water : red);
    const value = bath(s);
    const boiling = value >= 100;
    for (const [i, bubble] of bubbles.entries()) {
      bubble.visible = s.task === 2 && value >= 70 && (boiling || i < 10);
      if (bubble.visible) {
        const f = (i * 0.37 + s.elapsed * (0.011 + (i % 4) * 0.003)) % 1;
        bubble.position.y =
          floor + 0.08 + f * (boiling ? surface - floor - 0.17 : 0.38);
        bubble.scale.setScalar(boiling ? 0.034 + f * 0.055 : 0.033 - 0.016 * f);
      }
    }
  };
}
