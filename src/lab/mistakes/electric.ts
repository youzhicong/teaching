import type { Mistake, Settings } from './case';
import type { Pen } from './paint';

import { circuit, meterType } from './diagnosis';
import { amber, blue, ink, muted, paper, red, steel, teal } from './paint';
import { head, status, tag } from './worktop';

function bulb(p: Pen, x: number, y: number, on: boolean) {
  const { c, dot, line } = p;
  if (on) {
    const light = c.createRadialGradient(x, y, 15, x, y, 65);
    light.addColorStop(0, 'rgb(255 215 59 / 90%)');
    light.addColorStop(1, 'rgb(255 195 48 / 0%)');
    dot(x, y, 65, light);
  }
  dot(x, y, 30, ink);
  dot(x, y, 27, on ? amber : 'rgb(220 229 233)');
  line(x - 18, y + 18, x + 18, y - 18, ink, 3.5);
  line(x - 18, y - 18, x + 18, y + 18, ink, 3.5);
}
function contact(p: Pen, x: number, y: number, on: boolean, label: string) {
  const { dot, line, text } = p;
  line(x - 33, y, x + 33, y, paper, 10);
  line(x - 33, y, x + 33, on ? y : y - 27, on ? teal : red, 5);
  for (const d of [-1, 1]) {
    dot(x + d * 33, y, 7, ink);
    dot(x + d * 33, y, 4, amber);
  }
  text(label, x, y + 26, ink, 16);
}
export function electric(
  p: Pen,
  ex: Mistake,
  values: Settings,
  meter: boolean,
  observation: string,
) {
  const { line, rect, text, c, dot } = p;
  const [a, b, d] = values;
  const parallel = ex.illustration === 'parallel';
  const voltage = meterType(ex) === 'V';
  const tripped = meter && !voltage && !!a && !!d;
  const closed = meter ? !!d && !tripped : !!a;
  head(
    p,
    meter ? '直流仪表测量' : '双灯电路排查',
    meter ? '点开关验证 · 仅限模拟' : '点击图中接点和总开关',
  );
  const left = 63;
  const right = 483;
  const top = 102;
  const bottom = 277;
  line(left, top, right, top, muted, 5);
  line(left, top, left, bottom, red, 5);
  line(right, top, right, bottom, blue, 5);
  line(right, bottom, left, bottom, muted, 5);
  rect(111, bottom - 22, 132, 44, ink, 8);
  rect(111, bottom - 22, 34, 44, amber, 6);
  text('+', 128, bottom, ink, 20);
  text('电源', 180, bottom, paper, 17);
  text('−', 226, bottom, paper, 20);
  contact(p, 376, bottom, closed, tripped ? '模拟保护' : '总开关');
  if (!meter) {
    const { first, second } = circuit(ex, values);
    if (parallel) {
      line(left, 191, right, 191, muted, 5);
      for (const x of [left, right]) {
        dot(x, 191, 6, ink);
      }
    }
    const y = parallel ? 191 : top;
    const x = parallel ? 177 : 328;
    contact(p, parallel ? 177 : 137, top, !!b, '接点甲');
    contact(p, x, y, !!d, '接点乙');
    bulb(p, parallel ? 353 : 224, top, first);
    bulb(p, parallel ? 353 : 416, y, second);
    status(
      p,
      [
        '连接方式|' + (parallel ? '并联' : '串联'),
        '甲灯|' + (first ? '亮' : '灭'),
        '乙灯|' + (second ? '亮' : '灭'),
      ],
      observation,
      '灯泡状态',
    );
    tag(p, 724, 308, '试一试，只断开一个接点', 269, ink);
    return;
  }
  const conducting = closed && voltage === !!a;
  bulb(p, 348, top, conducting);
  const mx = a ? 348 : 173;
  const my = a ? 191 : top;
  if (a) {
    line(241, top, 241, 191, muted, 4);
    line(241, 191, 445, 191, muted, 4);
    line(445, 191, 445, top, muted, 4);
    dot(241, top, 6, ink);
    dot(445, top, 6, ink);
  }
  dot(mx, my, 32, ink);
  dot(mx, my, 29, paper);
  text(voltage ? 'V' : 'A', mx, my, ink, 25);
  text(b ? '−' : '+', mx - 46, my - 18, red, 18);
  text(b ? '+' : '−', mx + 46, my - 18, blue, 18);
  text('直流指针表 · 偏转示意', 581, 40, muted, 18, 285, 'left');
  rect(582, 70, 286, 171, paper, 20, steel, 2);
  const cx = 725;
  const cy = 209;
  for (let i = 0; i <= 20; i++) {
    const theta = (i - 10) * 0.089;
    const r = i % 5 === 0 ? 99 : 108;
    line(
      cx + Math.sin(theta) * r,
      cy - Math.cos(theta) * r,
      cx + Math.sin(theta) * 115,
      cy - Math.cos(theta) * 115,
      ink,
      1.7,
    );
  }
  let angle = -0.89;
  if (closed) {
    angle = b ? -1.08 : 0.44;
  }
  c.save();
  c.translate(cx, cy);
  c.rotate(angle);
  p.path(
    [
      [-4, 0],
      [4, 0],
      [0, -109],
    ],
    red,
  );
  c.restore();
  dot(cx, cy, 8, ink);
  text('0', 621, 152, muted, 16);
  text(voltage ? 'V' : 'A', cx, 167, ink, 22);
  text(observation, 725, 281, ink, 22, 276);
  text(closed ? '图中开关已闭合' : '模型当前断开', 725, 319, teal, 16);
}
