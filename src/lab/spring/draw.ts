import type { Pen } from '../mistakes/paint';
import type { Spring } from './model';

import { fixed } from '../flask/model';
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
import {
  assessment,
  canAdd,
  instrument,
  masses,
  natural,
  read,
  travel,
} from './model';
import { slope } from './record';

export const width = 1000;
export const height = 480;
export const hookX = 166;
export const trayY = 438;
export const trayX = (i: number) => 76 + 140 * i;
const top = 40;
const unit = 12.5;
const pale = 'rgb(209 226 222)';
const white = 'rgb(255 255 255 / 84%)';
const copper = 'rgb(158 82 31)';
export const hookY = (extension: number) =>
  top + unit * (natural + extension) + 18;
export function scaleAt(s: Spring, position: number) {
  const t = read(s);
  const step = t.hooke ? 0.1 : t.division;
  const value = t.hooke
    ? natural + position
    : (position * s.k) / 100 + s.bias / 10;
  const max = t.hooke ? natural + travel : t.limit;
  const count = Math.round(max / step);
  const center = Math.max(5, Math.min(count - 5, Math.round(value / step)));
  return {
    step,
    value,
    center,
    count,
    max,
    y: (n: number) => 183 + (n - center) * 22,
  };
}
function magnify(
  p: Pen,
  s: Spring,
  position: number,
  moving: boolean,
  show: boolean,
) {
  const { c, line, rect, text, arrow } = p;
  const t = read(s);
  const { step, value, center, count, y } = scaleAt(s, position);
  rect(364, 6, 225, 373, paper, 17);
  text(t.hooke ? '刻度尺放大' : '指针放大', 476, 34, ink, 21);
  const surface = c.createLinearGradient(396, 0, 551, 0);
  surface.addColorStop(0, pale);
  surface.addColorStop(0.25, white);
  surface.addColorStop(1, 'rgb(237 235 216)');
  rect(404, 56, 151, 256, surface, 9);
  for (let n = center - 5; n <= center + 5; n++) {
    const major = n % 5 === 0;
    line(405, y(n), major ? 460 : 436, y(n), ink, major ? 3 : 1.7);
    if (major) {
      text(fixed(step * n, 1), 507, y(n), ink, 20, 75);
    }
  }
  if (!moving && t.blocked) {
    rect(373, 153, 207, 58, red, 8);
    text(t.status, 476, 183, paper, 23, 193);
  } else {
    const pointer = Math.min(count + 0.58, Math.max(-0.58, value / step));
    arrow(380, y(pointer), 439, y(pointer), red, 4);
    c.setLineDash([4, 4]);
    line(441, y(pointer), 478, y(pointer), red, 1.3);
    c.setLineDash([]);
  }
  let label = t.hooke ? '读下端对应的总长' : '看清每格是多少';
  if (moving) {
    label = '等待指针稳定';
  } else if (t.blocked) {
    label = '此刻不可读数';
  } else if (show) {
    label = fixed(value, 1) + (t.hooke ? ' cm' : ' N');
  }
  text(label, 476, 345, t.blocked ? red : teal, 20, 204);
}
function coil(p: Pen, position: number) {
  const { c } = p;
  const end = hookY(position) - 18;
  const pitch = (end - top) / 15;
  for (let i = 0; i < 15; i++) {
    const y = top + i * pitch;
    c.beginPath();
    c.moveTo(hookX - 31, y);
    c.bezierCurveTo(
      hookX - 31,
      y - 4,
      hookX + 31,
      y + pitch / 2 - 4,
      hookX + 31,
      y + pitch / 2,
    );
    c.strokeStyle = steel;
    c.lineWidth = 4;
    c.stroke();
    c.beginPath();
    c.moveTo(hookX + 31, y + pitch / 2);
    c.bezierCurveTo(
      hookX + 31,
      y + pitch / 2 + 4,
      hookX - 31,
      y + pitch + 4,
      hookX - 31,
      y + pitch,
    );
    c.strokeStyle = ink;
    c.lineWidth = 4.6;
    c.stroke();
    c.strokeStyle = 'rgb(110 205 210)';
    c.lineWidth = 1.3;
    c.stroke();
  }
}
export function weight(
  p: Pen,
  x: number,
  y: number,
  mass: number,
  compact = false,
) {
  const { c, rect, oval, text } = p;
  const w = 54 + 12 * masses.indexOf(mass);
  const size = compact ? 9 : 27;
  const light = c.createLinearGradient(x - w / 2, 0, x + w / 2, 0);
  light.addColorStop(0, copper);
  light.addColorStop(0.27, 'rgb(255 215 136)');
  light.addColorStop(0.88, 'rgb(223 147 60)');
  light.addColorStop(1, copper);
  if (!compact) {
    oval(x, y - 14, 7, 8, 'transparent', copper, 3);
  }
  rect(x - w / 2, y - size / 2, w, size, light, 3, copper, 1.2);
  oval(x, y - size / 2, w / 2, compact ? 1.4 : 3, amber, copper, 1);
  if (!compact) {
    text(mass + ' g', x, y + 1, ink, 16, w - 4);
  }
}
function frame(p: Pen, s: Spring, position: number, dragging: boolean) {
  const { c, line, rect, oval, arrow, text } = p;
  const t = read(s);
  const hook = hookY(position);
  const end = hook - 18;
  oval(89, 372, 82, 8, 'rgb(27 62 67 / 20%)');
  rect(16, 357, 142, 14, ink, 5);
  rect(48, 12, 13, 348, steel, 4, ink, 2);
  line(52, 14, 52, 352, white, 2);
  rect(50, 14, 262, 10, steel, 4, ink, 2);
  rect(300, 22, 9, 135, steel, 3, ink, 1.4);
  rect(39, 9, 30, 24, ink, 4);
  line(hookX, 23, hookX, top, ink, 4);
  rect(hookX - 37, top - 4, 74, 8, ink, 3);
  rect(
    109,
    top - 7,
    114,
    natural * unit,
    'rgb(160 210 221 / 18%)',
    10,
    steel,
    1.5,
  );
  line(117, top + 5, 117, top + natural * unit - 14, white, 5);
  coil(p, position);
  const y0 = t.hooke ? top : top + unit * (natural - (s.bias * 10) / s.k);
  const n = t.hooke ? 20 : 10;
  rect(250, y0 - 12, 94, n * unit + 24, 'rgb(255 247 216)', 6, steel, 1.6);
  const divisions = t.hooke ? 10 : 5;
  for (let i = 0; i <= n * divisions; i++) {
    const y = y0 + (i * unit) / divisions;
    line(251, y, i % divisions ? 264 : 277, y, ink, i % divisions ? 0.85 : 2);
    if (i % (2 * divisions) === 0) {
      text(
        String(t.hooke ? i / divisions : (t.limit * i) / 50),
        309,
        y,
        ink,
        15,
      );
    }
  }
  text(t.hooke ? 'cm' : 'N', 296, y0 + n * unit + 32, ink, 17);
  if (t.hooke) {
    c.setLineDash([6, 4]);
    line(88, top + natural * unit, 285, top + natural * unit, teal, 2);
    c.setLineDash([]);
    text('原长', 89, top + natural * unit - 14, teal, 15, 48);
  } else {
    rect(252, 62, 86, 66, paper, 9, steel, 1.5);
    text('量程', 295, 85, muted, 16);
    text(t.limit + ' N', 295, 108, ink, 22);
  }
  rect(hookX - 37, end - 4, 74, 8, steel, 3, ink, 1.3);
  arrow(hookX + 32, end, 260, end, red, 3.6);
  if (dragging) {
    oval(hookX, hook + 8, 59, 37, 'rgb(255 200 85 / 40%)', teal, 2);
  }
  line(hookX, end + 4, hookX, hook, ink, 4);
  c.beginPath();
  c.arc(hookX + 9, hook, 9, 0, Math.PI);
  c.strokeStyle = ink;
  c.lineWidth = 4;
  c.stroke();
  if (!s.weights.length) {
    text('拖到这里', hookX, hook + 37, teal, 17);
  }
  s.weights.forEach((w, i) => weight(p, hookX + 9, hook + 15 + i * 9, w, true));
}
function plot(p: Pen, s: Spring, show: boolean) {
  const { c, line, rect, text, dot, oval } = p;
  const t = read(s);
  const points = s.points.map((pt) => {
    const a = pt.input;
    const load = pt.grams / 100;
    const right = assessment(s, pt) === '作答正确';
    return 'length' in a
      ? { x: a.extension, y: load, right }
      : { x: load, y: a.reading, right };
  });
  const xMax = Math.max(t.hooke ? travel : t.limit, ...points.map((a) => a.x));
  const yMax = Math.max(t.limit, ...points.map((a) => a.y));
  const x = (v: number) => 664 + (293 * v) / xMax;
  const y = (v: number) => 227 - (153 * v) / yMax;
  rect(606, 6, 387, 294, paper, 17);
  text(t.hooke ? '弹力与伸长' : '示数与重力', 626, 34, ink, 21, 178, 'left');
  text('已描 ' + points.length + ' 点', 969, 34, teal, 17, 120, 'right');
  text(t.hooke ? 'F / N' : '示数 / N', 661, 57, muted, 15, 90);
  for (let j = 0; j <= 4; j++) {
    const vx = (xMax * j) / 4;
    const vy = (yMax * j) / 4;
    line(x(0), y(vy), x(xMax), y(vy), pale, 1.4);
    line(x(vx), y(0), x(vx), y(yMax), pale, 1.4);
    if (j % 2 === 0) {
      text(String(vx), x(vx), 244, ink, 15, 64);
      text(String(vy), 641, y(vy), ink, 15, 46);
    }
  }
  line(x(0), y(0), x(xMax), y(0), ink, 2);
  line(x(0), y(0), x(0), y(yMax), ink, 2);
  text(t.hooke ? '伸长 x / cm' : '重力 / N', 960, 57, muted, 15, 106, 'right');
  if (show) {
    c.setLineDash([6, 6]);
    line(x(0), y(0), x(t.hooke ? travel : t.limit), y(t.limit), blue, 2.4);
    c.setLineDash([]);
  }
  for (const a of points) {
    dot(x(a.x), y(a.y), 8, paper);
    dot(x(a.x), y(a.y), 5.6, a.right ? teal : red);
  }
  if (show && !t.blocked) {
    const vx = t.hooke ? t.position : t.force;
    const vy = t.hooke ? t.force : (t.reading ?? 0);
    oval(x(vx), y(vy), 10, 10, 'transparent', blue, 2);
  }
  if (points.length === 0 && !show) {
    text('填写读数，核对后描点', 810, 145, muted, 18);
  }
  text(
    slope(s) ||
      (show ? '虚线为理想关系 · 蓝圈为当前测值' : '同一质量重新核对可订正'),
    800,
    276,
    muted,
    16,
    352,
  );
}
export function draw(
  p: Pen,
  s: Spring,
  position: number,
  moving: boolean,
  show: boolean,
  dragging: boolean,
) {
  const { rect, text, line } = p;
  const t = read(s);
  frame(p, s, position, dragging);
  magnify(p, s, position, moving, show);
  plot(p, s, show && !moving);
  rect(8, 395, 581, 78, paper, 15);
  masses.forEach((n, i) => {
    const x = trayX(i);
    rect(x - 60, 403, 120, 62, canAdd(s, n) ? 'rgb(232 241 235)' : pale, 9);
    weight(p, x, trayY, n);
  });
  rect(606, 312, 387, 161, ink, 17);
  text(instrument(s), 625, 342, paper, 19, 172, 'left');
  text('合计 ' + t.grams + ' g', 974, 342, paper, 19, 176, 'right');
  line(625, 361, 974, 361, steel, 1.3);
  let message = t.grams ? '点击挂钩可取下一个' : '从下方拖钩码到挂钩';
  let hint = '稳定后读数 · g 取 10 N/kg';
  if (moving) {
    message = '观察弹簧的振动与衰减';
  } else if (t.blocked) {
    message = t.status + ' · 不可读';
    hint = t.overload ? '已触发模拟限位，请卸下钩码' : '请先卸下钩码，检查零点';
  } else if (show) {
    message = '重力 ' + fixed(t.force, 1) + ' N · ' + t.status;
    hint = t.hooke
      ? '原长 ' + natural + ' cm · 伸长 ' + t.extension + ' cm'
      : '零偏 ' + fixed(s.bias / 10, 1) + ' N · 分度值 ' + t.division + ' N';
  } else if (t.grams) {
    hint = s.weights.join(' + ') + ' g';
  }
  text(message, 625, 393, amber, 22, 349, 'left');
  text(hint, 625, 435, pale, 17, 349, 'left');
}
