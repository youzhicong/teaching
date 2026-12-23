import type { Calorimeter } from './model';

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
import { room } from '../thermometer/model';
import { finish, observe } from './model';

function layer(parent: T.Group) {
  const g = new T.Group();
  parent.add(g);
  return g;
}
function cup(parent: T.Group, b: boolean) {
  const body = layer(parent);
  body.position.x = b ? 2.35 : -2.35;
  const color = b ? gold : blue;
  const { cyl, rect, orb } = tools(body);
  cyl(0, -1.97, 1.69, 0.27, ink);
  cyl(0, -1.81, 1.62, 0.07, color);
  cyl(0, -0.37, 1.45, 2.8, water, 0, 0.18);
  cyl(0, -0.39, 1.34, 2.69, white, 0, 0.12);
  ring(body, [0, 1.03, 0], 1.44, steel, 0.049);
  ring(body, [0, -1.69, 0], 1.43, steel, 0.045);
  for (let i = 0; i < 11; i++) {
    rect(
      -0.63,
      -1.44 + i * 0.19,
      i % 5 ? 0.19 : 0.42,
      0.027,
      ink,
      1.308,
      0.028,
    );
  }
  const liquid = cyl(0, -1.69, 1.31, 1, water, 0, 0.58);
  const surface = cyl(0, -0.3, 1.31, 0.039, water, 0, 0.55);
  const fill = new T.Color(water);
  const warm = new T.Color(gold);
  const cold = new T.Color(blue);
  const lid = layer(body);
  lid.position.set(0, 1.06, -1.44);
  const top = tools(lid);
  top.cyl(0, 0.086, 1.49, 0.18, ink, 1.44);
  top.cyl(0, 0.18, 1.42, 0.036, steel, 1.44);
  top.cyl(-0.43, 0.25, 0.37, 0.11, color, 1.44);
  const probe = layer(body);
  const shaft = tools(probe);
  probe.position.set(0.51, 0, 0.15);
  shaft.cyl(0, 0.24, 0.064, 3.19, steel);
  shaft.orb(0, -1.32, 0.102, ink);
  shaft.cyl(0, 1.16, 0.145, 0.18, ink);
  shaft.rect(0, 1.99, 0.5, 0.56, color, 0, 0.38);
  shaft.rect(0, 2, 0.41, 0.33, ink, 0.2, 0.04);
  const light = shaft.orb(0, 2, 0.073, jade, 0.24);
  const coil = layer(body);
  const wire = tools(coil);
  wire.line(-0.38, 1.38, -0.38, -1.25, steel, 0.04, 0.43);
  const rings = Array.from({ length: 4 }, (_, i) =>
    ring(coil, [-0.38, -1.4 + i * 0.108, 0.43], 0.34, red, 0.042),
  );
  const grains = Array.from({ length: 13 }, () => orb(0, 0, 0.06, white));
  const bubbles = Array.from({ length: 5 }, () => orb(0, 0, 0.047, water));
  return (s: Calorimeter, n: number, m: ReturnType<typeof observe>) => {
    const mass = b || s.task !== 2 ? s.mass : 100;
    const temp = b ? m.liquid : m.reference;
    const open = b && m.open;
    const lifted = b && m.lifted;
    const level = 0.86 + (mass - 100) * 0.009;
    liquid.position.y = -1.69 + level / 2;
    liquid.scale.y = level;
    surface.position.y = -1.69 + level;
    liquid.material.color
      .copy(fill)
      .lerp(temp > room ? warm : cold, Math.min(1, Math.abs(temp - room) / 7));
    surface.material.color.copy(liquid.material.color);
    lid.rotation.x = open ? -0.88 : 0;
    probe.position.y = lifted ? 0.48 : 0;
    probe.position.x = lifted ? 1.93 : 0.51;
    probe.rotation.z = lifted ? -0.1 : 0;
    light.material.color.set(lifted ? red : jade);
    coil.visible = s.task === 2;
    for (const loop of rings) {
      loop.material.color.set(n > 0 && n < finish ? red : steel);
    }
    for (const [i, grain] of grains.entries()) {
      grain.visible = !!(b || s.task) && s.task !== 2 && n < finish;
      const a = i * 2.1 + n * 0.42;
      grain.position.set(
        0.81 * Math.cos(a),
        -1.58 + (level - 0.22) * (0.5 + 0.47 * Math.sin(i * 1.53 + n * 0.48)),
        0.84 * Math.sin(a),
      );
      grain.scale.setScalar(1 - n / finish);
    }
    for (const [i, air] of bubbles.entries()) {
      air.visible = open && Math.abs(temp - room) > 0.01;
      const phase = (i / 5 + 0.09 * n) % 1;
      air.position.set(
        0.79 * Math.cos(i * 4),
        1.12 + (temp > room ? phase : 1 - phase) * 1.2,
        0.66,
      );
      air.material.color.set(temp > room ? gold : blue);
    }
  };
}
export function calorimeterScene(parent: T.Group) {
  const { rect } = tools(parent);
  rect(0, -2.23, 9.5, 0.24, steel, 0, 4.47);
  rect(0, -2.12, 9.35, 0.073, white, 0, 4.37);
  const a = cup(parent, false);
  const b = cup(parent, true);
  return (s: Calorimeter, phase = 0) => {
    const m = observe(s);
    const n = s.tick + phase;
    a(s, n, m);
    b(s, n, m);
  };
}
