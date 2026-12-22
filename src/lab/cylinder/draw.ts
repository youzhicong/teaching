import type { Pen } from '../mistakes/paint';
import type { Cylinder } from './model';

import { sight } from '../flask/model';
import {
  amber,
  blue,
  ink,
  muted,
  paper,
  red,
  steel,
  teal,
} from '../mistakes/paint';
import { number } from '../overflow/model';
import { analysis, ml, read, rim, stoneHeight, topMark } from './model';

export const width = 1000;
export const height = 480;
export const stoneX = 215;
const axis = 578;
const wall = 684;
const eyeX = 896;
const step = 26;
const base = 423;
const unit = 5;
const glass = 'rgb(200 231 236 / 34%)';
const shine = 'rgb(255 255 255 / 80%)';
export const yAt = (ml: number) => base - ml * unit;
export const stoneY = (c: Cylinder) => yAt(c.bottom + stoneHeight / 2);

export function eyeAt(s: Cylinder) {
  const t = read(s);
  const middle = Math.round(t.level / 2) * 2;
  const at = (v: number) => 211 + (middle - v) * step;
  const center = at(t.level);
  const distance = (step * (eyeX - axis)) / (wall - axis);
  return {
    x: eyeX,
    y: center - s.eye * distance,
    at,
    distance,
    center,
    projection: at(t.visible),
  };
}
export function eyeFromY(s: Cylinder, y: number) {
  const { center, distance } = eyeAt(s);
  if (y < center - distance / 2) {
    return 1;
  }
  return y > center + distance / 2 ? -1 : 0;
}

function glassBody(p: Pen, x: number, y: number, w: number, h: number) {
  const { c, rect, line } = p;
  const g = c.createLinearGradient(x, 0, x + w, 0);
  g.addColorStop(0, 'rgb(99 154 183 / 48%)');
  g.addColorStop(0.17, 'rgb(247 255 255 / 75%)');
  g.addColorStop(0.34, glass);
  g.addColorStop(0.87, 'rgb(242 253 254 / 60%)');
  g.addColorStop(1, 'rgb(92 141 171 / 42%)');
  rect(x, y, w, h, g, 5);
  for (const edge of [x, x + w]) {
    line(edge, y, edge, y + h, steel, 3);
  }
}
function water(
  p: Pen,
  x: number,
  y: number,
  w: number,
  bottom: number,
  rise: number,
) {
  const { c } = p;
  const left = x - w / 2;
  const right = x + w / 2;
  c.beginPath();
  c.moveTo(left, y - rise);
  c.bezierCurveTo(left + 4, y + 2, x - w / 4, y, x, y);
  c.bezierCurveTo(x + w / 4, y, right - 4, y + 2, right, y - rise);
  c.lineTo(right, bottom);
  c.lineTo(left, bottom);
  c.closePath();
  const g = c.createLinearGradient(0, y, 0, bottom);
  g.addColorStop(0, 'rgb(71 195 229 / 51%)');
  g.addColorStop(1, 'rgb(41 141 202 / 77%)');
  c.fillStyle = g;
  c.fill();
  c.strokeStyle = blue;
  c.lineWidth = 2;
  c.stroke();
}
export interface Release {
  fraction: number;
  progress: number;
}
function sample(p: Pen, s: Cylinder, level: number, release?: Release) {
  const { c, line, rect, oval, path, dot } = p;
  const y = yAt(s.bottom + stoneHeight);
  const h = unit * stoneHeight;
  const x = stoneX;
  line(x, 10, x, y, ink, 2);
  oval(x, y - 5, 6, 6, glass, ink, 2);
  const stone = c.createLinearGradient(x - 29, 0, x + 29, 0);
  stone.addColorStop(0, 'rgb(72 67 74)');
  stone.addColorStop(0.38, 'rgb(151 137 121)');
  stone.addColorStop(0.67, 'rgb(116 110 101)');
  stone.addColorStop(1, 'rgb(63 76 83)');
  rect(x - 29, y, 58, h, stone, 6, ink, 2);
  path(
    [
      [x - 26, y + 2],
      [x + 8, y + 3],
      [x - 14, y + 42],
    ],
    'rgb(204 181 143 / 71%)',
  );
  path(
    [
      [x + 9, y + 4],
      [x + 27, y + 15],
      [x + 22, y + 70],
      [x - 5, y + 39],
    ],
    'rgb(255 231 197 / 22%)',
  );
  path(
    [
      [x - 22, y + h - 5],
      [x - 8, y + 42],
      [x + 12, y + h - 4],
    ],
    'rgb(46 55 65 / 42%)',
  );
  for (let i = 0; i < 23; i++) {
    dot(
      x - 23 + ((i * 13) % 45),
      y + 7 + ((i * 23) % 87),
      (i % 3) + 0.8,
      i % 2 ? 'rgb(246 209 137 / 55%)' : 'rgb(54 43 49 / 50%)',
    );
  }
  if (s.bubbles || release) {
    for (const side of [-1, 1]) {
      for (let i = 0; i < 7; i++) {
        const rise = release?.progress ?? 0;
        const xx = x + side * (31 + rise * (9 + 3 * Math.sin(i + rise * 12)));
        let yy = y + i * 14 + 8;
        if (release) {
          const from = y + h - ((i + 0.5) * h * release.fraction) / 7;
          const speed = Math.max(0, (rise - 0.22 + i * 0.03) / 0.78);
          yy = from - (from - level + 10) * speed ** 1.38;
        }
        if (yy < level) {
          continue;
        }
        const r = 4 + ((i + side + 1) % 3) * 1.8;
        oval(xx, yy, r, r, 'rgb(233 254 255 / 90%)', blue, 1.6);
        dot(xx - 1, yy - 2, 2.3, 'white');
      }
    }
  }
  rect(x - 25, y + h / 2 - 13, 50, 26, ink, 7);
  for (const sign of [-1, 1]) {
    const off = y + h / 2 + sign * 6;
    line(x - 5, off - sign * 4, x, off, paper, 2);
    line(x + 5, off - sign * 4, x, off, paper, 2);
  }
}
function zoom(p: Pen, s: Cylinder) {
  const { c, text, rect, oval, line, dot } = p;
  const t = read(s);
  const eye = eyeAt(s);
  rect(411, 8, 574, 361, paper, 22);
  text('凹液面放大 · 每格 1 mL', 436, 39, ink, 21, 330, 'left');
  text('上下拖动眼睛', 955, 40, teal, 18, 170, 'right');
  c.save();
  c.beginPath();
  c.rect(428, 60, 544, 292);
  c.clip();
  const left = 2 * axis - wall;
  const lip = eye.at(rim);
  const start = Math.max(57, lip);
  glassBody(p, left, start, wall - left, 355 - start);
  if (lip > 53) {
    line(left - 5, lip, wall + 5, lip, steel, 4);
  }
  water(
    p,
    axis,
    eye.center,
    wall - left - 4,
    356,
    Math.min(18, eye.center - lip),
  );
  if (lip > 58 && eye.center <= lip + 12) {
    line(left - 3, lip, wall + 3, lip, blue, 3);
  }
  line(left + 19, start + 3, left + 19, 350, shine, 8);
  const color = s.eye ? red : teal;
  c.setLineDash([7, 6]);
  line(axis, eye.center, eyeX, eye.y, color, 2.8);
  c.setLineDash([]);
  for (let i = 0; i <= topMark; i++) {
    const y = eye.at(i);
    if (y < 57 || y > 355) {
      continue;
    }
    line(wall - (i % 2 ? 18 : 35), y, wall, y, ink, i % 2 ? 2 : 3);
    if (i % 2 === 0) {
      rect(696, y - 13, 30, 26, paper, 4);
      text(String(i), 711, y, ink, 21, 30);
    }
  }
  dot(axis, eye.center, 6, teal);
  oval(wall, eye.projection, 7, 7, paper, color, 3);
  text('最低点', axis, eye.center + 29, ink, 18);
  const y = eye.y;
  c.beginPath();
  c.moveTo(eyeX - 41, y);
  c.quadraticCurveTo(eyeX, y - 46, eyeX + 41, y);
  c.quadraticCurveTo(eyeX, y + 46, eyeX - 41, y);
  c.fillStyle = 'white';
  c.fill();
  c.lineWidth = 3;
  c.strokeStyle = ink;
  c.stroke();
  dot(eyeX - 8, y, 16, teal);
  dot(eyeX - 11, y, 9, ink);
  dot(eyeX - 7, y - 5, 4, paper);
  text(sight(s.eye), eyeX, y + (s.eye < 0 ? -47 : 47), color, 21);
  c.restore();
  if (!t.inRange) {
    if (s.lost && lip > 130) {
      text('已溢出 ' + ml(s.lost), axis, 102, red, 23);
      text('提起后水量无法恢复', axis, 136, muted, 18);
    }
    rect(557, 302, 272, 42, paper, 10);
    text('超过量程 · 不能外推', 693, 323, red, 20);
  }
}
export function draw(
  p: Pen,
  s: Cylinder,
  show: boolean,
  progress = 1,
  release?: Release,
) {
  const { c, rect, oval, text, line, dot } = p;
  const t = read(s);
  const solid = s.mode === 'density';
  const top = yAt(rim);
  const level = yAt(t.level);
  const x = stoneX;
  oval(209, 443, 159, 15, 'rgb(31 51 55 / 17%)');
  if (solid) {
    rect(45, 6, 13, 432, steel, 5, ink, 1.6);
    line(52, 12, x + 29, 12, ink, 9);
    rect(x - 6, 4, 12, 17, amber, 3);
    rect(19, 431, 86, 12, ink, 4);
  }
  if (s.lost) {
    oval(306, 435, 91, 13, 'rgb(60 162 212 / 62%)', blue, 1.4);
    if (progress < 1) {
      for (let j = 0; j < 6; j++) {
        const a = (j / 7 + progress * 1.4) % 1;
        dot(x + 56 + 38 * Math.sqrt(a), top + a * 274, 3 + (j % 3), blue);
      }
    }
  }
  rect(x - 87, 425, 174, 19, steel, 6, ink, 2);
  oval(x, 425, 86, 9, 'rgb(207 230 235)', steel, 2);
  glassBody(p, x - 54, top, 108, base - top);
  oval(x, top, 58, 7, glass, steel, 2.5);
  if (solid) {
    sample(p, s, level, release);
  }
  water(p, x, level, 104, base - 2, t.level === rim ? 0 : 6);
  line(x - 42, top + 9, x - 42, base - 10, shine, 5);
  for (let i = 1; i <= 50; i++) {
    const y = yAt(i);
    line(x + (i % 5 ? 41 : 27), y, x + 53, y, ink, i % 5 ? 1.1 : 2.2);
    if (i % 5 === 0) {
      text(String(i), x + 77, y, ink, 17);
    }
  }
  text('mL', x + 77, top - 2, muted, 17);
  if (s.first || !solid) {
    const refY = yAt(s.first?.value ?? s.target);
    c.setLineDash([6, 5]);
    line(x - 89, refY, x + 51, refY, red, 2);
    c.setLineDash([]);
    text(solid ? '初读' : '目标', x - 115, refY, red, 17);
  }
  text(solid ? '拖动矿石' : '竖直量筒', x, 462, ink, 18);
  zoom(p, s);
  rect(411, 381, 574, 90, ink, 19);
  let title = '目标水量 ' + ml(s.target);
  let hint = '对照刻度，先判断视线读数和实际水量';
  if (solid) {
    title =
      '矿石 ' +
      number(t.mass, 1) +
      ' g · ' +
      (s.first
        ? '初读 ' + ml(s.first.value) + '（' + sight(s.first.eye) + '）'
        : '未记初读');
    hint = '矿石未入水';
    if (t.fraction > 0) {
      hint = t.fraction < 1 ? '部分浸入' : '完全浸没';
    }
    if (s.bubbles) {
      hint += t.fraction ? ' · 附有气泡' : ' · 入水时附着气泡';
    }
    if (release) {
      hint += ' · 气泡上浮，观察液面';
    }
    if (s.lost) {
      hint += ' · 已溢水 ' + ml(s.lost);
    }
  }
  text(title, 438, 408, paper, 21, 520, 'left');
  text(show ? analysis(s) : hint, 438, 443, amber, 21, 520, 'left');
}
