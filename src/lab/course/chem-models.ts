import type { Point } from '../geometry';
import type { Tools } from './graphics';
import type { Topic } from './topic';

import { fresh, hydrogens } from '../carbon/model';
import { axes, molecules } from '../dipole/model';
import { ring } from '../geometry';
import {
  blue,
  brown,
  gold,
  ink,
  jade,
  purple,
  red,
  steel,
  water,
  white,
} from './graphics';
import { ratio } from './topic';

export function chemModels(t: Topic, tools: Tools, a: number, b: number) {
  const { g, rect, orb, line, link, circle, cyl } = tools;
  const x = ratio(t.x, a);
  const y = ratio(t.y, b);
  const value = t.read(a, b);
  const id = t.scene;
  function glass(
    cx: number,
    bottom: number,
    h: number,
    r: number,
    level: number,
    color: string,
  ) {
    cyl(cx, bottom + h / 2, r, h, water, 0, 0.19);
    if (t.stage === '高中') {
      ring(g, [cx, bottom + h, 0], r, steel, 0.04);
      ring(g, [cx, bottom, 0], r, steel, 0.034);
      ring(g, [cx, bottom + h * level, 0], r - 0.065, color, 0.027);
      for (const sign of [-1, 1]) {
        const u = cx + sign * r * 0.83;
        line(
          u,
          bottom + h * 0.08,
          u,
          bottom + h * 0.93,
          white,
          0.014,
          r * 0.56,
        );
      }
    } else {
      cyl(cx, bottom + h, r + 0.035, 0.09, steel, 0, 0.5);
    }
    cyl(
      cx,
      bottom + (h * level) / 2,
      r - 0.04,
      Math.max(0.01, h * level),
      color,
      0,
      0.69,
    );
    for (let i = 1; i < 10; i++) {
      line(
        cx - r * 0.49,
        bottom + (h * i) / 10,
        cx + (i % 5 ? -0.11 : 0.21),
        bottom + (h * i) / 10,
        ink,
        0.023,
        r,
      );
    }
  }
  switch (t.model) {
    case 'atom':
      orb(0, 0, 0.44, gold);
      for (let layer = 1; layer <= 3; layer++) {
        const n = layer === 3 ? a - 10 : 2 * layer ** 2;
        const r = layer * 0.87;
        circle(0, 0, r, layer === b ? red : steel);
        for (let i = 0; i < n; i++) {
          const angle = (i * 2 * Math.PI) / n;
          orb(r * Math.cos(angle), r * Math.sin(angle), 0.123, blue);
        }
      }
      break;
    case 'filter':
      glass(0, -2.33, 1.84, 1.05, 0.21 + 0.48 * x, water);
      cyl(0, 1.41, 0.21, 1.67, water, 0, 0.37, 1.53);
      cyl(0, 0.1, 0.13, 1.29, steel);
      for (let i = 0; i < 22; i++) {
        orb(
          Math.sin(i * 17) * 0.74,
          1.54 + Math.cos(i * 39) * 0.2,
          0.092,
          brown,
          Math.cos(i) * 0.58,
        );
      }
      orb(0, -0.77, 0.13, blue);
      break;
    case 'flask': {
      if (id === 'waterlysis') {
        glass(-1.36, -2, 4, 0.77, 0.92 - a * 0.014, blue);
        glass(1.36, -2, 4, 0.77, 0.92 - a * 0.028, blue);
      } else if (t.evidence) {
        for (let i = 0; i < 3; i++) {
          const pos = (i - 1) * 2.1;
          const colors =
            id === 'indicator' ? [red, purple, blue] : [water, jade, gold];
          glass(pos, -1.84, 3.41, 0.81, 0.56, colors[i] ?? blue);
          cyl(pos, -1.93, 0.88, 0.15, i === a ? gold : ink);
          if (['metals', 'rust'].includes(id)) {
            cyl(pos, -0.32, 0.16, 2.69, i === 0 ? brown : steel).rotation.z =
              0.27;
          }
          if (id === 'tyndall' && i === 1) {
            line(pos - 0.75, -0.62, pos + 0.75, -0.62, red, 0.08);
          }
        }
      } else {
        let fill = 0.24 + 0.4 * y + 0.19 * x;
        let color = blue;
        if (id === 'molar') {
          fill = (0.84 * b) / t.y[3];
          color = 'hsl(207, 82%, ' + (82 - 40 * Math.min(1, value / 2)) + '%)';
        } else if (id === 'titration') {
          fill = 0.18 + (0.6 * (a + b)) / 70;
          color = value > 8.2 ? 'rgb(240,81,148)' : water;
          cyl(0, 1.92, 0.18, 1.86, water, 0, 0.22);
          const column = 1.7 * (1 - a / t.x[3]);
          if (column > 0) {
            cyl(0, 1 + column / 2, 0.144, column, blue, 0, 0.65);
          }
          for (let i = 0; i <= 16; i++) {
            line(
              -0.17,
              1.12 + i * 0.1,
              i % 4 === 0 ? 0.12 : -0.04,
              1.12 + i * 0.1,
              ink,
              0.012,
              0.18,
            );
          }
          cyl(0, 0.86, 0.04, 0.32, steel, 0, 1, 0.18);
          rect(0, 0.94, 0.64, 0.11, red, 0, 0.1);
          orb(0, 0.56, 0.088, water).scale.y = 1.25;
        } else if (
          ['chemicalbalance', 'dilution', 'rate', 'solution'].includes(id)
        ) {
          color =
            'hsl(207, 86%, ' +
            Math.max(30, 84 - value * (id === 'rate' ? 48 : 2)) +
            '%)';
          if (id === 'rate' || id === 'chemicalbalance') {
            fill = 0.67;
          } else if (id === 'dilution') {
            fill = (100 + a) / 360;
          }
        } else if (id === 'oxygen') {
          fill = a / b;
        }
        glass(0, -2.14, 3.29, 1.58, fill, color);
        if (['precipitate', 'solubility'].includes(id) && value > 0) {
          const depth = Math.min(0.68, value / 13);
          const center = id === 'precipitate' ? -2.14 + depth / 2 : -2.09;
          cyl(0, center, 1.42, depth, white);
        }
      }
      break;
    }
    case 'heat': {
      const k = Math.max(0, Math.min(1, (value + 10) / 110));
      let h = 0.4 + 3.43 * k;
      if (['enthalpy', 'thermal'].includes(id)) {
        h = 0.55 + 3 * x;
      }
      if (t.evidence) {
        h = [3.63, 1.15, 2.32][a] ?? 1;
      }
      glass(-0.61, -2.25, 3.76, 1.37, 0.61, water);
      cyl(0.35, 0.25, 0.21, 4.6, white, 0, 0.58);
      cyl(0.35, -1.75 + h / 2, 0.108, h, red);
      orb(0.35, -1.75, 0.25, red);
      for (let i = 0; i <= 20; i++) {
        line(
          0.43,
          i * 0.19 - 1.47,
          i % 5 ? 0.66 : 0.85,
          i * 0.19 - 1.47,
          ink,
          0.015,
          0.19,
        );
      }
      if (id === 'melt' && a < b / 2 + 5) {
        rect(-1, -0.08, 0.84, 0.84, white, 0, 0.84);
      }
      if (id === 'boil' && value >= 100) {
        for (let i = 0; i < 16; i++) {
          orb(-0.94 + Math.cos(i) * 0.62, i * 0.17 - 1.84, 0.08, white, 0.48);
        }
      }
      break;
    }
    case 'lattice':
      for (const i of [-1.53, 1.53]) {
        for (const j of [-1.53, 1.53]) {
          for (const k of [-1.53, 1.53]) {
            orb(i, j, 0.33, a === 0 ? red : blue, k);
          }
          for (let axis = 0; axis < 3; axis++) {
            const p: Point = [i, j, 0];
            p.splice(axis, 0, 0);
            p.pop();
            const q: Point = [...p];
            q[axis] = -1.53;
            const r: Point = [...p];
            r[axis] = 1.53;
            link(q, r, 0.04, steel);
            if (a === 1) {
              orb(p[0], p[1], 0.26, gold, p[2]);
            }
          }
        }
        if (a === 2) {
          orb(i, 0, 0.48, jade);
          orb(0, i, 0.48, jade);
          orb(0, 0, 0.48, jade, i);
        }
      }
      g.rotation.set(0.44, 0.57, 0);
      return true;
    case 'molecule': {
      const attach = (p: Point, q: Point, color = white, n = 1) => {
        orb(q[0], q[1], color === white ? 0.38 : 0.61, color, q[2]);
        for (let j = 0; j < n; j++) {
          const dz = 0.23 * (j - (n - 1) / 2);
          link([p[0], p[1] + dz, p[2]], [q[0], q[1] + dz, q[2]], 0.084, steel);
        }
      };
      if (id === 'polarity') {
        orb(0, 0, 0.66, [ink, red, blue][a] ?? ink);
        const kind = (['co2', 'water', 'ammonia'] as const)[a] ?? 'co2';
        for (const v of axes(kind, molecules[kind].angle)) {
          const end = v.multiplyScalar([1.85, 1.81, 1.57][a] ?? 1.85);
          attach(
            [0, 0, 0],
            [end.x, end.y, end.z],
            a === 0 ? red : white,
            a === 0 ? 2 : 1,
          );
        }
      } else {
        const kind = (['ethane', 'ethene', 'ethyne'] as const)[a] ?? 'ethane';
        const base = fresh(id === 'groups' ? 'ethane' : kind);
        orb(-0.88, 0, 0.61, ink);
        attach([-0.88, 0, 0], [0.88, 0, 0], ink, base.order);
        for (const sign of [-1, 1] as const) {
          const p: Point = [sign * 0.88, 0, 0];
          if (id === 'groups' && sign > 0) {
            attach(p, [1.62, 1.31, 0], red, a === 0 ? 1 : 2);
            if (a === 0) {
              attach([1.62, 1.31, 0], [2.91, 1.32, 0]);
              attach(p, [1.42, -0.81, 1.03]);
              attach(p, [1.42, -0.81, -1.03]);
            } else {
              attach(p, [1.62, -1.31, 0], a === 2 ? red : white);
              if (a === 2) {
                attach([1.62, -1.31, 0], [2.91, -1.32, 0]);
              }
            }
            continue;
          }
          for (const axis of hydrogens(base, sign)) {
            const end = axis.multiplyScalar(1.5);
            attach(p, [p[0] + end.x, end.y, end.z]);
          }
        }
      }
      break;
    }
    case 'tank': {
      let level = 0.36 + 0.5 * y;
      if (['buoyancy', 'hydro'].includes(id)) {
        level = 0.72;
        const height = id === 'hydro' ? 0.88 - 2.58 * x : 1.53 - 1.3 * x;
        line(0, 2.63, 0, height, ink);
        if (id === 'hydro') {
          orb(0, height, 0.21, gold);
        } else {
          cyl(0, height, 0.5, 1.3, gold);
        }
      } else if (id === 'density') {
        cyl(0, -1.33, 0.42 + y * 0.4, 0.92, gold);
      } else if (['boyle', 'charles'].includes(id)) {
        level = id === 'boyle' ? 0.18 + 0.62 * x : 0.65;
        const h = -2 + 4 * level;
        cyl(0, h, 1.45, 0.22, ink);
        cyl(0, (2.44 + h) / 2, 0.18, 2.44 - h, steel);
        for (let i = 1; i < 30; i++) {
          orb(
            Math.sin(i * 13),
            -1.91 + (level * 3.6 * ((i * 17) % 30)) / 30,
            0.073,
            gold,
            Math.cos(i * 17) * 0.83,
          );
        }
      } else if (id === 'wateruse') {
        level = value / 10;
      }
      glass(0, -2, 4, 1.56, level, blue);
      break;
    }
    default:
      return false;
  }
  g.rotation.set(0.24, -0.26, 0);
  return true;
}
