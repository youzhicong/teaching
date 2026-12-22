import type { Weighing } from './model';

import * as T from 'three';

import {
  gold,
  ink,
  jade,
  red,
  steel,
  tools,
  water,
  white,
} from '../course/graphics';
import { cylinderScene } from '../cylinder/scene';
import { lettering } from '../geometry';
import { items, riderX } from './draw';
import { angle, weights } from './model';

export function scaleScene(g: T.Group, s: Weighing) {
  if (s.cylinder) {
    cylinderScene(g, s.cylinder);
    return;
  }
  const { rect, line, cyl, orb } = tools(g);
  function mark(text: string, x: number, y: number, z: number, size: number) {
    const label = new T.Group();
    label.position.set(x, y, z);
    label.rotation.x = Math.PI / 2;
    lettering(label, text, [0, 0, 0], size);
    g.add(label);
  }
  const a = angle(s);
  const bronze = 'rgb(207,147,61)';
  const brass = 'rgb(246,190,81)';
  rect(0, -1.42, 7.85, 0.36, jade, 0, 2.2);
  for (const x of [-3.2, 3.2]) {
    for (const z of [-0.72, 0.72]) {
      cyl(x, -1.68, 0.25, 0.22, ink, z);
    }
  }
  rect(0, -0.03, 0.78, 2.6, jade, -0.26, 0.56);
  rect(0, 1.59, 2.26, 0.98, ink, -0.22, 0.28);
  rect(0, 1.6, 2.12, 0.86, white, -0.06, 0.08);
  for (let i = -6; i <= 6; i++) {
    const theta = i * 0.071;
    const h = i % 2 ? 1.88 : 1.8;
    line(
      h * Math.sin(theta),
      h * Math.cos(theta),
      2.01 * Math.sin(theta),
      2.01 * Math.cos(theta),
      i ? ink : red,
      0.014,
      0.02,
    );
  }
  line(0, 0, 2 * Math.sin(a), 2 * Math.cos(a), red, 0.034, 0.13);
  line(
    -3.84 * Math.cos(a),
    3.84 * Math.sin(a),
    3.84 * Math.cos(a),
    -3.84 * Math.sin(a),
    steel,
    0.09,
  );
  orb(0, 0, 0.16, gold, 0.15);
  for (const side of [-1, 1]) {
    const x = side * 3 * Math.cos(a);
    const y = -side * 3 * Math.sin(a);
    const knob = side * 3.58 + s.trim * 0.02;
    const nut = cyl(
      knob * Math.cos(a),
      -knob * Math.sin(a),
      0.176,
      0.23,
      bronze,
    );
    nut.rotation.z = Math.PI / 2 - a;
    cyl(x, y + 0.38, 0.107, 0.82, steel);
    cyl(x, y + 0.8, 1.28, 0.14, steel, 0, 1.42);
    cyl(x, y + 0.874, 1.41, 0.018, white);
  }
  rect(0, -0.81, 5.04, 0.6, white, 0.84, 0.12);
  for (let i = 0; i <= 25; i++) {
    const x = (277 + 17.6 * i - 500) / 100;
    rect(x, -0.68, 0.018, i % 5 ? 0.13 : 0.28, ink, 0.914, 0.015);
    if (i % 5 === 0) {
      mark(String(i / 5), x, -0.96, 0.913, 0.27);
    }
  }
  rect((riderX(s) - 500) / 100 + 0.115, -0.66, 0.23, 0.46, gold, 0.96, 0.19);
  rect((riderX(s) - 500) / 100, -0.66, 0.03, 0.46, red, 1.06, 0.012);
  rect(0, -2.23, 8.66, 0.13, 'rgb(145,93,47)', 1.13, 1.25);
  if (s.task === 4) {
    cyl(-2.26, -1.58, 0.205, 1.14, steel, 1.13, 0.26);
    cyl(-2.26, -2.14, 0.29, 0.035, steel, 1.13);
    const height = (s.poured ?? 0) * 0.018;
    if (height) {
      cyl(-2.26, -2.12 + height / 2, 0.196, height, water, 1.13);
    }
    for (let i = 1; i <= 10; i++) {
      rect(
        -2.26,
        -2.12 + i * 0.09,
        i % 2 ? 0.09 : 0.17,
        0.012,
        ink,
        1.34,
        0.015,
      );
    }
  }
  for (const item of items(s, a)) {
    const x = (item.x - 500) / 100;
    const y = item.place ? (235 - item.y) / 100 : -2.15;
    const z = item.place ? 0 : 1.13;
    const w = weights[item.index];
    if (w) {
      const r = 0.12 + Math.sqrt(w) * 0.019;
      const h = 0.25 + Math.sqrt(w) * 0.03;
      cyl(x, y + h / 2, r, h, brass, z);
      mark(String(w), x, y + h / 2, z + r + 0.003, 0.3);
      cyl(x, y + h + 0.07, r * 0.4, 0.14, bronze, z);
      cyl(x, y + h + 0.15, r * 0.65, 0.08, brass, z);
    } else if (s.task === 4) {
      cyl(x, y + 0.42, 0.37, 0.84, steel, z, 0.3);
      const h = 0.6 - (s.poured ?? 0) * 0.01;
      cyl(x, y + h / 2 + 0.01, 0.351, h, water, z);
    } else if (s.task === 3) {
      const sample = orb(x, y + 0.26, 0.32, ink, z);
      sample.scale.y = 0.81;
    } else {
      rect(x, y + 0.29, 0.62, 0.58, jade, z, 0.59);
    }
  }
  g.rotation.set(0.21, -0.18, 0);
}
