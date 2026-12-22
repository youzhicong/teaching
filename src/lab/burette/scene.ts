import type { Burette } from './model';

import * as T from 'three';

import {
  blue,
  gold,
  ink,
  jade,
  steel,
  tools,
  water,
  white,
} from '../course/graphics';
import { lettering, ring, solid } from '../geometry';
import { airSize, limit, read } from './model';

export function buretteScene(g: T.Group) {
  const { cyl, rect, orb, line } = tools(g);
  const floor = -2.93;
  rect(-1.78, floor - 0.04, 1.15, 0.15, ink, 0, 1.76);
  cyl(-1.78, 0, 0.075, 6.05, steel);
  rect(-0.82, 1.78, 2.31, 0.095, ink, -0.26, 0.12);
  cyl(-1.78, 1.78, 0.145, 0.24, steel);
  ring(g, [0, 1.78, 0], 0.22, jade, 0.046);
  const y = (n: number) => 2.84 - (3.04 * n) / limit;
  const low = -0.32;
  solid(
    g,
    new T.CylinderGeometry(0.204, 0.204, 3.38, 56, 1, true),
    [0, 1.37, 0],
    steel,
    0.16,
  );
  ring(g, [0, 3.06, 0], 0.203, steel, 0.023);
  const solution = cyl(0, 1, 0.186, 1, water, 0, 0.61);
  for (let i = 0; i <= 50; i++) {
    line(
      -0.16,
      y(i * 100),
      i % 5 ? -0.04 : 0.09,
      y(i * 100),
      ink,
      i % 5 ? 0.005 : 0.011,
      0.21,
    );
    if (i % 10 === 0) {
      const label = new T.Group();
      label.position.set(0.19, y(i * 100), 0.22);
      label.rotation.x = Math.PI / 2;
      lettering(label, String(i), [0, 0, 0], 0.149);
      g.add(label);
    }
  }
  cyl(0, -0.67, 0.066, 0.73, steel, 0, 0.28);
  const nozzle = cyl(0, -0.68, 0.045, 1, water, 0, 0.78);
  const air = orb(0, -0.88, 0.056, white);
  rect(0, -0.45, 0.81, 0.14, ink, 0, 0.2);
  const knob = rect(0, -0.45, 0.48, 0.09, gold, 0.137, 0.1);
  const drop = orb(0, -1.08, 0.053, blue);
  drop.scale.y = 1.45;
  const flask = new T.Group();
  g.add(flask);
  const shape = [
    [0, 0],
    [1.14, 0],
    [1.15, 0.05],
    [0.31, 1.12],
    [0.31, 1.56],
  ].map(([x, y]) => new T.Vector2(x, y));
  solid(flask, new T.LatheGeometry(shape, 64), [0, floor, 0], steel, 0.22);
  ring(flask, [0, floor + 1.56, 0], 0.31, steel, 0.03);
  const bath = tools(flask).cyl(0, 0, 1.1, 1, water, 0, 0.66);
  const spot = tools(flask).orb(0, 0, 0.21, 'rgb(247,55,131)');
  g.rotation.set(0.105, -0.17, 0);
  let last: Burette | undefined;
  let poured = -Infinity;
  let stirred = -Infinity;
  const shade = new T.Color('rgb(240,54,138)');
  let duration = 260;
  let previousDose = -Infinity;
  function update(s: Burette, now: number) {
    const t = read(s);
    if (last && s.passed > last.passed && t.actual > read(last).actual) {
      duration = now - previousDose < 250 ? 125 : 260;
      previousDose = now;
      poured = now;
    }
    if (last && s.mixed > last.mixed) {
      stirred = now;
    }
    if (!last || last.passed > s.passed || last.task !== s.task) {
      poured = -Infinity;
      stirred = -Infinity;
      previousDose = -Infinity;
    }
    solution.position.y = (y(t.end) + low) / 2;
    solution.scale.y = y(t.end) - low;
    const empty = (s.air - t.used) / airSize;
    air.visible = empty > 0;
    air.position.y = -1.03 + 0.17 * empty;
    air.scale.y = 3 * empty;
    nozzle.scale.y = 0.7 - 0.34 * empty;
    nozzle.position.y = low - nozzle.scale.y / 2;
    // 锥形瓶液面由圆台体积反求，液体沿瓶壁随高度收窄。
    if (!last || last.acid + read(last).actual !== s.acid + t.actual) {
      const r = Math.cbrt(
        1.1 ** 3 - ((1.1 ** 3 - 0.39 ** 3) * (s.acid + t.actual)) / 8000,
      );
      const height = (1.1 - r) / 0.78;
      bath.geometry.dispose();
      bath.geometry = new T.CylinderGeometry(r, 1.1, height, 56);
      bath.position.y = floor + 0.04 + height / 2;
      spot.position.y = floor + 0.04 + height;
    }
    bath.material.color.set(water).lerp(shade, t.tint);
    spot.visible = !!t.pending;
    spot.scale.set(1.6, 0.29, 1.3);
    last = s;
  }
  function animate(now: number) {
    const f = Math.min(1, Math.max(0, (now - poured) / duration));
    const turn = Math.min(1, Math.max(0, (now - stirred) / 460));
    knob.rotation.z = f < 1 ? Math.PI / 2 : 0;
    drop.visible = f < 1;
    drop.position.y = -1.06 + (spot.position.y + 1.06) * f * f;
    flask.position.x = 0.13 * Math.sin(turn * Math.PI * 4) * (1 - turn);
    return f < 1 || turn < 1;
  }
  return { update, animate };
}
