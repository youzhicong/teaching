import type { Desk } from './model';
import type { Flight } from './use-colorimetry';

import * as T from 'three';

import {
  blue,
  ink,
  jade,
  red,
  steel,
  tools,
  water,
  white,
} from '../course/graphics';
import { lettering, ring, solid } from '../geometry';
import { litmus, palette, paperColor, phenol } from './colors';
import { cups } from './model';

export function colorScene(g: T.Group) {
  const { rect, cyl, link } = tools(g);
  const floor = -1.1;
  const xAt = (i: number) => (i - 1) * 2.76;
  rect(0, floor - 0.11, 8.25, 0.2, ink, 0.5, 6.14);
  const rows = cups.map((name, i) => {
    const x = xAt(i);
    const z = -1.27;
    const tray = rect(x, floor + 0.01, 2.65, 0.1, white, 0.4, 5.76);
    cyl(x, floor + 0.14, 1.04, 0.15, steel, z);
    solid(
      g,
      new T.CylinderGeometry(0.96, 0.9, 2.5, 64, 1, true),
      [x, floor + 1.46, z],
      steel,
      0.23,
    );
    ring(g, [x, floor + 2.71, z], 0.96, steel, 0.036);
    cyl(x, floor + 0.89, 0.87, 1.35, water, z, 0.47, 0.91);
    ring(g, [x, floor + 1.57, z], 0.9, blue, 0.013);
    for (let j = 0; j < 9; j++) {
      const y = floor + 0.57 + j * 0.21;
      const r = 0.917 + j * 0.005;
      const u = j % 2 ? 0.55 : 0.4;
      link(
        [x + u, y, z + Math.sqrt(r * r - u * u)],
        [x + 0.69, y, z + Math.sqrt(r * r - 0.69 ** 2)],
        0.016,
        ink,
      );
    }
    const label = new T.Group();
    label.position.set(x, floor + 1.08, z + 0.96);
    rect(x, floor + 1.08, 0.68, 0.65, white, z + 0.925, 0.056);
    label.rotation.x = Math.PI / 2;
    lettering(label, name, [0, 0, 0], 0.58);
    g.add(label);
    const sheet = rect(x, floor + 0.09, 2.16, 0.05, white, 0.57, 0.68);
    const mark = cyl(x, floor + 0.13, 0.29, 0.025, blue, 0.57);
    const old = cyl(x - 0.28, floor + 0.129, 0.28, 0.024, blue, 0.57);
    const wells = [-0.59, 0.59].map((u, j) => {
      cyl(x + u, floor + 0.18, 0.47, 0.2, white, 1.84);
      ring(g, [x + u, floor + 0.28, 1.84], 0.42, steel, 0.039);
      lettering(g, j ? '酚' : '石', [x + u - 0.19, floor + 0.08, 2.68], 0.42);
      lettering(g, j ? '酞' : '蕊', [x + u + 0.19, floor + 0.08, 2.68], 0.42);
      return cyl(x + u, floor + 0.29, 0.38, 0.025, water, 1.84);
    });
    return { tray, sheet, mark, old, wells };
  });
  palette.forEach((color, i) => {
    rect((i - 7) * 0.535, floor + 0.114, 0.5, 0.06, color, 3.24, 0.37);
  });
  const tool = new T.Group();
  const t = tools(tool);
  const bulb = t.cyl(0, 2.06, 0.18, 0.64, jade);
  const cap = t.orb(0, 2.38, 0.18, jade);
  t.cyl(0, 1.79, 0.23, 0.13, ink);
  t.cyl(0, 1.14, 0.117, 1.24, steel, 0, 0.55);
  for (let i = 0; i < 7; i++) {
    const y = 0.75 + 0.13 * i;
    t.link([i % 2 ? 0.04 : -0.04, y, 0.114], [0.096, y, 0.093], 0.011, ink);
  }
  t.cyl(0, 0.25, 0.053, 0.55, steel, 0, 0.7);
  t.cyl(0, 0.64, 0.064, 1.12, blue, 0, 0.84);
  const drop = t.orb(0, 0, 0.083, blue);
  drop.scale.y = 1.45;
  g.add(tool);
  g.rotation.set(0.62, -0.06, 0);
  return (s: Desk, f?: Flight) => {
    rows.forEach(({ tray, sheet, mark, old, wells }, i) => {
      const c = s.rows[i];
      if (!c) {
        return;
      }
      tray.material.color.set(s.selected === i ? 'rgb(184,225,211)' : white);
      sheet.material.color.set(c.wet ? water : 'rgb(250,236,197)');
      mark.visible = !!c.paper;
      old.visible = c.paper?.previous !== undefined;
      if (c.paper) {
        mark.position.x = xAt(i) + (old.visible ? 0.16 : 0);
        mark.material.color.set(paperColor(c.paper.ph));
        old.material.color.set(paperColor(c.paper.previous ?? 7));
      }
      const a = c.litmus;
      const b = c.phenol;
      wells[0]?.material.color.set(a ? litmus(a.ph).color : steel);
      wells[1]?.material.color.set(b ? phenol(b.ph).color : steel);
    });
    tool.visible = !!s.tip;
    bulb.material.color.set(s.tip?.tainted ? red : jade);
    cap.material.color.copy(bulb.material.color);
    drop.visible = !!f && f.progress < 0.59;
    let x = xAt(s.selected);
    let z = 0.57;
    if (f && f.target !== 'paper') {
      z = 1.84;
      x += f.target === 'litmus' ? -0.59 : 0.59;
    }
    const fall = f ? Math.min(1, f.progress / 0.59) : 0;
    tool.position.set(f ? x : x + 0.87, floor + 1.44, z);
    tool.rotation.z = f ? 0 : -0.11;
    drop.position.y = -fall * fall * (z === 0.57 ? 1.3 : 1.15);
  };
}
