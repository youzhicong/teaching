import type { Apparatus, Side } from './apparatus';
import type { Point } from './drawing';

import { marks, weight } from './apparatus';
import { Desk } from './drawing';

const steel = [
  'rgb(38 62 72)',
  'rgb(153 185 195)',
  'rgb(239 250 255)',
  'rgb(147 172 181)',
  'rgb(81 101 113)',
  'rgb(200 212 207)',
  'rgb(40 65 75)',
];
const brass = [
  'rgb(105 66 24)',
  'rgb(248 198 107)',
  'rgb(255 241 187)',
  'rgb(208 155 67)',
  'rgb(134 82 30)',
  'rgb(255 218 126)',
  'rgb(112 64 20)',
];
const enamel = [
  'rgb(6 56 55)',
  'rgb(17 137 137)',
  'rgb(105 203 194)',
  'rgb(8 116 105)',
  'rgb(9 60 57)',
  'rgb(23 124 119)',
  'rgb(6 49 46)',
];
const ink = 'rgb(18 61 66)';
export interface RigView {
  yaw: number;
  pitch: number;
  angle: number;
  guides: boolean;
  hover: number;
}
export interface Pin extends Point {
  side: Side;
  index: number;
  sign: number;
}

// 工件的坐标按相邻挂孔的间距归一化，命中检测和绘制共用同一份投影。
export function apparatusView(
  c: CanvasRenderingContext2D,
  w: number,
  h: number,
  rig: Apparatus,
  view: RigView,
) {
  const s = Math.min(w / 25.3, h / 12.7);
  const d = new Desk(c, w, h, view.yaw, view.pitch, s);
  d.cy = h * 0.427;
  const pt = (x: number, y: number, z = 0) => d.point(x, y, z);
  const origin = pt(0, 0);
  const cos = Math.cos(view.angle);
  const sin = Math.sin(view.angle);
  const at = (x: number, y = 0, z = 0) =>
    pt(x * cos - y * sin, y * cos + x * sin, z);
  const a = at(1);
  const theta = Math.atan2(a.y - origin.y, a.x - origin.x);
  const px = Math.hypot(a.x - origin.x, a.y - origin.y);
  const size = Math.max(13, Math.min(19, s * 0.45));
  function rect(
    x: number,
    y: number,
    width: number,
    height: number,
    r: number,
    fill: CanvasGradient | string,
    border?: string,
  ) {
    c.beginPath();
    c.roundRect(x, y, width, height, r);
    c.fillStyle = fill;
    c.fill();
    if (border) {
      c.lineWidth = 1;
      c.strokeStyle = border;
      c.stroke();
    }
  }
  function ellipse(
    p: Point,
    rx: number,
    ry: number,
    fill: CanvasGradient | string,
  ) {
    c.beginPath();
    c.ellipse(p.x, p.y, rx, ry, 0, 0, Math.PI * 2);
    c.fillStyle = fill;
    c.fill();
  }
  function cylinder(
    top: Point,
    width: number,
    height: number,
    palette: string[],
  ) {
    const ry = Math.max(1.2, width * 0.088);
    const bottom = { ...top, y: top.y + height };
    const color = d.gradient(top.x - width / 2, 0, width, 0, palette);
    ellipse(bottom, width / 2, ry, palette[0] ?? ink);
    c.fillStyle = color;
    c.fillRect(top.x - width / 2, top.y, width, height);
    ellipse({ ...bottom, y: bottom.y - 1 }, width / 2, ry, color);
    ellipse(
      top,
      width / 2,
      ry,
      d.gradient(top.x - width / 2, 0, width, 0, [
        palette[3] ?? ink,
        palette[2] ?? 'white',
        palette[1] ?? ink,
      ]),
    );
  }
  const ground = pt(0, -5.45, -0.3);
  d.shadow({ ...ground, x: ground.x + 0.55 * s }, 5.7 * s, 0.83 * s);
  d.shadow(ground, 3.85 * s, 0.6 * s);
  const base = (y: number) => [
    pt(-3.4, y, 1.1),
    pt(3.4, y, 1.1),
    pt(3.4, y, -1.6),
    pt(-3.4, y, -1.6),
  ];
  const front = pt(-3.4, -5.15, 1.1);
  for (const x of [-2.85, 2.85]) {
    cylinder(pt(x, -5.28, 0.85), 0.66 * s, 0.24 * s, steel);
  }
  d.polygon(base(-5.38), 'rgb(10 48 47)', 'rgb(8 46 46)', 2);
  d.polygon(
    [front, pt(3.4, -5.15, 1.1), pt(3.4, -5.38, 1.1), pt(-3.4, -5.38, 1.1)],
    d.gradient(front.x, front.y, s * 6.8, 0, enamel),
    ink,
  );
  d.polygon(
    base(-5.15),
    d.gradient(front.x, front.y, 5 * s, -s, [
      'rgb(12 105 103)',
      'rgb(78 176 169)',
      'rgb(19 110 109)',
      'rgb(14 77 75)',
    ]),
    ink,
  );
  for (const x of [-2.83, 2.83]) {
    const b = pt(x, -5.1, 0);
    ellipse(b, 0.17 * s, 0.07 * s, 'rgb(57 82 81)');
    ellipse({ ...b, y: b.y - 2 }, 0.16 * s, 0.06 * s, 'rgb(198 216 204)');
  }
  d.metal(pt(0, -5, -0.5), pt(0, 0.16, -0.5), 0.42 * s, steel);
  cylinder(pt(0, -4.55, -0.5), 1.2 * s, 0.6 * s, enamel);
  cylinder(pt(0, -4.45, -0.5), 0.79 * s, 0.2 * s, brass);
  d.metal(pt(0, -4.76, -0.5), pt(0.88, -4.76, -0.5), 0.11 * s, steel);
  cylinder(pt(0.86, -4.59, -0.5), 0.32 * s, 0.32 * s, brass);
  const dial = pt(0, 0, -0.45);
  c.save();
  c.translate(dial.x, dial.y);
  c.beginPath();
  c.arc(0, 0, 2.65 * s, -2.06, -1.08);
  c.lineTo(0.6 * s, -0.44 * s);
  c.lineTo(-0.6 * s, -0.44 * s);
  c.closePath();
  c.fillStyle = 'rgb(255 253 240)';
  c.fill();
  c.strokeStyle = 'rgb(56 86 81)';
  c.stroke();
  for (let i = -8; i <= 8; i++) {
    c.save();
    c.rotate(i * 0.052);
    c.fillStyle = i ? 'rgb(37 64 70)' : 'rgb(197 52 26)';
    c.fillRect(-0.8, -2.62 * s, i ? 1.4 : 3, s * (i % 2 ? 0.14 : 0.26));
    c.restore();
  }
  c.restore();
  cylinder(pt(0, 0.41, -0.5), 0.98 * s, 1.27 * s, enamel);
  d.metal(pt(0, 0, -0.5), at(0, 0, 0.36), 0.31 * s, brass);
  const pins: Pin[] = [];
  const knob = at(11.55 + rig.trim * 0.13);
  if (!rig.mounted) {
    d.jewel(origin, 0.3 * s, brass);
    d.text(pt(0, 1.05), '支点', ink, size);
    return { pins, knob, s, origin };
  }
  d.line(pt(-11.85, 0), pt(11.85, 0), 1.7, 'rgb(77 119 120 / 0.667)', true);
  d.line(at(0, 0, -0.19), at(0, 2.49, -0.19), 3, 'rgb(216 65 32)');
  for (const sign of [-1, 1]) {
    const end = sign === 1 ? knob : at(-11.55);
    d.metal(at(sign * 10.35), at(sign * 12.04), 0.145 * s, steel);
    for (let i = 0; i < 17; i++) {
      const x = sign * (10.55 + i * 0.089);
      d.line(at(x, 0.09), at(x - 0.035, -0.09), 1, 'rgb(53 68 72)');
    }
    c.save();
    c.translate(end.x, end.y);
    c.rotate(theta);
    rect(
      -0.22 * px,
      -0.33 * s,
      0.44 * px,
      0.66 * s,
      2,
      d.gradient(0, -0.33 * s, 0, 0.66 * s, brass),
      'rgb(96 70 33)',
    );
    for (let i = -2; i <= 2; i++) {
      c.fillStyle = 'rgb(83 46 16 / 0.502)';
      c.fillRect(i * 0.069 * px, -0.28 * s, 1, 0.56 * s);
    }
    c.restore();
  }
  for (const sign of [-1, 1]) {
    const first = sign * 10.6;
    d.polygon(
      [
        at(first, 0.82, 0.08),
        at(first, 0.82, -0.28),
        at(0, 0.82, -0.28),
        at(0, 0.82, 0.08),
      ],
      'rgb(255 233 180)',
      'rgb(153 101 44)',
      1,
    );
  }
  c.save();
  c.translate(origin.x, origin.y);
  c.rotate(theta);
  rect(
    -10.58 * px,
    -0.83 * s,
    21.16 * px,
    1.37 * s,
    3,
    d.gradient(0, -s, 0, 1.7 * s, [
      'rgb(174 100 40)',
      'rgb(255 238 184)',
      'rgb(246 211 144)',
      'rgb(223 171 96)',
      'rgb(187 113 50)',
    ]),
    'rgb(113 66 18)',
  );
  for (let i = 0; i < 21; i++) {
    c.fillStyle = i % 2 ? 'rgb(137 73 35 / 0.071)' : 'rgb(255 253 198 / 0.161)';
    c.fillRect(-10.53 * px, (-0.76 + i * 0.061) * s, 21.06 * px, 1);
  }
  for (const i of [-1, 1]) {
    rect(
      (i === 1 ? 10.34 : -10.58) * px,
      -0.84 * s,
      0.24 * px,
      1.4 * s,
      2,
      d.gradient(0, -s, 0, 1.7 * s, steel),
    );
  }
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.font = 'bold ' + Math.max(12, s * 0.4) + 'px Arial';
  for (let i = -marks; i <= marks; i++) {
    if (!i) {
      continue;
    }
    c.fillStyle = 'rgb(38 31 23)';
    c.fillRect(i * px - 0.8, -0.83 * s, 1.6, 0.18 * s);
    c.fillText(String(Math.abs(i) * 2), i * px, -0.46 * s);
    if (i < marks) {
      c.fillRect((i + 0.5) * px - 0.6, -0.83 * s, 1.1, 0.1 * s);
    }
    const pin = {
      ...at(i),
      side: i < 0 ? ('left' as const) : ('right' as const),
      index: Math.abs(i),
      sign: Math.sign(i),
    };
    pins.push(pin);
    const r = 0.146 * s;
    c.beginPath();
    c.arc(i * px, 0, r, 0, 2 * Math.PI);
    c.fillStyle = d.gradient(0, -r, 0, r, brass);
    c.fill();
    c.beginPath();
    c.arc(i * px, 0, 0.095 * s, 0, 2 * Math.PI);
    c.fillStyle = 'rgb(57 41 28)';
    c.fill();
    if (i === view.hover) {
      c.beginPath();
      c.arc(i * px, 0, 0.29 * s, 0, Math.PI * 2);
      c.lineWidth = 3;
      c.strokeStyle = 'rgb(11 131 112)';
      c.stroke();
    }
  }
  c.restore();
  d.jewel(origin, 0.43 * s, enamel);
  d.jewel(origin, 0.32 * s, brass);
  d.jewel(origin, 0.16 * s, steel);
  d.line(at(-0.1, 0.01), at(0.1, -0.01), 2, 'rgb(46 67 74)');
  for (const pin of pins) {
    const arm = rig[pin.side];
    if (!arm.count || arm.distance !== pin.index) {
      continue;
    }
    const side = pin.sign;
    const color = side < 0 ? 'rgb(9 104 99)' : 'rgb(181 73 23)';
    const width = 1.03 * s;
    const y = pin.y + 0.86 * s;
    d.shadow({ ...pin, y: ground.y }, 1.2 * s, 0.22 * s);
    c.beginPath();
    c.moveTo(pin.x, pin.y);
    c.bezierCurveTo(
      pin.x - 0.24 * s,
      pin.y - 0.1 * s,
      pin.x - 0.19 * s,
      pin.y + 0.39 * s,
      pin.x,
      pin.y + 0.43 * s,
    );
    c.lineTo(pin.x, y);
    c.strokeStyle = 'rgb(41 61 66)';
    c.lineWidth = 0.084 * s;
    c.stroke();
    c.lineWidth = 0.035 * s;
    c.strokeStyle = 'rgb(232 243 237)';
    c.stroke();
    for (let i = 0; i < arm.count; i++) {
      const p = { ...pin, y: y + i * 0.52 * s };
      cylinder(p, width, 0.44 * s, brass);
      cylinder({ ...p, y: p.y + 0.05 * s }, width * 1.01, 0.07 * s, steel);
      rect(
        p.x - 0.33 * s,
        p.y + 0.13 * s,
        0.66 * s,
        0.255 * s,
        2,
        'rgb(105 66 27 / 0.533)',
      );
      c.fillStyle = 'rgb(255 244 204)';
      c.font = 'bold ' + Math.max(8, s * 0.22) + 'px Arial';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText('50 g', p.x, p.y + 0.26 * s);
    }
    if (view.guides) {
      const start = at(0, 1.55);
      const end = at(side * arm.distance, 1.55);
      d.line(start, end, 2.2, color);
      for (const q of [start, end]) {
        d.line({ ...q, y: q.y - 6 }, { ...q, y: q.y + 6 }, 2, color);
      }
      d.text(
        at((side * arm.distance) / 2, 1.55),
        arm.distance * 2 + ' cm',
        color,
        size,
        0,
        -16,
      );
      const tail = { ...pin, x: pin.x + side * 0.72 * s, y: y - 0.23 * s };
      const head = { ...tail, y: tail.y + arm.count * 0.51 * s };
      d.line(tail, head, 3, color);
      d.polygon(
        [
          { ...head, x: head.x - 6 },
          { ...head, x: head.x + 6 },
          { ...head, y: head.y + 10 },
        ],
        color,
      );
      d.text(
        { ...pin, y: y + arm.count * 0.52 * s + 0.39 * s },
        arm.count * weight + ' N',
        color,
        size,
      );
    }
  }
  if (rig.trim || (!rig.left.count && !rig.right.count)) {
    d.text(knob, '调平螺母', ink, size, -1.05 * s, -1.1 * s);
    d.line(
      { ...knob, x: knob.x - 0.4 * s, y: knob.y - 0.96 * s },
      { ...knob, y: knob.y - 0.41 * s },
      1.5,
      ink,
    );
  }
  return { pins, knob, s, origin };
}
