import type { Drop } from './model';

import * as T from 'three';

import {
  blue,
  gold,
  ink,
  jade,
  red,
  steel,
  tools,
  white,
} from '../course/graphics';
import { ring } from '../geometry';
import { end, gateDistance, height, position } from './model';

const start = 2.2;
const extent = 4.4;
const ground = start - extent;
const scale = extent / 4.9;
const origin = -3.54;
function group(parent: T.Group) {
  const item = new T.Group();
  parent.add(item);
  return item;
}
function ball(parent: T.Group, b: boolean) {
  const color = b ? gold : blue;
  const view = group(parent);
  const { orb, rect, cyl } = tools(view);
  const core = orb(0, 0, 0.175, color);
  const stripe = ring(view, [0, 0, 0], 0.175, white, 0.015);
  const mount = group(view);
  const head = tools(mount);
  head.rect(0, start + 0.35, 0.57, 0.22, ink, 0, 0.5);
  head.rect(0, start + 0.35, 0.33, 0.1, color, 0.256, 0.04);
  head.cyl(0, start + 0.205, 0.12, 0.08, steel);
  head.rect(0, start + 0.36, 0.23, 0.14, steel, -0.5, 1);
  const guide = group(view);
  const line = tools(guide);
  line.cyl(0, -0.03, 0.035, 4.89, ink, -0.38);
  for (let i = 0; i <= 20; i++) {
    line.rect(
      0.1,
      start - (extent * i) / 20,
      i % 5 ? 0.16 : 0.36,
      0.022,
      steel,
      -0.38,
      0.024,
    );
  }
  guide.position.x = -0.28;
  const shadow = cyl(0, ground - 0.168, 0.24, 0.01, ink, 0, 0.22);
  const echoes = Array.from({ length: 26 }, () =>
    orb(0, 0, 0.049, color, -0.01),
  );
  const cradle = rect(0, ground - 0.22, 0.91, 0.09, ink, 0, 0.79);
  return (s: Drop, n: number) => {
    view.visible = b || s.task !== 1;
    if (!view.visible) {
      return;
    }
    let x = b ? 1.92 : -1.92;
    if (s.task === 1) {
      x = 0;
    }
    if (s.task === 2) {
      x = b ? origin : -4.36;
    }
    view.position.x = x;
    const m = position(s, b, n);
    const y = (v: number) => start - (extent * v) / height(s);
    core.position.set(m.x * scale, y(m.y), 0);
    stripe.position.copy(core.position);
    guide.visible = !b || s.task !== 2;
    cradle.visible = s.task !== 2;
    shadow.position.x = core.position.x;
    shadow.scale.setScalar(0.55 + (0.45 * m.y) / height(s));
    for (const [i, point] of echoes.entries()) {
      const frame = 2 * i + (b ? s.lag : 0);
      const record = position(s, b, frame);
      point.visible = frame < n && !record.landed;
      point.position.set(scale * record.x, y(record.y), -0.01);
    }
  };
}
export function dropScene(parent: T.Group) {
  const { rect } = tools(parent);
  rect(0, ground - 0.39, 10.65, 0.24, ink, 0, 2.72);
  rect(0, ground - 0.256, 10.61, 0.04, white, 0, 2.64);
  rect(0, start + 0.39, 10.25, 0.19, steel, -1.01, 0.22);
  for (const side of [-1, 1]) {
    rect(5.01 * side, 0, 0.19, 5.36, ink, -1.02, 0.26);
    rect(5.01 * side, -0.04, 0.065, 4.97, steel, -0.88, 0.045);
  }
  const gate = group(parent);
  const sensor = tools(gate);
  for (const side of [-1, 1]) {
    sensor.rect(side * 1.49, 0, 0.21, 4.91, steel, -0.24, 0.21);
    sensor.rect(side * 1.49, ground - 0.15, 1, 0.2, ink, -0.24, 0.66);
  }
  const door = group(gate);
  for (const side of [-1, 1]) {
    const node = tools(door);
    node.rect(side * 1.49, 0, 0.57, 0.49, ink, 0, 0.87);
    node.rect(side * 1.49, 0, 0.38, 0.23, white, 0.44, 0.016);
  }
  const beam = tools(door).rect(0, 0, 2.67, 0.043, red, 0, 0.043);
  const target = group(parent);
  const hoop = ring(target, [0, ground - 0.175, 0], 0.37, jade, 0.057);
  const h = tools(target);
  for (let i = 0; i <= 8; i++) {
    h.rect(origin + i * scale, ground - 0.208, 0.051, 0.038, ink, 0, 1.2);
  }
  h.rect(origin - 0.37, start, 0.38, 0.27, ink, 0, 0.31);
  const brakes = group(parent);
  const rails = tools(brakes);
  for (const side of [-1, 1]) {
    const x = 1.92 + side * 0.39;
    rails.rect(x, -0.02, 0.12, 4.7, steel, 0, 0.37);
    for (let i = 0; i < 13; i++) {
      rails.rect(x, 2.11 - i * 0.34, 0.17, 0.13, red, 0, 0.4);
    }
  }
  const a = ball(parent, false);
  const b = ball(parent, true);
  return (s: Drop, phase = 0) => {
    const n = Math.min(end(s), s.tick + phase);
    a(s, n);
    b(s, n);
    brakes.visible = !!s.brake;
    gate.visible = s.task === 1;
    target.visible = s.task === 2;
    door.position.y = start - scale * gateDistance(s.gate);
    beam.material.color.set(n < s.gate ? red : jade);
    hoop.position.x = origin + (scale * s.aim) / 10;
  };
}
