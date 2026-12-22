import type { Pen } from '../mistakes/paint';
import type { Cell, Toggle } from './model';

import { fixed } from '../flask/model';
import { amber, glass, ink, paper, sky } from '../mistakes/paint';
import {
  blocked,
  circuit,
  ions,
  masses,
  metals,
  names,
  reaction,
  salts,
  signed,
  tasks,
} from './model';
import { stamp } from './record';
export const width = 1060;
export const height = 490;
const copper = 'rgb(235,128,79)';
const mint = 'rgb(118,241,204)';
const light = 'rgb(175,216,222)';
const edge = 'rgb(207 248 255 / 52%)';
const shade = 'rgb(5 32 42 / 62%)';
const transparent = 'rgb(255 255 255 / 0%)';
export const metalColor = [
  'rgb(164,188,202)',
  'rgb(110,132,140)',
  copper,
  'rgb(244,248,255)',
] as const;
export const bathColor = [
  'rgb(206,236,241)',
  'rgb(141,217,168)',
  'rgb(42,166,237)',
  'rgb(212,238,248)',
] as const;
export type Mode = 'history' | 'question' | boolean;
export function target(s: Cell, x: number, y: number): Toggle | undefined {
  if (s.task < 2) {
    if (Math.abs(x - 338) < 62 && y > 5 && y < 375) {
      return 'left';
    }
  } else {
    if (x > 464 && x < 554 && y < 93) {
      return 'closed';
    }
    if (x > 245 && x < 457 && y < 94) {
      return 'reverse';
    }
    if (s.task === 2 && x > 229 && x < 473 && y > 94 && y < 350) {
      return 'bridge';
    }
    if (y > 10 && y < 375) {
      if (Math.abs(x - 122) < 56) {
        return 'left';
      }
      if (Math.abs(x - 582) < 56) {
        return 'right';
      }
    }
  }
}
function vessel(
  p: Pen,
  x: number,
  w: number,
  initial: number,
  final = initial,
  progress = 0,
) {
  const { c, oval, rect, line } = p;
  const left = x - w / 2;
  const fill = c.createLinearGradient(left, 0, left + w, 0);
  fill.addColorStop(0, glass);
  fill.addColorStop(0.14, transparent);
  fill.addColorStop(0.92, glass);
  fill.addColorStop(1, edge);
  oval(x, 401, w / 2 + 8, 19, shade);
  rect(left, 227, w, 170, fill, 16, edge, 3);
  oval(x, 226, w / 2, 15, transparent, edge, 3);
  function water(color: string) {
    rect(left + 5, 278, w - 10, 118, color, 9);
    oval(x, 395, w / 2 - 5, 14, color);
    oval(x, 278, w / 2 - 5, 14, color, light);
  }
  c.save();
  c.globalAlpha = 0.76;
  water(bathColor[initial] ?? sky);
  if (progress) {
    c.globalAlpha = progress * 0.92;
    water(bathColor[final] ?? sky);
  }
  c.restore();
  oval(x, 398, w / 2, 15, transparent, edge, 3);
  line(left + 12, 240, left + 12, 377, edge, 5);
  for (let i = 0; i < 7; i++) {
    line(
      left + w - 13,
      249 + i * 20,
      left + w - (i % 2 === 0 ? 39 : 26),
      249 + i * 20,
      paper,
      2,
    );
  }
}
function plate(
  p: Pen,
  x: number,
  y: number,
  index: number,
  amount: number,
  deposit = 2,
  mask = false,
) {
  const { c, rect, dot, line, text } = p;
  c.save();
  c.translate(x, y);
  const metal = c.createLinearGradient(-38, 0, 38, 0);
  metal.addColorStop(0, ink);
  metal.addColorStop(0.09, metalColor[index] ?? light);
  metal.addColorStop(0.31, paper);
  metal.addColorStop(0.86, metalColor[index] ?? light);
  metal.addColorStop(1, ink);
  rect(-36, 0, 72, 200, metal, 5, light);
  if (amount < 0) {
    rect(-36, 110, 72, 90, shade, 4);
  }
  const color = metalColor[deposit] ?? copper;
  for (let i = 0; i < Math.min(1, Math.abs(amount)) * 230; i++) {
    const dx = 30 * Math.sin(47.31 * i);
    const dy = 193 - ((i * 31.63) % 79);
    dot(dx, dy, amount < 0 ? 2 : 5, amount < 0 ? ink : color);
    dot(dx - 1, dy - 2, 1.4, edge);
  }
  if (mask) {
    rect(-44, 94, 88, 112, 'rgb(229 182 67 / 47%)', 7, amber, 3);
    for (let i = 0; i < 6; i++) {
      line(-40, 115 + i * 17, 40, 99 + i * 17, amber, 2);
    }
  }
  rect(-40, 3, 80, 29, ink, 5, edge);
  text(metals[index] ?? '', 0, 18, paper, 21);
  line(-13, 42, 13, 42, ink);
  line(-10, 49, 10, 49, ink);
  c.restore();
}
function panel(p: Pen, title: string, rows: string[], note: string) {
  const { rect, text, line } = p;
  rect(727, 12, 325, 462, shade, 21, edge, 1);
  text(title, 753, 50, mint, 27, 278, 'left');
  line(752, 80, 1027, 80, edge, 1);
  for (const [i, value] of rows.entries()) {
    text(
      value,
      753,
      117 + i * 44,
      i === 0 ? amber : paper,
      i === 0 ? 24 : 22,
      275,
      'left',
    );
  }
  rect(741, 376, 296, 80, glass, 14);
  const [first = '', second = ''] = note.split('|');
  text(first, 889, second ? 401 : 416, mint, 20, 275);
  if (second) {
    text(second, 889, 433, paper, 19, 275);
  }
}
function exchange(p: Pen, s: Cell, phase: number, show: Mode) {
  const { text, rect, arrow, ball } = p;
  const r = reaction(s, phase);
  const { a, b, used, contact } = r;
  const hidden = show === 'question';
  const stop = blocked(s.task, s.now);
  const base = s.now.left ? 168 : 50;
  const conversion = used / 10;
  vessel(p, 111, 146, b);
  vessel(p, 420, 444, b, a, conversion);
  plate(p, 338, base, a, conversion, b, s.now.mask);
  text('初始对照', 111, 444, paper, 23);
  text('仅作比色', 111, 200, light, 19);
  text('起始 · ' + salts[b] + ' 溶液', 420, 444, paper, 24);
  rect(10, 12, 204, 61, shade, 14);
  text(hidden ? '预测变化' : stamp(s), 112, 43, amber, 26);
  text(names[a] + '片', 338, base - 24, mint, 23);
  text(
    s.now.mask ? '隔离膜覆盖' : '裸露表面',
    493,
    base + 22,
    s.now.mask ? amber : paper,
    23,
  );
  if (!hidden && used && contact < 5 && !stop) {
    const x = 556 - phase * 135;
    ball(x, 310, 21, sky);
    ball(420 + 135 * phase, 363, 21, metalColor[a] ?? light);
    text(ions[b], x, 310, paper, 18);
    text(ions[a], 420 + 135 * phase, 363, paper, 18);
    arrow(540, 335, 447, 335, paper, 2);
  }
  const summary = [stop || '金属片与溶液接触', names[a] + '片 · ' + salts[b]];
  if (s.task === 1) {
    summary.push(
      ions[b] + ' 初始 10 mmol',
      ions[b] + ' 剩余 ' + (hidden ? '？' : fixed(10 - used, 1)) + ' mmol',
      metals[a] +
        ' ' +
        masses[a] +
        '  ·  ' +
        metals[b] +
        ' ' +
        masses[b] +
        ' g/mol',
    );
  } else {
    summary.push(
      '比较两杯的颜色',
      '观察片的下半段',
      typeof show === 'string' ? '注意是否有隔离膜' : '可上下拖动金属片',
    );
  }
  if (show === true) {
    summary.push(
      s.task
        ? '净变化 ' + signed(r.net) + ' mg'
        : '有效接触 ' + contact + ' 轮',
    );
  }
  let tip = '一轮代表一次观察|更换组合将重新计数';
  if (typeof show === 'string') {
    tip = '对照两组操作|金属片与溶液接触了吗？';
  }
  if (show === true && s.history.length) {
    if (!contact) {
      tip = '尚无有效接触|去膜并浸入，再看一轮';
    } else if (used) {
      tip =
        '析出' +
        names[b] +
        '，溶解' +
        names[a] +
        '|已转移 ' +
        fixed(r.transfer, 1) +
        ' mmol 电子';
    } else {
      tip = '未发生净置换|比较片与盐中的金属种类';
    }
  }
  panel(p, tasks[s.task]?.[0] ?? '', summary, tip);
}
function bridge(p: Pen, inBath: boolean, flow: boolean, phase: number) {
  const { c, text, rect, ball } = p;
  c.save();
  c.translate(0, inBath ? 0 : -77);
  for (const [w, color] of [
    [32, paper],
    [26, sky],
    [16, mint],
  ] as const) {
    c.beginPath();
    c.moveTo(260, 322);
    c.lineTo(260, 226);
    c.quadraticCurveTo(260, 193, 301, 193);
    c.lineTo(403, 193);
    c.quadraticCurveTo(444, 193, 444, 226);
    c.lineTo(444, 322);
    c.strokeStyle = color;
    c.lineWidth = w;
    c.stroke();
  }
  rect(286, 172, 132, 41, ink, 11, light);
  text('KNO₃ 盐桥', 352, 193, paper, 20);
  if (flow) {
    for (const [x, name] of [
      [260, 'NO₃⁻'],
      [444, 'K⁺'],
    ] as const) {
      const y = 238 + phase * 75;
      ball(x, y, 24, ink);
      text(name, x, y, paper, 17);
    }
  }
  c.restore();
}
function device(p: Pen, s: Cell, phase: number, show: Mode) {
  const { text, rect, line, dot, arrow, ball } = p;
  const q = circuit(s, phase);
  const c = s.now;
  const battery = s.task === 2;
  const flip = battery ? !c.reverse : c.reverse;
  const hidden = show === 'question';
  const live = q.live && !hidden;
  const l = c.left ? 168 : 54;
  const r = c.right ? 168 : 54;
  if (battery) {
    vessel(p, 183, 295, 0);
    vessel(p, 521, 295, 2);
    bridge(p, c.bridge, live && (show === true || phase > 0), phase);
  } else {
    vessel(p, 352, 626, 2);
    text('CuSO₄ 溶液', 352, 190, paper, 24);
  }
  for (const [x, base, right] of [
    [122, l, false],
    [582, r, true],
  ] as const) {
    const positive = right === flip;
    const color = positive ? copper : sky;
    line(x, 51, x, base, ink, 11);
    line(x, 51, x, base, color, 6);
    const change = right ? q.right : q.left;
    plate(p, x, base, right || !battery ? 2 : 0, change / 140);
    let caption = (right ? 'B' : 'A') + ' · 铜片';
    let center: number = x;
    if (battery) {
      caption = right ? '铜片 · CuSO₄' : '锌片 · ZnSO₄';
      center = right ? 521 : 183;
    }
    text(caption, center, 442, paper, 23);
  }
  line(122, 51, 244, 51, flip ? sky : copper, 7);
  line(460, 51, 480, 51, flip ? copper : sky, 7);
  line(540, 51, 582, 51, flip ? copper : sky, 7);
  line(480, 51, 540, c.closed ? 51 : 19, amber, 7);
  for (const x of [480, 540]) {
    dot(x, 51, 9, paper);
    dot(x, 51, 5, amber);
  }
  rect(244, 9, 216, 82, shade, 14, edge);
  text(flip ? '−' : '+', 262, 51, flip ? sky : copper, 27);
  text(flip ? '+' : '−', 442, 51, flip ? copper : sky, 27);
  if (battery) {
    for (let i = -4; i <= 4; i++) {
      line(352 + i * 17, 20, 352 + i * 17, 27, light, 2);
    }
    if (!hidden) {
      line(352, 47, 352 + q.current * 132, 22, amber, 4);
    }
    dot(352, 47, 5, paper);
    text(
      hidden ? '中心零位表' : signed(q.current, 1) + ' A',
      352,
      71,
      paper,
      21,
    );
  } else {
    text('直流恒流源', 352, 32, light, 20);
    text(
      hidden ? '？ A' : fixed(Math.abs(q.current), 1) + ' A',
      352,
      66,
      amber,
      25,
    );
  }
  if (live && (phase > 0 || show === true)) {
    const forward = battery || !c.reverse;
    for (const [x, dir] of [
      [122, 1],
      [582, -1],
    ] as const) {
      const sign = forward ? dir : -dir;
      const t = sign > 0 ? phase : 1 - phase;
      const base = x === 122 ? l : r;
      const y = base - 18 - (base - 93) * t;
      arrow(
        x + dir * 35,
        128 + sign * 22,
        x + dir * 35,
        128 - sign * 22,
        amber,
        3,
      );
      ball(x, y, 15, amber);
      text('e⁻', x, y, ink, 18);
    }
  }
  const rows = [
    hidden ? '预测读数' : stamp(s) + ' · 共 ' + s.history.length + ' 段',
    blocked(s.task, c) || '回路接通',
  ];
  if (battery) {
    rows.push(
      c.reverse ? '反接表笔' : '正接表笔',
      '闭路取 0.5 A',
      c.bridge ? '上提盐桥，观察表头' : '插回盐桥，观察表头',
    );
  } else {
    rows.push(
      'B 接' + (c.reverse ? '正极' : '负极') + ' · 设定 ' + c.amp + ' A',
      'M(Cu) = 63.55 g/mol',
      'F = 96485 C/mol',
      ...(show === true ? [] : ['电流效率取 100%']),
    );
  }
  if (show === true) {
    rows.push(
      '通电 ' + fixed(q.elapsed, 0) + ' s · ' + signed(q.net, 0) + ' C',
    );
  }
  let tip = '拖动金属片 · 点击开关|过程表可查每段接法';
  if (show === 'history') {
    tip = '比较当前时段的接法|再看两组的累计变化';
  }
  if (show === 'question') {
    tip = '观察两极接法和浸入情况|预测表头读数';
  }
  if (show === true) {
    tip = '左片 ' + signed(q.left) + ' mg|右片 ' + signed(q.right) + ' mg';
  }

  panel(p, tasks[s.task]?.[0] ?? '', rows, tip);
}
export function draw(p: Pen, s: Cell, phase: number, show: Mode) {
  const state =
    show === 'question' ? { ...s, history: [], now: s.history[0] ?? s.now } : s;
  if (state.task < 2) {
    exchange(p, state, phase, show);
  } else {
    device(p, state, phase, show);
  }
}
