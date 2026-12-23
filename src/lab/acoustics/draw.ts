import type { Pen } from '../mistakes/paint';
import type { Acoustics, Key } from './model';

import { fixed } from '../flask/model';
import { amber, blue, ink, muted, paper, steel, teal } from '../mistakes/paint';
import {
  arrival,
  cycles,
  end,
  estimate,
  measured,
  mode,
  pulse,
  ready,
  seconds,
  speed,
  stamp,
  tasks,
  waveStep,
} from './model';

export const width = 1060;
export const height = 490;
const light = 'rgb(223 245 239)';
const grid = 'rgb(206 225 222)';
const coral = 'rgb(198 83 26)';
const glow = 'rgb(255 238 207)';
const zero = 152;
const right = 1004;
const wall = (d: number) => 96 + 3.2 * d;
const time = (n: number) => zero + ((right - zero) * n) / end;
const slider = (v: number) => 530 + v * 3.4;
export function target(s: Acoustics, x: number, y: number): Key | undefined {
  if (y >= 434 && y <= 485 && x >= zero - 22 && x <= right + 22) {
    return 'tick';
  }
  if (!s.task) {
    if (y > 47 && y < 217 && Math.abs(x - wall(s.distance)) < 42) {
      return 'distance';
    }
    if (y >= 267 && y <= 399 && s.seen && x >= zero && x <= time(s.seen) + 12) {
      return 'mark';
    }
  }
  if (s.task === 1 && x >= 940 && x <= 1025 && y >= 58 && y <= 216) {
    return 'amplitude';
  }
  if (s.task === 2 && y >= 184 && y <= 225 && x >= 100 && x <= 960) {
    return 'velocity';
  }
}
function clamp(v: number, min: number, max: number) {
  return Math.max(min, Math.min(max, Math.round(v)));
}
export function snap(s: Acoustics, k: Key, x: number, y: number) {
  switch (k) {
    case 'amplitude':
      return 25 * clamp((230 - y) / 40, 1, 4);
    case 'distance':
      return 17 * clamp((x - wall(0)) / (17 * 3.2), 2, 16);
    case 'velocity':
      return 5 * clamp((x - 530) / 17, -24, 24);
    default: {
      const t = ((x - zero) * end) / (right - zero);
      return k === 'mark' ? clamp(t, 1, s.seen) : clamp(t, 0, end);
    }
  }
}
function speaker(p: Pen, x: number, y: number, n: number) {
  p.oval(x, y + 36, 37, 6, grid);
  p.rect(x - 26, y - 30, 45, 63, ink, 8);
  p.rect(x - 22, y - 27, 36, 55, muted, 6);
  p.ball(x - 4, y - 14, 7, amber);
  p.dot(x - 4, y + 9, 14, ink);
  p.oval(x - 4, y + 9, 11 + Math.sin(n) * 1.3, 11 + Math.sin(n) * 1.3, steel);
  p.dot(x - 4, y + 9, 5, ink);
}
function microphone(p: Pen, x: number, y: number, active: boolean) {
  p.rect(x - 4, y + 7, 8, 23, muted, 3);
  p.rect(x - 20, y + 27, 40, 6, ink, 3);
  p.rect(x - 12, y - 27, 24, 41, ink, 12);
  p.rect(x - 8, y - 23, 16, 26, steel, 8);
  for (let i = 0; i < 4; i++) {
    p.line(x - 10, y - 17 + 5 * i, x + 10, y - 17 + 5 * i, ink, 1.8);
  }
  p.dot(x, y + 8, 4, active ? amber : steel);
}
function echo(
  p: Pen,
  s: Acoustics,
  n: number,
  history: boolean,
  masked: boolean,
) {
  const x = wall(s.distance);
  const pulseNow = pulse(s, n);
  const back = n >= arrival(s) / 2;
  p.text(history ? '反射墙' : '左右拖动反射墙', 828, 33, muted, 19, 190);
  p.rect(54, 172, 952, 10, steel, 4);
  for (let i = 0; i <= 16; i++) {
    const u = wall(17 * i);
    p.line(u, 181, u, 183 + (i % 2 ? 5 : 10), ink, 2);
    if (i % 2 === 0) {
      p.text(masked ? '·' : 17 * i + ' m', u, 209, muted, 17, 86);
    }
  }
  p.rect(x, 60, 26, 114, ink, 5);
  for (let i = 0; i < 6; i++) {
    p.rect(x + 3, 64 + i * 18, 20, 15, i % 2 ? amber : coral, 2);
  }
  p.rect(x - 44, 45, 109, 33, ink, 10);
  p.text(
    masked ? '墙面' : '↔ ' + s.distance + ' m',
    x + 10,
    61,
    paper,
    18,
    100,
  );
  speaker(p, 74, 97, n * 2);
  microphone(p, 92, 141, n >= arrival(s));
  p.arrow(103, 92, x - 8, 92, teal, 3);
  p.arrow(x - 8, 141, 112, 141, coral, 3);
  if (n <= arrival(s)) {
    const u = wall(pulseNow.x);
    const y = back ? 141 : 92;
    p.ball(u, y, 10, back ? coral : teal);
    for (let i = 1; i < 4; i++) {
      const v = u + (back ? 1 : -1) * 9 * i;
      if (v > 95 && v < x) {
        p.line(v, y - 9 + i, v, y + 9 - i, back ? coral : teal, 3);
      }
    }
  }
  const tag = masked ? '预测回声' : pulseNow.phase;
  const left = x < 540 ? 630 : 233;
  p.text(tag, left, 117, back ? coral : teal, 23, 133);
  p.text('声速 340 m/s', left + 161, 117, muted, 19, 166);
}
function oscillator(p: Pen, s: Acoustics, n: number, masked: boolean) {
  speaker(p, 104, 119, n * 2);
  p.text('↕ 拖动振幅', 901, 32, muted, 18, 144);
  p.line(979, 70, 979, 190, steel, 6);
  for (let i = 1; i <= 4; i++) {
    p.line(957, 230 - i * 40, 1000, 230 - i * 40, muted, 2);
  }
  p.ball(979, 230 - s.amplitude * 1.6, 13, teal);
  const a = s.amplitude / 100;
  const spacing = 420 * waveStep(s);
  for (let d = (n * 16) % spacing; d < 293; d += spacing) {
    p.c.beginPath();
    p.c.arc(122, 119, 18 + d, -0.25, 0.25);
    p.c.strokeStyle = teal;
    p.c.lineWidth = 2 + 4 * a;
    p.c.stroke();
  }
  p.rect(478, 65, 404, 110, light, 14);
  p.text(
    masked ? '先比较两组声音' : Math.floor(cycles(s, n) + 1e-6) + ' 次',
    680,
    101,
    ink,
    36,
    359,
  );
  const logged = s.mode ? '1.00 s' : stamp(s);
  p.text(
    masked ? '关注音调和强弱' : '实际 ' + stamp(s) + ' · 记录 ' + logged,
    680,
    147,
    teal,
    21,
    371,
  );
  p.text(
    masked ? '振动计数' : '振动计数 · 相对振幅 ' + s.amplitude + '%',
    254,
    206,
    muted,
    18,
    350,
  );
}
function doppler(p: Pen, s: Acoustics, n: number, masked: boolean) {
  const t = seconds(n);
  const x = 445 + 1.5 * s.velocity * t;
  p.text('340 m/s · 每 44 周期画一道波面', 842, 32, muted, 18, 346);
  p.c.save();
  p.c.beginPath();
  p.c.rect(41, 54, 973, 107);
  p.c.clip();
  // 固定每个波面的圆心，不让已发射的波面跟着声源走。
  for (let i = 0; i * waveStep(s) <= t; i++) {
    const born = i * waveStep(s);
    p.c.beginPath();
    p.c.arc(
      445 + 1.5 * s.velocity * born,
      113,
      1.5 * speed * (t - born),
      0,
      Math.PI * 2,
    );
    p.c.strokeStyle = teal;
    p.c.lineWidth = 2.5;
    p.c.stroke();
  }
  p.c.restore();
  p.rect(43, 161, 973, 7, steel, 3);
  speaker(p, x, 105, n);
  for (const dx of [-18, 13]) {
    p.dot(x + dx, 152, 10, ink);
    p.dot(x + dx, 152, 4, steel);
  }
  if (s.velocity) {
    p.arrow(x, 62, x + 45 * Math.sign(s.velocity), 62, coral, 5);
  }
  microphone(p, 955, 120, t >= 1);
  p.rect(910, 55, 87, 30, paper, 8);
  p.text(t >= 1 ? '已接收' : '待接收', 954, 71, ink, 17, 81);
  p.text('远离', 68, 202, muted, 18, 78);
  p.text('靠近', 992, 202, muted, 18, 75);
  p.line(122, 201, 938, 201, steel, 5);
  for (let i = -4; i <= 4; i++) {
    const u = slider(30 * i);
    p.line(u, 190, u, 211, ink, 2);
  }
  p.ball(slider(s.velocity), 201, 12, coral);
  if (!masked) {
    const v = s.mode ? -s.velocity : s.velocity;
    p.text(
      '现场 ' + s.velocity + ' m/s · 记录 ' + v + ' m/s',
      490,
      32,
      ink,
      20,
      275,
    );
  }
}
function signal(p: Pen, y: number, x: number, level: number, color: string) {
  p.c.beginPath();
  for (let i = -17; i <= 17; i++) {
    p.c.lineTo(
      x + i,
      y - level * Math.sin(i * 1.3 + 1.57) * Math.exp((-i * i) / 70),
    );
  }
  p.c.strokeStyle = color;
  p.c.lineWidth = 3;
  p.c.stroke();
}
function scope(
  p: Pen,
  s: Acoustics,
  detail: boolean,
  reveal: boolean,
  history: boolean,
) {
  p.rect(5, 237, 1050, 248, paper, 15);
  const isEcho = s.task === 0;
  const available = ready(s);
  const show = detail && available;
  const label = isEcho ? '回波记录 · 时间 / s' : '波形局部 · 10 ms';
  p.text(label, 35, 264, ink, 20, 259, 'left');
  let note = mode(s);
  if (!s.task && s.mark) {
    note += ' · 计时 ' + stamp(s, s.mark);
  }
  if (reveal && available) {
    note +=
      ' · 现场 ' +
      fixed(measured(s)) +
      ' / 估算 ' +
      fixed(estimate(s)) +
      (s.task ? ' Hz' : ' m');
  }
  p.text(note, 1016, 264, coral, 20, 721, 'right');
  const a = show ? 315 : 343;
  const b = 377;
  const baseline = (y: number, t: string, color: string) => {
    p.text(t, 76, y, color, 20, 113);
    p.line(zero, y, right, y, steel, 1.6);
  };
  for (let i = 0; i <= 10; i++) {
    const u = time(i * 4);
    p.line(u, 287, u, 405, grid, 1.5);
    if (i % 2 === 0) {
      p.text(
        isEcho ? fixed(i * 0.2, 1) + ' s' : i + ' ms',
        u,
        419,
        muted,
        16,
        74,
      );
    }
  }
  baseline(a, '现场', teal);
  if (show) {
    baseline(b, '记录推算', coral);
  }
  if (isEcho) {
    signal(p, a, zero, 26, teal);
    if (s.seen >= arrival(s)) {
      signal(p, a, time(arrival(s)), 21, teal);
    }
    if (show) {
      const x = time((estimate(s) * 40) / speed);
      signal(p, b, zero, 26, coral);
      if (x <= right) {
        signal(p, b, x, 21, coral);
      } else {
        p.text(
          '回声在 ' + fixed((2 * estimate(s)) / speed) + ' s →',
          885,
          b - 8,
          coral,
          17,
          224,
        );
      }
    }
    if (s.mark) {
      const x = time(s.mark);
      p.line(x, 288, x, 404, blue, 3);
      p.dot(x, 292, 6, blue);
    }
    p.line(time(s.tick), 286, time(s.tick), 406, amber, 2);
    if (!s.mark && !history) {
      p.text('观察回声后，点波形放置计时游标', 691, 381, muted, 20, 544);
    }
  } else if (s.task === 1 || s.tick >= 20) {
    function wave(y: number, hz: number, c: string) {
      const amp = ((show ? 25 : 50) * s.amplitude) / 100;
      p.c.beginPath();
      for (let i = 0; i <= 1000; i++) {
        p.c.lineTo(
          zero + ((right - zero) * i) / 1000,
          y - amp * Math.sin((2 * Math.PI * hz * i) / 100000),
        );
      }
      p.c.lineWidth = 3;
      p.c.strokeStyle = c;
      p.c.stroke();
    }
    wave(a, measured(s), teal);
    if (show) {
      wave(b, estimate(s), coral);
    }
  } else {
    p.text('声波还未传到右侧听者', 576, 320, muted, 22, 506);
  }
  p.text(history ? '同步回放' : '拖动时间', 76, 459, ink, 18, 114);
  p.line(zero, 459, right, 459, grid, 6);
  p.line(zero, 459, time(s.tick), 459, teal, 6);
  p.oval(time(s.tick), 459, 10, 10, amber, ink, 2);
}
export function draw(
  p: Pen,
  s: Acoustics,
  phase: number,
  show: 'history' | 'question' | boolean,
  detail: boolean,
) {
  const masked = show === 'question';
  const history = show === 'history';
  const state = masked ? { ...s, tick: 0, seen: 0, mark: undefined } : s;
  const n = state.tick + (masked ? 0 : phase);
  p.rect(5, 5, 1050, 224, paper, 15);
  p.rect(19, 17, 142, 33, light, 9);
  p.text(tasks[s.task]?.[0] ?? '', 90, 33, teal, 21, 128);
  if (!masked) {
    p.text(stamp(s), 233, 33, ink, 23, 126);
  }
  if (!s.task) {
    echo(p, state, n, history, masked);
  } else if (s.task === 1) {
    oscillator(p, state, n, masked);
  } else {
    doppler(p, state, n, masked);
  }
  if (masked) {
    p.rect(5, 237, 1050, 248, paper, 15);
    p.rect(410, 275, 240, 54, glow, 12);
    p.text('先听，再猜', 530, 302, coral, 27, 220);
    p.text(
      [
        '哪组回声更早？',
        '强弱改变时，音调也改变了吗？',
        '靠近听者时音调升高还是降低？',
      ][s.task] ?? '',
      530,
      374,
      ink,
      29,
      880,
    );
    p.text(
      '点上方「听现场」，再请学生说明判断依据。',
      530,
      437,
      muted,
      21,
      822,
    );
    return;
  }
  scope(p, s, detail, history || show === true, history);
}
