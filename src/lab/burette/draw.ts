import type { Pen } from '../mistakes/paint';
import type { Burette } from './model';

import { fixed } from '../flask/model';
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
} from '../mistakes/paint';
import { solutionAt } from './chemistry';
import { airSize, limit, ml, read } from './model';

export const width = 1000;
export const height = 480;
export const valve = { x: 180, y: 235 };
const shine = 'rgb(255 255 255 / 83%)';
const pink = 'rgb(209 38 113)';
const liquid = 'rgb(116 199 228 / 70%)';

export function tipY(initial: number) {
  return 27 + (initial / limit) * 186;
}
export function zoomScale(end: number) {
  const middle = Math.min(limit - 20, Math.max(20, Math.round(end / 10) * 10));
  return { middle, y: (value: number) => 218 + (value - middle) * 6.4 };
}

function zoom(p: Pen, s: Burette, show: boolean) {
  const { c, text, line, rect, dot } = p;
  const t = read(s);
  const { y, middle } = zoomScale(t.end);
  const surface = y(t.end);
  rect(363, 6, 238, 468, paper, 17);
  text('滴定管放大', 482, 34, ink, 22);
  text('刻度向下增大 ↓', 482, 61, teal, 16);
  const g = c.createLinearGradient(386, 0, 493, 0);
  g.addColorStop(0, 'rgb(160 196 210)');
  g.addColorStop(0.22, shine);
  g.addColorStop(0.9, 'rgb(209 234 239)');
  g.addColorStop(1, steel);
  rect(386, 79, 107, 290, g, 4);
  c.beginPath();
  c.moveTo(388, surface - 17);
  c.bezierCurveTo(391, surface, 424, surface, 439, surface);
  c.bezierCurveTo(456, surface, 487, surface, 491, surface - 17);
  c.lineTo(491, 369);
  c.lineTo(388, 369);
  c.closePath();
  c.fillStyle = liquid;
  c.fill();
  c.strokeStyle = blue;
  c.lineWidth = 2;
  c.stroke();
  line(399, 82, 399, 366, shine, 6);
  c.setLineDash([5, 5]);
  line(381, surface, 510, surface, teal, 2.4);
  c.setLineDash([]);
  dot(439, surface, 4.7, teal);
  for (let i = middle - 20; i <= middle + 20; i += 10) {
    line(i % 50 ? 468 : 450, y(i), 493, y(i), ink, i % 50 ? 2 : 3.6);
    text(fixed(i / 100, 1), 548, y(i), ink, 20);
  }
  text('每格 0.10 mL', 482, 398, muted, 18);
  text(show ? '终读 ' + ml(t.end) : '估读到 0.01 mL', 482, 441, teal, 21);
}

function plot(p: Pen, s: Burette, show: boolean) {
  const { text, rect, line, dot, c } = p;
  const t = read(s);
  rect(614, 6, 381, 272, paper, 18);
  text('中和曲线', 636, 37, ink, 21, 158, 'left');
  const near = Math.abs(s.mixed - s.acid) <= 50;
  text(near ? '等量点附近放大' : '随滴加绘制', 972, 36, teal, 17, 170, 'right');
  const start = near ? s.acid - 60 : 0;
  const span = near ? 120 : limit;
  const x = (v: number) => 664 + (294 * (v - start)) / span;
  const y = (v: number) => 215 - (v / 14) * 148;
  for (const v of [0, 7, 14]) {
    if (show || v !== 7) {
      line(664, y(v), 958, y(v), 'rgb(208 222 223)', 1.5);
      text(String(v), 642, y(v), muted, 15);
    }
  }
  text('pH', 640, 90, ink, 15);
  line(664, 65, 664, 215, ink, 2);
  line(664, 215, 959, 215, ink, 2);
  for (let j = 0; j <= 4; j++) {
    const tick = start + (span * j) / 4;
    line(x(tick), 215, x(tick), 219, ink, 1.5);
    if (show) {
      text(String(tick / 100), x(tick), 232, muted, 15, 61);
    }
  }
  if (show) {
    c.setLineDash([4, 4]);
    line(x(s.acid), 67, x(s.acid), 215, muted, 1.6);
    c.setLineDash([]);
    text('实际入瓶体积 / mL', 806, 259, muted, 16);
  } else {
    text('点「滴定分析」核对体积与 pH', 806, 252, muted, 16);
  }
  const min = start;
  const max = show ? start + span : s.mixed;
  const step = near ? 1 : 20;
  function trace(a: number, b: number, color: string) {
    c.beginPath();
    for (let i = a; i < b; i += step) {
      c.lineTo(x(i), y(solutionAt(i / 100, s.acid / 100).ph));
    }
    c.lineTo(x(b), y(solutionAt(b / 100, s.acid / 100).ph));
    c.lineWidth = 3;
    c.strokeStyle = color;
    c.stroke();
  }
  if (show) {
    trace(min, max, 'rgb(166 198 200)');
  }
  trace(min, s.mixed, teal);
  if (!t.pending) {
    dot(x(s.mixed), y(t.ph ?? 7), 8, paper);
    dot(x(s.mixed), y(t.ph ?? 7), 5.5, t.tint ? pink : teal);
  }
}
function flask(p: Pen, s: Burette, wiggle: number) {
  const { c, oval, line, rect, text } = p;
  const x = valve.x;
  const t = read(s);
  const base = 440;
  const depth = 15 + Math.sqrt((s.acid + t.actual) / 100) * 6.4;
  const liquidY = base - depth;
  const color = t.tint
    ? 'rgb(236 64 145 / ' + (0.22 + t.tint * 0.57) + ')'
    : 'rgb(186 221 232 / 56%)';
  oval(x, base + 7, 118, 10, 'rgb(27 61 67 / 18%)');
  c.save();
  c.translate(wiggle * 10, 0);
  c.beginPath();
  c.moveTo(x - 24, 302);
  c.lineTo(x - 24, 345);
  c.lineTo(x - 98, 424);
  c.quadraticCurveTo(x - 109, 441, x - 83, base);
  c.lineTo(x + 83, base);
  c.quadraticCurveTo(x + 109, 441, x + 98, 424);
  c.lineTo(x + 24, 345);
  c.lineTo(x + 24, 302);
  c.fillStyle = glass;
  c.fill();
  c.strokeStyle = steel;
  c.lineWidth = 3;
  c.stroke();
  c.save();
  c.clip();
  c.beginPath();
  c.moveTo(x - 106, liquidY + wiggle * 9);
  c.bezierCurveTo(
    x - 51,
    liquidY + 3,
    x + 51,
    liquidY - 3,
    x + 106,
    liquidY - wiggle * 9,
  );
  c.lineTo(x + 106, base);
  c.lineTo(x - 106, base);
  c.closePath();
  c.fillStyle = color;
  c.fill();
  c.strokeStyle = t.tint ? pink : blue;
  c.lineWidth = 1.6;
  c.stroke();
  if (t.pending) {
    const gradient = c.createRadialGradient(
      x,
      liquidY + 6,
      2,
      x,
      liquidY + 6,
      36,
    );
    gradient.addColorStop(0, 'rgb(255 28 127 / 93%)');
    gradient.addColorStop(1, 'rgb(251 29 129 / 0%)');
    rect(x - 40, liquidY, 80, 46, gradient);
    for (let i = 0; i < 3; i++) {
      c.beginPath();
      c.moveTo(x + 4 * i, liquidY + 1);
      c.bezierCurveTo(
        x - 34,
        liquidY + 16,
        x + 26,
        liquidY + 24,
        x - 3 + 3 * i,
        liquidY + 32,
      );
      c.strokeStyle = 'rgb(217 35 112 / 38%)';
      c.lineWidth = 3;
      c.stroke();
    }
  }
  line(x - 62, 413, x - 25, 368, shine, 6);
  line(x + 83, 422, x + 48, 382, shine, 3);
  c.restore();
  oval(x, 302, 28, 5, glass, steel, 2.6);
  line(x - 16, 310, x - 16, 345, shine, 5);
  c.restore();
  text('酚酞 · ' + t.color, x, 466, t.tint || t.pending ? pink : ink, 19);
  return liquidY;
}
export function draw(
  p: Pen,
  s: Burette,
  show: boolean,
  flow: number,
  wiggle: number,
  open: boolean,
  sample: Burette,
) {
  const { rect, line, text, oval, dot } = p;
  const t = read(s);
  const { x, y } = valve;
  rect(17, 433, 108, 12, ink, 4);
  rect(40, 15, 14, 424, steel, 4, ink, 2);
  line(46, 76, x + 54, 76, ink, 9);
  rect(36, 63, 24, 26, steel, 4, ink, 2);
  rect(x - 17, 9, 34, 210, glass, 5, steel, 2.8);
  const level = tipY(t.end);
  rect(x - 13, level, 26, 218 - level, liquid, 3);
  oval(x, level, 13, 2.8, glass, blue, 1.8);
  oval(x, 9, 19, 4, glass, steel, 2);
  for (let i = 0; i <= 50; i++) {
    const yy = tipY(i * 100);
    line(x + (i % 5 ? 10 : 4), yy, x + 16, yy, ink, i % 5 ? 1.1 : 2);
    if (i % 10 === 0) {
      text(String(i), x + 35, yy, ink, 15);
    }
  }
  line(x - 9, 14, x - 9, 215, shine, 3);
  rect(x - 24, 68, 48, 16, steel, 5, ink, 2);
  rect(x - 7, 218, 14, 59, glass, 3, steel, 1.9);
  const tip = (28 * (s.air - t.used)) / airSize;
  rect(x - 4, 221, 8, 55 - tip, liquid, 2);
  if (tip) {
    oval(x, 276 - tip / 2, 4, tip / 2, paper, blue, 1.5);
    line(x - 12, 266, 116, 266, red, 1.8);
    text('气泡', 93, 266, red, 16);
  }
  rect(x - 38, y - 9, 76, 18, ink, 6);
  dot(x, y, 13, open ? red : teal);
  if (open || (flow < 1 && flow >= 0)) {
    line(x, y - 21, x, y + 21, amber, 8);
  } else {
    line(x - 22, y, x + 22, y, amber, 8);
  }
  text(open ? '正在滴加' : '按住旋塞', 283, y, teal, 18);
  const liquidY = flask(p, sample, wiggle);
  if (flow >= 0 && flow < 1) {
    oval(x, 279 + flow * flow * (liquidY - 279), 4, 6, blue, shine, 1);
  }
  zoom(p, s, show);
  plot(p, sample, show);
  rect(614, 289, 381, 185, ink, 18);
  text('酸样 ' + ml(s.acid), 633, 322, paper, 19, 161, 'left');
  text('初读 ' + ml(s.initial), 976, 322, paper, 19, 161, 'right');
  line(635, 343, 973, 343, 'rgb(123 167 163)', 1.6);
  let title = '先读刻度，再判断颜色';
  let hint = '点击锥形瓶可以振荡混匀';
  if (sample !== s) {
    title = '观察液滴落点';
    hint = '留意混匀前后的颜色变化';
  } else if (t.pending) {
    title = '尚未混匀 · 局部显色';
    hint = '振荡后再判断整瓶性质';
  } else if (show) {
    title = '入瓶 ' + ml(t.actual) + ' · pH ' + fixed(t.ph ?? 7);
    hint = '读数差 ' + ml(s.passed) + ' · 补液 ' + ml(t.used);
  } else if (s.passed) {
    title = '整瓶' + t.color + ' · 观察液面';
    hint = '刻度数值向下增大，保留两位小数';
  }
  text(title, 635, 378, amber, 21, 342, 'left');
  text(hint, 635, 413, paper, 17, 342, 'left');
  text(
    '25 ℃ · 等浓度一元强酸与强碱',
    635,
    448,
    'rgb(192 229 221)',
    16,
    342,
    'left',
  );
}
