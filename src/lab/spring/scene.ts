import type { Point } from '../geometry';
import type { Spring } from './model';

import * as T from 'three';

import { gold, ink, jade, red, steel, tools, white } from '../course/graphics';
import { lettering } from '../geometry';
import { capacity, masses, natural, read } from './model';

export function springScene(g: T.Group) {
  const { rect, cyl, curve, line } = tools(g);
  const x = -0.36;
  const top = 2.78;
  const cm = 0.196;
  const rest = top - natural * cm;
  rect(-1.38, -2.96, 2.22, 0.18, ink, 0, 1.58);
  cyl(-1.97, 0, 0.09, 5.95, steel);
  rect(-0.4, 3.01, 3.42, 0.13, ink, 0, 0.22);
  cyl(1, 2, 0.068, 2.6, steel, -0.1);
  cyl(1, 3.01, 0.115, 0.22, jade);
  cyl(-1.97, 3.01, 0.17, 0.44, jade);
  line(x, 3, x, top);
  cyl(x, top, 0.45, 0.09, steel);
  cyl(x, (rest + top) / 2, 0.51, top - rest, steel, 0, 0.12);
  const turns: Point[] = [];
  for (let i = 0; i <= 420; i++) {
    const angle = (i * Math.PI) / 14;
    turns.push([
      -0.37 * Math.cos(angle),
      (-cm * natural * i) / 420,
      0.37 * Math.sin(angle),
    ]);
  }
  const helix = curve(turns, ink, 0.027);
  helix.position.set(x, top, 0);
  const tip = new T.Group();
  g.add(tip);
  const moving = tools(tip);
  moving.cyl(0, 0, 0.44, 0.088, steel);
  moving.arrow(0.12, 0, 1.02, 0, red, 0.3);
  moving.curve(
    [
      [0, 0, 0],
      [0, -0.26, 0],
      [0.07, -0.34, 0],
      [0.17, -0.33, 0],
      [0.22, -0.22, 0],
    ],
    ink,
    0.034,
  );
  const weights = Array.from({ length: capacity }, (_, i) => {
    const y = -0.45 - 0.163 * i;
    const body = moving.cyl(0.11, y, 0.35, 0.15, gold);
    const rim = moving.cyl(0.11, y - 0.046, 0.352, 0.018, ink);
    return { body, rim };
  });
  function scale(upper: boolean) {
    const group = new T.Group();
    const ruler = tools(group);
    const n = upper ? 20 : 10;
    const step = n * cm;
    ruler.rect(1, -step / 2, 0.85, step + 0.33, white, 0, 0.13);
    const labels = new T.Group();
    group.add(labels);
    const divisions = upper ? 10 : 5;
    for (let i = 0; i <= n * divisions; i++) {
      ruler.line(
        0.59,
        (-i * cm) / divisions,
        i % divisions ? 0.75 : 0.92,
        (-i * cm) / divisions,
        ink,
        i % divisions ? 0.004 : 0.012,
        0.08,
      );
    }
    g.add(group);
    return { group, labels };
  }
  const ruler = scale(true);
  const meter = scale(false);
  const large = new T.Group();
  meter.group.add(large);
  function label(group: T.Group, n: number, increment: number) {
    for (let i = 0; i <= n; i += 2) {
      const sign = new T.Group();
      sign.position.set(1.18, -i * cm, 0.09);
      sign.rotation.x = Math.PI / 2;
      lettering(sign, String(i * increment), [0, 0, 0], 0.22);
      group.add(sign);
    }
  }
  label(ruler.labels, 20, 1);
  label(meter.labels, 10, 0.5);
  label(large, 10, 1);
  ruler.group.position.y = top;
  g.rotation.set(0.1, -0.13, 0);
  return (s: Spring, position: number) => {
    const t = read(s);
    helix.scale.y = 1 + position / natural;
    tip.position.set(x, rest - position * cm, 0);
    ruler.group.visible = t.hooke;
    meter.group.visible = !t.hooke;
    meter.group.position.y = rest + (s.bias * 10 * cm) / s.k;
    meter.labels.visible = s.k === 50;
    large.visible = s.k === 100;
    weights.forEach(({ body, rim }, i) => {
      const item = s.weights[i];
      body.visible = !!item;
      rim.visible = !!item;
      if (item) {
        const size = 1 + 0.24 * masses.indexOf(item);
        body.scale.set(size, 1, size);
        rim.scale.copy(body.scale);
      }
    });
  };
}
