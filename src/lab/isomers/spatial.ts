import type { Atom } from './model';

import { Vector3 } from 'three';

import { Desk } from '../workshop/drawing';
import { inspect, neighbors } from './model';

// 四个单位方向两两点积为 −1/3。相邻碳反向使用同一组方向，形成理想交错构象。
const a = Math.sqrt(2 / 3);
const b = Math.sqrt(1 / 3);
const axes = [
  new Vector3(a, b, 0),
  new Vector3(-a, b, 0),
  new Vector3(0, -b, a),
  new Vector3(0, -b, -a),
];
interface Site {
  id: Atom | null;
  pos: Vector3;
}
interface Link {
  from: Site;
  to: Site;
}
export function molecule(bonds: number[]) {
  const sites: Site[] = [];
  const sticks: Link[] = [];
  const graph = inspect(bonds);
  const root = graph.longest[0];
  if (!root) {
    return { sites, sticks };
  }
  function grow(
    id: Atom,
    pos: Vector3,
    parent: Atom | null,
    back: number,
    sign: number,
  ): Site {
    const site = { id, pos };
    sites.push(site);
    const children = neighbors(bonds, id).filter((k) => k !== parent);
    for (const [k, axis] of axes.entries()) {
      if (k === back) {
        continue;
      }
      const child = children.shift();
      const end = pos
        .clone()
        .addScaledVector(axis, (child ? 1.54 : 1.09) * sign);
      if (child) {
        sticks.push({ from: site, to: grow(child, end, id, k, -sign) });
      } else {
        const h = { pos: end, id: null };
        sites.push(h);
        sticks.push({ from: site, to: h });
      }
    }
    return site;
  }
  grow(root, new Vector3(), null, -1, 1);
  const center = new Vector3();
  for (const s of sites) {
    center.add(s.pos);
  }
  center.divideScalar(sites.length);
  for (const s of sites) {
    s.pos.sub(center);
  }
  return { sites, sticks };
}
const carbon = [
  'rgb(151 240 231)',
  'rgb(31 156 158)',
  'rgb(12 103 113)',
  'rgb(2 45 66)',
];
const white = [
  'white',
  'rgb(227 243 252)',
  'rgb(181 205 222)',
  'rgb(115 144 170)',
];
const silver = [
  'rgb(123 159 183)',
  'rgb(244 253 255)',
  'rgb(186 219 240)',
  'rgb(102 130 159)',
];
export function draw(
  c: CanvasRenderingContext2D,
  bonds: number[],
  yaw: number,
  tilt: number,
  hydrogen: boolean,
) {
  const desk = new Desk(c, 820, 414, yaw, tilt, 1);
  const { sites, sticks } = molecule(bonds);
  c.fillStyle = desk.gradient(0, 0, 0, 414, ['rgb(21 65 84)', 'rgb(7 27 46)']);
  c.fillRect(0, 0, 820, 414);
  const radius = (s: Site) => (s.id ? 0.405 : 0.225);
  const visible = sites.filter((s) => hydrogen || s.id);
  let scale = 115;
  for (const s of visible) {
    const p = desk.project(s.pos);
    scale = Math.min(
      scale,
      350 / (Math.abs(p.x - 410) + radius(s)),
      193 / (Math.abs(p.y - 207) + radius(s)),
    );
  }
  desk.scale = scale;
  const order: { depth: number; paint: () => void }[] = [];
  for (const s of visible) {
    const p = desk.project(s.pos);
    order.push({
      depth: p.depth,
      paint: () => {
        desk.jewel(p, radius(s) * scale, s.id ? carbon : white);
        if (s.id) {
          c.fillStyle = 'white';
          c.textAlign = 'center';
          c.textBaseline = 'middle';
          c.font = 'bold ' + Math.max(15, 0.41 * scale) + 'px sans-serif';
          c.fillText(String(s.id), p.x, p.y + 1);
        }
      },
    });
  }
  for (const { from, to } of sticks) {
    if (!hydrogen && !to.id) {
      continue;
    }
    const d = to.pos.clone().sub(from.pos).normalize();
    const u = desk.project(
      from.pos.clone().addScaledVector(d, radius(from) * 0.85),
    );
    const v = desk.project(
      to.pos.clone().addScaledVector(d, -radius(to) * 0.85),
    );
    order.push({
      depth: (u.depth + v.depth) / 2,
      paint: () => desk.metal(u, v, scale * (to.id ? 0.22 : 0.14), silver),
    });
  }
  for (const piece of order.sort((m, n) => m.depth - n.depth)) {
    piece.paint();
  }
  c.font = '600 18px sans-serif';
  c.fillStyle = 'rgb(210 236 245)';
  c.textAlign = 'left';
  c.fillText('立体球棍', 20, 28);
  c.fillText('拖动旋转', 20, 386);
  c.textAlign = 'right';
  c.fillText(hydrogen ? '白球 · 氢' : '已隐藏氢', 800, 28);
  c.fillText('青球 · 碳', 800, 386);
}
