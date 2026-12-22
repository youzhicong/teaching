import type { Tape } from './model';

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
import { lettering, ring } from '../geometry';
import { cm, end, gapAt, names } from './model';

const start = -3.6;
const unit = 0.061;
const xAt = (s: Tape, n: number) => start + unit * cm(s, n);

function cart(group: T.Group) {
  const car = new T.Group();
  group.add(car);
  const { rect, link, arrow } = tools(car);
  rect(-0.83, 0.52, 1.69, 0.26, gold, 0, 1.27);
  rect(-0.83, 0.71, 1.72, 0.12, ink, 0, 1.3);
  rect(-0.83, 0.8, 1.7, 0.06, steel, 0, 1.24);
  rect(0, 0.64, 0.065, 0.7, red, 0, 1.33);
  const tires: T.Group[] = [];
  for (const x of [-1.36, -0.31]) {
    link([x, 0.283, -0.75], [x, 0.283, 0.75], 0.069, ink);
    for (const z of [-0.65, 0.65]) {
      const tire = new T.Group();
      car.add(tire);
      tire.position.set(x, 0.283, z);
      tools(tire).wheel(0, 0, 0.2);
      tires.push(tire);
    }
  }
  const weights = Array.from({ length: 3 }, (_, i) => {
    const g = new T.Group();
    car.add(g);
    const h = 0.96 + i * 0.266;
    tools(g).rect(-0.84, h, 1.08, 0.237, steel, 0, 1);
    tools(g).rect(-0.84, h, 0.53, 0.098, ink, 0.51, 0.035);
    return g;
  });
  const pull = new T.Group();
  const resistance = new T.Group();
  car.add(pull, resistance);
  tools(pull).arrow(0, 0, 1, 0, red);
  pull.position.set(0, 0.62, 0);
  tools(resistance).arrow(-1.68, 0.62, -2.18, 0, blue);
  arrow(-0.09, 0.63, -0.09, 0.28, white, 0.68);
  return (s: Tape, t: number) => {
    car.position.x = xAt(s, t);
    pull.visible = s.pull > 0;
    pull.scale.x = s.pull * 0.42;
    resistance.visible = !!s.drag;
    weights.forEach((weight, i) => {
      weight.visible = i < s.load;
    });
    tires.forEach((wheel) => {
      wheel.rotation.z = (-cm(s, t) * unit) / 0.29;
    });
  };
}
export function tickerScene(group: T.Group) {
  group.rotation.set(0.52, -0.14, 0);
  group.position.set(0, 0.1, 0);
  const { rect, cyl } = tools(group);
  rect(0, -0.49, 11.66, 0.53, ink, 0, 2.13);
  rect(0, -0.19, 11.62, 0.15, steel, 0, 2.1);
  for (const z of [-0.65, 0.65]) {
    rect(0, -0.063, 11.6, 0.127, white, z, 0.22);
  }
  for (const x of [-4.92, 4.92]) {
    rect(x, -0.86, 0.56, 0.28, jade, 0, 2.22);
  }
  rect(0, -0.3, 11.54, 0.15, ink, 2.06, 1.99);
  rect(0, -0.2, 11.4, 0.08, white, 2.06, 1.88);
  for (let i = 0; i <= 140; i += 2) {
    const size = i % 10 ? 0.14 : 0.37;
    rect(start + unit * i, -0.149, 0.018, 0.02, ink, 2.89 - size / 2, size);
  }
  const dots = Array.from({ length: end + 1 }, () =>
    cyl(0, -0.14, 0.042, 0.038, ink, 1.95),
  );
  const flags = names.map((m, i) => {
    const g = new T.Group();
    group.add(g);
    const color = [blue, red, jade][i] ?? blue;
    const flag = tools(g);
    flag.rect(0, 0.39, 0.055, 1.03, color, -0.94, 0.045);
    flag.rect(0, 1.04, 0.44, 0.28, color, -0.94, 0.09);
    flag.rect(0, -0.138, 0.042, 0.045, color, 1.51, 0.64);
    ring(g, [0, -0.12, 1.95], 0.093, color, 0.027);
    lettering(g, m, [0, -0.09, 1.44], 0.37);
    return g;
  });
  const updateCart = cart(group);
  return (s: Tape, phase = 0) => {
    updateCart(s, s.tick + phase);
    dots.forEach((dot, i) => {
      dot.visible = i <= s.tick && i !== gapAt(s);
      dot.position.x = xAt(s, i);
    });
    flags.forEach((flag, i) => {
      const m = names[i] ?? 'A';
      flag.visible = !!s.task || m !== 'C';
      flag.position.x = xAt(s, s[m]);
    });
  };
}
