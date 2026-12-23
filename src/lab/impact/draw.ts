import type { Pen } from '../mistakes/paint';
import type { Impact } from './model';

import { fixed } from '../flask/model';
import { glass, ink, paper, steel } from '../mistakes/paint';
import {
  end,
  frame,
  halfBody,
  impact,
  magnitude,
  pads,
  peak,
  release,
  seconds,
  signed,
  stage,
  touch,
} from './model';
import { level, probe } from './record';
export const width = 1060;
export const height = 490;
const cyan = 'rgb(91 222 246)';
const amber = 'rgb(255 194 86)';
const mint = 'rgb(129 240 203)';
const edge = 'rgb(201 244 247 / 43%)';
const light = 'rgb(176 216 218)';
const dark = 'rgb(7 37 46 / 81%)';
const gray = 'rgb(32 67 79)';
const belt = 230;
const left = 72;
const right = 690;
export type Mode = 'history' | 'question' | boolean;
export type Range = { force: number; max: number; min: number; speed: number };
// 两组对照使用同一把尺，视窗不随小车移动而缩放。
export function range(...states: Impact[]): Range {
  let min = -1.72;
  let max = 1.72;
  let force = 1;
  let speed = 1;
  for (const s of states) {
    for (let i = 0; i <= end; i++) {
      const { xa, xb, va, vb, fb, reading } = frame(s, i);
      force = Math.max(force, fb, Math.abs(reading));
      speed = Math.max(speed, Math.abs(va), Math.abs(vb));
      min = Math.min(min, xa - 0.43);
      max = Math.max(max, xb + 0.43);
    }
  }
  return { min, max, force, speed };
}
const timeX = (n: number) => left + ((right - left) * n) / end;
export function snap(x: number) {
  return Math.min(
    end,
    Math.max(0, Math.round((end * (x - left)) / (right - left))),
  );
}
function scale(view: Range) {
  const unit = 1000 / (view.max - view.min);
  return { unit, toX: (x: number) => 30 + (x - view.min) * unit };
}
export function target(s: Impact, view: Range, x: number, y: number) {
  if (y >= 289 && x >= left - 25 && x <= right + 23) {
    return 'tick';
  }
  const { unit, toX } = scale(view);
  const m = frame(s);
  const top = belt + s.tilt * 0.1 * (x - width / 2);
  if (y < top - 120 || y > top + 5) {
    return;
  }
  if (Math.abs(x - toX(m.xa)) <= halfBody * unit) {
    return 'a';
  }
  if (Math.abs(x - toX(m.xb)) <= halfBody * unit) {
    return 'b';
  }
}
function wheel(p: Pen, x: number, r: number, travel: number) {
  const { c, dot, line, oval } = p;
  c.save();
  c.translate(x, -r);
  c.rotate(travel / r);
  oval(0, 0, r, r, dark, steel, 2);
  dot(0, 0, r * 0.72, steel);
  dot(0, 0, r * 0.51, gray);
  for (let i = 0; i < 4; i++) {
    c.rotate(Math.PI / 2);
    line(0, 0, r * 0.62, 0, paper, 2);
  }
  dot(0, 0, r * 0.24, paper);
  c.restore();
}
function cart(
  p: Pen,
  s: Impact,
  n: number,
  view: Range,
  a: boolean,
  show: Mode,
) {
  const { c, rect, line, text, oval, arrow } = p;
  const m = frame(s, n);
  const { unit, toX } = scale(view);
  const pos = a ? m.xa : m.xb;
  const mass = a ? s.a : s.b;
  const side = a ? 1 : -1;
  const color = a ? cyan : amber;
  const x = toX(pos);
  const r = unit * 0.065;
  const half = unit * halfBody;
  const h = 2 * r + 33;
  const tip = unit * m.tip;
  const body = c.createLinearGradient(0, -h, 0, -r);
  body.addColorStop(0, paper);
  body.addColorStop(0.11, color);
  body.addColorStop(0.83, a ? 'rgb(22 149 196)' : 'rgb(228 112 27)');
  body.addColorStop(1, gray);
  c.save();
  c.translate(x, 0);
  oval(0, -1, half, 5, dark);
  const blocks = Math.round(mass * 2) - 1;
  for (let i = 0; i < blocks; i++) {
    rect(-half * 0.55, -h - 4 - i * 5, half * 1.1, 5, steel, 2, light, 0.8);
  }
  rect(-half, -h, 2 * half, h - r, body, 8, edge);
  rect(-half + 3, -r - 7, 2 * half - 6, 7, gray, 3);
  for (const dx of [-1, 1]) {
    wheel(p, dx * half * 0.64, r, pos * unit);
  }
  text((a ? '甲 ' : '乙 ') + mass + ' kg', 0, -h + 19, ink, 19, 2 * half - 5);
  const face = side * (half + tip);
  const y = -r - 20;
  if (s.pad === 4) {
    let last = side * half;
    for (let j = 1; j <= 6; j++) {
      const next = side * half + (side * tip * j) / 6;
      line(
        last,
        y + (j % 2 === 0 ? -7 : 7),
        next,
        y + (j % 2 ? -7 : 7),
        paper,
        2,
      );
      last = next;
    }
  } else {
    rect(Math.min(side * half, face), y - 9, tip, 18, s.pad ? steel : mint, 1);
  }
  rect(face - (a ? 4 : 0), y - 15, 4, 30, light, 1);
  if (show === true && m.fb > 0) {
    const length = 35 + (58 * m.fb) / magnitude(s, peak);
    arrow(0, -114, -side * length, -114, color, 5);
  }
  c.restore();
}
function track(p: Pen, s: Impact, n: number, view: Range, show: Mode) {
  const { c, rect, line, text } = p;
  c.save();
  c.translate(width / 2, belt);
  c.rotate(Math.asin(s.tilt / 10));
  c.translate(-width / 2, 0);
  const metal = c.createLinearGradient(0, 0, 0, 26);
  metal.addColorStop(0, paper);
  metal.addColorStop(0.22, steel);
  metal.addColorStop(1, dark);
  rect(13, 0, width - 26, 28, metal, 6);
  rect(26, 28, 74, 7, gray, 3);
  rect(960, 28, 74, 7, gray, 3);
  const { toX } = scale(view);
  for (let i = Math.ceil(view.min * 10); i <= view.max * 10; i++) {
    const x = toX(i / 10);
    line(x, 4, x, i % 5 === 0 ? 22 : 13, ink, 2);
  }
  cart(p, s, n, view, true, show);
  cart(p, s, n, view, false, show);
  c.restore();
  if (s.tilt) {
    rect(450, 246, 160, 24, dark, 12, edge);
    line(516, 248, 516, 268, light, 1);
    line(544, 248, 544, 268, light, 1);
    p.oval(530 - 107 * s.tilt, 258, 12, 8, mint);
  }
  const m = frame(s, n);
  for (const a of [true, false]) {
    const x = a ? 13 : 730;
    const color = a ? cyan : amber;
    rect(x, 8, 317, 65, dark, 13, edge, 1);
    text(
      (a ? '甲' : '乙') + '  ' + signed(a ? m.va : m.vb) + ' m/s',
      x + 100,
      41,
      color,
      23,
      184,
    );
    const sensor = a ? m.fa : m.reading;
    text(
      show === 'question' ? '？ N' : signed(sensor) + ' N',
      x + 254,
      41,
      paper,
      21,
      117,
    );
  }
  text(
    show === 'question' ? '预测碰撞' : fixed(m.t) + ' s  ·  ' + stage(s, n),
    530,
    27,
    paper,
    25,
    370,
  );
  text(
    (pads[s.pad] ?? '') + '   ·   ' + level(s) + '   ·   ' + probe(s),
    530,
    62,
    mint,
    19,
    376,
  );
}
function graph(
  p: Pen,
  s: Impact,
  n: number,
  speed: boolean,
  show: Mode,
  view: Range,
) {
  const { c, rect, text, line, dot } = p;
  rect(9, 292, 709, 193, dark, 14, edge, 1);
  text(
    speed ? '速度 / (m/s)' : '测力示数 / N',
    29,
    313,
    paper,
    19,
    220,
    'left',
  );
  text('━ 甲', 260, 313, cyan, 18);
  text('━ 乙', 332, 313, amber, 18);
  text('时间 / s', 663, 313, light, 18);
  const trace = (i: number) => {
    const m = frame(s, i);
    return speed ? ([m.va, m.vb] as const) : ([m.fa, m.reading] as const);
  };
  const history = show === 'history';
  let limit = 1;
  if (history) {
    limit = speed ? view.speed : view.force;
  }
  const reached = Math.max(n, s.reached);
  for (let i = 0; !history && i <= Math.ceil(reached); i++) {
    const [a, b] = trace(Math.min(i, reached));
    limit = Math.max(limit, Math.abs(a), Math.abs(b));
  }
  limit = Math.ceil(limit * 10) / 10;
  const y = (value: number) => 393 - (55 * value) / limit;
  if (impact(s)) {
    rect(timeX(touch), 329, timeX(release) - timeX(touch), 129, glass, 3);
  }
  for (const v of [-limit, 0, limit]) {
    line(left, y(v), right, y(v), v ? edge : light, 1);
    text(String(v), left - 9, y(v), light, 16, 54, 'right');
  }
  for (let k = 0; k <= end; k += 10) {
    const x = timeX(k);
    line(x, 330, x, 456, edge, 1);
    text(fixed(seconds(k)), x, 470, light, 16);
  }
  for (const j of [0, 1] as const) {
    const color = j ? amber : cyan;
    c.beginPath();
    for (let i = 0; i <= Math.ceil(reached); i++) {
      const k = Math.min(i, reached);
      const px = timeX(k);
      const py = y(trace(k)[j]);
      if (i) {
        c.lineTo(px, py);
      } else {
        c.moveTo(px, py);
      }
    }
    c.strokeStyle = color;
    c.lineWidth = 3.6;
    c.setLineDash(j ? [8, 5] : []);
    c.stroke();
    c.setLineDash([]);
  }
  const x = timeX(n);
  line(x, 328, x, 456, mint, 2);
  dot(x, 329, 6, mint);
  const pair = trace(n);
  dot(x, y(pair[0]), 5, cyan);
  dot(x, y(pair[1]), 5, amber);
  if (!history) {
    text('拖动读数', 503, 313, mint, 17);
  }
}
// 动量可取负值，动能从零起算；两图共用同一时间轴。
function energyPlot(p: Pen, s: Impact, n: number) {
  const { c, rect, text, line, dot } = p;
  rect(9, 292, 709, 193, dark, 14, edge, 1);
  const reached = Math.max(n, s.reached);
  const samples = Array.from({ length: Math.ceil(reached) + 1 }, (_, i) =>
    frame(s, Math.min(i, reached)),
  );
  const m = frame(s, n);
  for (const key of ['p', 'energy'] as const) {
    const momentum = key === 'p';
    const baseline = momentum ? 350 : 452;
    const amplitude = momentum ? 22 : 42;
    const color = momentum ? cyan : amber;
    const max = Math.max(
      0.1,
      Math.ceil(10 * Math.max(...samples.map((v) => Math.abs(v[key])))) / 10,
    );
    const y = (v: number) => baseline - (amplitude * v) / max;
    const label = momentum
      ? '总动量 ' + signed(m.p) + ' kg·m/s'
      : '总动能 ' + fixed(m.energy) + ' J';
    text(label, 74, baseline - amplitude - 17, color, 19, 405, 'left');
    const min = momentum ? -max : 0;
    if (impact(s)) {
      rect(
        timeX(touch),
        y(max),
        timeX(release) - timeX(touch),
        y(min) - y(max),
        glass,
        2,
      );
    }
    for (const v of new Set([0, max, min])) {
      line(left, y(v), right, y(v), edge, 1);
      text(String(v), left - 9, y(v), light, 15, 50, 'right');
    }
    line(timeX(n), y(max), timeX(n), y(min), mint, 2);
    c.beginPath();
    for (const [i, sample] of samples.entries()) {
      const x = timeX(Math.min(i, reached));
      if (i) {
        c.lineTo(x, y(sample[key]));
      } else {
        c.moveTo(x, y(sample[key]));
      }
    }
    c.strokeStyle = color;
    c.lineWidth = 3.4;
    c.stroke();
    dot(timeX(n), y(m[key]), 5, color);
  }
  text('时间 / s', 656, 311, light, 18);
  for (let k = 0; k <= end; k += 10) {
    text(fixed(seconds(k)), timeX(k), 470, light, 16);
  }
}
function notes(p: Pen, s: Impact, n: number, show: Mode) {
  const { rect, text } = p;
  const m = frame(s, n);
  rect(734, 292, 317, 193, dark, 14, edge, 1);
  let lines = [
    '向右为正  →',
    '点击车身切换配重',
    '拖动曲线选择时刻',
    '速度单位 m/s',
  ];
  if (show === 'question') {
    lines = ['预测运动方向', '先判断能否相撞', '再看两车初速度', '向右为正  →'];
  } else if (show === true) {
    if (s.task < 2) {
      lines = [
        '接触力 · 向右为正',
        '甲 ' + signed(m.fa) + ' N',
        '乙 ' + signed(m.fb) + ' N',
        '乙表空载 ' + signed(frame(s, 0).reading) + ' N',
      ];
    } else {
      lines = [
        '系统读数',
        '总动量 ' + signed(m.p) + ' kg·m/s',
        '动能 ' + fixed(m.energy) + ' J',
        '外力冲量 ' + signed(m.external) + ' N·s',
      ];
    }
  } else if (s.task < 2) {
    lines = [
      '乙表校准 · 向右为正',
      s.flip ? '乙正方向  ←' : '乙正方向  →',
      '空载示数 ' + signed(frame(s, 0).reading) + ' N',
      s.zero ? '检查零点与安装方向' : '点击车身切换配重',
    ];
  } else {
    lines = [
      '沿轨向右为正  →',
      '外力加速度 ' + signed(s.tilt, 1) + ' m/s²',
      '甲质量 ' + s.a + ' kg · 乙 ' + s.b + ' kg',
      s.tilt ? '观察水平泡的位置' : '点击车身切换配重',
    ];
  }
  if (show === 'history') {
    lines[3] = '双组同步回看';
  }
  for (const [i, value] of lines.entries()) {
    text(value, 892, 321 + 43 * i, i === 0 ? mint : paper, 21, 291);
  }
}
export function draw(
  p: Pen,
  s: Impact,
  view: Range,
  phase: number,
  show: Mode,
  speed: boolean,
  energy: boolean,
) {
  const hidden = show === 'question';
  const tick = hidden ? 0 : Math.min(end, s.tick + phase);
  track(p, s, tick, view, show);
  if (hidden) {
    p.rect(9, 292, 709, 193, dark, 14, edge, 1);
    p.text('两辆车会相撞吗？', 365, 368, paper, 27);
    p.text('说出猜想，再揭晓两组的运动过程', 365, 413, mint, 21);
  } else if (energy) {
    energyPlot(p, s, tick);
  } else {
    graph(p, s, tick, speed, show, view);
  }
  notes(p, s, tick, show);
}
