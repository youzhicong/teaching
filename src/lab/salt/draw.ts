import type { Fill, Pen } from '../mistakes/paint';
import type { Action, Reading } from './model';

import {
  amber,
  brown,
  glass,
  ink,
  muted,
  paper,
  red,
  steel,
  teal,
} from '../mistakes/paint';
import { grams, salt } from './model';

export const width = 960;
export const height = 412;
const white = 'rgb(255 255 255 / 90%)';
const shadow = 'rgb(19 64 72 / 15%)';
const cyan = 'rgb(88 194 213)';
const dark = 'rgb(15 68 72)';

function gradient(
  p: Pen,
  x: number,
  y: number,
  w: number,
  h: number,
  ...colors: string[]
) {
  const g = p.c.createLinearGradient(x, y, x + w, y + h);
  colors.forEach((v, i) => g.addColorStop(i / (colors.length - 1), v));
  return g;
}
function grains(
  p: Pen,
  x: number,
  y: number,
  r: number,
  amount: number,
  mud: boolean,
  spin = 0,
) {
  const n = Math.ceil(amount / (mud ? 2 : 6));
  for (let i = 0; i < n; i++) {
    const a = i * 2.4 + spin * ((i % 5) + 1);
    const l = Math.sqrt((i + 1) / n);
    const u = x + Math.cos(a) * r * l;
    const v =
      y +
      Math.sin(a) * l * r * 0.13 -
      (1 - l) * Math.min(23, n * 0.2) -
      Math.abs(spin) * (i % 11) * 2.6;
    if (mud) {
      p.oval(u, v, 2.5 + (i % 2), 2, i % 3 ? brown : 'rgb(95 61 41)');
    } else {
      const s = 2.8 + (i % 3);
      p.path(
        [
          [u - s, v],
          [u, v - s],
          [u + s, v],
          [u, v + s],
        ],
        'rgb(93 141 153)',
      );
      p.path(
        [
          [u - s, v - 1],
          [u, v - s - 1],
          [u + s, v - 1],
          [u, v + s - 1],
        ],
        white,
      );
      p.line(u, v + s - 1, u + s, v - 1, 'rgb(180 210 225)', 1.6);
    }
  }
}
function suspension(
  p: Pen,
  x: number,
  y: number,
  r: number,
  h: number,
  dirt: number,
  spin: number,
) {
  for (let i = 0; i < dirt * 0.55; i++) {
    p.dot(
      x + Math.sin(7 * i + spin) * r * 0.9,
      y - h * (0.06 + ((i * 17) % 29) / 32),
      1.4 + (i % 2),
      'rgb(116 68 36 / 74%)',
    );
  }
}
function beaker(
  p: Pen,
  x: number,
  y: number,
  r: number,
  h: number,
  water: number,
  solid: number,
  dirt: number,
  rod: number | undefined,
  spin: number,
) {
  const left = x - r;
  const top = y - h;
  const shell = gradient(
    p,
    left,
    y,
    2 * r,
    0,
    'rgb(78 129 145 / 30%)',
    white,
    glass,
    'rgb(204 243 248 / 20%)',
    'rgb(66 134 156 / 30%)',
  );
  p.oval(x, y + 8, r * 1.14, 15, shadow);
  p.oval(x, y, r, 13, glass, steel, 2);
  p.rect(left, top, 2 * r, h, shell, 7);
  if (water) {
    const level = 17 + (h - 36) * (water / 6000);
    const fill = gradient(
      p,
      left,
      y - level,
      0,
      level,
      'rgb(203 243 245 / 85%)',
      dirt ? 'rgb(183 158 110 / 80%)' : 'rgb(69 180 207 / 78%)',
    );
    p.rect(left + 3, y - level, r * 2 - 6, level, fill);
    p.oval(x, y, r - 3, 11, dirt ? 'rgb(169 133 90)' : 'rgb(69 180 207)');
    p.oval(
      x,
      y - level,
      r - 3,
      10,
      dirt ? 'rgb(229 219 178)' : 'rgb(182 238 241)',
      white,
      2,
    );
    if (spin) {
      p.oval(x, y - level, r * 0.66, 6, glass, white);
    }
    suspension(p, x, y, r, level, dirt, spin);
  }
  if (rod !== undefined) {
    const pos = x + rod;
    const end = x - rod * 0.62;
    p.line(pos, top - 54, end, y - 6, steel, 13);
    p.line(pos, top - 54, end, y - 6, 'rgb(168 210 215)', 9);
    p.line(pos - 2, top - 54, end - 2, y - 6, white, 3);
    p.dot(pos, top - 54, 6, white);
    p.dot(pos, top - 54, 4, teal);
  }
  grains(p, x, y - 4, r * 0.92, solid, false, spin);
  grains(p, x, y - 3, r * 0.92, dirt, true, spin);
  for (const edge of [left, x + r]) {
    p.line(edge, top, edge, y, steel, 2.6);
  }
  for (let j = 1; j <= 6; j++) {
    const ty = y - ((h - 13) * j) / 7;
    p.line(left + 4, ty, left + (j % 2 ? 17 : 26), ty, muted, 1.6);
  }
  p.rect(x + r - 20, top + 11, 7, h - 19, 'rgb(255 255 255 / 68%)', 4);
  p.oval(x, top, r + 3, 11, glass, steel, 2.6);
  p.oval(x, top - 2, r + 2, 10, glass, white, 2);
}
function funnel(p: Pen, t: Reading, drop: number) {
  const metal = gradient(p, 359, 0, 13, 0, muted, white, steel);
  p.rect(331, 281, 89, 10, steel, 5);
  p.rect(359, 62, 13, 222, metal, 6);
  p.line(367, 114, 420, 114, muted, 9);
  p.rect(351, 104, 27, 18, steel, 4, muted);
  p.dot(364, 113, 6, white);
  const shape: [number, number][] = [
    [377, 70],
    [575, 70],
    [484, 156],
    [484, 200],
    [467, 205],
    [467, 156],
  ];
  p.path(
    shape,
    gradient(p, 391, 0, 195, 0, glass, white, 'rgb(147 200 215 / 62%)'),
  );
  p.path(
    [
      [388, 78],
      [564, 78],
      [476, 148],
    ],
    gradient(p, 403, 0, 156, 0, 'rgb(214 218 210)', paper, 'rgb(207 216 212)'),
  );
  p.oval(476, 78, 89, 12, paper, 'rgb(195 195 180)');
  if (t.trapped) {
    grains(p, 476, 85, 51, t.lost * 0.65, false);
    grains(p, 476, 85, 51, t.trapped, true);
  }
  if (t.torn) {
    p.path(
      [
        [514, 88],
        [500, 119],
        [491, 98],
        [485, 108],
        [476, 85],
      ],
      brown,
    );
    p.line(502, 101, 549, 130, red, 2);
    p.text('破口', 569, 137, red, 18);
  }
  p.oval(476, 70, 100, 15, glass, steel);
  for (let i = 1; i < shape.length; i++) {
    const a = shape[i - 1];
    const b = shape[i];
    if (a && b) {
      p.line(a[0], a[1], b[0], b[1], steel, 2.4);
    }
  }
  p.line(421, 114, 530, 114, muted, 6);
  p.line(421, 112, 530, 112, steel, 2);
  if (drop) {
    p.line(475, 156, 475, 200, cyan, 7);
    p.oval(476, 204 + ((drop * 4) % 1) * 45, 4, 7, t.torn ? brown : cyan);
  }
}
function porcelain(p: Pen, y: number, r: number, fill: Fill) {
  p.c.beginPath();
  p.c.moveTo(792 - r, y);
  p.c.bezierCurveTo(794 - r, y + 72, 790 + r, y + 72, 792 + r, y);
  p.c.fillStyle = fill;
  p.c.fill();
  p.c.strokeStyle = steel;
  p.c.lineWidth = 2;
  p.c.stroke();
}
function dish(p: Pen, t: Reading, steam: number) {
  const active = t.stage === 'dish';
  const metal = gradient(
    p,
    666,
    0,
    252,
    0,
    steel,
    white,
    'rgb(184 200 202)',
    white,
    steel,
  );
  p.oval(792, 287, 130, 14, shadow);
  p.rect(668, 226, 248, 62, gradient(p, 0, 226, 0, 62, muted, dark), 14);
  p.rect(675, 218, 234, 18, metal, 8, steel);
  p.rect(688, 242, 156, 34, 'rgb(204 241 211)', 6);
  p.text(active ? grams(t.wet) : '0.00 g', 766, 260, ink, 24);
  p.dot(877, 260, 11, teal);
  p.dot(877, 260, 6, white);
  p.rect(742, 203, 100, 16, metal, 6, steel);
  porcelain(p, 156, 116, metal);
  p.oval(792, 156, 116, 29, white, steel);
  p.oval(
    792,
    156,
    106,
    24,
    gradient(p, 0, 132, 0, 42, 'rgb(162 187 191)', white),
  );
  if (active) {
    if (t.water) {
      const r = 58 + (43 * t.water) / 6000;
      p.oval(
        792,
        161,
        r,
        r * 0.18,
        t.dirt ? 'rgb(200 173 125)' : 'rgb(111 209 224)',
        white,
      );
      suspension(p, 792, 167, r * 0.86, 14, t.dirt, 0);
    }
    grains(p, 792, 165, 78, t.solid, false);
    grains(p, 792, 164, 79, t.dirt, true);
    if (steam) {
      for (let i = -2; i <= 2; i++) {
        const z = (steam + Math.abs(i) * 0.31) % 1;
        p.oval(
          792 + i * 23 + Math.sin(z * 9) * 6,
          143 - 70 * z,
          10 + z * 8,
          7 + z * 12,
          'rgba(255,255,255,' + (1 - z) + ')',
        );
      }
    }
  }
  p.text('去皮称量', 792, 310, muted, 17);
}

export function drawLab(
  p: Pen,
  t: Reading,
  rod: number,
  action: Action | undefined,
  progress: number,
  show: boolean,
) {
  const filtered = t.stage === 'filter';
  const mixing = t.stage === 'mix';
  const phase = progress >= 1 ? 0 : progress;
  const moving = action?.kind === 'stir' ? Math.sin(phase * Math.PI) : 0;
  for (const [i, label] of ['加水溶解', '过滤除杂', '蒸发称量'].entries()) {
    const x = 161 + 315 * i;
    const active = ['mix', 'filter', 'dish'][i] === t.stage;
    p.rect(x - 85, 3, 170, 38, active ? dark : white, 19);
    p.text('0' + (i + 1) + '   ' + label, x, 23, active ? white : muted, 20);
    if (i < 2) {
      p.arrow(
        x + 106,
        22,
        x + 203,
        22,
        (i === 0 && !mixing) || (i === 1 && t.stage === 'dish') ? teal : steel,
        2,
      );
    }
  }
  beaker(
    p,
    161,
    280,
    84,
    156,
    mixing ? t.water : 0,
    mixing ? t.solid : 0,
    mixing ? t.dirt : 0,
    mixing ? rod + moving * 38 * Math.sin(phase * 10) : undefined,
    moving,
  );
  if (phase && action?.kind === 'add') {
    p.line(121, 67, 121, 260 - (120 * t.water) / 6000, cyan, 7);
    p.line(123, 68, 123, 255 - (120 * t.water) / 6000, white, 2);
  }
  const drops =
    action && ['filter', 'rinse', 'tear'].includes(action.kind) ? phase : 0;
  funnel(p, t, drops);
  beaker(
    p,
    533,
    282,
    67,
    97,
    filtered ? t.water : 0,
    filtered ? t.solid : 0,
    filtered ? t.dirt : 0,
    undefined,
    0,
  );
  dish(p, t, action?.kind === 'evaporate' ? phase : 0);
  let label = '接收杯';
  if (t.stage === 'dish' && !t.trapped) {
    label = '已跳过过滤';
  }
  if (t.trapped) {
    label = t.torn ? '有泥沙漏过' : '滤渣留在纸上';
  }
  p.text(
    mixing ? '白色为盐 · 棕色为泥沙' : '混合物已转移',
    161,
    311,
    muted,
    17,
  );
  p.text(label, 523, 311, t.torn ? red : muted, 17);
  p.rect(18, 335, 924, 68, dark, 16);
  if (show) {
    const cells: [string, string][] = [
      ['水', grams(t.water)],
      ['已溶食盐', grams(t.dissolved)],
      ['固态食盐', grams(t.solid)],
      ['样品泥沙', grams(t.dirt)],
      ['截留泥沙', grams(t.trapped)],
      ['滤渣中的盐', grams(t.lost)],
      ['已蒸发水', grams(t.vapor)],
    ];
    cells.forEach(([title, value], i) => {
      const x = 84 + 132 * i;
      p.text(title, x, 354, white, 16);
      p.text(value, x, 382, i === 3 && t.dirt ? amber : white, 21);
    });
  } else {
    let guide = '点蒸发皿转移滤液，或在下方继续处理滤渣';
    if (mixing) {
      guide = t.water
        ? '左右拖动玻璃棒搅拌，点漏斗过滤，点蒸发皿可跳过过滤'
        : '先在下方输入水量，再点「加水」';
      if (t.dissolved === Math.min(t.capacity, salt) && t.water) {
        guide = '已达到溶解平衡 · 点漏斗过滤，或直接点蒸发皿';
      }
    } else if (t.stage === 'dish') {
      guide = t.done
        ? '根据操作过程，在下方填入干样中食盐的质量'
        : '点蒸发皿减少水量 · 观察晶体和称量值的变化';
    }
    p.text(guide, 480, 369, white, 22, 885);
  }
}
