import type { Impact } from './model';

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
import { range } from './draw';
import { frame, halfBody, magnitude, nose, peak } from './model';

function layer(parent: T.Group) {
  const part = new T.Group();
  parent.add(part);
  return part;
}
const unit = 3.6;
const half = halfBody * unit;
const radius = 0.065 * unit;
function cart(track: T.Group, first: boolean) {
  const body = layer(track);
  const { rect, link } = tools(body);
  const color = first ? blue : gold;
  const sign = first ? 1 : -1;
  rect(0, 0.59, 2 * half, 0.47, color, 0, 1.18);
  rect(0, 0.86, 2 * half, 0.08, ink, 0, 1.21);
  rect(0, 0.935, 1.78, 0.07, steel, 0, 1.15);
  rect(0, 0.595, 0.63, 0.3, white, 0.598, 0.023);
  for (let i = 0; i < (first ? 1 : 2); i++) {
    const x = first ? 0 : -0.11 + 0.22 * i;
    rect(x, 0.59, 0.083, 0.217, ink, 0.62, 0.035);
  }
  const wheels: T.Group[] = [];
  for (const x of [-half * 0.64, half * 0.64]) {
    link([x, radius, -0.71], [x, radius, 0.71], 0.042, ink);
    for (const z of [-0.62, 0.62]) {
      const wheel = layer(body);
      wheel.position.set(x, radius, z);
      const w = tools(wheel);
      w.cyl(0, 0, radius, 0.15, ink).rotation.x = Math.PI / 2;
      for (const side of [-1, 1]) {
        w.circle(0, 0, radius * 0.7, steel, side * 0.081, 0.025);
        w.line(-0.164, 0, 0.164, 0, white, 0.022, side * 0.079);
        w.line(0, -0.164, 0, 0.164, white, 0.022, side * 0.079);
      }
      w.cyl(0, 0, 0.066, 0.209, color).rotation.x = Math.PI / 2;
      wheels.push(wheel);
    }
  }
  const blocks = Array.from({ length: 7 }, (_, i) => {
    const plate = layer(body);
    plate.position.y = 1.038 + 0.146 * i;
    tools(plate).rect(0, 0, 1.13, 0.125, steel, 0, 0.83);
    tools(plate).rect(0, 0, 0.426, 0.048, ink, 0.422, 0.022);
    return plate;
  });
  const mount = layer(body);
  mount.position.set(sign * half, 0.62, 0);
  const tip = unit * nose;
  const bumper = tools(mount);
  const spring = bumper.curve(
    Array.from({ length: 46 }, (_, i) => {
      const angle = (i * Math.PI) / 5;
      return [
        (sign * tip * i) / 45,
        0.115 * Math.cos(angle),
        0.115 * Math.sin(angle),
      ];
    }),
    steel,
    0.027,
  );
  const pad = bumper.rect(
    sign * tip * 0.46,
    0,
    tip * 0.92,
    0.22,
    jade,
    0,
    0.56,
  );
  bumper.rect(sign * tip * 0.96, 0, tip * 0.08, 0.4, ink, 0, 0.78);
  const force = layer(body);
  force.position.y = 2.34;
  tools(force).arrow(0, 0, -sign * 1.4, 0, red);
  return (state: Impact, m: ReturnType<typeof frame>) => {
    const x = first ? m.xa : m.xb;
    const mass = first ? state.a : state.b;
    body.position.x = x * unit;
    wheels.forEach((w) => {
      w.rotation.z = (-x * unit) / radius;
    });
    blocks.forEach((b, i) => {
      b.visible = i < mass * 2 - 1;
    });
    mount.scale.x = m.tip / nose;
    spring.visible = state.pad === 4;
    pad.visible = !spring.visible;
    pad.material.color.set(state.pad ? jade : red);
    force.visible = m.fb > 0;
    if (force.visible) {
      force.scale.x = m.fb / magnitude(state, peak);
    }
  };
}
export function impactScene(group: T.Group) {
  group.rotation.set(0.29, -0.12, 0);
  const track = layer(group);
  const { rect, cyl } = tools(track);
  const platform = layer(track);
  const base = tools(platform);
  base.rect(0, -0.33, 12, 0.48, ink, 0, 1.89);
  base.rect(0, -0.12, 12, 0.12, steel, 0, 1.82);
  for (const z of [-0.62, 0.62]) {
    base.rect(0, -0.03, 12, 0.06, white, z, 0.19);
  }
  for (const x of [-5.48, 5.48]) {
    base.rect(x, -0.69, 0.71, 0.25, steel, 0, 1.89);
    base.rect(x, -0.87, 0.8, 0.14, ink, 0, 1.94);
  }
  const ticks = Array.from({ length: 59 }, (_, i) => {
    const x = (i - 25) * 0.36;
    return rect(x, -0.238, 0.018, i % 5 ? 0.134 : 0.28, white, 0.951, 0.02);
  });
  const vial = cyl(0, -0.41, 0.095, 1.24, white, 1.08, 0.57);
  vial.rotation.z = Math.PI / 2;
  const bubble = tools(track).orb(0, -0.41, 0.089, jade, 1.12);
  const a = cart(track, true);
  const b = cart(track, false);
  return (s: Impact, phase = 0) => {
    const view = range(s);
    const length = (view.max - view.min) * unit;
    const center = ((view.min + view.max) * unit) / 2;
    track.rotation.z = -Math.asin(s.tilt / 10);
    track.scale.setScalar(12 / length);
    track.position.set(-center * track.scale.x, -0.36, 0);
    platform.scale.x = length / 12;
    platform.position.x = center;
    vial.position.x = center;
    bubble.position.x = center - 0.87 * s.tilt;
    ticks.forEach((t) => {
      t.visible = Math.abs(t.position.x - center) < length / 2;
    });
    const m = frame(s, s.tick + phase);
    a(s, m);
    b(s, m);
  };
}
