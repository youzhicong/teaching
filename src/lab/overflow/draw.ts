import type { Pen } from '../mistakes/paint';
import type { Overflow } from './model';

import { amber, glass, ink, muted, red, steel, teal } from '../mistakes/paint';
import { newtons, number, read, weight } from './model';

export const width = 960;
export const height = 430;
export const unit = 9.5;
const surface = 191;
const x = 424;
const white = 'rgb(255 255 255 / 87%)';
const shadow = 'rgb(14 54 64 / 13%)';
export const bottomAt = (d: number) => surface + d * unit;
export function onBlock(o: Overflow, u: number, v: number) {
  const bottom = bottomAt(o.depth);
  return Math.abs(u - x) < 53 && v >= bottom - 113 && v <= bottom + 6;
}
function vessel(
  p: Pen,
  left: number,
  top: number,
  w: number,
  h: number,
  level: number,
  color: string,
) {
  const g = p.c.createLinearGradient(left, top, left + w, top);
  g.addColorStop(0, 'rgb(64 117 132 / 35%)');
  g.addColorStop(0.12, white);
  g.addColorStop(0.4, glass);
  g.addColorStop(0.86, glass);
  g.addColorStop(1, 'rgb(62 127 146 / 40%)');
  const b = top + h;
  p.oval(left + w / 2, b + 6, w * 0.57, 11, shadow);
  p.rect(left, top, w, h, g, 8, steel, 2.4);
  if (level > 0) {
    const fluid = p.c.createLinearGradient(0, b - level, 0, b);
    fluid.addColorStop(0, 'rgb(255 255 255 / 36%)');
    fluid.addColorStop(1, color);
    p.rect(left + 3, b - level, w - 6, level - 1, fluid, 4);
    p.oval(left + w / 2, b - level, w / 2 - 3, 6, color, white, 2);
  }
  p.oval(left + w / 2, top, w / 2 + 3, 8, glass, steel);
  p.rect(left + 10, top + 7, 6, h - 15, white, 3);
  p.rect(left + w - 18, top + 8, 4, h - 17, white, 2);
}

export function drawOverflow(p: Pen, o: Overflow, show: boolean, flow: number) {
  const t = read(o);
  const { line, rect, text, oval, c } = p;
  const b = bottomAt(o.depth);
  const y = b - 95;
  rect(10, 8, 242, 375, white, 16);
  text('弹簧测力计', 131, 36, ink, 22);
  rect(24, 58, 214, 61, ink, 10);
  text(newtons(t.tension), 131, 89, 'rgb(170 246 205)', 32);
  text('空气中 ' + newtons(weight), 131, 145, muted, 18);
  line(29, 171, 232, 171, shadow, 1.5);
  text('上表面压强', 131, 199, muted, 18);
  text(number(t.upper) + ' Pa', 131, 230, ink, 24);
  text('下表面压强', 131, 273, muted, 18);
  text(number(t.lower) + ' Pa', 131, 305, ink, 24);
  rect(25, 333, 212, 36, 'rgb(216 241 232)', 10);
  text(t.stage, 131, 351, teal, 19);
  line(290, 21, 290, 380, muted, 10);
  line(290, 21, 473, 21, muted, 10);
  line(290, 18, 473, 18, steel, 3);
  rect(259, 376, 63, 10, muted, 5);
  const liquidTop = bottomAt(t.gap);
  vessel(p, 306, surface - 18, 269, 208, 381 - liquidTop, t.color);
  for (let i = 0; i <= 20; i++) {
    const v = bottomAt(i);
    line(542, v, i % 5 ? 551 : 561, v, muted, 1.6);
    if (i % 5 === 0) {
      text(String(i), 528, v, ink, 14);
    }
  }
  // 支架上的测力计只承受拉力，调节悬线使方柱上下移动。
  const springTop = 25;
  const hook = springTop + 18 + t.tension * 7;
  rect(x - 19, springTop - 3, 38, hook - springTop + 6, white, 6, teal, 2);
  for (let j = 0; j < 10; j++) {
    const a = springTop + ((hook - springTop) * j) / 10;
    line(
      x + (j % 2 ? 10 : -10),
      a,
      x + (j % 2 ? -10 : 10),
      a + (hook - springTop) / 10,
      muted,
      2.3,
    );
  }
  line(x, hook, x, y, ink, 4);
  const metal = c.createLinearGradient(x - 45, y, x + 45, b);
  metal.addColorStop(0, 'rgb(235 241 246)');
  metal.addColorStop(0.41, 'rgb(160 182 190)');
  metal.addColorStop(0.86, 'rgb(110 138 156)');
  metal.addColorStop(1, 'rgb(78 105 121)');
  p.path(
    [
      [x - 42, y],
      [x - 29, y - 8],
      [x + 43, y - 8],
      [x + 30, y],
    ],
    white,
  );
  p.path(
    [
      [x + 30, y],
      [x + 43, y - 8],
      [x + 43, b - 8],
      [x + 30, b],
    ],
    muted,
  );
  rect(x - 42, y, 72, 95, metal, 3, muted);
  if (b > liquidTop) {
    c.save();
    c.globalAlpha = 0.34;
    rect(
      x - 41,
      Math.max(y, liquidTop),
      71,
      b - Math.max(y, liquidTop),
      t.color,
    );
    c.restore();
    if (liquidTop > y) {
      line(x - 43, liquidTop, x + 42, liquidTop, white, 2);
    }
  }
  if (show) {
    if (t.upper > 0) {
      p.arrow(x - 6, y - 4, x - 6, y + 8 + t.upper * 0.022, red, 4);
    }
    if (t.lower > 0) {
      p.arrow(x - 6, b + 4, x - 6, b - 8 - t.lower * 0.022, teal, 4);
    }
    rect(714, 176, 231, 66, white, 12);
    text('上表面', 744, 195, red, 16);
    text('下表面', 744, 222, teal, 16);
    for (const [force, v, color] of [
      [t.upper, 195, red],
      [t.lower, 222, teal],
    ] as const) {
      rect(773, v - 6, 157, 12, shadow, 6);
      rect(773, v - 6, (force / 2300) * 157, 12, color, 6);
    }
  } else {
    for (const s of [-1, 1]) {
      p.arrow(x - 6, y + 48, x - 6, y + 48 + s * 24, ink, 3);
    }
  }
  line(576, 191, 695, 215, steel, 14);
  line(695, 215, 695, 239, steel, 14);
  line(576, 191, 695, 215, white, 9);
  line(695, 215, 695, 239, white, 9);
  if (flow > 0) {
    line(574, 191, 695, 215, t.color, 6);
    line(695, 215, 695, 240, t.color, 6);
    for (let i = 0; i < 4; i++) {
      const phase = (flow + i / 4) % 1;
      oval(
        695,
        240 + phase * (o.cup ? 92 - o.caught * 0.71 : 131),
        3.8,
        6,
        t.color,
      );
    }
  }
  if (o.cup) {
    vessel(p, 641, 253, 156, 84, o.caught * 0.71, t.color);
    for (let i = 1; i <= 5; i++) {
      const v = 337 - 14.2 * i;
      line(758, v, 780, v, muted, 1.4);
    }
  } else {
    oval(687, 377, 61, 7, shadow);
    if (o.lost) {
      oval(688, 373, 57, 6, t.color);
    }
  }
  if (o.cup) {
    rect(616, 340, 213, 45, ink, 10);
    rect(632, 348, 154, 30, 'rgb(213 242 222)', 6);
    text(number(t.scale) + ' g', 709, 363, ink, 22);
    p.dot(810, 362, 9, o.tare ? teal : amber);
  }
  rect(610, 8, 335, 157, white, 16);
  text(t.name + ' · ' + t.density + ' kg/m³', 777, 35, ink, 21);
  text(
    '空杯 40 g · ' + (o.tare ? '已去皮' : '未去皮'),
    777,
    68,
    o.tare ? muted : red,
    18,
  );
  text(o.cup ? '小杯已就位' : '小杯已取走', 777, 100, o.cup ? teal : red, 19);
  if (o.lost) {
    text('漏接 ' + number(o.lost) + ' mL', 777, 137, red, 19);
  } else {
    text('液面距溢水口 ' + number(t.gap, 3) + ' cm', 777, 137, ink, 18);
  }
  const caption = show
    ? '排液 ' +
      number(t.displaced) +
      ' cm³     浮力 ' +
      newtons(t.force) +
      '     杯中液重 ' +
      newtons(t.liquid)
    : '上下拖动方柱 · 观察拉力和溢水量 · 用下方输入框精调位置';
  rect(10, 394, 935, 35, ink, 12);
  text(caption, 478, 412, white, 18, 899);
}
