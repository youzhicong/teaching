import type { Settings } from './case';
import type { Pen } from './paint';

import { optics } from './diagnosis';
import {
  amber,
  blue,
  glass,
  ink,
  muted,
  paper,
  red,
  steel,
  teal,
} from './paint';

export const axisX = 265;
export const scale = 6.6;
export const sightX = 424;
export const sightY = 177;
export const sightStep = 10;
export const mint = 'rgb(220 244 237)';
export const lineTone = 'rgb(203 221 220)';
export const shade = 'rgb(19 55 61)';
export const mist = 'rgb(237 246 245)';
const yellow = 'rgb(255 225 140)';
export function tag(
  p: Pen,
  x: number,
  y: number,
  words: string,
  wide: number,
  accent = teal,
) {
  p.rect(x - wide / 2, y - 15, wide, 30, accent, 9);
  p.text(words, x, y, paper, 16, wide - 10);
}
export function head(p: Pen, title: string, caption: string) {
  p.text(title, 24, 28, ink, 22, 245, 'left');
  p.text(caption, 531, 28, muted, 16, 259, 'right');
}
export function base(p: Pen) {
  const { c, rect, line } = p;
  rect(557, 6, 335, 348, mist, 16);
  c.save();
  c.globalAlpha = 0.27;
  for (let x = 16; x <= 535; x += 22) {
    line(x, 50, x, 308, lineTone, 1);
  }
  for (let y = 50; y <= 308; y += 22) {
    line(16, y, 535, y, lineTone, 1);
  }
  c.restore();
}
export function status(p: Pen, values: string[], text: string, side: string) {
  p.text(side, 582, 37, muted, 17, 280, 'left');
  p.text(text, 582, 75, ink, 24, 287, 'left');
  p.line(582, 102, 863, 102, lineTone, 2);
  for (const [i, row] of values.entries()) {
    const [label, value] = row.split('|');
    const y = 133 + i * 47;
    p.text(label ?? '', 582, y, muted, 17, 125, 'left');
    p.text(value ?? '', 862, y, ink, 18, 152, 'right');
  }
}
function handle(p: Pen, x: number, y: number) {
  const { line, dot } = p;
  dot(x, y, 14, paper);
  dot(x, y, 12, teal);
  for (const dir of [-1, 1]) {
    line(x + dir * 7, y, x + dir * 3, y - 4, paper, 2);
    line(x + dir * 7, y, x + dir * 3, y + 4, paper, 2);
  }
}
export function opticalBench(p: Pen, values: Settings, observation: string) {
  const [u, v] = values;
  const { c, rect, line, dot, oval, text, arrow } = p;
  const { image, focused } = optics(values);
  const x = axisX;
  const y = 161;
  const ox = x - u * scale;
  const sx = x + v * scale;
  const f = scale * 10;
  const h = 31;
  const a = y - h + (h * v) / 10;
  const b = y + (h * v) / u;
  head(p, '凸透镜成像', '焦距 10 cm · 拖动圆形把手');
  rect(15, 274, 522, 27, shade, 6);
  for (let i = -36; i <= 40; i++) {
    const t = x + i * scale;
    line(t, 275, t, i % 5 === 0 ? 285 : 280, steel, 1);
    if (i % 10 === 0) {
      text(String(Math.abs(i)), t, 292, paper, 11);
    }
  }
  for (const t of [ox, x, sx]) {
    line(t, 169, t, 271, steel, 5);
    rect(t - 17, 261, 34, 13, muted, 4);
  }
  line(16, y, 537, y, steel, 1.8);
  for (const i of [-2, -1, 1, 2]) {
    const t = x + i * f;
    dot(t, y, 4, ink);
    if (Math.abs(t - ox) > 13 && Math.abs(t - sx) > 13) {
      text(Math.abs(i) === 1 ? 'F' : '2F', t, y + 18, muted, 13);
    }
  }
  const lens = c.createLinearGradient(x - 14, 0, x + 14, 0);
  lens.addColorStop(0, blue);
  lens.addColorStop(0.35, 'rgb(193 242 255 / 68%)');
  lens.addColorStop(1, 'rgb(70 172 215 / 74%)');
  oval(x, y, 13, 95, lens, blue, 2);
  rect(sx - 4, 58, 9, 201, shade, 4);
  c.save();
  c.beginPath();
  c.rect(14, 48, 525, 212);
  c.clip();
  p.path(
    [
      [ox, y - h],
      [x, y - h],
      [sx, a],
      [sx, b],
      [x, y],
    ],
    'rgb(255 164 23 / 15%)',
  );
  line(ox, y - h, x, y - h, red, 2.5);
  line(x, y - h, sx, a, red, 2.5);
  line(ox, y - h, sx, b, 'rgb(202 128 23)', 2.5);
  if (image && image < v - 0.25) {
    dot(x + image * scale, y + (h * image) / u, 4.5, red);
  }
  if (focused) {
    arrow(sx - 5, y, sx - 5, a, teal, 4);
  } else {
    line(sx, a, sx, b, amber, 9);
  }
  c.restore();
  arrow(ox, y, ox, y - h, teal, 6);
  const label = (t: number) => Math.min(491, Math.max(t, 62));
  text('物体', label(ox), 94, teal, 17);
  text('光屏', sx > 485 ? sx - 28 : sx + 28, 69, ink, 17);
  handle(p, ox, 274);
  handle(p, sx, 274);
  text('物距 ' + u + ' cm', 139, 329, teal, 19);
  text('屏距 ' + v + ' cm', 397, 329, teal, 19);
  text('光屏正视图', 583, 38, muted, 18, 230, 'left');
  rect(581, 61, 285, 204, shade, 12);
  line(595, 163, 852, 163, muted, 1);
  const blur = Math.min(23, Math.abs(a - b) * 0.8);
  c.save();
  c.beginPath();
  c.rect(581, 61, 285, 204);
  c.clip();
  if (image === null || blur > 12) {
    const light = c.createRadialGradient(725, 193, 4, 725, 193, 100);
    light.addColorStop(0, 'rgb(255 226 157 / 65%)');
    light.addColorStop(1, 'rgb(255 222 124 / 0%)');
    oval(725, 193, 103, 112, light);
  } else {
    c.filter = 'blur(' + blur * c.getTransform().a + 'px)';
    arrow(725, 163, 725, 163 + Math.min(88, (53 * v) / u), yellow, 10);
  }
  c.restore();
  text(observation, 724, 299, ink, 22, 292);
  text('尝试移动光屏，观察光斑大小', 724, 329, muted, 16);
}
export function cylinder(p: Pen, values: Settings) {
  const [level, read] = values;
  const { c, oval, line, dot, text, rect } = p;
  head(p, '量筒读数', '按住眼睛上下拖动');
  const x = 191;
  const y = sightY;
  const edge = x + 62;
  const eye = sightX;
  const bottom = 310;
  const ey = y - level * sightStep;
  const step = (62 / (eye - x)) * sightStep * 5;
  const hit = y - level * 0.2 * step;
  rect(x - 62, 55, 124, bottom - 55, glass, 7, steel, 3);
  rect(x - 59, y, 118, bottom - y - 3, 'rgb(131 206 235 / 71%)', 6);
  c.beginPath();
  c.moveTo(x - 59, y - 17);
  c.quadraticCurveTo(x, y + 17, x + 59, y - 17);
  c.lineTo(x + 59, y + 5);
  c.lineTo(x - 59, y + 5);
  c.fillStyle = 'rgb(131 206 235 / 71%)';
  c.fill();
  c.beginPath();
  c.moveTo(x - 59, y - 17);
  c.quadraticCurveTo(x, y + 17, x + 59, y - 17);
  c.strokeStyle = blue;
  c.lineWidth = 3;
  c.stroke();
  oval(x, 55, 64, 7, glass, steel);
  rect(105, bottom, 172, 10, ink, 4);
  for (let i = -8; i <= 8; i++) {
    const yi = y - step * i;
    line(edge - (i % 2 === 0 ? 29 : 17), yi, edge, yi, ink, 1.7);
    if (i % 2 === 0) {
      text(String(30 + i), edge + 20, yi, ink, 15);
    }
  }
  text('mL', 101, 69, ink, 16);
  c.setLineDash([5, 6]);
  line(60, y, 490, y, teal, 2);
  line(eye, 54, eye, 303, steel, 1.5);
  c.setLineDash([]);
  line(x, y, eye, ey, red, 2.7);
  dot(edge, hit, 5, red);
  dot(x, y, 4, teal);
  oval(eye, ey, 29, 19, paper, ink, 3);
  dot(eye - 6, ey, 13, teal);
  dot(eye - 7, ey, 7, ink);
  dot(eye - 10, ey - 5, 3, paper);
  for (const dir of [-1, 1]) {
    line(eye - 6, ey + dir * 27, eye, ey + dir * 33, teal);
    line(eye + 6, ey + dir * 27, eye, ey + dir * 33, teal);
  }
  text('红线为视线，虚线为水平线', 345, 337, muted, 16);
  let angle = '水平';
  if (level) {
    angle = level > 0 ? '俯视' : '仰视';
  }
  status(
    p,
    [
      '观察位置|' + angle,
      '视线交点|' + (30 + 0.2 * level).toFixed(1) + ' mL',
      '我的记录|' + read.toFixed(1) + ' mL',
    ],
    '液面保持不变',
    '读数对照',
  );
  tag(p, 724, 307, '比较交点与凹液面最低点', 264, ink);
}
