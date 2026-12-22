import type { Point } from './geometry';
import type { Inquiry } from './workshop/inquiry';

import * as T from 'three';

import { ball, box, lettering, rod, solid } from './geometry';

function mountain(
  g: T.Group,
  x: number,
  y: number,
  r: number,
  h: number,
  color: string,
) {
  solid(g, new T.ConeGeometry(r, h, 7), [x, h / 2 - 0.75, y], color);
}
function river(g: T.Group, i: number, peach: boolean) {
  const shore = peach ? '#83c776' : '#547494';
  box(g, [0, -0.94, 0], [7.2, 0.36, 4.4], '#2eaadb');
  for (const side of [-1, 1]) {
    const x = 2.55 * side;
    box(g, [x, -0.7, 0], [2.12, 0.38, 4.4], shore);
    mountain(g, x, -1.45, 1.36, peach ? 2.6 : 3.1, shore);
    mountain(g, side * 1.4, -1.7, 1.16, peach ? 1.75 : 1.42, '#348582');
    if (peach && i === 1) {
      mountain(g, side * 1.74, -0.35, 1.7, 3.45, '#328976');
    }
    if (peach && i === 2) {
      box(g, [x, 0.02, 0.5], [1.15, 1.05, 1.04], '#ffefd8');
      solid(
        g,
        new T.ConeGeometry(1.18, 0.73, 4),
        [x, 0.86, 0.5],
        '#435069',
      ).rotation.y = Math.PI / 4;
      box(g, [x, -0.2, 1.04], [0.4, 0.63, 0.05], '#90482a');
      for (let j = 0; j < 5; j++) {
        box(g, [x, -0.45, 1.25 + j * 0.19], [1.84, 0.1, 0.12], '#efba51');
      }
    } else if (peach) {
      for (let j = 0; j < 3; j++) {
        const tx = x + Math.sin(j * 3.9) * 0.53;
        const z = 1.5 - j;
        rod(g, [tx, -0.56, z], [tx, 0.51, z], 0.088, '#884d42');
        for (let k = -1; k <= 1; k++) {
          solid(
            g,
            new T.IcosahedronGeometry(0.56, 0),
            [tx + k * 0.35, 0.65 - Math.abs(k) * 0.25, z + 0.1 * k],
            j % 2 ? '#ff83a8' : '#ffb2c4',
          );
        }
      }
    }
  }
  const z = 1.52 - i * 1.11;
  solid(
    g,
    new T.CylinderGeometry(0.55, 0.32, 0.32, 8),
    [0, -0.57, z],
    '#a15c36',
  ).scale.z = 1.6;
  box(g, [0, -0.36, z], [0.55, 0.18, 0.65], '#edad5e');
  rod(g, [-0.65, -0.8, z + 0.4], [0.62, 0.02, z], 0.044, '#76421e');
  if (!peach && i > 0) {
    ball(g, [0.79, 1.08 + i * 0.59, -1.87], 0.57, '#ffdf75');
    for (let k = 0; k < i * 5; k++) {
      box(
        g,
        [0.79, -0.747, -1.92 + k * 0.4],
        [0.5 + Math.sin(k * 22) * 0.27, 0.015, 0.065],
        '#fff9b9',
      );
    }
  }
  g.rotation.set(0.32, -0.28, 0);
}
function bridge(g: T.Group, v: number, solidShoulders = false) {
  const wall = new T.Shape();
  wall.moveTo(-3.7, -1.45);
  wall.lineTo(-3.7, 0.87);
  wall.quadraticCurveTo(0, 1.48, 3.7, 0.87);
  wall.lineTo(3.7, -1.45);
  wall.lineTo(3.28, -1.45);
  wall.quadraticCurveTo(0, 2.73, -3.28, -1.45);
  wall.closePath();
  for (const x of solidShoulders ? [] : [-3.27, -2.48, 2.48, 3.27]) {
    const y = Math.abs(x) > 3 ? 0.1 : 0.45;
    const hole = new T.Path();
    hole.absellipse(x, y, 0.334, 0.43, 0, Math.PI * 2, false);
    wall.holes.push(hole);
  }
  solid(
    g,
    new T.ExtrudeGeometry(wall, {
      depth: 1.55,
      bevelThickness: 0.025,
      bevelSize: 0.025,
      bevelSegments: 2,
    }),
    [0, 0, -0.78],
    '#daa775',
  );
  for (const z of [-0.72, 0.72]) {
    for (let i = -9; i <= 9; i++) {
      const x = i * 0.41;
      const h = 1.15 - x * x * 0.023;
      box(g, [x, h + 0.18, z], [0.11, 0.49, 0.12], '#ae764d');
      box(g, [x, h + 0.35, z], [0.42, 0.09, 0.12], '#ca905d').rotation.z =
        -0.046 * x;
    }
  }
  box(g, [0, -1.6311 + v * (0.35 / 18), 0], [8, 0.58, 4.14], '#3bade4', 0.67);
  g.rotation.set(0.21, -0.36, 0);
}
function recycling(g: T.Group, i: number, chosen = i) {
  const colors = ['#2780dc', '#3eb474', '#ec4c5e', '#6a7a92'];
  for (const [k, color] of colors.entries()) {
    const x = (k - 1.5) * 1.68;
    const lift = chosen === k ? 0.3 : 0;
    box(g, [x, -0.68, 0], [1.41, 2.05, 1.2], color);
    box(g, [x, 0.4 + lift, 0], [1.54, 0.15, 1.34], color).rotation.x = -lift;
    box(g, [x, -0.57, 0.62], [0.51, 0.51, 0.03], 'white').rotation.z =
      Math.PI / 4;
  }
  const x = chosen < 0 ? 0 : (chosen - 1.5) * 1.68;
  switch (i) {
    case 0:
      box(g, [x, 1.57, 0], [1, 0.82, 0.79], '#d49a55');
      box(g, [x, 1.58, 0], [0.21, 0.84, 0.81], '#ffca80');
      break;
    case 1:
      ball(g, [x, 1.6, 0], 0.42, '#df3c46').scale.x = 0.66;
      rod(g, [x, 1.9, 0], [x + 0.1, 2.15, 0], 0.049, '#70452d');
      break;
    case 2:
      rod(g, [x - 0.6, 1.45, 0], [x + 0.6, 1.9, 0], 0.14, '#f5fafa');
      break;
    case 3:
      solid(g, new T.DodecahedronGeometry(0.43), [x, 1.6, 0], '#eee8d9');
      break;
  }
  g.rotation.set(0.2, -0.16, 0);
}
function council(g: T.Group, v: number) {
  box(g, [0, -0.83, 0], [6.6, 0.42, 4.55], '#7cc898');
  for (const x of [-2.69, 2.69]) {
    for (const z of [-1.6, 1.6]) {
      rod(g, [x, -0.64, z], [x, 0.42, z], 0.12, '#955138');
      solid(g, new T.IcosahedronGeometry(0.68, 1), [x, 0.58, z], '#219575');
    }
  }
  for (const x of [-1.17, 1.17]) {
    if (v === 0 || (v === 2 && x < 0)) {
      for (const z of [-1, 1]) {
        for (const k of [-0.6, 0.6]) {
          box(g, [x + k, -0.39, z], [0.11, 0.48, 0.61], '#3c5973');
        }
        box(g, [x, -0.13, z], [1.67, 0.13, 0.67], '#d88e44');
        box(g, [x, 0.23, z - 0.32], [1.67, 0.55, 0.09], '#db9045');
      }
    } else {
      box(g, [x, -0.58, 0], [2.26, 0.1, 3.52], '#338be9');
      box(g, [x, -0.52, 0], [2.21, 0.025, 0.09], 'white');
      for (const z of [-1.55, 1.55]) {
        box(g, [x, -0.52, z], [1.84, 0.025, 0.08], 'white');
      }
      ball(g, [x, -0.27, -0.8], 0.25, '#ff9954');
    }
  }
  g.rotation.set(0.58, -0.37, 0);
}
function printing(g: T.Group, i: number, phrase = '明月照山河美') {
  box(g, [0, -0.62, 0], [4.78, 0.23, 3.56], '#935732');
  for (let k = 0; k < 6; k++) {
    const x = ((k % 3) - 1) * (i === 0 ? 2.25 : 1.41);
    const z = (Math.floor(k / 3) - 0.5) * (i === 0 ? 2.13 : 1.42);
    box(g, [x, -0.2, z], [1.34, 0.56, 1.32], '#ce904e');
    const pos: Point = [x, 0.09, z];
    lettering(
      g,
      [...phrase][Math.floor(k / 3) * 3 + 2 - (k % 3)] ?? '',
      pos,
      1.25,
      true,
    );
  }
  if (i >= 2) {
    const h = i === 2 ? 0.12 : 1.71;
    box(g, [0, h, 0], [4.53, 0.042, 3.13], '#fff6da');
    if (i === 3) {
      for (let k = 0; k < 6; k++) {
        lettering(
          g,
          [...phrase][k] ?? '',
          [((k % 3) - 1) * 1.41, h + 0.027, (Math.floor(k / 3) - 0.5) * 1.42],
          1.23,
        );
      }
    }
  }
  g.rotation.set(0.92, -0.21, 0.11);
}

export function humanities(id: string, g: T.Group, v: number, setup?: Inquiry) {
  switch (id) {
    case 'bridge':
      return bridge(g, v, !!setup?.second);
    case 'cliff':
    case 'peach':
      return river(g, v, id === 'peach');
    case 'council':
      return council(g, v);
    case 'green':
      return recycling(g, v, setup?.answer);
    case 'print':
      return printing(g, v, setup?.text);
  }
}
