import type { Pen } from '../mistakes/paint';
import type { Mark, Tape } from './model';

import { MathUtils } from 'three';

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
import {
  choices,
  cm,
  end,
  gapAt,
  marks,
  measure,
  seconds,
  speed,
  stop,
} from './model';

export const width = 1060;
export const height = 490;
const mint = 'rgb(151 244 222)';
const tube = 'rgb(228 241 238)';
const navy = 'rgb(13 40 54)';
const orange = 'rgb(247 129 43)';
const cyan = 'rgb(90 205 238)';
const colors = { A: blue, B: red, C: teal };
const left = 130;
const pitch = 6.2;
export function trackX(s: Tape, n: number) {
  return left + cm(s, n) * pitch;
}
export function scale(s: Tape, lens: boolean) {
  if (!lens) {
    return { start: 0, span: 140 };
  }
  const a = cm(s, s.A);
  const b = cm(s, s.task ? s.C : s.B);
  const span = Math.min(140, Math.max(14, (b - a) * 1.2));
  return { start: MathUtils.clamp((a + b - span) / 2, 0, 140 - span), span };
}
export type Scale = ReturnType<typeof scale>;
export function paperX(s: Tape, n: number, lens: Scale) {
  return 60 + ((cm(s, n) - lens.start) * 940) / lens.span;
}
export function pins(s: Tape, lens: Scale) {
  const list = marks(s).map((m) => ({ m, x: paperX(s, s[m], lens) }));
  let previous = -50;
  return list.map(({ m, x }, i) => {
    const handle = MathUtils.clamp(
      x,
      previous + 56,
      1005 - 56 * (list.length - i - 1),
    );
    previous = handle;
    return { m, x, handle };
  });
}
export function target(s: Tape, lens: Scale, x: number, y: number) {
  if (y >= 55 && y <= 205) {
    return 'seek';
  }
  if (y < 217 || y > 330) {
    return;
  }
  const items = pins(s, lens)
    .map((pin) => ({
      m: pin.m,
      d: Math.abs((y < 278 ? pin.handle : pin.x) - x),
    }))
    .sort((a, b) => a.d - b.d);
  const pin = items[0];
  return pin && pin.d < 30 ? pin.m : undefined;
}
export function snap(s: Tape, lens: Scale, key: 'seek' | Mark, x: number) {
  const set =
    key === 'seek'
      ? Array.from({ length: end + 1 }, (_, i) => i)
      : choices(s, key);
  const X = (i: number) => (key === 'seek' ? trackX(s, i) : paperX(s, i, lens));
  return set.reduce(
    (best, i) => (Math.abs(X(i) - x) < Math.abs(X(best) - x) ? i : best),
    set[0] ?? 0,
  );
}
function track(p: Pen, s: Tape, t: number, masked: boolean) {
  const x = trackX(s, t);
  p.text('打点 50 Hz', 30, 27, mint, 25, 168, 'left');
  p.text('初速 1 m/s', 255, 27, paper, 23);
  p.text('拉力 ' + s.pull + ' N', 410, 27, amber, 23);
  p.text('阻力 ' + s.drag + ' N', 565, 27, cyan, 23);
  p.text('空车 1 kg + ' + s.load + ' kg', 778, 27, paper, 23);
  p.rect(902, 5, 143, 47, navy, 10);
  p.text(fixed(seconds(s.tick)) + ' s', 973, 28, mint, 27);

  const g = p.c.createLinearGradient(0, 153, 0, 182);
  g.addColorStop(0, paper);
  g.addColorStop(0.43, steel);
  g.addColorStop(1, muted);
  p.rect(12, 154, 1036, 23, g, 4);
  p.line(14, 157, 1046, 157, paper, 2);
  p.line(14, 176, 1045, 176, navy, 3);
  for (let n = 0; n <= 140; n += 5) {
    const a = left + n * pitch;
    p.line(a, 160, a, n % 10 ? 164 : 172, ink, 2);
    if (n % 20 === 0) {
      p.text(String(n), a, 196, paper, 19);
    }
  }
  p.text('cm', 1030, 196, sky, 19);
  if (!s.task && !masked) {
    for (const key of ['A', 'B'] as const) {
      const a = trackX(s, s[key]);
      p.line(a, 63, a, 154, colors[key], 4);
      p.rect(a - 15, 60, 30, 27, colors[key], 5);
      p.text(key, a, 74, paper, 19);
    }
    if (s.delay && (!s.manual || s.tick >= stop(s))) {
      p.line(trackX(s, stop(s)), 88, trackX(s, stop(s)), 153, amber, 4);
    }
  }
  p.oval(x - 53, 153, 59, 6, 'rgb(8 27 34 / 44%)');
  p.rect(x - 110, 109, 110, 27, orange, 6, navy, 2);
  p.rect(x - 112, 105, 113, 10, amber, 3);
  p.line(x - 106, 109, x - 4, 109, paper, 2);
  p.rect(x - 76, 118, 43, 15, ink, 3);
  p.text('1 kg', x - 55, 126, paper, 14);
  for (let j = 0; j < s.load; j++) {
    p.rect(x - 93, 90 - j * 15, 77, 15, steel, 3, navy, 1.5);
    p.line(x - 89, 93 - j * 15, x - 21, 93 - j * 15, paper, 1.7);
    p.text('1 kg', x - 55, 99 - j * 15, navy, 13);
  }
  for (const pos of [x - 91, x - 20]) {
    p.dot(pos, 140, 15, navy);
    p.dot(pos, 140, 10, steel);
    const a = (cm(s, t) * pitch) / 15;
    for (let i = 0; i < 3; i++) {
      p.line(
        pos,
        140,
        pos + Math.cos(a + 2.094 * i) * 10,
        140 + Math.sin(a + 2.094 * i) * 10,
        navy,
        2.4,
      );
    }
    p.dot(pos, 140, 3, paper);
  }
  p.line(x, 102, x, 165, orange, 3);
  if (s.pull) {
    p.arrow(x + 5, 122, x + 5 + 20 * s.pull, 122, amber, 5);
  }
  if (s.drag && x > 142) {
    p.arrow(x - 113, 124, x - 133, 124, cyan, 5);
  }
}
function ruler(p: Pen, lens: Scale) {
  const spacing = 940 / lens.span;
  const label = spacing < 13 ? 10 : 5;
  for (let n = Math.ceil(lens.start); n <= lens.start + lens.span; n++) {
    const x = 60 + (n - lens.start) * spacing;
    const major = n % label === 0;
    p.line(x, 333, x, major ? 355 : 343, major ? ink : steel, major ? 2 : 1.5);
    if (major) {
      p.text(String(n), x, 371, ink, 18);
    }
  }
  p.text('cm', 1030, 371, muted, 17);
}
function paperStrip(
  p: Pen,
  s: Tape,
  lens: Scale,
  masked: boolean,
  show: boolean,
) {
  p.rect(12, 213, 1036, 183, tube, 18);
  p.rect(24, 277, 1012, 56, paper, 7);
  p.line(26, 334, 1034, 334, muted, 2);
  for (let i = 0; i < 43; i++) {
    p.dot(34 + i * 23.7, 285, 2.7, tube);
    p.dot(34 + i * 23.7, 324, 2.7, tube);
  }
  ruler(p, lens);
  if (masked) {
    p.text('猜一猜，后面的点会更密还是更疏？', 530, 305, teal, 25);
    return;
  }
  const last = paperX(s, s.tick, lens);
  if (last >= 60 && last <= 1000) {
    p.line(last, 286, last, 324, orange, 2);
  }
  const hole = gapAt(s);
  for (let i = 0; i <= s.tick; i++) {
    const x = paperX(s, i, lens);
    if (x < 54 || x > 1006) {
      continue;
    }
    if (i === hole) {
      if (show) {
        p.c.setLineDash([4, 4]);
        p.oval(x, 305, 8, 8, 'transparent', red, 2.5);
        p.c.setLineDash([]);
      }
    } else {
      p.dot(x, 305, Math.min(4.9, 410 / lens.span + 0.5), navy);
    }
  }
  const positions = pins(s, lens);
  for (const { m, x, handle } of positions) {
    if (x < 47 || x > 1012) {
      continue;
    }
    const color = colors[m];
    p.line(handle, 259, x, 288, color, 3);
    p.rect(handle - 23, 221, 46, 42, color, 11);
    p.text(m, handle, 242, paper, 28);
    p.path(
      [
        [x - 8, 284],
        [x + 8, 284],
        [x, 295],
      ],
      color,
    );
    if (s.tick >= s[m]) {
      p.oval(x, 305, 7, 7, 'transparent', color, 2.5);
    }
  }
}
function info(p: Pen, s: Tape, masked: boolean, review: boolean) {
  if (masked) {
    p.text('先预测纸带形状，再揭晓两组的运动过程', 530, 446, mint, 26);
    return;
  }
  for (const [i, m] of marks(s).entries()) {
    const x = 20 + i * 220;
    p.rect(x, 414, 204, 58, glass, 12);
    p.rect(x + 9, 423, 40, 40, colors[m], 9);
    p.text(m, x + 29, 443, paper, 25);
    const before = s.tick < s[m];
    p.text(
      before ? '待打点' : fixed(cm(s, s[m]), 3) + ' cm',
      x + 127,
      444,
      before ? sky : paper,
      23,
      140,
    );
  }
  if (!s.task) {
    const elapsed = Math.max(0, Math.min(s.tick, stop(s)) - s.A);
    p.rect(464, 414, 264, 58, navy, 12);
    const state = s.tick >= stop(s) ? '已停表' : '秒表';
    p.text(state + '  ' + fixed(seconds(elapsed)) + ' s', 596, 444, amber, 26);
  }
  if (review) {
    p.text('车头 ' + fixed(cm(s, s.tick)) + ' cm', 887, 444, mint, 22);
    return;
  }
  p.text('拖字母选点 · 拖车回放', 876, 430, mint, 21, 313);
  p.text(
    s.task ? '每 0.16 秒慢放一拍' : '车头过 A 自动开始计时',
    876,
    462,
    paper,
    19,
    304,
  );
}
function graph(p: Pen, s: Tape) {
  const X = (t: number) => 102 + 1480 * t;
  const Y = (v: number) => 428 - v * 83;
  p.rect(14, 18, 1032, 453, paper, 22);
  p.text('速度与时间', 40, 53, ink, 26, 243, 'left');
  p.text(
    '实线为理论速度 · 彩色点标出区间平均速度对应的时刻',
    1012,
    53,
    teal,
    20,
    715,
    'right',
  );
  for (let v = 0; v <= 4; v++) {
    p.line(102, Y(v), 1008, Y(v), tube, 2);
    p.text(String(v), 73, Y(v), ink, 18);
  }
  for (let i = 0; i <= 6; i++) {
    const x = X(i / 10);
    p.line(x, Y(4), x, Y(0), tube, 2);
    p.text(fixed(i / 10, 1), x, 450, ink, 19);
  }
  p.arrow(102, Y(0), 1015, Y(0), muted, 2);
  p.arrow(102, Y(0), 102, Y(4) - 14, muted, 2);
  p.text('m/s', 47, 88, muted, 18);
  p.text('s', 1029, 428, muted, 18);
  p.line(X(0), Y(1), X(seconds(s.tick)), Y(speed(s, s.tick)), teal, 5);
  const { ab, bc } = measure(s);
  function mark(
    v: number,
    t: number,
    label: string,
    color: string,
    dy: number,
  ) {
    const x = X(t);
    const y = Y(v);
    p.c.setLineDash([5, 6]);
    p.line(x, y, x, Y(0), color, 2);
    p.c.setLineDash([]);
    p.dot(x, y, 8, color);
    const u = MathUtils.clamp(x, 222, 879);
    p.text(
      label + '  ' + fixed(t) + ' s · ' + fixed(v, 3) + ' m/s',
      u,
      y + dy,
      color,
      21,
    );
  }
  if (s.tick >= s.B) {
    mark(ab.v, ab.mid, 'AB', blue, -38);
  }
  if (s.task && s.tick >= s.C) {
    mark(bc.v, bc.mid, 'BC', red, 36);
  }
}
export function draw(
  p: Pen,
  s: Tape,
  lens: Scale,
  phase: number,
  mode: 'history' | 'question' | boolean,
  plot: boolean,
) {
  if (plot) {
    graph(p, s);
    return;
  }
  const masked = mode === 'question';
  const current = masked ? { ...s, tick: 0 } : s;
  track(p, current, current.tick + phase, masked);
  paperStrip(p, current, lens, masked, mode === true);
  info(p, current, masked, typeof mode === 'string');
}
