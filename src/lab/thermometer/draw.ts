import type { Pen } from '../mistakes/paint';
import type { Probe } from './model';

import { amber, blue, ink, muted, paper, steel, teal } from '../mistakes/paint';
import {
  analysis,
  bath,
  bulbRadius,
  degrees,
  interval,
  liquidDepth,
  read,
  timeText,
} from './model';

export const width = 1000;
export const height = 480;
export const center = 199;
export const unitX = 1.43;
export const unitY = 2.2;
export const top = 176;
export const radius = bulbRadius * unitY;
export const stem = 168;
export const point = (s: Probe) => ({
  x: center + s.x * unitX,
  y: top + s.depth * unitY,
});
const level = top + liquidDepth * unitY;
const floor = top + 100 * unitY + radius;
const hot = 'rgb(200 53 47)';
const glow = 'rgb(255 255 255 / 82%)';

function vessel(p: Pen, s: Probe, time: number) {
  const { c, line, rect, oval, text, ball, dot } = p;
  const { x, y } = point(s);
  const cold = s.task === 1;
  const left = center - unitX * 100 - radius;
  const w = (center - left) * 2;
  const right = left + w;
  const base = 188;
  oval(center, 441, 184, 12, 'rgb(26 55 58 / 12%)');
  rect(25, 413, 348, 30, ink, 8);
  rect(31, 416, 336, 19, 'rgb(77 100 106)', 5);
  for (let i = 0; i < 13; i++) {
    rect(50 + 24 * i, 421, 16, 7, cold ? 'rgb(135 224 250)' : amber, 3);
  }
  const glass = c.createLinearGradient(left, 0, right, 0);
  glass.addColorStop(0, 'rgb(140 190 204 / 60%)');
  glass.addColorStop(0.14, glow);
  glass.addColorStop(0.4, 'rgb(249 255 255 / 47%)');
  glass.addColorStop(0.95, 'rgb(155 202 220 / 28%)');
  glass.addColorStop(1, 'rgb(100 146 155 / 75%)');
  rect(left - 3, base, w + 6, floor - base + 4, glass, 9, steel, 2.6);
  oval(center, base, w / 2 + 8, 7, glow, steel, 2.6);
  const fluid = c.createLinearGradient(0, level, 0, floor);
  fluid.addColorStop(0, 'rgb(141 222 245 / 59%)');
  fluid.addColorStop(0.75, 'rgb(73 176 219 / 52%)');
  fluid.addColorStop(
    1,
    cold ? 'rgb(38 146 211 / 53%)' : 'rgb(255 181 90 / 56%)',
  );
  rect(left, level, w, floor - level, fluid, 6);
  oval(center, level, w / 2, 6, 'rgb(144 218 237 / 71%)', blue, 1.6);
  for (let i = 0; i < 8; i++) {
    line(
      right - 9,
      level + 15 + i * 18,
      right - (i % 2 ? 22 : 36),
      level + 15 + i * 18,
      muted,
      1.8,
    );
  }
  line(left + 20, base + 14, left + 20, floor - 17, glow, 6);
  const boiling = s.task === 2 && bath(s) >= 100;
  if (s.task === 2 && bath(s) >= 70) {
    const n = boiling ? 28 : 10;
    for (let i = 0; i < n; i++) {
      const f = (i * 0.287 + time * (0.27 + 0.04 * (i % 8))) % 1;
      const bx = left + 20 + ((i * 97) % (w - 40)) + Math.sin(f * 8 + i) * 5;
      const by = floor - 10 - f * (boiling ? 148 : 38);
      const r = boiling ? 2 + (4 + (i % 5)) * f : 2.5 * (1 - f) + 1;
      oval(bx, by, r, r, 'rgb(242 255 255 / 52%)', blue, 1);
      dot(bx - r / 3, by - r / 3, 1, glow);
    }
    if (boiling) {
      for (let i = 0; i < 5; i++) {
        const f = (time * 0.36 + i * 0.39) % 1;
        const bx = 85 + i * 54;
        c.beginPath();
        c.moveTo(bx, level - 12);
        c.bezierCurveTo(
          bx - 26,
          level - 43,
          bx + 37,
          level - 75,
          bx + f * 17,
          level - 117,
        );
        c.strokeStyle = 'rgb(92 156 173 / ' + 0.3 * (1 - f) + ')';
        c.lineWidth = 6;
        c.stroke();
      }
    }
  }
  const glassStem = c.createLinearGradient(x - 13, 0, x + 13, 0);
  line(x, 2, x, y - stem, muted, 1.6);
  rect(x - 6, y - stem - 4, 12, 8, ink, 3);
  glassStem.addColorStop(0, 'rgb(127 158 170)');
  glassStem.addColorStop(0.24, 'white');
  glassStem.addColorStop(0.53, 'rgb(240 244 225)');
  glassStem.addColorStop(1, 'rgb(171 202 209)');
  rect(x - 12, y - stem, 24, stem - 2, glassStem, 10, ink, 1.7);
  const scale = (t: number) => y - 20 - (t + 20) * 0.96;
  rect(x - 3, y - stem + 13, 6, stem - 15, paper, 3);
  for (let t = -20; t <= 110; t += s.division * 5) {
    line(x + 4, scale(t), x + (t % 10 ? 8 : 10), scale(t), ink, 1.3);
  }
  rect(x - 3, scale(s.sensor), 6, y - scale(s.sensor), hot, 3);
  ball(x, y, radius, hot);
  dot(x - 3, y - 4, 3, glow);
  if (s.depth === 100 || Math.abs(s.x) === 100) {
    c.beginPath();
    c.arc(x, y, radius + 5, 0, Math.PI * 2);
    c.strokeStyle = hot;
    c.lineWidth = 2.8;
    c.stroke();
  }
  text('拖动温度计 · 观察玻璃泡位置', center, 464, ink, 18);
}

function magnifier(p: Pen, s: Probe, show: boolean) {
  const { c, text, rect, line, dot } = p;
  const nearest = Math.max(-10, Math.min(100, Math.round(s.sensor / 10) * 10));
  const y = (v: number) => 237 + (nearest - v) * 16;
  const tip = y(s.sensor);
  rect(391, 6, 217, 463, paper, 20);
  text('局部放大   ℃', 500, 37, ink, 21);
  rect(442, 65, 53, 347, 'rgb(211 231 233)', 17, steel, 2);
  rect(452, 74, 7, 329, glow, 3);
  rect(464, 66, 13, 343, 'rgb(253 251 236)', 6);
  rect(465, tip, 11, 409 - tip, hot, 5);
  for (let t = nearest - 10; t <= nearest + 10; t += s.division) {
    const major = t % (s.division * 5) === 0;
    const color = t === 0 ? teal : ink;
    line(485, y(t), major ? 529 : 511, y(t), color, major ? 3 : 1.7);
    if (major) {
      text(String(t), 560, y(t), color, 21);
    }
  }
  c.setLineDash([4, 4]);
  line(418, tip, 484, tip, hot, 2.5);
  c.setLineDash([]);
  dot(419, tip, 5, hot);
  text(
    show ? '示数 ' + degrees(read(s).reading) : '读液柱顶端',
    500,
    441,
    show ? hot : muted,
    20,
  );
}

function chart(p: Pen, s: Probe, show: boolean) {
  const { text, rect, c, dot, line } = p;
  const t = read(s);
  rect(621, 6, 373, 321, paper, 20);
  text('温度变化', 643, 39, ink, 22, 152, 'left');
  text(timeText(s.elapsed), 970, 39, teal, 20, 156, 'right');
  const lo = s.task === 1 ? -15 : 10;
  const hi = s.task === 1 ? 25 : 110;
  const span =
    s.task === 2
      ? Math.min(1200, Math.max(300, Math.ceil(s.elapsed / 300) * 300))
      : Math.max(60, Math.ceil(s.elapsed / 60) * 60);
  const x = (sec: number) => 674 + (sec / span) * 291;
  const y = (temp: number) => 243 - ((temp - lo) * 159) / (hi - lo);
  const step = s.task === 1 ? 10 : 20;
  for (let temp = lo; temp <= hi; temp += step) {
    line(x(0), y(temp), x(span), y(temp), 'rgb(197 218 215)', 1);
    if (show) {
      text(String(temp), 649, y(temp), muted, 16);
    }
  }
  line(x(0), y(hi), x(0), y(lo), muted, 1.5);
  line(x(0), y(lo), x(span), y(lo), muted, 1.5);
  text('℃', 649, 62, muted, 16);
  for (let i = 0; i <= 4; i++) {
    const sec = (span * i) / 4;
    text(String(s.task === 2 ? sec / 60 : sec), x(sec), 262, muted, 15, 47);
  }
  function curve(actual: boolean) {
    const v = actual ? t.liquid : s.sensor;
    c.beginPath();
    for (const [i, reading] of s.trace.entries()) {
      const sec = i * interval(s);
      c.lineTo(x(sec), y(actual ? bath(s, sec) : reading));
    }
    c.lineTo(x(s.elapsed), y(v));
    c.strokeStyle = actual ? teal : hot;
    c.lineWidth = actual ? 3.7 : 3;
    c.setLineDash(actual ? [6, 6] : []);
    c.stroke();
    c.setLineDash([]);
    dot(x(s.elapsed), y(v), actual ? 5 : 4, actual ? teal : hot);
  }
  if (show) {
    curve(true);
  }
  curve(false);
  for (const point of s.points) {
    const px = x(point.second);
    if (point.reading < lo || point.reading > hi) {
      text(
        point.reading < lo ? '↓' : '↑',
        px,
        y(point.reading < lo ? lo : hi),
        hot,
        18,
      );
    } else {
      dot(px, y(point.reading), 6.5, ink);
      dot(px, y(point.reading), 4.5, amber);
    }
  }
  dot(650, 298, 5, hot);
  text('示数', 664, 298, hot, 18, 60, 'left');
  if (show) {
    dot(734, 298, 5, teal);
    text('液温', 748, 298, teal, 18, 60, 'left');
  }
  if (s.points.length) {
    dot(808, 298, 5, amber);
    text('小组', 820, 298, ink, 17, 51, 'left');
  }
  text(
    s.task === 2 ? '时间 / 分' : '时间 / 秒',
    968,
    298,
    muted,
    17,
    153,
    'right',
  );
}
export function draw(p: Pen, s: Probe, show: boolean, seconds: number) {
  const t = read(s);
  vessel(p, s, seconds);
  magnifier(p, s, show);
  chart(p, s, show);
  p.rect(621, 340, 373, 129, ink, 20);
  p.text(t.state, 642, 369, amber, 21, 142, 'left');
  p.text(t.location.name, 970, 369, paper, 20, 156, 'right');
  p.line(643, 390, 971, 390, 'rgb(128 174 164 / 57%)', 1);
  p.text(
    show ? analysis(s) : '示数能代表液温吗？',
    643,
    418,
    paper,
    20,
    327,
    'left',
  );
  let hint = '移动玻璃泡，再让时间前进。';
  if (s.elapsed) {
    hint =
      s.task === 2
        ? '比较气泡的大小和曲线的斜率。'
        : '比较液柱移动方向和放置位置。';
  }
  p.text(hint, 643, 447, 'rgb(191 227 218)', 16, 326, 'left');
}
