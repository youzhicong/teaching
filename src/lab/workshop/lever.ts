import type { Arm } from './balance';
import type { Desk, Point } from './drawing';

const gold = ['#935425', '#fac969', '#fff0a0', '#c57322', '#74381a'];
const teal = ['#07384b', '#138b9e', '#77ede0', '#087b82', '#074651'];
const red = ['#8e391d', '#f37b31', '#ffe19a', '#ea5f1d', '#952b0c'];
const steel = ['#384257', '#b7c6c5', '#fffbf0', '#8b949a', '#373341'];

function weight(d: Desk, p: Point, count: number, side: number) {
  const s = d.scale;
  const c = d.ctx;
  const palette = side > 0 ? red : teal;
  const gap = 0.34 * s;
  const first = p.y + s * 0.67;
  const hook = { ...p, y: first };
  d.metal(p, hook, s * 0.048, steel);
  d.dot(p, 0.11 * s, '#fcf8e8', '#284052', 2);
  d.jewel(p, 0.075 * s, palette);
  const width = 0.69 * s;
  const h = 0.29 * s;
  const left = p.x - width / 2;
  const end = first + count * gap;
  d.shadow({ ...p, y: d.cy + 2.16 * s }, s * 0.78, s * 0.14);
  for (let i = 0; i < count; i++) {
    const top = first + i * gap;
    c.beginPath();
    c.roundRect(left, top, width, h, s * 0.065);
    c.fillStyle = d.gradient(left, top, width, 0, palette);
    c.fill();
    c.strokeStyle = '#55340591';
    c.lineWidth = 1;
    c.stroke();
    d.line(
      { ...p, x: left + 0.06 * s, y: top + 0.055 * s },
      { ...p, x: left + width - 0.06 * s, y: top + 0.055 * s },
      1.8,
      '#ffffffaa',
    );
  }
  const bottom = { ...p, y: end + 0.22 * s };
  d.text(
    bottom,
    count + ' N',
    side > 0 ? '#ad410b' : '#065968',
    Math.max(13, s * 0.24),
  );
  return { x: p.x, top: p.y, bottom: bottom.y, width: width + 16 };
}

export function drawLever(
  d: Desk,
  left: Arm,
  right: Arm,
  angle: number,
  arrows: boolean,
  preview = false,
) {
  const s = d.scale;
  const c = d.ctx;
  const foot = d.point(0, -2.12, 0);
  d.shadow(foot, s * 2, s * 0.35);
  const base = [
    d.point(-1.44, -2, 0.63),
    d.point(1.44, -2, 0.63),
    d.point(1.44, -2, -0.63),
    d.point(-1.44, -2, -0.63),
  ];
  d.polygon(
    base.map((p) => ({ ...p, y: p.y + 0.16 * s })),
    '#152d33',
    '#173f48',
    4,
  );
  d.polygon(base, d.gradient(foot.x - s, foot.y, s * 2, 0, teal), '#164351', 3);
  const front = d.point(0, 0.74, 0.32);
  const a = d.point(-0.65, -1.95, 0.32);
  const b = d.point(0.65, -1.95, 0.32);
  d.polygon(
    [a, b, front],
    d.gradient(a.x, a.y, b.x - a.x, 0, steel),
    '#616062',
    2,
  );
  d.polygon(
    [
      d.point(-0.33, -1.68, 0.32),
      d.point(0.33, -1.68, 0.32),
      d.point(0, -0.3, 0.32),
    ],
    '#1b5060',
    '#b4af9d',
    2,
  );
  const mark = (x: number, y = 0, z = 0.33) =>
    d.point(
      x * Math.cos(angle) - y * Math.sin(angle),
      0.74 + x * Math.sin(angle) + y * Math.cos(angle),
      z,
    );
  d.line(mark(-6.7), mark(6.7), 1.3, '#79623c77', true);
  const horizontal = (x: number) => d.point(x, 0.74, 0.33);
  d.line(horizontal(-6.75), horizontal(6.75), 1.4, '#744a2d91', true);
  d.polygon(
    [
      mark(-6.35, 0.26),
      mark(6.35, 0.26),
      mark(6.35, 0.26, -0.23),
      mark(-6.35, 0.26, -0.23),
    ],
    '#ffeeae',
    '#643315',
    1,
  );
  d.polygon(
    [
      mark(-6.35, -0.26),
      mark(6.35, -0.26),
      mark(6.35, 0.26),
      mark(-6.35, 0.26),
    ],
    d.gradient(front.x - 3 * s, front.y, 8 * s, s, [
      '#ba7726',
      '#ffe7a2',
      '#e8ad49',
      '#ffdc7a',
    ]),
    '#653c17',
    2,
  );
  const ticks: Point[] = [];
  for (let i = -6; i <= 6; i++) {
    const pin = mark(i, -0.12);
    ticks.push(pin);
    if (!i) {
      continue;
    }
    d.dot(pin, 0.075 * s, '#553d25', '#ffdd9c', 1.3);
    d.line(mark(i, 0.26), mark(i, 0.08), 2, '#4c391e');
    if (!preview) {
      d.text(
        mark(i, 0.53),
        String(Math.abs(i)),
        '#3e3624',
        Math.max(12, s * 0.26),
      );
    }
  }
  d.dot(front, s * 0.28, '#0b4350', '#e3b260', 2);
  d.jewel(front, s * 0.17, gold);
  const arms = [left, right].map((arm, i) => {
    const side = i === 0 ? -1 : 1;
    const pin = mark(side * arm.distance, -0.12);
    if (arrows && !preview) {
      const start = mark(0, 1.09);
      const end = mark(side * arm.distance, 1.09);
      const ink = i === 0 ? '#0c737b' : '#b44511';
      const mid = mark((side * arm.distance) / 2, 1.09);
      d.line(start, end, 2, ink);
      for (const q of [start, end]) {
        d.line({ ...q, y: q.y - 5 }, { ...q, y: q.y + 5 }, 2, ink);
      }
      d.text(mid, arm.distance + ' 格', ink, Math.max(13, s * 0.24), 0, -15);
      const top = { ...pin, x: pin.x + s * 0.5, y: pin.y + s * 0.34 };
      const bottom = { ...top, y: top.y + s * arm.count * 0.38 };
      d.line(top, bottom, 3, ink);
      d.polygon(
        [
          { ...bottom, x: bottom.x - 5 },
          { ...bottom, x: bottom.x + 5 },
          { ...bottom, y: bottom.y + 10 },
        ],
        ink,
      );
    }
    return weight(d, pin, arm.count, side);
  });
  // 距离为刻度读数，倾斜时实际力臂还要乘 cosθ。
  c.setLineDash([]);
  return { ticks, arms };
}
