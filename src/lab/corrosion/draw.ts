import type { Pen } from '../mistakes/paint';
import type { Corrosion } from './model';

import {
  amber,
  blue,
  glass,
  ink,
  muted,
  paper,
  red,
  sky,
  steel,
  teal,
} from '../mistakes/paint';
import {
  conditions,
  exposure,
  grams,
  mass,
  samples,
  scopes,
  tubes,
  used,
  volume,
} from './model';
export const width = 1000;
export const height = 460;
export const xs = [126, 344, 562];
const aqua = 'rgb(216 243 244)';
const shadow = 'rgb(5 28 43 / 16%)';
const rust = 'rgb(169 59 23)';
const light = 'rgb(255 255 255 / 70%)';
const cyan = 'rgb(131 230 241)';
export function mark(v: number) {
  return 214 + (v - 55) * 9;
}
export function cursor(x: number) {
  return Math.max(55, Math.min(130, Math.round((x - 214) / 9) + 55));
}
function metal(p: Pen, x: number, w: number) {
  const g = p.c.createLinearGradient(x, 0, x + w, 0);
  g.addColorStop(0, muted);
  g.addColorStop(0.3, 'white');
  g.addColorStop(0.59, steel);
  g.addColorStop(1, ink);
  return g;
}
function tube(
  p: Pen,
  s: Corrosion,
  i: number,
  x: number,
  phase: number,
  masked: boolean,
) {
  const flag = s.rack[i] ?? 0;
  const wet = !!(flag & 2);
  const oxygen = !!(flag & 1);
  const current = i === s.selected && !masked;
  const dose = exposure(s, i) + (flag === 3 ? phase : 0);
  if (current) {
    p.rect(x - 97, 7, 194, 443, 'rgb(254 211 120 / 9%)', 24, amber, 3);
  }
  p.text(tubes[i] + '管', x, 37, current ? amber : paper, 27);
  p.oval(x, 379, 80, 10, shadow);
  p.c.beginPath();
  p.c.roundRect(x - 60, 80, 120, 291, [0, 0, 60, 60]);
  p.c.fillStyle = glass;
  p.c.fill();
  p.c.strokeStyle = aqua;
  p.c.lineWidth = 3;
  p.c.stroke();
  p.oval(x, 80, 69, 14, glass, aqua, 3);
  if (!oxygen) {
    p.rect(x - 64, 57, 128, 31, muted, 7, steel);
    p.line(x - 53, 68, x + 53, 68, steel, 5);
  } else {
    p.text('O₂', x, 116, cyan, 24);
  }
  if (wet) {
    const w = p.c.createLinearGradient(0, 220, 0, 364);
    w.addColorStop(0, 'rgb(83 198 250 / 42%)');
    w.addColorStop(1, blue);
    p.c.beginPath();
    p.c.roundRect(x - 56, 212, 112, 155, [0, 0, 56, 56]);
    p.c.fillStyle = w;
    p.c.fill();
    p.oval(x, 212, 56, 10, sky, aqua);
  }
  p.c.save();
  p.c.translate(x, 236);
  p.c.rotate(0.2);
  p.rect(-15, -87, 30, 175, metal(p, -15, 30), 2, muted);
  p.path(
    [
      [-15, 87],
      [0, 120],
      [15, 87],
    ],
    metal(p, -15, 30),
  );
  p.rect(-32, -99, 64, 16, metal(p, -32, 64), 4, muted);
  p.oval(0, -99, 31, 5, steel, light);
  for (let k = 0; k < Math.ceil(dose * 12); k++) {
    const r = Math.min(1, dose * 12 - k) * (5 + ((k * 7) % 9) * 0.58);
    const px = 10 * Math.sin(32 * k);
    const py = ((k * 61 + 95) % 163) - 80;
    for (let j = 0; j < 17; j++) {
      const a = k * 3.31 + j * 2.4;
      const dr = r * Math.sqrt(j / 17);
      p.dot(
        px + dr * Math.sin(a),
        py + dr * 1.28 * Math.cos(a),
        r * (0.13 + (j % 5) * 0.07),
        [rust, red, 'rgb(119 54 18)', 'rgb(218 116 49)'][j % 4] ?? rust,
      );
    }
  }
  p.c.restore();
  p.line(x - 46, 112, x - 46, 299, light, 6);
  if (wet) {
    p.line(x - 38, 219, x - 31, 220, aqua, 2);
  }
  p.text(conditions[flag] ?? '', x, 417, current ? amber : paper, 26);
}
function history(p: Pen, s: Corrosion, phase: number, review: boolean) {
  p.rect(695, 14, 293, 431, paper, 24);
  p.text('环境记录', 842, 54, ink, 27);
  for (const [i, label] of tubes.entries()) {
    const y = 130 + i * 84;
    p.text(label, 720, y, ink, 22);
    for (let j = 0; j < 7; j++) {
      const flag = s.past[j]?.[i];
      const x = 745 + j * 34;
      p.rect(x, y - 24, 29, 48, aqua, 6);
      if (flag !== undefined) {
        p.rect(x, y - 24, 29, 48, flag === 3 ? teal : muted, 6);
        p.text(['–', '氧', '水', '双'][flag] ?? '', x + 14, y, 'white', 20);
      } else if (j === s.day) {
        p.rect(x, y - 24, 29, 48, shadow, 6, amber, 3);
        p.rect(x, y + 23 - 46 * phase, 29, 46 * phase, amber, 5);
      }
      if (!i) {
        p.text(String(j + 1), x + 14, 88, muted, 18);
      }
    }
  }
  p.text('双 = 有水有氧   – = 都无', 842, 362, muted, 19);
  p.text(
    review ? '第 ' + s.day + ' 天' : '点试管，再切换水或氧气',
    842,
    406,
    teal,
    21,
  );
}
function wool(p: Pen, x: number, y: number, r: number, amount: number) {
  p.c.save();
  p.c.translate(x, y);
  p.c.scale(r / 45, r / 45);
  p.oval(0, 0, 40, 41, steel);
  for (let i = 0; i < 70; i++) {
    p.c.rotate(2.4);
    const color = i < amount * 70 ? rust : ink;
    p.oval(
      i % 13,
      0,
      6 + (i % 23),
      38 + 6 * Math.sin(i),
      'transparent',
      color,
      2.5,
    );
    p.oval(
      i % 13,
      0,
      7 + (i % 23),
      36 + 6 * Math.sin(i),
      'transparent',
      light,
      0.8,
    );
  }
  p.c.restore();
}
function gas(p: Pen, s: Corrosion, phase: number, review: boolean) {
  const day = s.day + phase;
  const end = mark(volume(s, day));
  p.text('恒压密闭  ·  初温 20 ℃', 22, 35, cyan, 26, 384, 'left');
  p.text(
    samples[s.sample] + '   /   初体积 ' + s.initial + ' mL',
    977,
    35,
    paper,
    25,
    519,
    'right',
  );
  p.rect(19, 83, 960, 231, paper, 24);
  p.rect(48, 155, 872, 114, aqua, 8, muted, 4);
  p.rect(54, 161, end - 54, 102, 'rgb(85 177 217 / 26%)', 3);
  p.rect(end, 156, 27, 112, ink, 4);
  p.rect(end + 7, 161, 7, 102, steel, 2);
  p.rect(913, 161, 26, 102, paper);
  for (const y of [183, 212, 241]) {
    p.arrow(957, y, 925, y, teal, 3);
  }
  p.line(55, 173, end - 8, 173, light, 7);
  if (s.sample !== 2) {
    p.oval(112, 237, 45, 14, sky);
  }
  wool(
    p,
    112,
    210,
    s.sample === 1 ? 23 : 42,
    used(s, day) / (s.sample === 1 ? 9 : s.initial * 0.21),
  );
  p.text('反应包', 112, 128, ink, 23);
  p.text('mL', 942, 123, muted, 22);
  for (let v = 55; v <= 130; v++) {
    const x = mark(v);
    const big = v % 5 === 0;
    p.line(x, 155, x, big ? 128 : 143, muted, big ? 3 : 1.5);
    if (big) {
      p.text(String(v), x, 111, ink, 19);
    }
  }
  const base = mark(s.initial);
  if (review || Math.abs(s.cursor - s.initial) > 4) {
    p.line(base, 251, base, 284, red, 3);
    p.text('初', base, 297, red, 19);
  }
  if (!review) {
    const x = mark(s.cursor);
    p.line(x, 130, x, 270, blue, 3);
    p.path(
      [
        [x - 11, 274],
        [x, 256],
        [x + 11, 274],
      ],
      blue,
    );
    p.rect(x - 23, 272, 46, 32, blue, 8);
    p.text(String(s.cursor), x, 288, 'white', 20);
  }
  p.text('读数温度  ' + s.temp + ' ℃', 36, 364, amber, 27, 350, 'left');
  p.text(
    review ? '第 ' + s.day + ' 天' : '拖动蓝线，对准活塞左缘',
    36,
    415,
    paper,
    24,
    381,
    'left',
  );
  p.text('体积走势', 491, 374, cyan, 22);
  p.text('同一温度', 491, 404, cyan, 19);
  const ordinate = (t: number) => 351 + (volume(s, 0) - volume(s, t)) * 2.8;
  for (let i = 0; i <= 7; i++) {
    const x = 590 + i * 53;
    p.text(i + ' 天', x, 442, paper, 17);
    p.line(x, 344, x, 420, glass, 2);
    if (i > day) {
      continue;
    }
    const next = Math.min(i + 1, day);
    p.line(x, ordinate(i), x + 53 * (next - i), ordinate(next), amber, 4);
    p.dot(x, ordinate(i), 6, amber);
  }
}
function scale(
  p: Pen,
  s: Corrosion,
  after: boolean,
  phase: number,
  masked: boolean,
) {
  const x = after ? 749 : 251;
  const scope = after ? s.after : s.before;
  const day = after ? s.day + phase : 0;
  p.text(
    (after ? '反应后' : '反应前') + '   /   ' + scopes[scope],
    x,
    42,
    paper,
    28,
  );
  p.rect(x - 182, 104, 364, 145, glass, 23, cyan, 3);
  p.rect(x - 156, 124, 308, 102, scope === 2 ? aqua : glass, 9);
  p.rect(x + 134 - used(s, day) * 3, 114, 18, 125, steel, 2);
  p.rect(x + 152 - used(s, day) * 3, 165, 60 + used(s, day) * 3, 21, steel, 4);
  wool(p, x - 87, 176, 44, used(s, day) / 21);
  p.text('气体', x + 12, 175, scope === 2 ? ink : paper, 25);
  if (scope !== 2) {
    const w = scope ? 116 : 438;
    const u = scope ? x - 87 : x;
    p.rect(
      u - w / 2,
      scope ? 117 : 86,
      w,
      scope ? 116 : 179,
      'transparent',
      9,
      amber,
      4,
    );
  } else {
    p.rect(
      x - 29,
      120,
      162 - used(s, day) * 3,
      110,
      'transparent',
      9,
      amber,
      4,
    );
  }
  p.rect(x - 199, 279, 398, 17, steel, 6);
  p.rect(x - 179, 296, 358, 92, paper, 12);
  p.rect(x - 154, 306, 307, 68, ink, 8);
  p.text(
    after && masked ? '? g' : grams(mass(s, scope, day)),
    x,
    339,
    cyan,
    40,
  );
  p.text('黄框为称量范围', x, 426, amber, 22);
}
export function draw(
  p: Pen,
  state: Corrosion,
  phase: number,
  masked: boolean,
  review: boolean,
) {
  const s = masked
    ? {
        ...state,
        day: 0,
        past: [],
        rack: state.past[0] ?? state.rack,
        temp: 20,
      }
    : state;
  if (!s.task) {
    xs.forEach((x, i) => tube(p, s, i, x, phase, review));
    history(p, s, phase, review);
  } else if (s.task === 1) {
    gas(p, s, phase, review);
  } else {
    scale(p, s, false, phase, masked);
    scale(p, s, true, phase, masked);
  }
}
