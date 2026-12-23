import type { Pen } from '../mistakes/paint';
import type { Calorimeter, Key, Observation } from './model';

import { fixed } from '../flask/model';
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
import { room } from '../thermometer/model';
import {
  end,
  engaged,
  finish,
  liquids,
  samples,
  stamp,
  supplied,
  trace,
} from './model';

export const width = 1060;
export const height = 490;
const orange = 'rgb(194 83 11)';
const mint = 'rgb(221 243 236)';
const grid = 'rgb(202 222 220)';
const left = 508;
const right = 1018;
const top = 91;
const bottom = 317;
const step = (right - left) / end;
const xAt = (i: number) => left + step * i;
const probeX = 345;
const lidY = 178;
export function target(s: Calorimeter, x: number, y: number): Key | undefined {
  if (x > left - 18 && x < right + 18 && y > 416 && y < 482) {
    return 'tick';
  }
  if (
    s.seen &&
    x >= left - 8 &&
    x <= xAt(s.seen) + step / 2 &&
    y >= top - 12 &&
    y <= bottom + 12
  ) {
    return 'mark';
  }
  if (s.tick >= end) {
    return;
  }
  if (Math.abs(x - probeX) < 26 && y > 49 && y < 310) {
    return 'probe';
  }
  if (x >= 232 && x <= 397 && Math.abs(y - lidY) < 25) {
    return 'lid';
  }
}
export function snap(s: Calorimeter, key: Key, x: number, y: number) {
  if (key === 'probe') {
    return Number(y < 128);
  }
  if (key === 'lid') {
    return Number(!engaged(s, 'lid'));
  }
  const n = Math.round((x - left) / step);
  if (key === 'mark') {
    return Math.min(s.seen, Math.max(1, n));
  }
  return Math.min(end, Math.max(0, n));
}
function title(s: Calorimeter, b: boolean) {
  if (!s.task) {
    return b ? (samples[s.sample] ?? '样品') : '空白杯';
  }
  if (s.task === 1) {
    return b ? '量热杯' : '理想参照';
  }
  return b ? (liquids[s.liquid] ?? '水') : '水';
}
function cup(
  p: Pen,
  s: Calorimeter,
  b: boolean,
  m: Observation,
  n: number,
  masked: boolean,
) {
  const x = b ? 315 : 109;
  const color = b ? orange : blue;
  const open = b && m.open;
  const lifted = b && m.lifted;
  const value = b ? m.sensor : m.reference;
  const trueTemp = b ? m.liquid : m.reference;
  const mass = !b && s.task === 2 ? 100 : s.mass;
  const water = 302 - 0.36 * mass;
  p.text((b ? '乙 · ' : '甲 · ') + title(s, b), x, 32, color, 23, 181);
  p.rect(x - 86, 57, 172, 39, b ? 'rgb(253 235 211)' : mint, 9);
  p.text(masked ? '待观察' : fixed(value) + ' ℃', x, 77, color, 26, 159);
  p.oval(x, 355, 89, 10, 'rgb(10 58 59 / 12%)');
  p.rect(x - 83, 338, 166, 16, ink, 7);
  p.rect(x - 72, lidY, 144, 161, glass, 15, steel, 3);
  p.rect(x - 64, lidY + 5, 128, 144, 'rgb(238 246 246)', 9, grid, 2);
  const heat = p.c.createLinearGradient(x - 64, 0, x + 64, 0);
  const intensity = Math.min(1, Math.abs(trueTemp - room) / 7);
  const neutral = 'rgb(102 197 198)';
  const hot = trueTemp > room ? 'rgb(245 157 59)' : 'rgb(65 133 226)';
  heat.addColorStop(0, neutral);
  heat.addColorStop(0.42, 'rgb(211 247 239)');
  heat.addColorStop(1, neutral);
  p.rect(x - 61, water, 122, 325 - water, heat, 6);
  p.c.save();
  p.c.globalAlpha = intensity * 0.79;
  p.rect(x - 61, water, 122, 325 - water, hot, 6);
  p.c.restore();
  p.oval(x, water, 61, 6, intensity > 0.25 ? hot : neutral);
  for (let i = 0; i < 8; i++) {
    const y = water + 12 + ((i * 0.14 + n * 0.07) % 1) * (300 - water);
    const px = x - 35 + Math.sin(i * 3.47 + n * 0.31) * 14;
    p.dot(px, y, 1.5, glass);
  }
  for (let i = 0; i < 6; i++) {
    const y = 309 - i * 18;
    p.line(x - 62, y, x - (i % 2 ? 53 : 46), y, steel, 2);
  }
  p.rect(x - 57, 195, 6, 115, 'rgb(255 255 255 / 57%)', 3);
  // 量热杯盖留有独立的探头插孔，开盖时探头仍能留在液体中。
  const lid = (u: number, y: number) => {
    p.rect(u - 77, y - 9, 154, 19, ink, 6);
    p.rect(u - 74, y - 8, 148, 5, steel, 3);
    p.rect(u - 27, y - 16, 39, 10, muted, 5);
  };
  if (open) {
    p.c.save();
    p.c.translate(x - 54, lidY - 8);
    p.c.rotate(-0.62);
    p.c.scale(0.62, 0.84);
    lid(65, -8);
    p.c.restore();
    p.c.setLineDash([6, 5]);
    p.line(x - 75, lidY, x + 75, lidY, red, 2);
    p.c.setLineDash([]);
  } else {
    lid(x, lidY);
  }
  if (b) {
    p.rect(x - 68, lidY - 13, 73, 26, open ? red : teal, 6);
    p.text(open ? '开盖' : '加盖', x - 32, lidY, paper, 17, 66);
  }
  const shaft = x + 30;
  const tip = lifted ? 142 : 304;
  const head = lifted ? 103 : 117;
  p.rect(shaft - 6, head, 12, tip - head + 5, paper, 4, muted);
  p.rect(shaft - 2.5, head + 7, 5, tip - head - 5, steel, 2);
  p.dot(shaft, tip, 7, ink);
  p.rect(shaft - 17, head - 6, 34, 32, lifted ? red : color, 7);
  p.text(b ? '↕' : '甲', shaft, head + 10, paper, 18, 28);
  if (lifted) {
    p.text('离液', x - 15, 122, red, 18, 70);
  }
  if (open && Math.abs(trueTemp - room) > 0.01) {
    for (let j = 0; j < 3; j++) {
      const rightward = 26 * j + x - 44;
      const y = 232 - ((n * 0.08 + j / 3) % 1) * 30;
      if (trueTemp > room) {
        p.arrow(rightward, y, rightward, y - 17, orange, 2.3);
      } else {
        p.arrow(rightward, y - 17, rightward, y, blue, 2.3);
      }
    }
  }
  if (s.task === 2) {
    p.line(x + 6, 157, x + 6, 303, muted, 3);
    const wire = n > 0 && n < finish ? red : muted;
    for (let i = 0; i < 4; i++) {
      p.oval(x, 289 + 6 * i, 15, 3, 'transparent', wire, 2.4);
    }
  } else if ((b || s.task) && n < finish && n > 0) {
    for (let i = 0; i < 11; i++) {
      const dx = 38 * Math.sin(i * 4.53 + n * 0.63);
      const dy =
        water +
        7 +
        (310 - water) * (0.5 + 0.43 * Math.cos(i * 1.71 + n * 0.57));
      p.ball(x + dx, dy, 3 * (1 - n / finish) + 0.5, paper);
    }
  }
  p.text(mass + ' g', x, 345, paper, 16, 127);
}
function energyBar(p: Pen, s: Calorimeter, m: Observation) {
  const total = supplied(s);
  const out = Math.round(m.input);
  p.text(
    stamp(s) + ' · 乙已放热 ' + out + ' / ' + total + ' J',
    213,
    383,
    ink,
    19,
    390,
  );
  p.rect(32, 417, 362, 13, muted, 3);
  const parts = [
    ['液体', m.stored, sky],
    ['杯体', m.cup, amber],
    ['散失', m.loss, 'rgb(255 152 129)'],
  ] as const;
  let x = 32;
  for (const [i, [label, q, color]] of parts.entries()) {
    const size = (362 * q) / total;
    if (size > 0) {
      p.rect(x, 417, size, 13, color);
    }
    x += size;
    p.text(
      label + ' ' + Math.round(q) + ' J',
      88 + 125 * i,
      450,
      color,
      17,
      117,
    );
  }
}
function setup(
  p: Pen,
  s: Calorimeter,
  m: Observation,
  n: number,
  masked: boolean,
  history: boolean,
  reveal: boolean,
) {
  p.rect(4, 5, 417, 480, paper, 17);
  cup(p, s, false, m, n, masked);
  cup(p, s, true, m, n, masked);
  p.rect(20, 406, 386, 63, ink, 10);
  if (reveal && s.task === 1) {
    energyBar(p, s, m);
    return;
  }
  let cue = '点乙杯盖开合 · 上下拖动探头';
  if (history || s.tick === end) {
    cue = m.open ? '乙杯开盖' : '乙杯加盖';
  }
  if (masked) {
    cue = '先比较两杯的装置';
  }
  p.text(cue, 213, 383, ink, 19, 390);
  let note = '甲为空白对照 · 两杯初温 20 ℃';
  if (s.task === 1) {
    note = '乙杯体热容 ' + s.capacity + ' J/℃ · 甲理想隔热';
  }
  if (s.task === 2) {
    note = '两杯各供热 ' + s.amount + ' J · 甲为 100 g 水';
  }
  p.text(note, 213, 425, paper, 18, 359);
  let status = s.tick < finish ? '进行中' : '已结束';
  if (s.tick === 0) {
    status = '待开始';
  }
  const task = ['溶解', '放热', '供热'][s.task];
  p.text(
    masked ? '预测温度变化方向' : task + status + ' · ' + stamp(s),
    213,
    452,
    amber,
    20,
    352,
  );
}

function chart(
  p: Pen,
  s: Calorimeter,
  values: Observation[],
  detail: boolean,
  reveal: boolean,
  history: boolean,
) {
  p.rect(435, 5, 621, 480, paper, 17);
  const low = s.task ? 18 : 14;
  const high = s.task ? 36 : 26;
  const yAt = (v: number) =>
    bottom - ((bottom - top) * (v - low)) / (high - low);
  p.text('温度 / ℃', 461, 34, ink, 21, 123, 'left');
  if (detail) {
    p.text('━ 甲', 621, 34, blue, 19, 75);
  }
  p.text('━ 乙表显', 730, 34, orange, 19, 113);
  if (reveal) {
    p.text('┄ 乙液温', 861, 34, teal, 19, 112);
  }
  p.text(stamp(s), 1028, 34, ink, 25, 99, 'right');
  p.rect(left, top, xAt(finish) - left, bottom - top, 'rgb(255 187 67 / 14%)');
  for (let i = 0; i <= 6; i++) {
    const value = low + ((high - low) * i) / 6;
    const y = yAt(value);
    p.text(String(value), left - 13, y, muted, 18, 48, 'right');
    p.line(left, y, right, y, grid, 1.5);
    const x = xAt(i * 10);
    p.line(x, top, x, bottom, grid, 1.5);
    p.text(stamp(s, i * 10), x, bottom + 20, muted, 17, 67);
  }
  p.line(left, top, left, bottom, muted, 2);
  p.line(left, bottom, right, bottom, muted, 2);
  p.line(xAt(finish), top, xAt(finish), bottom, amber, 2);
  p.text('20 s 结束', xAt(finish), 70, ink, 16, 105);
  for (const [i, v] of values.entries()) {
    if (i >= s.seen) {
      break;
    }
    if (v.open) {
      p.rect(xAt(i), top - 8, step, 6, red);
    }
    if (v.lifted) {
      p.rect(xAt(i), bottom - 7, step, 6, orange);
    }
  }
  const path = (
    key: 'liquid' | 'reference' | 'sensor',
    color: string,
    thickness: number,
    dashes: number[],
  ) => {
    p.c.save();
    p.c.setLineDash(dashes);
    p.c.lineWidth = thickness;
    p.c.strokeStyle = color;
    p.c.lineJoin = 'round';
    p.c.beginPath();
    for (const [i, v] of values.entries()) {
      if (key === 'sensor' && v.before !== v.sensor) {
        p.c.lineTo(xAt(i), yAt(v.before));
      }
      p.c.lineTo(xAt(i), yAt(v[key]));
    }
    p.c.stroke();
    p.c.restore();
    const now = values[s.tick];
    if (now) {
      p.dot(xAt(s.tick), yAt(now[key]), thickness + 1, color);
    }
  };
  if (detail) {
    path('reference', blue, 6, []);
  }
  path('sensor', orange, 4, []);
  if (reveal) {
    path('liquid', teal, 2.5, [5, 7]);
  }
  const mark = s.mark === undefined ? undefined : values[s.mark];
  if (mark && s.mark !== undefined) {
    const x = xAt(s.mark);
    p.c.setLineDash([5, 6]);
    p.line(x, top, x, bottom, ink, 2.3);
    p.c.setLineDash([]);
    p.oval(x, yAt(mark.sensor), 8, 8, paper, orange, 4);
    if (detail) {
      p.oval(x, yAt(mark.reference), 10, 10, 'transparent', blue, 2);
    }
  }
  p.rect(451, 357, 587, 52, mint, 10);
  let tip = '观察后点曲线，选择要记录的温度';
  if (history) {
    tip = '观察两杯的温度随时间怎样变化';
  }
  if (mark && s.mark !== undefined) {
    tip =
      '标记 ' +
      stamp(s, s.mark) +
      '   甲 ' +
      fixed(mark.reference) +
      ' ℃   乙 ' +
      fixed(mark.sensor) +
      ' ℃';
    if (mark.lifted) {
      tip += '  · 离液';
    }
  }
  p.text(tip, 744, 383, ink, 21, 560);
  p.line(left, 440, right, 440, steel, 5);
  p.line(left, 440, xAt(s.seen), 440, teal, 5);
  p.oval(xAt(s.tick), 440, 10, 10, amber, ink, 2);
  p.text(history ? '回放' : '拖动', 474, 439, ink, 16, 44);
  p.text('红色上条表示开盖 · 橙色下条表示探头离液', 756, 468, muted, 16, 559);
}
export function draw(
  p: Pen,
  state: Calorimeter,
  phase: number,
  show: 'history' | 'question' | boolean,
  detail: boolean,
) {
  const masked = show === 'question';
  const history = show === 'history';
  const s = masked
    ? {
        ...state,
        tick: 0,
        seen: 0,
        mark: undefined,
        events: state.events.filter((e) => e.tick === 0),
      }
    : state;
  const values = trace(s);
  const point = values[s.tick];
  if (!point) {
    return;
  }
  const reveal = show === true || history;
  setup(p, s, point, s.tick + (masked ? 0 : phase), masked, history, reveal);
  if (masked) {
    p.rect(435, 5, 621, 480, paper, 17);
    p.text('先猜一猜', 743, 152, teal, 32);
    p.text(
      [
        '能否凭温度变化判断溶解热？',
        '同样放热，读数能差多少？',
        '哪一杯的温升更大？',
      ][s.task] ?? '',
      743,
      237,
      ink,
      26,
      551,
    );
    p.text('揭晓后再比较两组温度曲线', 743, 328, muted, 20);
    return;
  }
  chart(p, s, values, detail, reveal, history);
}
