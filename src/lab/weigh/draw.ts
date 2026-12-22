import type { Pen } from '../mistakes/paint';
import type { Place, Weighing } from './model';

import { ink, muted, paper, red, steel, teal } from '../mistakes/paint';
import { direction, read, specimen, weights } from './model';

export const width = 1000;
export const height = 452;
export interface Item {
  index: number;
  x: number;
  y: number;
  place: Place;
}
export function items(s: Weighing, angle: number) {
  const result: Item[] = [];
  const positions = [s.sample, ...s.pans];
  for (const place of [0, 1, 2] as const) {
    const placed = positions.flatMap((p, i) => (p === place ? [i - 1] : []));
    for (const [n, index] of placed.entries()) {
      if (!place) {
        result.push({
          index,
          place,
          x: index === -1 ? 149 : 406 + index * 121,
          y: 427,
        });
        continue;
      }
      const offset = place === 1 ? -300 : 300;
      result.push({
        index,
        place,
        x:
          500 +
          offset * Math.cos(angle) +
          (n - (placed.length - 1) / 2) * Math.min(74, 272 / placed.length),
        y: 148 + offset * Math.sin(angle),
      });
    }
  }
  return result;
}
export function riderX(s: Weighing) {
  return 277 + s.rider * 17.6;
}
export function target(x: number, y: number): Place {
  if (y < 273 && x < 366) {
    return 1;
  }
  if (y < 273 && x > 634) {
    return 2;
  }
  return 0;
}
function metal(p: Pen, x: number, w: number, brass = false) {
  const g = p.c.createLinearGradient(x, 0, x + w, 0);
  const colors = brass
    ? [
        'rgb(121 73 24)',
        'rgb(253 209 109)',
        'rgb(255 240 173)',
        'rgb(202 133 49)',
        'rgb(123 72 24)',
      ]
    : [
        'rgb(68 90 99)',
        'rgb(166 191 196)',
        'rgb(238 247 245)',
        'rgb(149 170 176)',
        'rgb(50 79 86)',
      ];
  colors.forEach((color, i) => g.addColorStop(i / 4, color));
  return g;
}
function part(p: Pen, s: Weighing, index: number, x: number, y: number) {
  const { c, rect, oval, text, path, line } = p;
  const w = weights[index];
  oval(x, y, 29, 6, 'rgb(25 48 63 / 22%)');
  if (!w) {
    if (s.task === 4) {
      const h = 38 - (s.poured ?? 0) * 0.6;
      rect(x - 32, y - 64, 64, 64, 'rgb(222 249 255 / 78%)', 6, steel);
      rect(x - 29, y - h, 58, h - 2, 'rgb(69 176 210)', 4);
      oval(x, y - h, 29, 5, 'rgb(124 218 236)');
      oval(x, y - 64, 33, 5, 'rgb(208 236 245 / 60%)', steel);
      for (let j = 1; j < 6; j++) {
        line(x - 28, y - j * 10, x - 18, y - j * 10, ink, 1.5);
      }
    } else if (s.task === 3) {
      path(
        [
          [x - 30, y - 12],
          [x - 24, y - 37],
          [x + 4, y - 55],
          [x + 28, y - 32],
          [x + 25, y - 9],
          [x + 6, y],
          [x - 16, y - 2],
        ],
        muted,
      );
      path(
        [
          [x - 30, y - 12],
          [x - 24, y - 37],
          [x + 4, y - 55],
          [x + 13, y - 26],
        ],
        steel,
      );
      path(
        [
          [x - 16, y - 2],
          [x + 13, y - 26],
          [x + 28, y - 32],
          [x + 25, y - 9],
          [x + 6, y],
        ],
        ink,
      );
    } else {
      rect(x - 32, y - 47, 64, 47, teal, 5, ink);
      path(
        [
          [x - 31, y - 44],
          [x - 20, y - 55],
          [x + 40, y - 55],
          [x + 31, y - 44],
        ],
        'rgb(81 198 177)',
      );
      path(
        [
          [x + 31, y - 44],
          [x + 40, y - 55],
          [x + 40, y - 12],
          [x + 31, y],
        ],
        ink,
      );
      text('?', x, y - 21, paper, 28);
    }
    return;
  }
  const r = 16 + Math.sqrt(w) * 1.75;
  const h = 26 + Math.sqrt(w) * 3;
  const paint = metal(p, x - r, r * 2, true);
  const brown = 'rgb(116 67 28)';
  oval(x, y - 3, r, 5, paint, brown, 1.2);
  rect(x - r, y - h, r * 2, h - 3, paint);
  oval(x, y - h, r, 5, 'rgb(253 216 130)', brown, 1);
  rect(x - 7, y - h - 14, 14, 15, metal(p, x - 7, 14, true), 4, brown, 1);
  rect(x - 11, y - h - 17, 22, 8, metal(p, x - 11, 22, true), 3, brown, 1);
  text(String(w), x, y - h * 0.48, 'rgb(74 48 20)', 18, r * 1.65);
  c.lineCap = 'round';
}
function dial(p: Pen, angle: number) {
  const { rect, line, text, c, dot } = p;
  rect(381, 5, 238, 105, ink, 19);
  rect(387, 11, 226, 92, paper, 15);
  c.save();
  c.translate(500, 235);
  for (let i = -6; i <= 6; i++) {
    c.save();
    c.rotate(i * 0.075);
    line(0, -202, 0, i % 2 ? -191 : -181, i ? muted : teal, i ? 2 : 4);
    c.restore();
  }
  c.restore();
  text('0', 500, 23, teal, 16);
  line(
    500,
    235,
    500 + 206 * Math.sin(angle),
    235 - 206 * Math.cos(angle),
    red,
    4,
  );
  dot(500, 235, 12, ink);
}
export function draw(
  p: Pen,
  s: Weighing,
  angle: number,
  moving: boolean,
  drag?: { index: number; x: number; y: number },
) {
  const { c, line, rect, text, dot, oval } = p;
  const t = read(s);
  const dark = 'rgb(12 83 83)';
  const bronze = 'rgb(220 156 58)';
  oval(500, 336, 396, 14, 'rgb(34 61 66 / 13%)');
  for (const x of [208, 792]) {
    rect(x - 29, 318, 58, 23, ink, 6);
  }
  rect(125, 293, 750, 35, dark, 12, ink, 2);
  rect(127, 295, 746, 8, teal, 4);
  rect(456, 95, 88, 209, metal(p, 456, 88), 9, ink, 2);
  rect(472, 114, 56, 168, dark, 6);
  dial(p, angle);
  c.save();
  c.translate(500, 235);
  c.rotate(angle);
  rect(-338, -10, 676, 20, ink, 8);
  rect(-332, -7, 664, 7, steel, 4);
  for (const end of [-1, 1]) {
    line(end * 332, 0, end * 394, 0, muted, 7);
    const x = end * 363 + s.trim * 2.4;
    rect(x - 10, -16, 20, 32, metal(p, x - 10, 20, true), 3, ink, 1.3);
    line(x, -14, x, 14, bronze, 2);
  }
  dot(0, 0, 18, ink);
  dot(0, 0, 11, bronze);
  dot(0, 0, 5, paper);
  c.restore();
  for (const side of [1, 2] as const) {
    const dx = side === 1 ? -300 : 300;
    const x = 500 + dx * Math.cos(angle);
    const y = 148 + dx * Math.sin(angle);
    rect(x - 11, y + 4, 22, 90, metal(p, x - 11, 22), 4, ink, 1.4);
    dot(x, y + 87, 14, dark);
    dot(x, y + 87, 6, bronze);
    oval(x, y + 10, 142, 22, metal(p, x - 142, 284), ink, 2);
    oval(
      x,
      y,
      151,
      20,
      drag && target(drag.x, drag.y) === side
        ? 'rgb(133 225 197)'
        : 'rgb(229 239 239)',
      muted,
      3,
    );
    oval(x, y, 133, 13, 'rgb(136 166 172 / 37%)');
    text(side === 1 ? '左盘' : '右盘', x, 35, muted, 18);
  }
  rect(228, 246, 544, 65, paper, 10, ink, 2);
  for (let i = 0; i <= 25; i++) {
    const x = 277 + i * 17.6;
    line(x, 256, x, i % 5 ? 268 : 279, ink, i % 5 ? 2 : 3);
    if (i % 5 === 0) {
      text(String(i / 5), x, 294, ink, 18);
    }
  }
  text('g', 749, 290, ink, 18);
  const rx = riderX(s);
  rect(rx, 241, 26, 40, metal(p, rx, 26, true), 4, ink, 1.8);
  line(rx, 244, rx, 281, red, 3);
  rect(356, 148, 288, 47, paper, 18);
  text(
    moving ? '指针摆动中' : direction(s),
    500,
    171,
    t.level ? teal : red,
    23,
  );
  rect(345, 309, 310, 25, dark, 6);
  text('游码左边缘对线 · 每格 0.2 g', 500, 321, paper, 16);
  rect(37, 352, 926, 95, 'rgb(242 227 197)', 14, 'rgb(150 110 65)', 2);
  line(241, 363, 241, 436, 'rgb(191 151 99)', 2);
  text(specimen(s), 85, 402, ink, 17, 78);
  if (s.task === 4) {
    p.tube(275, 432, 35, 68, t.volume / 60);
    text('量筒', 324, 386, ink, 17);
    text(t.volume + ' mL', 324, 412, teal, 16);
  } else {
    text('砝码盒', 301, 389, ink, 18);
    text('单位 g', 301, 414, muted, 15);
  }
  for (const item of items(s, angle)) {
    if (item.place === 0) {
      oval(item.x, item.y, 37, 9, 'rgb(174 137 92 / 46%)');
    }
    if (item.index !== drag?.index) {
      c.save();
      if (item.place !== 0) {
        const count =
          s.pans.filter((v) => v === item.place).length +
          Number(s.sample === item.place);
        c.translate(item.x, item.y);
        c.scale(Math.min(1, 4 / count), 1);
        part(p, s, item.index, 0, 0);
      } else {
        part(p, s, item.index, item.x, item.y);
      }
      c.restore();
    }
  }
  if (s.blind) {
    rect(35, 350, 930, 100, paper, 12, ink, 2);
    for (let i = 0; i <= 25; i++) {
      const x = 82 + i * 33;
      line(x, 364, x, i % 5 ? 391 : 404, ink, i % 5 ? 2 : 4);
      if (i % 5 === 0) {
        text(String(i / 5), x, 425, ink, 24);
      }
    }
    const pos = 82 + s.rider * 33;
    rect(pos, 353, 45, 54, metal(p, pos, 45, true), 5, ink, 2);
    line(pos, 351, pos, 409, red, 4);
    text('g', 941, 425, muted, 23);
  }
  if (drag) {
    part(p, s, drag.index, drag.x, drag.y);
  }
}
