import type { Pen } from '../mistakes/paint';
import type { Drop } from './model';

import { fixed } from '../flask/model';
import {
  amber,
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
  aimResult,
  clock,
  height as dropHeight,
  end,
  energy,
  gateDistance,
  gates,
  modes,
  position,
  seconds,
  stamp,
} from './model';
export const width = 1060;
export const height = 490;
const orange = 'rgb(201 81 10)';
const ghost = 'rgb(201 221 218)';
const pale = 'rgb(238 248 247)';
const top = 82;
const floor = 376;
const scale = 60;
const origin = 151;
const start = 100;
const span = 904;
const timeline = 460;
const vertical = (s: Drop, y: number) =>
  top + ((floor - top) * y) / dropHeight(s);
const gateAt = (n: number) => top + scale * gateDistance(n);
export function snap(
  s: Drop,
  key: 'aim' | 'gate' | 'tick',
  x: number,
  y: number,
) {
  if (key === 'gate') {
    return gates.reduce((p, n) =>
      Math.abs(gateAt(n) - y) < Math.abs(gateAt(p) - y) ? n : p,
    );
  }
  if (key === 'aim') {
    return Math.min(80, Math.max(0, Math.round((x - origin) / 6)));
  }
  return Math.max(
    0,
    Math.min(end(s), Math.round(((x - start) * end(s)) / span)),
  );
}
export function target(s: Drop, x: number, y: number) {
  if (y > 434 && y < 486 && x > start - 15 && x < start + span + 15) {
    return 'tick';
  }
  if (s.task === 1 && Math.abs(y - gateAt(s.gate)) < 23 && x > 136 && x < 660) {
    return 'gate';
  }
  if (
    s.task === 2 &&
    !s.seen &&
    x > origin - 18 &&
    x < origin + 498 &&
    Math.abs(y - floor) < 38
  ) {
    return 'aim';
  }
}
function glint(p: Pen, x: number, y: number, color: string) {
  p.oval(x, y, 15, 15, paper, ink, 1);
  p.ball(x, y, 14, color);
  p.dot(x - 5, y - 5, 3, paper);
}
function backdrop(p: Pen, s: Drop) {
  const g = p.c.createLinearGradient(0, 40, 0, floor);
  g.addColorStop(0, pale);
  g.addColorStop(1, 'rgb(222 237 243)');
  p.rect(4, 4, 679, 419, paper, 16);
  p.rect(14, 53, 658, 334, g, 10);
  const total = dropHeight(s);
  const labels = 5;
  for (let n = 0; n <= labels; n++) {
    const y = vertical(s, (total * n) / labels);
    p.line(79, y, 658, y, ghost, 1.6);
    p.text(fixed((n * total) / labels, 2), 66, y, muted, 17, 54, 'right');
  }
  for (let i = 0; i <= 50; i++) {
    const y = top + ((floor - top) * i) / 50;
    p.line(77, y, i % 5 ? 85 : 92, y, steel, 1.4);
  }
  p.line(77, top, 77, floor, muted, 2);
  p.rect(79, floor + 15, 583, 7, ink, 3);
  if (s.task === 2) {
    for (let i = 0; i <= 8; i++) {
      const x = origin + i * scale;
      p.line(x, top, x, floor, ghost, 1);
      p.line(x, floor + 15, x, floor + 22, muted, 2);
      p.text(i + ' m', x, 409, ink, 16, 49);
    }
  } else {
    p.text('下降距离 / m', 20, 29, ink, 20, 160, 'left');
    p.text('地面', 622, 409, muted, 16, 80);
  }
}
function trackX(s: Drop, b: boolean) {
  if (s.task === 1) {
    return 350;
  }
  if (s.task === 2) {
    return b ? origin : 101;
  }
  return b ? 505 : 233;
}
function mechanism(
  p: Pen,
  s: Drop,
  n: number,
  trail: boolean,
  masked: boolean,
  history: boolean,
) {
  const projectile = s.task === 2;
  const single = s.task === 1;
  const active = clock(s);
  if (projectile) {
    p.text('甲直落', 26, 29, blue, 22, 110, 'left');
    p.text('乙水平 ' + s.speed + ' m/s', 166, 29, orange, 22, 190, 'left');
    p.text('推迟 ' + stamp(s, s.lag), 650, 29, ink, 21, 180, 'right');
    const aim = origin + 6 * s.aim;
    const color = teal;
    p.oval(aim, 390, 24, 6, glass, color, 4);
    if (!s.seen) {
      p.arrow(aim, 348, aim, 370, color, 3);
      p.rect(aim - 32, 319, 64, 26, color, 6);
      p.text(fixed(s.aim / 10, 1) + ' m', aim, 332, paper, 16, 60);
    } else {
      p.line(aim, 364, aim, 382, teal, 3);
    }
    p.line(origin + 18, top, origin + 28 + 8 * s.speed, top, orange, 3);
    p.arrow(origin + 26, top, origin + 33 + 8 * s.speed, top, orange, 3);
  } else if (single) {
    const y = gateAt(s.gate);
    const color = active.crossed ? teal : red;
    p.text(
      '光电门距起点 ' + fixed(active.distance, 3) + ' m',
      658,
      29,
      ink,
      23,
      352,
      'right',
    );
    for (const x of [175, 525]) {
      p.rect(x - 8, 64, 16, floor - 49, steel, 5);
      p.rect(x - 4, 65, 4, floor - 54, paper, 3);
      p.rect(x - 44, floor + 4, 88, 10, ink, 4);
      p.rect(x - 19, y - 14, 38, 28, ink, 5);
      p.dot(x, y, 7, color);
    }
    p.line(188, y, 512, y, color, 3);
    p.rect(542, y - 18, 109, 36, color, 9);
    p.text(history ? '光电门' : '↕ 移动门', 596, y, paper, 19, 100);
    p.text(masked ? '先预测' : (modes[s.mode] ?? ''), 346, 409, ink, 17, 252);
  } else {
    p.text('甲 · 静止释放', 235, 29, blue, 22, 165);
    let condition = '乙 · 初速 ' + s.push + ' m/s';
    if (s.task >= 3) {
      condition = '乙 · 制动 ' + s.brake + '%';
    }
    p.text(condition, 506, 29, orange, 22, 228);
    p.text('g = ' + s.g + ' m/s²', 230, 409, muted, 18, 220);
    if (s.task >= 3) {
      p.text('乙 ' + s.mass + ' kg', 490, 409, muted, 18, 129);
    }
  }
  for (const b of single ? [true] : [false, true]) {
    const x = trackX(s, b);
    const color = b ? orange : blue;
    const m = position(s, b, n);
    const bx = x + m.x * scale;
    const by = vertical(s, m.y);
    p.rect(x - 19, 54, 38, 8, ink, 3);
    p.rect(x - 10, 60, 20, 6, steel, 2);
    if (b && s.brake) {
      for (const sign of [-1, 1]) {
        const bar = x + sign * 49;
        p.rect(bar - 8, 76, 16, floor - 70, steel, 5);
        for (let i = 0; i < 10; i++) {
          p.rect(bar - 9, 83 + i * 29, 18, 11, ink, 2);
        }
      }
      if (!m.landed) {
        p.arrow(x + 26, by + 10, x + 26, by - 7 - s.brake * 0.65, red, 4);
      }
    }
    if (trail && !masked) {
      p.c.save();
      p.c.setLineDash([6, 5]);
      p.c.strokeStyle = color;
      p.c.lineWidth = 2;
      p.c.beginPath();
      for (let i = 0; i <= Math.ceil(n); i++) {
        const mark = position(s, b, Math.min(i, n));
        p.c.lineTo(x + mark.x * scale, vertical(s, mark.y));
      }
      p.c.stroke();
      p.c.restore();
      for (let i = b ? s.lag : 0; i < n; i += 2) {
        const mark = position(s, b, i);
        if (!mark.landed) {
          p.oval(
            x + mark.x * scale,
            vertical(s, mark.y),
            5,
            5,
            paper,
            color,
            2,
          );
        }
      }
    }
    const radius = 10 + (11 * m.y) / dropHeight(s);
    p.oval(bx, floor + 14, radius, 4, 'rgb(20 61 67 / 19%)');
    glint(p, bx, by, b ? amber : blue);
    if (m.waiting) {
      p.text('等待', bx + 11, by + 38, orange, 17, 90);
    }
    if (m.landed && !masked) {
      p.text('落地', bx, by - 29, color, 18, 78);
    }
  }
  if (projectile && !masked && n >= s.lag) {
    const b = position(s, true, n);
    const y = vertical(s, b.y);
    p.c.setLineDash([5, 6]);
    p.line(110, y, origin + b.x * scale - 15, y, teal, 1.6);
    p.c.setLineDash([]);
  }
}
function row(p: Pen, label: string, value: string, y: number, color = ink) {
  p.rect(716, y - 20, 321, 41, pale, 9);
  p.text(label, 731, y, muted, 19, 122, 'left');
  p.text(value, 1023, y, color, 23, 161, 'right');
}
function chart(p: Pen, s: Drop) {
  const x = 762;
  const y = 356;
  const w = 247;
  const h = 114;
  const last = end(s);
  for (let i = 0; i <= 2; i++) {
    p.line(x, y - (h * i) / 2, x + w, y - (h * i) / 2, ghost, 1.5);
  }
  p.line(x, y, x, y - h, muted, 2);
  p.line(x, y, x + w, y, muted, 2);
  p.text('m', 736, y - h, muted, 17);
  p.text('0', 738, y, muted, 17);
  p.text(stamp(s, last), x + w, y + 19, muted, 17, 107, 'right');
  const at = (n: number) => x + (n * w) / last;
  const ordinate = (b: boolean, n: number) =>
    y - (h * position(s, b, n).y) / dropHeight(s);
  for (const b of [false, true]) {
    const color = b ? orange : blue;
    p.c.strokeStyle = color;
    p.c.lineWidth = b ? 3.5 : 6;
    p.c.beginPath();
    for (let i = 0; i <= s.seen; i++) {
      p.c.lineTo(at(i), ordinate(b, i));
    }
    p.c.stroke();
    p.dot(at(s.tick), ordinate(b, s.tick), b ? 5 : 8, color);
  }
  p.line(at(s.tick), y - h, at(s.tick), y, ink, 1.6);
}

function timingMarkers(p: Pen, s: Drop) {
  const c = clock(s);
  function pointer(frame: number, side: number, label: string, color: string) {
    const y = vertical(s, position(s, true, frame).y);
    const x = 350 + side * 102;
    p.oval(350, y, 18, 18, 'transparent', color, 2);
    p.line(350 + side * 19, y, 350 + side * 47, y, color, 2);
    p.rect(x - 54, y - 15, 108, 30, color, 6);
    p.text(label + ' ' + fixed(seconds(frame)), x, y, paper, 16, 101);
  }
  if (c.start && s.tick >= c.start) {
    pointer(c.start, -1, '启动', blue);
  }
  if (c.stop !== undefined) {
    pointer(c.stop, 1, '停表', c.stop === s.gate ? teal : red);
  }
}
function dashboard(p: Pen, s: Drop, reveal: boolean, history: boolean) {
  const a = position(s, false);
  const b = position(s);
  const title =
    ['下落观测', '光电计时', '水平抛出', '能量转化', '机械能'][s.task] ?? '';
  p.text(title, 720, 35, ink, 25, 164, 'left');
  p.text(stamp(s), 1031, 35, teal, 30, 146, 'right');
  if (!s.task) {
    row(p, '甲下降', fixed(a.y, 3) + ' m', 88, blue);
    row(p, '乙下降', fixed(b.y, 3) + ' m', 137, orange);
    row(p, '乙竖直速度', fixed(b.vy, 3) + ' m/s', 186);
    p.text('下降距离随时间变化', 875, 404, ink, 19, 310);
    chart(p, s);
  } else if (s.task === 1) {
    const c = clock(s);
    p.rect(716, 68, 321, 128, ink, 13);
    p.text('记录用时', 736, 94, paper, 18, 112, 'left');
    let status = '待启动';
    if (c.stopped) {
      status = '已停表';
    } else if (c.running) {
      status = '计时中';
    }
    p.text(status, 1017, 94, amber, 18, 100, 'right');
    p.text(fixed(c.time) + ' s', 876, 151, paper, 50, 270);
    row(p, '小球下降', fixed(b.y, 3) + ' m', 229);
    row(
      p,
      '光束状态',
      c.crossed ? '已通过' : '未通过',
      280,
      c.crossed ? teal : orange,
    );
    if (reveal && c.crossed && c.measured !== undefined) {
      row(p, '反算 g', fixed(c.measured) + ' m/s²', 333, teal);
    } else {
      row(p, '光电门', fixed(c.distance, 3) + ' m', 333);
    }
    let hint = '计时从哪里开始？';
    if (s.mode === 3 && !c.stopped) {
      hint = '球心过光束时按下停表';
    }
    if (c.stopped) {
      hint = '计时停止时，球在哪里？';
      if (reveal && c.stop !== undefined) {
        hint = '停表位置 ' + fixed(position(s, true, c.stop).y, 3) + ' m';
      }
    }
    p.text(hint, 876, 388, ink, 21, 312);
  } else if (s.task === 2) {
    row(p, '乙水平位移', fixed(b.x) + ' m', 87, orange);
    row(p, '甲下降', fixed(a.y, 3) + ' m', 138, blue);
    row(p, '乙下降', fixed(b.y, 3) + ' m', 189, orange);
    row(p, '乙飞行时间', fixed(b.t) + ' s', 240, ink);
    row(p, '预测落点', fixed(s.aim / 10, 1) + ' m', 291, teal);
    let note = '两球的高度相同吗？';
    if (!s.seen && !history) {
      note = '拖落点环后再释放';
    }
    if (b.landed) {
      note = aimResult(s);
    }
    p.rect(716, 332, 321, 66, ink, 12);
    p.text(note, 876, 366, amber, 24, 296);
  } else {
    row(p, '乙下降', fixed(b.y, 3) + ' m', 84);
    row(p, '剩余高度', fixed(dropHeight(s) - b.y, 3) + ' m', 132);
    row(p, '竖直速度', fixed(b.vy, 3) + ' m/s', 180, orange);
    const e = energy(s);
    const bars = [
      ['动能', e.kinetic, orange],
      ['势能', e.potential, blue],
      ['耗散', e.lost, teal],
    ] as const;
    for (const [i, [label, value, color]] of bars.entries()) {
      const y = 237 + 51 * i;
      p.text(label, 722, y, ink, 19, 58, 'left');
      p.rect(774, y - 9, 151, 18, ghost, 8);
      p.rect(774, y - 9, Math.max(0, (151 * value) / e.initial), 18, color, 8);
      p.text(
        reveal ? fixed(value) + ' J' : '？',
        1032,
        y,
        color,
        19,
        97,
        'right',
      );
    }
    p.text('初始机械能 ' + fixed(e.initial) + ' J', 878, 394, ink, 20, 312);
  }
}
export function draw(
  p: Pen,
  state: Drop,
  phase: number,
  show: 'history' | 'question' | boolean,
  trail: boolean,
) {
  const masked = show === 'question';
  const history = show === 'history';
  const s = masked ? { ...state, tick: 0, seen: 0, stop: undefined } : state;
  const limit = history ? s.seen : end(s);
  const n = Math.min(limit, s.tick + (masked ? 0 : phase));
  backdrop(p, s);
  mechanism(p, s, n, trail, masked, history);
  p.rect(700, 4, 354, 419, paper, 16);
  if (masked) {
    p.text('请先预测', 877, 126, teal, 31);
    p.text(
      [
        '哪一球先落地？',
        '计时误差如何影响 g？',
        '两球会同时落地吗？',
        '动能怎样变化？',
        '机械能会守恒吗？',
      ][s.task] ?? '',
      876,
      211,
      ink,
      22,
      316,
    );
    p.text('揭晓后可比较两组的记录', 875, 287, muted, 18, 304);
    return;
  }
  if (s.task === 1 && (show === true || history)) {
    timingMarkers(p, s);
  }
  dashboard(p, s, show === true || history, history);
  p.text(history ? '回放' : '拖动', 46, timeline, paper, 19, 70);
  p.line(start, timeline, start + span, timeline, steel, 6);
  const xAt = (i: number) => start + (span * i) / end(s);
  p.line(start, timeline, xAt(s.seen), timeline, amber, 5);
  for (let i = 0; i <= end(s); i += 2) {
    const x = xAt(i);
    p.line(x, timeline - 7, x, timeline + 7, paper, 1.5);
    if (i % 10 === 0) {
      p.text(fixed(seconds(i), 1), x, timeline + 20, paper, 14);
    }
  }
  p.dot(xAt(s.tick), timeline, 10, amber);
  p.text('s', 1040, timeline, paper, 20);
}
