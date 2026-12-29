import type { Pen } from '../mistakes/paint';
import type { Board, Pin } from './board';
import type { Measurement } from './solve';

import { amber, ink, muted, paper, red, steel, teal } from '../mistakes/paint';

export const width = 960;
export const height = 434;
export const sockets: Record<Pin, [number, number]> = {
  'P-': [52, 143],
  'P+': [174, 143],
  S1: [275, 143],
  S2: [398, 143],
  'A+': [496, 143],
  'A-': [620, 143],
  R1: [743, 143],
  R2: [893, 143],
  'V-': [159, 243],
  'V+': [287, 243],
  L2: [427, 243],
  L1: [555, 243],
  K2: [707, 243],
  K1: [835, 243],
};
export const dark = 'rgb(29 57 64)';
const edge = 'rgb(67 97 103)';
const cream = 'rgb(240 238 222)';
const pale = 'rgb(231 245 237)';
const copper = 'rgb(171 93 34)';
const steelLight = 'rgb(222 237 238)';
const glow = 'rgb(255 212 85)';
const transparent = 'rgb(255 200 19 / 0%)';

function metal(p: Pen, y: number, h: number, brass = false) {
  const g = p.c.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, brass ? copper : edge);
  g.addColorStop(0.31, brass ? 'rgb(255 211 109)' : steelLight);
  g.addColorStop(0.54, brass ? 'rgb(255 243 186)' : paper);
  g.addColorStop(0.9, brass ? copper : steel);
  return g;
}
function housing(
  p: Pen,
  x: number,
  y: number,
  w: number,
  h: number,
  bright = false,
) {
  const { rect, c, dot, line } = p;
  c.save();
  c.shadowColor = 'rgb(9 35 48 / 23%)';
  c.shadowBlur = 10;
  c.shadowOffsetY = 5;
  rect(x, y + 5, w, h, bright ? steel : dark, 15);
  c.restore();
  const surface = c.createLinearGradient(x, y, x + w, y + h);
  surface.addColorStop(0, bright ? paper : edge);
  surface.addColorStop(1, bright ? 'rgb(211 226 220)' : dark);
  rect(x, y, w, h, surface, 15, bright ? 'rgb(159 183 176)' : ink, 1.5);
  for (const u of [x + 11, x + w - 11]) {
    for (const v of [y + 11, y + h - 11]) {
      dot(u, v, 3, bright ? steel : muted);
      line(u - 1.2, v + 1.2, u + 1.2, v - 1.2, steelLight, 1.1);
    }
  }
}
export function socket(
  p: Pen,
  pin: Pin,
  attached: boolean,
  highlight: boolean,
) {
  const { dot, oval } = p;
  const [x, y] = sockets[pin];
  const negative = pin.endsWith('-');
  let ring = negative ? dark : 'rgb(198 62 44)';
  if (!pin.endsWith('+') && !negative) {
    ring = teal;
  }
  if (highlight) {
    dot(x, y, 24, amber);
    dot(x, y, 20, paper);
  }
  oval(x, y + 3, 16, 15, 'rgb(10 40 35 / 42%)');
  dot(x, y, 15, paper);
  dot(x, y, 13, ring);
  dot(x, y, 8, metal(p, y - 9, 17, true));
  dot(x, y, 5, attached ? ring : dark);
  if (attached) {
    dot(x - 1, y - 1, 2.6, paper);
  }
}
function supply(p: Pen, b: Board, short: boolean) {
  const { rect, text, dot } = p;
  housing(p, 20, 18, 186, 139);
  text('直流电源', 113, 40, paper, 16);
  rect(38, 56, 150, 54, 'rgb(11 34 39)', 9, edge, 2);
  text(
    short ? '已保护' : b.volts.toFixed(1) + ' V',
    113,
    83,
    short ? amber : 'rgb(133 248 210)',
    26,
  );
  dot(113, 131, 5, short ? red : teal);
  text('−', 80, 136, paper, 21);
  text('+', 146, 136, paper, 20);
}
function knife(p: Pen, b: Board) {
  const { line, rect, dot, text } = p;
  housing(p, 244, 24, 185, 132, true);
  text('开关  S', 336, 46, ink, 16);
  for (const x of [275, 398]) {
    rect(x - 13, 73, 26, 45, metal(p, 73, 45, true), 6, copper, 1);
    line(x, 112, x, 140, copper, 6);
    dot(x, 91, 10, copper);
  }
  const y = b.closed ? 91 : 59;
  line(277, 95, 396, y + 4, 'rgb(71 54 38 / 20%)', 14);
  line(277, 91, 396, y, copper, 12);
  line(277, 88, 396, y - 3, glow, 5);
  dot(275, 91, 7, metal(p, 83, 16));
  rect(371, y - 10, 42, 20, dark, 7);
  text(b.closed ? '闭合' : '断开', 336, 133, b.closed ? teal : muted, 16);
}
function meter(p: Pen, amps: boolean, value: null | number, hide: boolean) {
  const { rect, text, line, c, dot } = p;
  const x = amps ? 558 : 223;
  const y = amps ? 23 : 258;
  const unit = amps ? 'A' : 'V';
  const max = amps ? 1.5 : 6;
  housing(p, x - 98, amps ? 14 : 229, 196, 145);
  rect(x - 81, y, 162, 80, cream, 10, ink, 2);
  for (let i = 0; i <= 30; i++) {
    const a = (i / 30 - 0.5) * 1.82;
    const r = i % 5 === 0 ? 53 : 60;
    line(
      x + r * Math.sin(a),
      y + 74 - r * Math.cos(a),
      x + 66 * Math.sin(a),
      y + 74 - 66 * Math.cos(a),
      muted,
      1.5,
    );
  }
  text('0', x - 62, y + 43, muted, 12);
  text(String(max), x + 62, y + 43, muted, 12);
  text(unit, x - 35, y + 59, ink, 15);
  if (!hide) {
    c.save();
    c.translate(x, y + 74);
    c.rotate(
      Math.max(-1.11, Math.min(1.01, ((value ?? 0) / max - 0.5) * 1.82)),
    );
    p.path(
      [
        [-3, 1],
        [3, 1],
        [0, -63],
      ],
      red,
    );
    c.restore();
  }
  dot(x, y + 69, 5, ink);
  rect(x - 49, y + 84, 98, 26, dark, 5);
  let reading = value === null ? '—' : value.toFixed(2);
  if (hide) {
    reading = '?';
  }
  if (value !== null && Math.abs(value) > max + 1e-8 && !hide) {
    reading = '超量程';
  }
  text(
    reading + ' ' + unit,
    x,
    y + 97,
    (value ?? 0) < 0 ? amber : pale,
    17,
    95,
  );
  const signY = amps ? 120 : 248;
  text('+', amps ? 496 : 257, signY, paper, 17);
  text('−', amps ? 620 : 189, signY, paper, 17);
}
export function sliderX(r: number) {
  return 740 + ((r - 1) * 156) / 39;
}
function rheostat(p: Pen, r: number) {
  const { rect, line, text } = p;
  housing(p, 687, 22, 254, 135, true);
  text('变阻器   ' + r + ' Ω', 814, 43, ink, 17);
  rect(726, 77, 185, 31, metal(p, 77, 31, true), 7, copper, 2);
  for (let i = 732; i < 907; i += 5) {
    line(i, 80, i - 1, 105, copper, 1.3);
  }
  line(743, 108, 743, 142, copper, 6);
  line(893, 67, 893, 139, muted, 5);
  rect(718, 61, 198, 11, metal(p, 61, 11), 4, muted, 1);
  const u = sliderX(r);
  rect(u - 10, 57, 20, 32, teal, 5, ink, 1.5);
  rect(u - 18, 56, 36, 14, dark, 5);
  for (const x of [u - 6, u, u + 6]) {
    line(x, 60, x, 66, steelLight, 1.4);
  }
  text('← 滑片 →', 817, 135, muted, 14);
}
function lamp(p: Pen, x: number, label: string, power: number) {
  const { c, rect, text, line, oval, dot } = p;
  const light = Math.min(1, Math.sqrt(power / 3.6));
  housing(p, x - 97, 230, 194, 143, true);
  text(label, x, 351, ink, 16);
  oval(x + 4, 307, 50, 23, 'rgb(43 64 54 / 14%)');
  rect(x - 23, 305, 46, 25, metal(p, 305, 25), 7, edge, 1.8);
  for (let i = 0; i < 3; i++) {
    line(x - 21, 310 + i * 6, x + 21, 310 + i * 6, muted, 2);
  }
  if (light > 0) {
    c.save();
    c.globalAlpha = Math.min(1, 0.05 + light);
    const g = c.createRadialGradient(x, 283, 10, x, 283, 46 + 55 * light);
    g.addColorStop(0, 'rgb(255 254 157)');
    g.addColorStop(0.52, 'rgb(255 180 25 / 75%)');
    g.addColorStop(1, transparent);
    dot(x, 283, 101, g);
    c.restore();
  }
  const glass = c.createRadialGradient(x - 11, 267, 4, x, 279, 42);
  glass.addColorStop(0, 'rgb(255 255 255 / 94%)');
  glass.addColorStop(
    0.8,
    light
      ? 'rgb(255 190 57 / ' + (0.08 + light * 0.65) + ')'
      : 'rgb(172 199 212 / 52%)',
  );
  glass.addColorStop(1, paper);
  oval(x, 280, 38, 39, glass, light ? amber : steel, 2);
  line(x - 8, 308, x - 12, 279, muted, 2);
  line(x + 8, 308, x + 12, 279, muted, 2);
  c.save();
  c.shadowBlur = light * 26;
  c.shadowColor = 'rgb(255 101 0)';
  for (let i = 0; i < 6; i++) {
    line(
      x - 12 + i * 4,
      279 + (i % 2) * 6,
      x - 8 + i * 4,
      279 + ((i + 1) % 2) * 6,
      light
        ? 'rgb(255 ' +
            Math.round(127 + light * 128) +
            ' ' +
            Math.round(30 + 225 * light) +
            ')'
        : ink,
      2.5 + light * 3,
    );
  }
  c.restore();
  oval(x - 20, 264, 7, 10, 'rgb(255 255 255 / 75%)');
}
export function equipment(
  p: Pen,
  b: Board,
  m: Measurement,
  hide: boolean,
  glow: Pick<Measurement, 'otherPower' | 'power'> = m,
) {
  supply(p, b, m.short);
  knife(p, b);
  meter(p, true, m.ammeter, hide);
  meter(p, false, m.voltmeter, hide);
  rheostat(p, b.rheostat);
  lamp(p, 491, '甲灯  10 Ω', glow.power);
  lamp(p, 771, '乙灯  ' + b.second + ' Ω', glow.otherPower);
  const { rect, text } = p;
  rect(15, 389, 930, 39, dark, 10);
  const labels = ['干路电流', '甲灯电流', '乙灯电流', '甲灯功率'];
  for (const [i, value] of [m.total, m.first, m.second, m.power].entries()) {
    const x = 39 + i * 231;
    text(labels[i] ?? '', x, 409, steelLight, 16, 99, 'left');
    const unit = i === 3 ? ' W' : ' A';
    text(
      (hide ? '?' : value.toFixed(3)) + unit,
      x + 183,
      409,
      paper,
      18,
      108,
      'right',
    );
  }
}
