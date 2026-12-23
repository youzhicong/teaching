import type { Acoustics } from './model';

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
import { arrival, pulse, seconds, speed, waveStep } from './model';

function group(parent: T.Group) {
  const g = new T.Group();
  parent.add(g);
  return g;
}
export function acousticsScene(parent: T.Group) {
  const { rect, orb, circle } = tools(parent);
  rect(0, -1.85, 10.2, 0.26, ink, 0, 3.3);
  rect(0, -1.67, 10, 0.11, white, 0, 3.22);
  for (let i = 0; i <= 32; i++) {
    rect(
      -4.5 + (i * 9) / 32,
      -1.59,
      0.026,
      0.03,
      steel,
      1.33,
      i % 4 ? 0.16 : 0.38,
    );
  }
  const box = group(parent);
  const src = tools(box);
  src.rect(0, -0.38, 1.09, 1.76, ink, 0, 0.92);
  src.rect(0, -0.36, 0.98, 1.65, steel, 0.48, 0.035);
  for (const y of [-0.92, 0.14]) {
    src.rect(0, y, 0.9, 0.043, ink, 0.52, 0.035);
  }
  src.orb(0, 0.15, 0.155, gold, 0.53);
  src.circle(0, -0.51, 0.36, ink, 0.52, 0.071);
  const cone = src.orb(0, -0.51, 0.31, ink, 0.54);
  cone.scale.z = 0.29;
  src.orb(0, -0.51, 0.092, gold, 0.65);
  for (const x of [-0.35, 0.35]) {
    src.circle(x, -1.4, 0.149, ink, 0.27, 0.08);
  }
  const mic = group(parent);
  const receiver = tools(mic);
  receiver.cyl(0, -1.54, 0.43, 0.12, ink);
  receiver.cyl(0, -0.89, 0.062, 1.3, steel);
  receiver.cyl(0, 0.05, 0.205, 0.65, ink);
  receiver.orb(0, 0.37, 0.206, steel);
  for (let i = 0; i < 6; i++) {
    receiver.cyl(0, 0.03 + i * 0.06, 0.214, 0.031, steel);
  }
  const lamp = receiver.orb(0, -0.13, 0.064, jade, 0.2);
  const wall = group(parent);
  const wallTools = tools(wall);
  wallTools.rect(0, 0.12, 0.24, 3.44, steel, 0, 2.74);
  for (let i = 0; i < 8; i++) {
    wallTools.rect(
      0,
      -1.34 + 0.42 * i,
      0.27,
      0.38,
      i % 2 ? gold : ink,
      0,
      2.76,
    );
  }
  const marker = orb(0, -0.2, 0.14, gold);
  const waves = Array.from({ length: 38 }, () =>
    circle(0, -0.12, 0.49, jade, 0, 0.035),
  );
  for (const wave of waves) {
    wave.rotation.y = Math.PI / 2;
  }
  return (s: Acoustics, phase = 0) => {
    const n = s.tick + phase;
    const t = seconds(n);
    let source = -4.12;
    if (s.task === 2) {
      source = -0.66 + s.velocity * t * 0.014;
    }
    box.position.x = source;
    mic.visible = s.task !== 1;
    mic.position.set(s.task ? 4.1 : -3.31, 0, 0.92);
    const receivedAt = s.task ? 20 : arrival(s);
    lamp.material.color.set(n >= receivedAt ? gold : jade);
    wall.visible = !s.task;
    wall.position.x = -3.32 + s.distance * 0.028;
    marker.visible = !s.task && n <= arrival(s);
    marker.position.x = -3.32 + pulse(s, n).x * 0.028;
    cone.position.z =
      0.54 + Math.sin((n * s.frequency) / 80) * s.amplitude * 0.00095;
    for (const [i, wave] of waves.entries()) {
      let x = source;
      let radius = 0.75;
      let color = jade;
      if (!s.task) {
        x = marker.position.x;
        radius = 0.56 + 0.28 * i;
        color = n < arrival(s) / 2 ? blue : red;
        wave.visible = marker.visible && i < 3;
      } else if (s.task === 1) {
        const spacing = 8 * waveStep(s);
        x = source + 0.67 + i * spacing + ((n * 0.3) % spacing);
        radius = 0.36 + s.amplitude * 0.009;
        wave.visible = x < 4.74;
      } else {
        const emitted = i * waveStep(s);
        x = -0.66 + 0.014 * (s.velocity * emitted + speed * (t - emitted));
        wave.visible = t >= emitted && x < 4.75;
      }
      wave.position.x = x;
      wave.scale.set(radius, radius, 1);
      wave.material.color.set(color);
    }
  };
}
