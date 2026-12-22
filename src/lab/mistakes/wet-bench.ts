import type { Settings } from './case';
import type { Pen } from './paint';

import { solution } from './diagnosis';
import {
  amber,
  blue,
  brown,
  glass,
  ink,
  muted,
  paper,
  red,
  sky,
  steel,
  teal,
} from './paint';
import { head, lineTone, mint, shade, tag } from './worktop';

function stand(p: Pen) {
  const { line, rect, c, oval } = p;
  oval(255, 329, 195, 8, 'rgb(17 55 61 / 12%)');
  rect(64, 313, 349, 13, ink, 6);
  const post = c.createLinearGradient(105, 0, 119, 0);
  post.addColorStop(0, ink);
  post.addColorStop(0.4, paper);
  post.addColorStop(1, steel);
  rect(105, 54, 14, 259, post, 4, steel, 1);
  line(112, 122, 229, 122, muted, 8);
  rect(96, 110, 32, 24, shade, 5);
  p.dot(112, 122, 6, steel);
}
export function filterBench(
  p: Pen,
  values: Settings,
  checked: boolean,
  progress: number,
) {
  const { c, path, line, dot, rect, oval, text } = p;
  const [tear, level] = values;
  const spill = level > 7;
  const dirty = tear || spill;
  const fraction = checked ? 1 : progress / 100;
  const flowing = progress > 0;
  const edge = 7.5;
  const x = 268;
  const base = 175;
  const top = base - level * 10;
  const edgeY = base - edge * 10;
  head(p, '粗盐溶液过滤', '拖动液位把手 · 每次换新杯');
  stand(p);
  rect(x - 8, 168, 16, 56, glass, 4, steel, 2);
  path(
    [
      [x - 127, 59],
      [x + 127, 59],
      [x + 8, 175],
      [x - 8, 175],
    ],
    glass,
  );
  oval(x, 59, 127, 10, glass, steel);
  for (const d of [-1, 1]) {
    line(x + d * 127, 59, x + d * 8, 175, steel, 3);
  }
  const water = c.createLinearGradient(x, top, x, base);
  water.addColorStop(0, 'rgb(219 170 99 / 75%)');
  water.addColorStop(1, 'rgb(160 108 61 / 93%)');
  path(
    [
      [x - level * 10, top],
      [x + level * 10, top],
      [x, base],
    ],
    water,
  );
  oval(x, top, level * 10, Math.min(6, level), 'rgb(240 200 141)');
  for (const d of [-1, 1]) {
    const gap = tear && d > 0 ? 20 : 0;
    line(x + d * 75, edgeY, x + gap, base - gap, paper, 10);
    line(x + d * 75, edgeY, x + gap, base - gap, ink, 3);
  }
  for (let i = 0; i < Math.max(5, level * 4); i++) {
    const depth = 6 + Math.abs(Math.cos(i * 3.51)) * (level * 10 - 6);
    dot(x + Math.sin(i * 17) * depth * 0.76, base - depth, 2.3, brown);
  }
  if (spill) {
    line(x + 78, edgeY - 4, x + 7, base + 4, brown, 4);
  }
  if (tear) {
    p.arrow(376, 182, x + 16, 167, red);
    text('破口', 402, 184, red, 16);
  }
  c.setLineDash([4, 6]);
  line(x + 73, edgeY, 482, edgeY, red, 1.5);
  c.setLineDash([]);
  text('纸边', 506, edgeY, red, 15);
  for (let i = 1; i <= 10; i++) {
    const y = base - 10 * i;
    line(440, y, i % 5 ? 448 : 456, y, steel, 2);
  }
  line(432, 75, 432, 165, ink, 3);
  line(x + level * 10, top, 429, top, teal, 2);
  tag(p, 432, top, level + ' 格', 58);
  const fill = Math.max(0, (fraction - 0.13) / 0.87);
  const fluid = dirty ? 'rgb(177 137 82)' : sky;
  p.tube(x, 309, 136, 97, fill * 0.62, fluid);
  if (flowing || checked) {
    for (let i = 0; i < 4; i++) {
      const t = ((i + fraction * 8) % 4) / 4;
      const y = 180 + (124 - fill * 56) * t;
      oval(x, y, 3, 4.7, dirty ? brown : blue);
    }
  }
  if (dirty) {
    for (let i = 0; i < Math.floor(29 * fill); i++) {
      dot(
        x + 57 * Math.sin(i * 4),
        303 - 47 * fill * Math.abs(Math.cos(i * 5)),
        2.4,
        brown,
      );
    }
  }
  text('接收杯局部放大', 582, 37, ink, 20, 270, 'left');
  const cx = 724;
  const cy = 166;
  oval(cx, cy, 101, 101, paper, lineTone, 4);
  c.save();
  c.beginPath();
  c.arc(cx, cy, 96, 0, Math.PI * 2);
  c.clip();
  const y = cy + 96 - fill * 153;
  rect(cx - 100, y, 200, 160, fluid);
  oval(cx, y, 100, 5, dirty ? 'rgb(220 191 130)' : mint);
  if (dirty) {
    for (let i = 0; i < 50; i++) {
      dot(
        cx + 94 * Math.sin(i * 4),
        y + 9 + Math.abs(Math.cos(i * 3.213)) * 135,
        2 + (i % 4),
        brown,
      );
    }
  }
  c.restore();
  line(796, 238, 829, 271, muted, 12);
  let result = '待换杯过滤';
  if (flowing) {
    result = '收集滤液中…';
  } else if (checked) {
    result = dirty ? '滤液浑浊' : '滤液澄清';
  }
  text(result, 724, 300, ink, 24);
  text('观察杯中是否有悬浮颗粒', 724, 330, muted, 16);
}

export function titrate(p: Pen, values: Settings, drop: number) {
  const [reading, bubble] = values;
  const { actual, ph, tint } = solution(values);
  const { c, line, oval, rect, text, path, dot } = p;
  head(p, '强酸强碱滴定', '25 ℃ · 两者均为 0.1 mol/L');
  stand(p);
  const x = 248;
  const level = 61 + (reading - 19.5) * 51;
  rect(x - 16, 47, 32, 112, glass, 4, steel);
  rect(x - 12, level, 24, 159 - level, 'rgb(135 211 242 / 65%)', 3);
  for (let i = 0; i <= 15; i++) {
    const y = 61 + 5.1 * i;
    line(x + 16, y, x + (i % 5 ? 9 : 2), y, ink, 1.5);
    if (i % 5 === 0) {
      text((19.5 + i * 0.1).toFixed(1), x + 45, y, muted, 13);
    }
  }
  line(x - 15, level, x + 15, level, blue, 2);
  rect(x - 5, 156, 10, 35, glass, 4, steel);
  rect(x - 22, 153, 44, 11, teal, 4);
  if (drop > 0 && drop < 1) {
    oval(x, 192 + drop * drop * 78, 4, 6, blue);
  }
  const left = x - 19;
  const right = x + 19;
  path(
    [
      [left, 201],
      [left, 231],
      [x - 72, 302],
      [x + 72, 302],
      [right, 231],
      [right, 201],
    ],
    glass,
  );
  for (const d of [-1, 1]) {
    line(x + 19 * d, 201, x + 19 * d, 231, steel, 2.5);
    line(x + 19 * d, 231, x + 72 * d, 302, steel, 2.5);
    line(x + 72 * d, 302, x + 66 * d, 310, steel, 2.5);
  }
  line(x - 66, 310, x + 66, 310, steel, 3);
  oval(x, 201, 21, 4, glass, steel, 2);
  const color =
    'rgb(' +
    Math.round(204 + 35 * tint) +
    ' ' +
    Math.round(234 - 153 * tint) +
    ' ' +
    Math.round(244 - 85 * tint) +
    ')';
  path(
    [
      [x - 41, 266],
      [x + 41, 266],
      [x + 66, 302],
      [x + 62, 307],
      [x - 62, 307],
      [x - 66, 302],
    ],
    color,
  );
  oval(x, 266, 41, 6, color);
  line(x - 37, 265, x - 58, 298, 'rgb(255 255 255 / 68%)', 6);
  text('读数差', 402, 76, muted, 16);
  text(reading.toFixed(2) + ' mL', 402, 103, ink, 22);
  text(
    bubble ? '原有气泡占 0.30 mL' : '初始尖端无气泡',
    408,
    140,
    bubble ? red : teal,
    16,
  );
  tag(p, 411, 181, '滴入 0.05 mL', 153);
  text('实际入瓶', 410, 223, muted, 16);
  text(actual.toFixed(2) + ' mL', 410, 252, ink, 22);
  text(
    tint ? '酚酞 · 粉红色' : '酚酞 · 无色',
    412,
    290,
    tint ? red : muted,
    16,
  );
  text('酸液 20.00 mL', 225, 344, ink, 16);
  text('等量点附近', 582, 37, muted, 18, 143, 'left');
  text('pH ' + ph.toFixed(2), 863, 37, teal, 24, 145, 'right');
  const gx = (v: number) => 609 + (v - 19) * 126;
  const gy = (v: number) => 254 - 13 * v;
  rect(581, 62, 287, 231, paper, 10);
  for (const n of [0, 4, 7, 10, 14]) {
    line(609, gy(n), 861, gy(n), lineTone, 1);
    text(String(n), 595, gy(n), muted, 12);
  }
  for (const n of [19, 19.5, 20, 20.5, 21]) {
    line(gx(n), 72, gx(n), 254, lineTone, 1);
    text(String(n), gx(n), 274, muted, 13);
  }
  c.beginPath();
  for (let i = 0; i <= 400; i++) {
    const dose = 19 + i / 200;
    c.lineTo(gx(dose), gy(solution([dose, 0, 0]).ph));
  }
  c.strokeStyle = teal;
  c.lineWidth = 3;
  c.stroke();
  c.setLineDash([4, 5]);
  line(gx(actual), gy(ph), gx(actual), 254, red, 1.5);
  c.setLineDash([]);
  dot(gx(actual), gy(ph), 9, paper);
  dot(gx(actual), gy(ph), 6, red);
  dot(gx(actual), gy(ph), 3, amber);
  text('实际滴入碱液体积 / mL', 724, 320, ink, 17);
}
