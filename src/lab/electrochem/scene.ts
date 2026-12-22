import type { Cell } from './model';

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
import { bathColor, metalColor } from './draw';
import { circuit, reaction } from './model';

function layer(parent: T.Group) {
  const g = new T.Group();
  parent.add(g);
  return g;
}
function vessel(parent: T.Group, x: number, r: number) {
  const { cyl } = tools(parent);
  cyl(x, -1.18, r, 2.56, water, 0, 0.16);
  ring(parent, [x, 0.1, 0], r, steel, 0.04);
  ring(parent, [x, -2.46, 0], r, steel, 0.04);
  return cyl(x, -1.53, r - 0.04, 1.76, blue, 0, 0.4);
}
function electrode(parent: T.Group, x: number) {
  const piece = layer(parent);
  const { rect, orb } = tools(piece);
  piece.position.x = x;
  const plate = rect(0, -0.5, 0.76, 2.7, steel, 0, 0.16);
  rect(0, 0.79, 0.87, 0.22, ink, 0, 0.28);
  orb(0, 0.8, 0.087, gold, 0.15);
  const film = rect(0, -1.23, 0.87, 1.38, gold, 0, 0.32, 0.56);
  const crystals = Array.from({ length: 60 }, (_, i) => {
    const crystal = rect(
      ((i % 6) - 2.5) * 0.124 + Math.sin(17 * i) * 0.018,
      -0.72 - Math.floor(i / 6) * 0.117,
      0.126,
      0.124,
      red,
      0,
      0.21 + 0.04 * Math.sin(i * 13),
    );
    crystal.rotation.z = 0.57 * Math.cos(19 * i);
    return crystal;
  });
  return (
    immersed: boolean,
    metal: number,
    gain: number,
    deposit = 2,
    mask = false,
  ) => {
    piece.position.y = immersed ? 0 : 1.34;
    plate.material.color.set(metalColor[metal] ?? steel);
    film.visible = mask;
    crystals.forEach((crystal, i) => {
      crystal.visible = (i * 37) % 60 < Math.abs(gain) * 60;
      crystal.material.color.set(gain < 0 ? ink : (metalColor[deposit] ?? red));
    });
  };
}

export function cellScene(group: T.Group) {
  group.rotation.set(0.22, -0.17, 0);
  const tint = new T.Color();
  const direct = layer(group);
  const bath = vessel(direct, 0.81, 1.79);
  const sample = vessel(direct, -2.36, 0.94);
  const metal = electrode(direct, 0.81);
  const electric = layer(group);
  const dual = layer(electric);
  const single = layer(electric);
  const bridge = layer(dual);
  tools(bridge).curve(
    [
      [-1, -1.3, 0],
      [-1, 0.43, 0],
      [-0.77, 0.79, 0],
      [0.77, 0.79, 0],
      [1, 0.43, 0],
      [1, -1.3, 0],
    ],
    jade,
    0.154,
  );
  vessel(dual, -1.87, 1.48).material.color.set(bathColor[0]);
  vessel(dual, 1.87, 1.48);
  const { rect, cyl } = tools(single);
  rect(0, -1.18, 6.12, 2.56, water, 0, 2.12, 0.22);
  rect(0, -1.53, 6, 1.76, blue, 0, 2, 0.52);
  for (const z of [-1.06, 1.06]) {
    rect(0, 0.1, 6.12, 0.056, steel, z, 0.06);
    rect(0, -2.46, 6.12, 0.056, steel, z, 0.06);
  }
  const left = electrode(electric, -2.35);
  const right = electrode(electric, 2.35);
  const wire = tools(electric);
  const leads = [-1, 1].map((sign) => {
    const x = sign * 2.35;
    const lead = wire.cyl(x, 1.7, 0.056, 1.8, ink);
    const line = wire.line(x, 2.6, sign < 0 ? -0.92 : 1.99, 2.6, ink, 0.056);
    const terminal =
      sign > 0 ? wire.line(0.92, 2.6, 1.27, 2.6, ink, 0.056) : undefined;
    const e = wire.orb(x, 1, 0.108, gold);
    return (
      immersed: boolean,
      positive: boolean,
      current: number,
      t: number,
    ) => {
      lead.scale.y = immersed ? 1 : 0.26;
      lead.position.y = immersed ? 1.7 : 2.37;
      lead.material.color.set(positive ? red : blue);
      line.material.color.copy(lead.material.color);
      terminal?.material.color.copy(lead.material.color);
      e.visible = !!current;
      e.position.y = 0.88 + 1.69 * (sign * current > 0 ? 1 - t : t);
    };
  });
  wire.rect(0, 2.47, 1.86, 0.86, ink, 0, 0.71);
  wire.rect(0, 2.47, 1.55, 0.67, white, 0.37, 0.05);
  const needle = layer(dual);
  needle.position.set(0, 2.18, 0.42);
  tools(needle).line(0, 0, 0, 0.54, red, 0.034);
  for (let i = -3; i <= 3; i++) {
    tools(dual).line(i * 0.19, 2.74, i * 0.19, 2.66, ink, 0.012, 0.42);
  }
  for (const x of [-0.45, 0.45]) {
    rect(x, 2.47, 0.4, 0.07, ink, 0.42, 0.04);
  }
  const plus = rect(-0.45, 2.47, 0.07, 0.42, ink, 0.42, 0.04);
  const lamp = cyl(0, 2.47, 0.088, 0.11, jade, 0.42);
  lamp.rotation.x = Math.PI / 2;
  const lever = layer(electric);
  lever.position.set(1.27, 2.6, 0);
  tools(lever).line(0, 0, 0.72, 0, gold, 0.06);
  for (const x of [1.27, 1.99]) {
    wire.orb(x, 2.6, 0.093, ink);
  }
  return (s: Cell, phase = 0) => {
    direct.visible = s.task < 2;
    electric.visible = !direct.visible;
    if (direct.visible) {
      const r = reaction(s, phase);
      metal(s.now.left, r.a, r.used / 10, r.b, s.now.mask);
      sample.material.color.set(bathColor[r.b]);
      bath.material.color
        .copy(sample.material.color)
        .lerp(tint.set(bathColor[r.a]), r.used / 10);
      return;
    }
    const q = circuit(s, phase);
    const c = s.now;
    dual.visible = s.task === 2;
    single.visible = !dual.visible;
    bridge.position.y = c.bridge ? 0 : 1.02;
    left(c.left, dual.visible ? 0 : 2, q.left / 140);
    right(c.right, 2, q.right / 140);
    const forward = dual.visible ? Math.abs(q.current) : q.current;
    const positive = dual.visible ? c.reverse : !c.reverse;
    leads[0]?.(c.left, positive, forward, phase);
    leads[1]?.(c.right, !positive, forward, phase);
    needle.rotation.z = -1.64 * q.current;
    lever.rotation.z = c.closed ? 0 : 0.59;
    plus.position.x = c.reverse ? 0.45 : -0.45;
    lamp.material.color.set(q.live ? jade : ink);
  };
}
