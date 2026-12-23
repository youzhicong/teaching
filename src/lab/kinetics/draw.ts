import type { Pen } from '../mistakes/paint';
import type { Kinetics, Mark } from './model';

import { fixed } from '../flask/model';
import {
  blue,
  glass,
  ink,
  muted,
  paper,
  red,
  steel,
  teal,
} from '../mistakes/paint';
import {
  actual,
  digits,
  end,
  leaking,
  reading,
  recent,
  stamp,
  temp,
  time,
  unit,
} from './model';

export const width = 1060;
export const height = 490;
const gold = 'rgb(198 86 5)';
const line = 'rgb(199 220 217)';
const background = 'rgb(238 248 248)';
const left = 80;
const step = 15.5;
const bottom = 446;
const plotHeight = 175;
const xAt = (n: number) => left + n * step;
export function snap(x: number) {
  return Math.max(0, Math.min(end, Math.round((x - left) / step)));
}
export function target(s: Kinetics, x: number, y: number) {
  if (!s.task && s.tick < end && Math.hypot(x - 677, y - 83) <= 31) {
    return 'connection';
  }
  if (s.task >= 2 && Math.abs(y - 242) < 21) {
    const p = Math.abs(x - xAt(s.p));
    const q = Math.abs(x - xAt(s.q));
    if (Math.min(p, q) <= 22) {
      return p < q ? 'p' : 'q';
    }
  }
  if (y >= 260 && y <= 480 && x >= left - 12 && x <= xAt(end) + 12) {
    return 'tick';
  }
}
function flask(
  p: Pen,
  s: Kinetics,
  b: boolean,
  phase: number,
  question: boolean,
  history: boolean,
) {
  const x = b ? 539 : 6;
  const c = b ? gold : blue;
  const n = s.tick;
  const loose = b && leaking(s);
  const m = reading(s);
  const value = b ? m.b : m.a;
  const amount = b ? s.dose : 1;
  const bath = s.task === 1;
  const degrees = b ? temp(s, time(s)) : 20;
  const change = reading(s, Math.min(end, n + 1));
  const rate = b ? change.made - m.made : change.a - m.a;
  p.c.save();
  p.c.translate(x, 4);
  p.rect(0, 0, 515, 199, paper, 18);
  p.rect(15, 12, 60, 35, c, 12);
  p.text(b ? '乙' : '甲', 45, 30, paper, 24);
  const title = b
    ? (s.factor === 1 ? '无催化' : '催化 ×' + s.factor) + '   用量 ×' + s.dose
    : '无催化   用量 ×1';
  p.text(
    bath ? '水浴 ' + (b ? s.temperature : 20) + ' ℃' : title,
    93,
    31,
    ink,
    21,
    220,
    'left',
  );
  p.text(
    question ? '? mL' : fixed(value, 1) + ' mL',
    493,
    32,
    c,
    32,
    165,
    'right',
  );
  // 锥形瓶和同一刻度的活塞量气管
  const fx = 74;
  p.oval(fx, 180, 63, 8, 'rgb(30 74 70 / 14%)');
  if (bath) {
    p.rect(9, 110, 132, 74, glass, 8, steel);
  }
  p.path(
    [
      [59, 83],
      [59, 104],
      [22, 171],
      [28, 178],
      [120, 178],
      [126, 171],
      [89, 104],
      [89, 83],
    ],
    glass,
  );
  for (const sign of [-1, 1]) {
    const sx = fx + sign * 15;
    p.line(sx, 84, sx, 104, steel, 3);
    p.line(sx, 104, fx + sign * 52, 171, steel, 3);
  }
  p.line(22, 171, 126, 171, steel, 3);
  const level = 171 - 35 * amount;
  const radius = 49 - 18 * amount;
  const liquid = p.c.createLinearGradient(26, 0, 123, 0);
  liquid.addColorStop(0, c);
  liquid.addColorStop(0.37, 'rgb(231 251 250)');
  liquid.addColorStop(1, c);
  p.path(
    [
      [fx - radius, level],
      [fx + radius, level],
      [122, 169],
      [26, 169],
    ],
    liquid,
  );
  p.oval(fx, level, radius, 4, c);
  if (n + phase > 0 && !question) {
    for (let i = 0; i < Math.min(22, Math.round(rate * 3)); i++) {
      const y =
        166 - ((i * 0.31 + (n + phase) * 0.27) % 1) * (166 - level + 10);
      p.ball(fx + Math.sin(i * 25.5 + phase) * radius * 0.86, y, 2.7, paper);
    }
  }
  p.rect(54, 76, 40, 14, ink, 4);
  p.line(fx, 96, fx, 62, muted, 9);
  p.line(fx, 62, 117, 62, muted, 9);
  p.line(117, 62, 138, 79, muted, 9);
  p.line(loose ? 155 : 138, 79, 182, 79, muted, 9);
  p.line(fx + 3, 61, 116, 61, paper, 2);
  p.dot(138, 79, 12, loose ? red : teal);
  p.oval(138, 79, 17, 17, 'transparent', loose ? red : steel, 2);
  if (loose) {
    p.text('!', 138, 79, paper, 20);
    if (rate > 0 && n + phase > 0 && !question) {
      for (let i = 0; i < 5; i++) {
        const a = (i / 5 + (n + phase) * 0.17) % 1;
        p.ball(153 + 20 * a, 75 - a * 25, 4, red);
      }
    }
  } else {
    p.line(132, 79, 144, 79, paper, 3);
  }
  const z = 181 + value * 3.17;
  p.rect(179, 58, 301, 49, background, 5, steel);
  p.rect(181, 60, z - 181, 45, c, 3);
  p.rect(z, 59, 9, 47, ink, 2);
  p.line(480, 55, 480, 108, steel, 5);
  p.line(487, 55, 487, 108, steel, 2);
  p.rect(184, 64, 291, 7, 'rgb(255 255 255 / 58%)', 3);
  for (let i = 0; i <= 18; i++) {
    const px = 181 + i * 15.85;
    p.line(px, 106, px, i % 3 ? 98 : 90, ink, 1.7);
    if (!(i % 3)) {
      p.text(String(i * 5), px, 122, muted, 16);
    }
  }
  if (bath) {
    p.rect(149, 119, 13, 58, background, 5, muted);
    p.rect(152, 168 - degrees * 0.88, 7, 5 + degrees * 0.88, red, 3);
    p.dot(155.5, 175, 8, red);
    p.text(
      '样品 ' + (question ? '?' : fixed(degrees, 1)) + ' ℃',
      183,
      163,
      c,
      25,
      186,
      'left',
    );
    p.text(
      b && !s.steady ? '未等恒温' : '先恒温',
      488,
      163,
      ink,
      20,
      120,
      'right',
    );
  } else {
    let note = '基准瓶 · 接头密合';
    if (b) {
      note = loose ? '接头松动' : '接头密合';
    }
    p.rect(166, 143, 332, 42, background, 10);
    p.text(note, 185, 164, loose ? red : ink, 21, 250, 'left');
    if (b && !question && !history && n < end) {
      p.text('点接头切换', 481, 164, teal, 18, 116, 'right');
    }
  }
  p.c.restore();
}
function samples(p: Pen, s: Kinetics, b: boolean, question: boolean) {
  const color = b ? gold : blue;
  const m = reading(s);
  const value = b ? m.b : m.a;
  const half = s.task === 3;
  p.c.save();
  p.c.translate(b ? 539 : 6, 4);
  p.rect(0, 0, 515, 199, paper, 18);
  p.rect(15, 12, 60, 35, color, 12);
  p.text(b ? '乙' : '甲', 45, 30, paper, 24);
  let title = 'k = ' + (b ? s.constant : 0.1) + ' s⁻¹';
  if (half) {
    title = b ? '样品 ' + s.life / 5 : '基准样品';
  }
  p.text(title, 95, 31, ink, 23, 172, 'left');
  const read = (v: number) => fixed(v, digits(s)) + ' ' + unit(s);
  p.text(question ? '待观察' : read(value), 493, 33, color, 30, 220, 'right');
  p.tube(81, 176, 81, 107, 0.81, 'rgb(226 241 239)');
  p.c.save();
  p.c.globalAlpha = question ? 1 : value / (half ? 100 : 1);
  p.rect(45, 91, 72, 82, color, 7);
  p.oval(81, 91, 36, 5, color);
  p.c.restore();
  p.rect(53, 92, 5, 70, 'rgb(255 255 255 / 67%)', 3);
  for (const [i, n] of [s.p, b ? actual(s) : s.q].entries()) {
    const y = 90 + i * 59;
    const timing = b ? ' 实取 ' : ' 计划 ';
    const point = i ? 'Q' : 'P';
    const r = reading(s, n);
    p.rect(149, y - 24, 348, 49, background, 10);
    p.text(
      point + (i && s.shift ? timing : '  ') + stamp(s, n),
      164,
      y,
      ink,
      21,
      144,
      'left',
    );
    p.text(
      !question && s.seen >= n ? read(b ? r.b : r.a) : '待观察',
      483,
      y,
      color,
      22,
      168,
      'right',
    );
  }
  p.c.restore();
}

function plot(
  p: Pen,
  s: Kinetics,
  hideA: boolean,
  reveal: boolean,
  history: boolean,
) {
  p.rect(6, 213, 1048, 273, paper, 18);
  const max = s.task < 2 ? 90 : ([1, 100][s.task - 2] ?? 1);
  const yAt = (value: number) => bottom - (plotHeight * value) / max;
  const levels = s.task < 2 ? 3 : 4;
  const right = xAt(end);
  for (let i = 0; i <= levels; i++) {
    const value = (max * i) / levels;
    const y = yAt(value);
    const guide = s.task === 3 && [25, 50].includes(value);
    p.line(left, y, right, y, guide ? teal : line, guide ? 2 : 1.5);
    p.text(String(value), left - 11, y, guide ? teal : ink, 18, 60, 'right');
  }
  for (let n = 0; n <= end; n += 10) {
    const x = xAt(n);
    p.line(x, bottom - plotHeight, x, bottom, line, 1.5);
    p.text(stamp(s, n), x, bottom + 22, muted, 18, 86);
  }
  p.line(left, bottom, right, bottom, ink, 2);
  p.line(left, bottom, left, bottom - plotHeight, ink, 2);
  const values = Array.from({ length: s.seen + 1 }, (_, i) => reading(s, i));
  const from = values[s.p];
  const to = values[actual(s)];
  if (reveal && s.task === 2 && from && to) {
    // 割线斜率的绝对值对应这一段的平均消耗速率。
    const x0 = xAt(s.p);
    const x1 = xAt(actual(s));
    const y0 = yAt(from.b);
    const y1 = yAt(to.b);
    p.path(
      [
        [x0, y0],
        [x1, y0],
        [x1, y1],
      ],
      'rgb(0 134 109 / 14%)',
    );
    p.line(x0, y0, x1, y0, teal, 2);
    p.line(x1, y0, x1, y1, teal, 2);
    p.c.setLineDash([7, 6]);
    p.line(x0, y0, x1, y1, teal, 3);
    p.c.setLineDash([]);
  }
  const path = (
    key: 'a' | 'b' | 'made',
    color: string,
    w: number,
    dash: number[],
  ) => {
    p.c.save();
    p.c.setLineDash(dash);
    p.c.strokeStyle = color;
    p.c.lineWidth = w;
    p.c.beginPath();
    for (const [i, m] of values.entries()) {
      p.c.lineTo(xAt(i), yAt(m[key]));
    }
    p.c.stroke();
    p.c.restore();
  };
  if (!hideA) {
    path('a', blue, 7, []);
  }
  const showLost = reveal && !s.task && values.some((v) => v.lost > 0);
  if (showLost) {
    path('made', red, 3, [10, 8]);
  }
  path('b', gold, 4, []);
  const x = xAt(s.tick);
  const m = reading(s);
  p.line(x, bottom - plotHeight, x, bottom, ink, 2);
  if (!hideA) {
    p.dot(x, yAt(m.a), 10, blue);
  }
  p.oval(x, yAt(m.b), 7, 7, gold, paper, 2);
  if (s.task < 2) {
    p.text('收集量 / mL', 32, 243, ink, 20, 173, 'left');
    if (!hideA) {
      p.text('━ 甲', 223, 243, blue, 20);
    }
    p.text('━ 乙', 314, 243, gold, 20);
    if (showLost) {
      p.text('┄ 乙生成量', 447, 243, red, 20);
    }
    let hint = history ? '同步回放' : '拖动竖线回看';
    if (s.task === 1) {
      hint = '体积统一折算到相同温压';
    }
    if (!s.task && s.events.length) {
      hint = '红带表示乙接头松动时段';
    }
    if (reveal && !history && !s.task && s.tick >= 5) {
      const { a, b } = recent(s);
      hint = '近 10 s 增量  甲 ' + fixed(a, 1) + ' · 乙 ' + fixed(b, 1) + ' mL';
      p.rect(
        xAt(s.tick - 5),
        bottom - plotHeight,
        5 * step,
        plotHeight,
        'rgb(0 134 109 / 11%)',
      );
    }
    p.text(hint, 831, 243, ink, 19, 295, 'right');
    for (let i = 0; i < s.events.length; i += 2) {
      const start = s.events[i] ?? 0;
      const stop = s.events[i + 1] ?? s.seen;
      p.rect(
        xAt(start),
        bottom - plotHeight,
        (stop - start) * step,
        plotHeight,
        'rgb(223 75 38 / 12%)',
      );
      p.line(
        xAt(start),
        bottom - plotHeight,
        xAt(stop),
        bottom - plotHeight,
        red,
        5,
      );
    }
    p.text(stamp(s), 1011, 243, teal, 25, 141, 'right');
    return;
  }
  const drawMark = (mark: Mark) => {
    const n = s[mark];
    const u = xAt(n);
    const color = mark === 'p' ? teal : ink;
    p.c.setLineDash([5, 5]);
    p.line(u, 258, u, bottom, color, 2.5);
    p.c.setLineDash([]);
    p.oval(u, 242, 17, 17, color, paper);
    p.text(mark.toUpperCase(), u, 243, paper, 21);
    const v = values[n];
    if (v) {
      p.oval(u, yAt(v.b), 7, 7, paper, color, 4);
    }
  };
  drawMark('p');
  drawMark('q');
  if (s.shift) {
    const n = actual(s);
    const u = xAt(n);
    const r = values[n];
    p.arrow(xAt(s.q), 263, u, 263, red, 3);
    p.line(u, 267, u, bottom, red, 2.5);
    if (r) {
      p.oval(u, yAt(r.b), 7, 7, red, paper);
    }
  }
  // 图例放在两个滑块之间或两侧最宽的空白区
  const spans = [
    [12, xAt(s.p) - 20],
    [xAt(s.p) + 20, xAt(s.q) - 20],
    [xAt(s.q) + 20, 1045],
  ] as const;
  const zone = spans.reduce((a, b) => (a[1] - a[0] > b[1] - b[0] ? a : b));
  const start = zone[0] + 9;
  const space = zone[1] - start - 8;
  const cue = history ? 'P、Q 取点' : '拖动 P、Q 取点';
  p.text(
    unit(s) + '  ·  ' + stamp(s),
    start,
    242,
    ink,
    20,
    space * 0.45,
    'left',
  );
  p.text(
    s.shift ? '红线为实取时刻' : cue,
    start + space,
    242,
    s.shift ? red : teal,
    19,
    space * 0.51,
    'right',
  );
}
export function draw(
  p: Pen,
  state: Kinetics,
  phase: number,
  show: 'history' | 'question' | boolean,
  hideA: boolean,
) {
  const question = show === 'question';
  const s = question
    ? { ...state, tick: 0, seen: 0, events: state.events.filter((n) => !n) }
    : state;
  for (const b of [false, true]) {
    if (s.task < 2) {
      flask(p, s, b, phase, question, show === 'history');
    } else {
      samples(p, s, b, question);
    }
  }
  if (question) {
    p.rect(6, 213, 1048, 273, paper, 18);
    p.text('先预测', 530, 295, teal, 33);
    p.text(
      [
        '两管的活塞，哪个先动得快？最后会停在哪里？',
        '两瓶一开始的实际温度分别是多少？',
        '计划时刻和实际时刻一致吗？',
        '两次减半的用时会一样长吗？',
      ][s.task] ?? '',
      530,
      365,
      ink,
      28,
      937,
    );
    return;
  }
  plot(p, s, hideA, show === true || show === 'history', show === 'history');
}
