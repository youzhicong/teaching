import type { Pen } from '../mistakes/paint';
import type { Flask } from './model';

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
import { capacity, fixed, positions, read, sight, target } from './model';
import { filled, lineHeight, outline, rim } from './shape';

const liquid = 'rgb(48 164 213)';
const white = 'rgb(255 255 255 / 84%)';
const shade = 'rgb(23 71 73 / 16%)';
const mark = 196;
const axis = 613;
const front = 709;
const eyeX = 872;
export function eyeAt(f: Flask) {
  // 缩放整张近景，确保最低点、视线交点和眼睛始终共线。
  const offset = capacity - f.volume;
  const angle = ((eyeX - axis) / (front - axis)) * (capacity - target(1));
  const unit = Math.min(48, 116 / (Math.abs(offset) + angle));
  const eyeDistance = angle * unit;
  const center = mark + offset * unit;
  const y = center - eyeDistance * f.eye;
  const projection = mark + (target(f.eye) - f.volume) * unit;
  return { x: eyeX, y, center, eyeDistance, projection };
}
export function eyeFromY(f: Flask, y: number) {
  const { center, eyeDistance } = eyeAt(f);
  const d = (center - y) / eyeDistance;
  if (d > 0.5) {
    return 1;
  }
  return d < -0.5 ? -1 : 0;
}
function neck(p: Pen, y?: number) {
  const { c, rect, line, text } = p;
  const left = axis - (front - axis);
  const fill = c.createLinearGradient(left, 0, front, 0);
  fill.addColorStop(0, 'rgb(153 188 206 / 49%)');
  fill.addColorStop(0.23, 'rgb(234 249 255 / 36%)');
  fill.addColorStop(0.72, glass);
  fill.addColorStop(1, 'rgb(113 175 202 / 52%)');
  rect(left, 61, front - left, 251, fill);
  if (y !== undefined) {
    const water = c.createLinearGradient(0, y, 0, 311);
    water.addColorStop(0, 'rgb(83 195 229 / 76%)');
    water.addColorStop(1, 'rgb(40 148 211 / 85%)');
    c.beginPath();
    c.moveTo(left, y - 25);
    c.bezierCurveTo(left + 10, y, axis - 35, y, axis, y);
    c.bezierCurveTo(axis + 35, y, front - 10, y, front, y - 25);
    c.lineTo(front, 312);
    c.lineTo(left, 312);
    c.closePath();
    c.fillStyle = water;
    c.fill();
    c.beginPath();
    c.moveTo(left, y - 25);
    c.bezierCurveTo(left + 10, y, axis - 35, y, axis, y);
    c.bezierCurveTo(axis + 35, y, front - 10, y, front, y - 25);
    c.strokeStyle = blue;
    c.lineWidth = 3;
    c.stroke();
  }
  for (const x of [left, front]) {
    line(x, 61, x, 312, steel, 4);
    line(x - 6, 61, x - 6, 312, white, 3);
  }
  line(left - 11, mark, front + 13, mark, red, 3);
  text('刻线', left - 27, mark - 18, red, 17);
}
// 只投影凹液面最低点与刻线，先让学生依据眼前的现象判断，再展开剖面。
export function drawSight(p: Pen, f: Flask) {
  const { c, rect, text, line } = p;
  rect(10, 4, 940, 423, white, 20);
  c.save();
  c.translate(280, 218);
  c.scale(1.53, 1.53);
  c.translate(-axis, -mark);
  neck(p, eyeAt(f).projection);
  c.restore();
  line(487, 47, 487, 385, shade, 2);
  text('观察位置  /  ' + sight(f.eye), 545, 74, teal, 24, 357, 'left');
  text('看上去对线了吗？', 545, 145, ink, 32, 357, 'left');
  text(
    f.eye ? '如果改成平视，液面在哪里？' : '液面最低点和刻线还重合吗？',
    545,
    208,
    ink,
    24,
    357,
    'left',
  );
  text(
    f.eye ? '先记录猜想，再切换到「平视」。' : '点「展开剖面」核对实际体积。',
    545,
    258,
    muted,
    20,
    357,
    'left',
  );
  rect(535, 306, 353, 63, ink, 13);
  text('视差示意   ·   读数已遮住', 711, 337, white, 22);
}
function magnify(p: Pen, f: Flask, show: boolean) {
  const { c, rect, text, line, dot, oval } = p;
  const t = read(f);
  const eye = eyeAt(f);
  const here = f.volume >= 247;
  const y = eye.center;
  const { projection, eyeDistance } = eye;
  rect(464, 4, 486, 369, white, 19);
  text('瓶颈放大', 491, 33, ink, 22, 185, 'left');
  text(sight(f.eye) + '  ·  拖动眼睛', 923, 33, teal, 18, 201, 'right');
  neck(p, here ? y : undefined);
  if (here) {
    if (show && f.eye) {
      c.setLineDash([4, 5]);
      line(axis, y, front + 38, y, teal, 2.6);
      c.setLineDash([]);
    }
    c.setLineDash([8, 5]);
    line(axis, y, eye.x, eye.y, ink, 2.6);
    c.setLineDash([]);
    dot(axis, y, 6, ink);
    dot(front, projection, 8, amber);
    dot(front, projection, 3, ink);
    line(eye.x + 49, 85, eye.x + 49, 304, shade, 4);
    for (const i of [-1, 0, 1]) {
      dot(eye.x + 49, y - i * eyeDistance, 4, muted);
    }
    oval(eye.x, eye.y + 4, 37, 24, shade);
    oval(eye.x, eye.y, 37, 23, paper, teal, 2.6);
    dot(eye.x - 10, eye.y - 4 * f.eye, 16, teal);
    dot(eye.x - 12, eye.y - 4 * f.eye, 9, ink);
    dot(eye.x - 16, eye.y - 5 - 4 * f.eye, 4, paper);
    const aligned = t.apparent === 1;
    text(
      '当前视线下  ·  ' + positions[t.apparent],
      705,
      343,
      aligned ? teal : ink,
      21,
    );
  } else {
    text('液面未到瓶颈', 828, 162, ink, 19, 188);
    text(f.volume ? '粗加至 249 mL' : '先转入样液', 828, 216, teal, 19, 188);
    text('红线是容量瓶唯一的刻度', 705, 343, muted, 19);
  }
}
function bottle(p: Pen, f: Flask, phase: number, action: string) {
  const { c, line, oval, rect, path } = p;
  const x = 318;
  const base = 349;
  const sy = 305 / rim;
  const sx = 23;
  const y = (h: number) => base - sy * h;
  function contour(points: typeof outline) {
    return [
      ...points.map((a) => [x - sx * a.radius, y(a.height)]),
      ...[...points].reverse().map((a) => [x + sx * a.radius, y(a.height)]),
    ];
  }
  oval(x, base + 6, 100, 12, shade);
  c.save();
  if (action === 'mix' && phase < 1) {
    c.translate(x, base - 153);
    c.rotate(Math.sin(phase * 4 * Math.PI) * 0.23);
    c.translate(-x, 153 - base);
  }
  const glassColor = c.createLinearGradient(x - 86, 0, x + 85, 0);
  glassColor.addColorStop(0, 'rgb(68 150 175 / 36%)');
  glassColor.addColorStop(0.38, white);
  glassColor.addColorStop(0.65, glass);
  glassColor.addColorStop(1, 'rgb(40 111 137 / 45%)');
  path(contour(outline), glassColor);
  c.strokeStyle = steel;
  c.lineWidth = 2.5;
  c.stroke();
  if (f.volume) {
    const points = filled(f.volume);
    const top = points.at(-1);
    if (top) {
      const tint = c.createLinearGradient(0, y(top.height), 0, base);
      tint.addColorStop(0, f.mixed ? liquid : 'rgb(189 236 251 / 72%)');
      tint.addColorStop(1, liquid);
      path(contour(points), tint);
      oval(x, y(top.height), top.radius * sx, 3, liquid);
    }
  }
  line(x - 5, y(rim) + 4, x - 5, y(11), white, 3);
  oval(x, y(rim), 13, 4, paper, steel);
  const v = y(lineHeight);
  line(x - 15, v, x + 15, v, red, 3);
  rect(x - 49, base - 73, 98, 48, white, 7);
  p.text('250 mL', x, base - 49, ink, 20);
  if (f.mixed) {
    rect(x - 8, 31, 16, 22, teal, 3);
    rect(x - 18, 23, 36, 11, ink, 4);
  }
  c.restore();
  if (phase < 1 && action === 'drop') {
    oval(x, 5 + phase * phase * 39, 4, 6, blue);
  }
  if (phase < 1 && action === 'water') {
    for (let i = 0; i < 3; i++) {
      const k = ((i + phase * 2) % 3) / 3;
      oval(x, 4 + k * k * 40, 4, 6, blue);
    }
  }
}
export function drawFlask(
  p: Pen,
  f: Flask,
  show: boolean,
  phase: number,
  action: string,
) {
  const { c, text, line, rect } = p;
  const t = read(f);
  const y = 349 - (305 * lineHeight) / rim;
  c.setLineDash([6, 7]);
  line(337, y, 464, 65, muted, 2);
  line(337, y, 464, 307, muted, 2);
  c.setLineDash([]);
  if (!f.basic) {
    rect(9, 10, 208, 151, white, 16);
    text('样液 125.00 mL', 113, 38, ink, 19);
    text('起初 25.00 mmol', 113, 68, muted, 17);
    text('原杯剩余', 113, 102, muted, 17);
    text(fixed(t.residue) + ' mmol', 113, 132, t.residue ? red : teal, 21);
    p.tube(
      109,
      344,
      134,
      145,
      { full: 0.77, film: 0.04, empty: 0 }[f.cup],
      liquid,
    );
    text(
      { full: '待转移', film: '杯壁挂液', empty: '已洗涤' }[f.cup],
      109,
      178,
      ink,
      18,
    );
    if (f.cup === 'film') {
      for (const d of [0, 1, 2]) {
        p.oval(50 + d * 56, 236 + d * 25, 3, 5, blue);
      }
    }
  } else {
    rect(8, 10, 201, 347, white, 15);
    text('对线方法', 109, 46, ink, 23);
    for (const [i, label] of [
      '平视刻线',
      '看凹面最低点',
      '每滴 0.05 mL',
    ].entries()) {
      text(label, 109, 95 + 39 * i, muted, 19);
    }
    line(29, 212, 187, 212, shade, 2);
    text('目标体积', 109, 256, muted, 17);
    text('250 mL', 109, 297, teal, 28);
  }
  bottle(p, f, phase, action);
  magnify(p, f, show);
  rect(10, 387, 940, 40, ink, 12);
  const status = f.mixed ? '已摇匀' : '未摇匀';
  let caption = '模拟计量  ' + fixed(f.volume) + ' mL     ·     ' + status;
  if (!f.volume) {
    caption = '转入样液后，观察烧杯壁与容量瓶内的液体';
  } else if (show) {
    caption += '     ·     平视' + positions[t.side];
    if (!f.basic) {
      caption += '     ·     均值 ' + fixed(t.concentration, 5) + ' mol/L';
    }
  } else if (f.aligned !== undefined) {
    caption += '     ·     上次' + sight(f.aligned) + '定容';
  } else {
    caption += '     ·     1 滴按 0.05 mL 计';
  }
  text(caption, 480, 407, white, 19, 918);
}
