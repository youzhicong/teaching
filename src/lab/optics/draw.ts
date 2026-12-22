import type { Pen } from '../mistakes/paint';
import type { Rail, Stand } from './model';

import { amber, ink, paper, sky, steel, teal } from '../mistakes/paint';
import {
  cm,
  masks,
  mystery,
  observe,
  pupil,
  ray,
  screenHalf,
  sourceHalf,
  stands,
} from './model';
import { dark, lamp, mark, project, target } from './projection';

export const width = 1000;
export const height = 410;
export const axis = 181;
const scale = 6.42;
export const vertical = 12;
const handle = 317;
export const xAt = (d: number) => 34 + d * scale;
export const distance = (x: number) => (x - 34) / scale;
const palette = { source: amber, lens: sky, screen: 'rgb(92 223 181)' };
const dim = 'rgb(169 204 213)';
const railOrder: Stand[] = ['source', 'lens', 'screen'];
export function findStand(r: Rail, x: number, y: number) {
  return railOrder.find((key) => {
    const dx = Math.abs(x - xAt(r[key]));
    if (dx <= 16 && Math.abs(y - handle) <= 24) {
      return true;
    }
    let centre = axis;
    if (key === 'source') {
      centre -= r.rise * vertical;
    } else if (key === 'screen') {
      centre -= r.lift * vertical;
    }
    return dx <= 15 && y >= centre - (key === 'screen' ? 78 : 52) && y < handle;
  });
}

function rays(p: Pen, r: Rail) {
  const { c, line, dot } = p;
  const t = observe(r);
  const lx = xAt(r.lens);
  const px = xAt(r.screen);
  const sx = xAt(r.source);
  const start = r.rise + sourceHalf;
  const [low, high] = pupil(r.mask);
  const at = (n: number) => axis - n * vertical;
  c.save();
  c.beginPath();
  c.rect(9, 46, 687, 253);
  c.clip();
  for (const [i, h] of [low, (low + high) / 2, high].entries()) {
    const color = [lamp, mark, sky][i];
    line(sx, at(start), lx, at(h), color, 2.3);
    if (r.mask === 'closed') {
      continue;
    }
    const y = ray(start, h, t.u, r.f, t.s);
    line(lx, at(h), px, at(y), color, 2.2);
    if (Math.abs(y - r.lift) <= screenHalf) {
      dot(px, at(y), 3.2, color ?? lamp);
    }
    if (t.v !== null && t.v < 0) {
      c.setLineDash([6, 6]);
      line(lx, at(h), xAt(r.lens + t.v), at((-start * t.v) / t.u), color, 1.8);
      c.setLineDash([]);
    }
  }
  if (t.v !== null && t.v <= t.s && r.mask !== 'closed') {
    const x = xAt(r.lens + t.v);
    const y = at((-start * t.v) / t.u);
    dot(x, y, 8, 'rgb(255 222 108 / 24%)');
    dot(x, y, 4, paper);
    if (t.v < 0 && x > 14 && y > 50 && y < 292) {
      p.text('虚像点', Math.max(45, x), y < 78 ? y + 19 : y - 16, amber, 16);
    }
  }
  c.restore();
}
function ruler(p: Pen, r: Rail, focus?: Stand) {
  const { rect, line, text, dot, c } = p;
  const grad = c.createLinearGradient(0, 305, 0, 377);
  grad.addColorStop(0, steel);
  grad.addColorStop(0.28, 'rgb(43 75 91)');
  grad.addColorStop(1, 'rgb(23 44 59)');
  rect(12, 304, 686, 71, grad, 10);
  line(20, handle, 690, handle, dark, 8);
  for (let i = 0; i <= 100; i++) {
    const x = xAt(i);
    const major = i % 10 === 0;
    line(x, 336, x, major ? 352 : 344, dim, major ? 2 : 1);
    if (major) {
      text(String(i), x, 362, paper, 15);
    }
  }
  for (const key of railOrder) {
    const x = xAt(r[key]);
    if (focus === key) {
      dot(x, handle, 23, 'rgb(255 255 255 / 24%)');
    }
    rect(x - 15, 303, 30, 27, ink, 7, palette[key], 2.4);
    p.path(
      [
        [x - 6, 330],
        [x, 339],
        [x + 6, 330],
      ],
      palette[key],
    );
    for (const dx of [-6, 0, 6]) {
      line(x + dx, 311, x + dx, 322, palette[key], 2);
    }
  }
}

export function drawRail(p: Pen, r: Rail, hover?: Stand) {
  const { c, text, rect, line, dot, oval } = p;
  const t = observe(r);
  const blind = r.task === mystery;
  const lx = xAt(r.lens);
  const px = xAt(r.screen);
  const sx = xAt(r.source);
  const py = axis - r.lift * vertical;
  const sy = axis - r.rise * vertical;
  for (let i = 0; i < 3; i++) {
    const k = railOrder[i];
    if (k) {
      const x = 120 + 235 * i;
      rect(x - 103, 3, 206, 36, 'rgb(255 255 255 / 7%)', 9);
      dot(x - 81, 21, 5, palette[k]);
      text(stands[k] + '   ' + cm(r[k]), x + 6, 22, paper, 19, 166);
    }
  }
  c.setLineDash([6, 6]);
  line(12, axis, 696, axis, steel, 1.5);
  c.setLineDash([]);
  if (!blind) {
    for (const k of [-2, -1, 1, 2]) {
      const x = xAt(r.lens + k * r.f);
      if (x < 20 || x > 683) {
        continue;
      }
      dot(x, axis, 4, sky);
      if (Math.min(Math.abs(x - sx), Math.abs(x - px), Math.abs(x - lx)) > 23) {
        text(Math.abs(k) === 1 ? 'F' : '2F', x, axis + 19, dim, 15);
      }
    }
  }
  for (const [x, y] of [
    [sx, sy],
    [lx, axis],
    [px, py],
  ] as const) {
    line(x, y, x, 305, steel, 8);
    line(x + 2, y, x + 2, 305, dim, 2);
    rect(x - 7, 269, 14, 15, dark, 3, steel);
  }
  const aura = c.createRadialGradient(sx, sy, 0, sx, sy, 62);
  aura.addColorStop(0, 'rgb(255 174 61 / 40%)');
  aura.addColorStop(1, 'rgb(255 174 61 / 0%)');
  dot(sx, sy, 62, aura);
  rect(sx - 20, sy - 33, 37, 66, dark, 6, amber, 2);
  c.save();
  c.translate(sx, sy);
  c.scale(vertical, vertical);
  target(c);
  c.restore();
  rect(px - 6, py - 74, 12, 148, paper, 4, palette.screen, 2);
  line(px - 10, py, px + 9, py, teal, 2);
  if (r.rays) {
    rays(p, r);
  }
  const lens = c.createLinearGradient(lx - 12, 0, lx + 12, 0);
  lens.addColorStop(0, 'rgb(55 156 209 / 76%)');
  lens.addColorStop(0.38, 'rgb(223 250 255 / 72%)');
  lens.addColorStop(1, 'rgb(90 203 241 / 57%)');
  oval(lx, axis, 11, 39, lens, sky, 2);
  if (r.mask !== 'open') {
    const top = r.mask === 'lower' ? axis : axis - 40;
    rect(lx - 14, top, 14, r.mask === 'closed' ? 80 : 40, dark, 2, dim, 1.5);
  }
  ruler(p, r, hover);
  text('左右拖底座 · 上下拖光源或光屏 · 导轨单位 cm', 355, 394, dim, 17, 663);
  const left = 720;
  rect(left, 2, 268, 400, 'rgb(242 251 245)', 16);
  if (t.canCompare && r.virtual && t.m) {
    text('虚像与原物对照', 854, 29, ink, 21);
    rect(732, 53, 244, 248, dark, 7);
    const factor = Math.min(37, 26 * t.m);
    for (const [x, k, label] of [
      [780, factor / t.m, '原物'],
      [895, factor, '虚像'],
    ] as const) {
      c.save();
      c.translate(x, 160);
      c.scale(k, k);
      target(c);
      c.restore();
      text(label, x, 272, paper, 18);
    }
    text(
      '正立放大 · ' + Number(t.m.toFixed(2)) + ' 倍',
      854,
      333,
      teal,
      20,
      240,
    );
    text('示意图，光屏接不到虚像', 854, 371, ink, 17, 240);
    return;
  }
  text('光屏正视图', 854, 29, ink, 21);
  const size = 240;
  rect(left + 10, 53, 248, 248, steel, 5);
  project(c, r, left + 14, 57, size);
  for (let i = -5; i <= 5; i++) {
    line(736, 177 + i * 20, 740, 177 + i * 20, steel, 1);
    line(854 + i * 20, 59, 854 + i * 20, 63, steel, 1);
  }
  text(t.state, 854, 326, teal, 21, 250);
  text(masks[r.mask], 854, blind ? 368 : 355, ink, 18);
  if (!blind) {
    text('物距 ' + cm(t.u) + ' · 屏距 ' + cm(t.s), 854, 383, ink, 16, 244);
  }
}
