import type { Kinetics } from './model';

import * as T from 'three';

import {
  blue,
  gold,
  ink,
  jade,
  red,
  steel,
  tools,
  water,
  white,
} from '../course/graphics';
import { ring } from '../geometry';
import { end, leaking, reading, temp, time } from './model';

function layer(g: T.Group) {
  const part = new T.Group();
  g.add(part);
  return part;
}
function station(group: T.Group, b: boolean) {
  const color = b ? gold : blue;
  const base = layer(group);
  const { rect, cyl, orb } = tools(base);
  rect(1.7, -1.76, 5.82, 0.22, ink, 0, 2.51);
  rect(1.7, -1.62, 5.73, 0.09, white, 0, 2.45);
  rect(1.7, -1.74, 5.32, 0.065, color, 1.26, 0.04);
  cyl(0, -0.45, 0.98, 2.2, water, 0, 0.18, 0.31);
  cyl(0, 1.04, 0.31, 0.78, water, 0, 0.22);
  ring(base, [0, 1.4, 0], 0.32, steel, 0.044);
  const liquids = [0.5, 1, 1.5].map((amount) => {
    const h = 0.89 * amount;
    const r = 0.94 - h * 0.3;
    const g = layer(base);
    const view = tools(g);
    view.cyl(0, -1.54 + h / 2, 0.94, h, color, 0, 0.69, r);
    view.cyl(0, -1.54 + h, r, 0.024, color, 0, 0.81);
    return { amount, g };
  });
  const cap = layer(base);
  const top = tools(cap);
  top.cyl(0, 1.4, 0.284, 0.39, ink, 0, 1, 0.37);
  top.curve(
    [
      [0, 1.21, 0],
      [0, 1.93, 0],
      [0.16, 2.21, 0],
      [0.58, 2.15, 0],
      [0.84, 1.94, 0],
    ],
    steel,
    0.085,
  );
  const tube = layer(base);
  const t = tools(tube);
  t.curve(
    [
      [0.84, 1.94, 0],
      [1.04, 1.52, 0],
      [1.29, 1.13, 0],
      [1.51, 1.08, 0],
    ],
    steel,
    0.084,
  );
  const seal = t.cyl(0.84, 1.94, 0.133, 0.32, jade);
  seal.rotation.z = 0.62;
  const barrel = t.cyl(2.84, 1.08, 0.39, 2.86, water, 0, 0.23);
  barrel.rotation.z = Math.PI / 2;
  for (const x of [1.41, 4.27]) {
    const rim = ring(tube, [x, 1.08, 0], 0.39, steel, 0.027);
    rim.rotation.set(0, Math.PI / 2, 0);
  }
  for (let i = 0; i <= 18; i++) {
    const x = 1.45 + i * 0.147;
    t.line(x, 1.11, x, i % 3 ? 1.21 : 1.32, ink, 0.014, 0.377);
  }
  t.rect(2.86, -1.48, 2.65, 0.18, ink, 0, 1.17);
  for (const x of [1.71, 4.05]) {
    t.line(x, -1.4, x, 0.71, steel, 0.065, -0.11);
    t.rect(x, 0.71, 0.21, 0.1, ink, 0, 0.62);
  }
  const plug = t.cyl(1.5, 1.08, 0.365, 0.11, ink);
  plug.rotation.z = Math.PI / 2;
  const gas = t.cyl(1.45, 1.08, 0.341, 1, color, 0, 0.38);
  gas.rotation.z = Math.PI / 2;
  // 量气管右端通大气，轻质活塞沿刻度移动。
  t.cyl(1.405, 1.08, 0.385, 0.035, steel).rotation.z = Math.PI / 2;
  const bath = layer(base);
  const w = tools(bath);
  w.cyl(0, -1, 1.12, 1.14, water, 0, 0.18);
  ring(bath, [0, -0.4, 0], 1.12, steel, 0.03);
  w.line(0.95, -1.3, 0.95, 0.65, white, 0.089, 0.51);
  const mercury = w.cyl(0.95, -0.41, 0.059, 1, red, 0.604);
  w.orb(0.95, -1.27, 0.111, red, 0.6);
  for (let i = 0; i < 6; i++) {
    w.rect(1.08, -1.18 + i * 0.32, 0.105, 0.02, ink, 0.55, 0.04);
  }
  const bubbles = Array.from({ length: 16 }, () => orb(0, 0, 0.054, white));
  const spray = Array.from({ length: 6 }, () => orb(0, 0, 0.052, water));
  // 浓度由色深表示，液面不随反应物消耗而下降。
  const vial = layer(group);
  const v = tools(vial);
  v.cyl(0, -1.72, 1.49, 0.22, ink);
  v.cyl(0, -1.53, 1.37, 0.19, color);
  v.cyl(0, 0.19, 1.07, 3.2, water, 0, 0.17);
  const solution = v.cyl(0, -0.13, 1, 2.55, color, 0, 0.9);
  ring(vial, [0, 1.8, 0], 1.08, steel, 0.06);
  for (let i = 0; i <= 10; i++) {
    v.rect(0, -1.23 + i * 0.268, i % 5 ? 0.24 : 0.48, 0.03, ink, 1.08, 0.04);
  }
  vial.position.x = b ? 2.15 : -2.15;
  base.position.x = b ? 1.39 : -4.72;
  return (s: Kinetics, phase: number) => {
    const m = reading(s);
    const value = b ? m.b : m.a;
    base.visible = s.task < 2;
    vial.visible = !base.visible;
    if (vial.visible) {
      const fraction = value / (s.task === 3 ? 100 : 1);
      solution.material.opacity = 0.04 + 0.9 * fraction;
      return;
    }
    const dose = b ? s.dose : 1;
    for (const part of liquids) {
      part.g.visible = part.amount === dose;
    }
    const loose = b && leaking(s);
    cap.rotation.z = loose ? 0.055 : 0;
    seal.material.color.set(loose ? red : jade);
    const length = value * 0.0294;
    gas.scale.y = Math.max(0.001, length);
    gas.position.x = 1.45 + length / 2;
    plug.position.x = 1.5 + length;

    bath.visible = s.task === 1;
    const degrees = b ? temp(s, time(s)) : 20;
    mercury.scale.y = 0.1 + degrees * 0.032;
    mercury.position.y = -1.27 + mercury.scale.y / 2;
    const next = reading(s, Math.min(end, s.tick + 1));
    const rate = b ? next.made - m.made : next.a - m.a;
    const t = s.tick + phase;
    for (const [i, ball] of bubbles.entries()) {
      ball.visible = t > 0 && i < Math.round(rate * 3);
      const pos = (i * 0.73 + t * 0.28) % 1;
      ball.position.set(
        0.39 * Math.sin(i * 2.1 + pos),
        -1.42 + 0.9 * dose * pos,
        0.44 * Math.cos(i * 2.1 + pos),
      );
    }
    for (const [i, ball] of spray.entries()) {
      const a = (i / 6 + t * 0.23) % 1;
      ball.visible = loose && t > 0 && rate > 0.003;
      ball.position.set(0.74 + a * 0.53, 2 + 0.7 * a, Math.sin(i) * 0.27 * a);
    }
  };
}
export function kineticsScene(group: T.Group) {
  const a = station(group, false);
  const b = station(group, true);
  return (s: Kinetics, phase = 0) => {
    a(s, phase);
    b(s, phase);
  };
}
