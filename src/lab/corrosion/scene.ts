import type { Corrosion } from './model';

import * as T from 'three';

import {
  blue,
  brown,
  gold,
  ink,
  jade,
  red,
  steel,
  tools,
  water,
} from '../course/graphics';
import { box, ring, solid } from '../geometry';
import { exposure, used, volume } from './model';

function rack(group: T.Group) {
  const { rect, cyl } = tools(group);
  rect(0, -2.43, 7.4, 0.26, ink, 0, 2);
  rect(0, -2.27, 7.15, 0.09, steel, 0, 1.92);
  rect(0, 0.74, 7.1, 0.16, ink, -0.81, 0.24);
  for (const x of [-3.36, 3.36]) {
    cyl(x, -0.72, 0.1, 3.12, steel, -0.8);
  }
  const tubes = Array.from({ length: 3 }, (_, i) => {
    const x = (i - 1) * 2.38;
    cyl(x, 0.12, 0.78, 4.36, water, 0, 0.17);
    ring(group, [x, 2.3, 0], 0.8, steel, 0.065);
    const selected = ring(group, [x, -2.13, 0], 0.83, gold, 0.088);
    ring(group, [x, 0.74, 0], 0.81, jade, 0.045);
    const cap = cyl(x, 2.36, 0.72, 0.47, brown, 0, 1, 0.8);
    const fill = cyl(x, -1.08, 0.75, 1.88, blue, 0, 0.38);
    const meniscus = ring(group, [x, -0.14, 0], 0.74, blue, 0.025);
    const nail = new T.Group();
    group.add(nail);
    nail.position.set(x, -0.24, 0);
    nail.rotation.z = 0.245;
    const metal = tools(nail);
    metal.cyl(0, 0, 0.174, 2.91, steel);
    metal.cyl(0, 1.46, 0.36, 0.14, steel);
    metal.cyl(0, -1.65, 0.004, 0.4, steel, 0, 1, 0.174);
    const flakes = Array.from({ length: 63 }, (_, k) => {
      const a = k * 2.4;
      const flake = solid(
        nail,
        new T.IcosahedronGeometry(0.09 + 0.026 * Math.cos(k), 1),
        [
          0.158 * Math.sin(a),
          ((k * 67 + 81) % 147) / 53 - 1.38,
          0.158 * Math.cos(a),
        ],
        k % 3 ? brown : red,
      );
      flake.rotation.y = a;
      return flake;
    });
    return (s: Corrosion, phase: number) => {
      const n = s.rack[i] ?? 0;
      selected.visible = s.selected === i;
      cap.visible = !(n & 1);
      fill.visible = meniscus.visible = !!(n & 2);
      const dose = exposure(s, i) + (n === 3 ? phase : 0);
      flakes.forEach((flake, k) => {
        const r = T.MathUtils.clamp(dose * 9 - k, 0, 1);
        flake.visible = r > 0;
        flake.scale.set(r, 1.6 * r, 0.39 * r);
      });
    };
  });
  return (s: Corrosion, phase: number) =>
    tubes.forEach((update) => update(s, phase));
}
function chamber(g: T.Group) {
  const { rect, cyl, curve } = tools(g);
  rect(0, -1.74, 8.22, 0.35, ink, 0, 2.8);
  rect(0, -1.53, 8, 0.09, steel, 0, 2.75);
  for (const x of [-3.13, 2.68]) {
    rect(x, -1.24, 0.33, 0.56, jade, 0, 0.87);
    ring(g, [x, 0, 0], 1.08, steel, 0.045).rotation.y = Math.PI / 2;
  }
  function horizontal(
    x: number,
    r: number,
    len: number,
    color: string,
    opacity = 1,
  ) {
    const mesh = cyl(x, 0, r, len, color, 0, opacity);
    mesh.rotation.z = Math.PI / 2;
    return mesh;
  }
  horizontal(-0.43, 1.08, 7.19, water, 0.18);
  horizontal(-4.02, 1.11, 0.16, ink);
  ring(g, [3.18, 0, 0], 1.08, steel, 0.048).rotation.y = Math.PI / 2;
  for (let i = 0; i <= 26; i++) {
    rect(-2.52 + i * 0.21, 0.24, 0.022, i % 2 ? 0.18 : 0.36, ink, 1.07, 0.02);
  }
  const piston = horizontal(0, 1, 0.23, ink);
  const oxide = new T.Color(brown);
  const wet = box(g, [-3.1, -0.59, 0], [1.18, 0.16, 1.31], blue, 0.64);
  const wool = Array.from({ length: 21 }, (_, i) => {
    return curve(
      Array.from({ length: 41 }, (_, j) => {
        const angle = i * 2.4 + j * 0.69;
        const r = 0.51 + 0.094 * Math.cos(1.54 * j + i);
        const turn = i + j * 0.4;
        return [
          -3.12 + r * Math.cos(angle),
          r * Math.sin(angle) * Math.cos(turn),
          r * Math.sin(angle) * Math.sin(turn),
        ];
      }),
      steel,
      0.023,
    );
  });
  const brackets = [-1, 1].map(() => {
    const rim = ring(g, [0, 0, 0], 1.18, gold, 0.055);
    rim.rotation.y = Math.PI / 2;
    return rim;
  });
  return (s: Corrosion, phase: number) => {
    const d = s.day + phase;
    const x = -2.52 + volume(s, d) * 0.042;
    piston.position.x = x + 0.115;

    wet.visible = s.sample !== 2;
    const amount = used(s, d) / (s.sample === 1 ? 9 : 0.21 * s.initial);
    wool.forEach((strand, i) => {
      strand.visible = s.sample !== 1 || i < 8;
      strand.material.color.set(steel).lerp(oxide, Math.min(amount * 1.4, 1));
    });
    const ends = [
      [-4.06, 3.18],
      [-3.79, -2.49],
      [-2.49, x],
    ][s.after];
    brackets.forEach((rim, i) => {
      rim.visible = s.task === 2;
      rim.position.x = ends?.[i] ?? 0;
    });
  };
}
export function corrosionScene(group: T.Group) {
  group.rotation.set(0.18, -0.28, 0);
  const stand = new T.Group();
  const gas = new T.Group();
  group.add(stand, gas);
  const updateRack = rack(stand);
  const updateGas = chamber(gas);
  return (s: Corrosion, phase = 0) => {
    stand.visible = !s.task;
    gas.visible = !!s.task;
    if (stand.visible) {
      updateRack(s, phase);
    } else {
      updateGas(s, phase);
    }
  };
}
