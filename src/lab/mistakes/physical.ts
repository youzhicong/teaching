import type { Mistake } from './case';
import type { Pen } from './paint';

import {
  amber,
  blue,
  brown,
  glass,
  ink,
  muted,
  paper,
  red,
  steel,
  teal,
} from './paint';

function circuit(p: Pen, ex: Mistake, t: number) {
  const mode = ex.illustration;
  const voltageReversed = mode === 'reverse' && ex.scene === 'voltmeter';
  const { c, line, rect, oval, dot, text, arrow } = p;
  const fault = t >= 0.44;
  const bypass = mode === 'circuit' && fault;
  const trip = bypass && t >= 0.72;
  const insert = mode === 'break' && fault;
  const inverted = mode === 'reverse' && fault;
  const gap = mode === 'open' && fault;
  const power = !bypass && !insert && !gap;
  const color = power ? teal : steel;
  const parallel = mode === 'parallel';
  const lights = mode === 'open' || parallel;
  function lamp(x: number, y: number, on: boolean) {
    if (on) {
      const light = c.createRadialGradient(x, y, 10, x, y, 47);
      light.addColorStop(0, 'rgb(255 186 22 / 75%)');
      light.addColorStop(1, 'rgb(255 184 40 / 0%)');
      dot(x, y, 48, light);
    }
    dot(x, y, 24, ink);
    dot(x, y, 21, on ? amber : 'rgb(208 220 222)');
    line(x - 10, y + 11, x + 10, y - 11, ink, 3);
    line(x - 10, y - 11, x + 10, y + 11, ink, 3);
  }
  function meter(x: number, y: number, voltage: boolean) {
    oval(x, y, 30, 30, paper, ink, 3);
    c.strokeStyle = steel;
    c.lineWidth = 2;
    c.beginPath();
    c.arc(x, y, 21, 3.64, 5.78);
    c.stroke();
    const angle = inverted ? -1.29 : 0.63;
    let pos = trip ? -1 : angle;
    if (bypass && !trip) {
      pos = 1.23;
    }
    line(x, y + 1, x + 20 * Math.sin(pos), y - 20 * Math.cos(pos), red, 3);
    dot(x, y + 1, 3, ink);
    text(voltage ? 'V' : 'A', x, y + 14, ink, 15);
    if (mode === 'reverse') {
      text(inverted ? '−' : '+', x - 37, y - 15, red);
      text(inverted ? '+' : '−', x + 37, y - 15, blue);
    }
  }
  line(51, 194, 349, 194, ink, 4);
  line(51, 194, 51, 57, color, 4);
  line(349, 57, 349, 194, color, 4);
  line(51, 57, 349, 57, color, 4);
  rect(159, 177, 82, 34, paper, 7, ink, 2);
  rect(160, 178, 26, 32, amber, 5);
  text('+', 173, 194, ink, 18);
  text('电源', 208, 194, ink, 14);
  if (parallel) {
    line(51, 126, 349, 126, teal, 4);
    lamp(200, 126, true);
    if (fault) {
      line(86, 57, 144, 57, paper, 9);
      line(86, 57, 135, 30, red, 4);
      dot(86, 57, 5, red);
      dot(144, 57, 5, red);
    }
    lamp(200, 57, !fault);
    text(fault ? '支路断开' : '并联支路', 287, 100, fault ? red : teal, 15);
    return;
  }
  if (lights) {
    lamp(131, 57, power);
    lamp(266, 57, power);
    if (gap) {
      line(51, 92, 51, 153, paper, 10);
      line(51, 153, 79, 101, red, 4);
      dot(51, 92, 5, red);
      dot(51, 153, 5, red);
    }
    text(gap ? '断点 · 电流为零' : '串联回路', 205, 124, gap ? red : teal, 18);
    return;
  }
  lamp(243, 57, power);
  if ((mode === 'break' && !insert) || voltageReversed) {
    line(181, 57, 181, 125, blue);
    line(304, 57, 304, 125, blue);
    line(181, 125, 304, 125, blue);
    meter(243, 125, true);
    if (inverted) {
      text('指针反偏', 116, 125, red, 15);
    }
  } else if (bypass) {
    line(51, 125, 349, 125, red, 4);
    meter(200, 125, false);
    if (!trip) {
      text('异常电流 · 模拟', 202, 159, red, 15);
      for (const d of [62, 245]) {
        dot(d + ((t * 340) % 72), 125, 5, amber);
      }
      return;
    }
    line(77, 194, 138, 194, paper, 9);
    line(77, 194, 123, 169, red, 4);
    dot(77, 194, 5, red);
    dot(138, 194, 5, red);
    text('模拟保护断开', 113, 222, red, 15);
    text('低阻旁路', 282, 105, red, 15);
  } else {
    meter(128, 57, insert);
    const label = insert ? '电流很小' : '指针反偏';
    if (inverted || insert) {
      text(label, 200, 129, red, 18);
      arrow(164, 114, 137, 85, red);
    } else {
      text('正常偏转', 200, 127, teal, 18);
    }
  }
}
export function physical(ex: Mistake, p: Pen, t: number) {
  const { c, line, rect, oval, dot, text, arrow, ball, path, tube } = p;
  const mode = ex.illustration;
  const wrong = t > 0.45;
  switch (mode) {
    case 'break':
    case 'circuit':
    case 'open':
    case 'parallel':
    case 'reverse': {
      circuit(p, ex, t);
      break;
    }
    case 'charge': {
      rect(44, 14, 312, 9, steel);
      line(89, 23, 140, 152, ink);
      line(311, 23, 260, 152, ink);
      ball(140, 152, 46, red);
      ball(260, 152, 46, wrong ? steel : blue);
      text('+', 140, 153, paper, 32);
      text('−', wrong ? 241 : 260, 153, paper, 30);
      if (wrong) {
        text('+', 280, 153, paper, 28);
      }
      arrow(101, 89, 153, 89, red);
      arrow(299, 89, 247, 89, blue);
      break;
    }
    case 'focus':
    case 'lens': {
      const f = 62;
      const u = mode === 'focus' ? 141 - 97 * t : 141;
      const x = 179;
      const y = 118;
      const v = (u * f) / (u - f);
      const screen = x + (141 * f) / (141 - f) + (mode === 'lens' ? 92 * t : 0);
      const h = 32;
      line(8, y, 393, y, steel, 2);
      oval(x, y, 13, 96, glass, blue, 2.5);
      for (const sign of [-1, 1]) {
        dot(x + sign * f, y, 4, ink);
        text('F', x + sign * f, y + 17, muted, 13);
      }
      arrow(x - u, y, x - u, y - h, teal, 5);
      const hit1 = y - h + ((screen - x) * h) / f;
      const hit2 = y + (h * (screen - x)) / u;
      rect(screen - 3, 23, 7, 186, ink, 3);
      line(x - u, y - h, x, y - h, red, 2.6);
      line(x, y - h, screen, hit1, red, 2.6);
      line(x - u, y - h, screen, hit2, brown, 2.6);
      const abs = Math.abs(hit1 - hit2);
      if (abs > 2) {
        line(screen, hit1, screen, hit2, amber, 10);
        text('光斑', screen - 23, Math.min(hit1, hit2) - 14, red, 14);
      } else {
        arrow(screen - 6, y, screen - 6, hit1, teal, 4);
      }
      if (v > 0 && x + v < screen - 7) {
        dot(x + v, y + (h * v) / u, 5, red);
      }
      text('光屏', screen, 220, ink, 16);
      text('物体', x - u, 66, teal, 16);
      break;
    }
    case 'heat': {
      tube(177, 210, 161, 145, 0.65);
      const tip = 154 + 47 * t;
      rect(177, tip - 139, 16, 141, paper, 7, steel);
      rect(181, tip - 76 - 22 * t, 8, 75 + 22 * t, red, 3);
      dot(185, tip, 10, red);
      for (let i = 0; i <= 8; i++) {
        line(190, tip - 119 + i * 12, 199, tip - 119 + i * 12, ink, 1);
      }
      text(Math.round(60 + 15 * t) + ' ℃', 286, 56, red, 21);
      rect(91, 212, 171, 9, red, 4);
      break;
    }
    case 'lever': {
      path(
        [
          [200, 98],
          [172, 196],
          [228, 196],
        ],
        steel,
      );
      rect(115, 193, 170, 12, ink, 5);
      const angle = -0.22 * t;
      c.save();
      c.translate(200, 98);
      c.rotate(angle);
      rect(-180, -10, 360, 20, 'rgb(224 172 96)', 4, brown);
      for (let k = -6; k <= 6; k++) {
        dot(k * 26, 0, 3, ink);
      }
      dot(0, 0, 8, ink);
      c.restore();
      for (const side of [-1, 1]) {
        const d = side < 0 ? -26 * (3 + t) : 156;
        const x = 200 + d * Math.cos(angle);
        const y = 98 + d * Math.sin(angle);
        line(x, y, x, y + 26, ink);
        rect(x - 15, y + 26, 30, 22, blue, 4);
        if (side < 0) {
          rect(x - 15, y + 49, 30, 22, blue, 4);
        }
        text(
          side < 0 ? (6 + 2 * t).toFixed(1) + ' cm' : '12 cm',
          x,
          y - 32,
          ink,
        );
      }
      break;
    }
    case 'mist': {
      tube(197, 207, 132, 158, 0.72);
      for (let i = 0; i < 26; i++) {
        const x = i % 2 ? 125 : 269;
        oval(x + 3 * Math.sin(i), 79 + i * 4.27, 4 * t, 6 * t, blue);
      }
      text(wrong ? '冷杯外侧' : '室温杯', 200, 23, ink);
      break;
    }
    case 'spectrum': {
      rect(48, 9, 304, 221, ink, 20);
      c.save();
      c.globalCompositeOperation = 'lighter';
      for (const [i, color] of [
        'rgb(228 0 0)',
        'rgb(0 193 0)',
        'rgb(0 0 213)',
      ].entries()) {
        const u = (i * 2 * Math.PI) / 3;
        c.globalAlpha = i === 2 ? 1 - t : 1;
        dot(200 + 42 * Math.sin(u), 120 - 42 * Math.cos(u), 67, color);
      }
      c.restore();
      break;
    }
    case 'swing':
    case 'timing': {
      rect(110, 12, 180, 12, ink, 4);
      const angle = 0.58 * Math.cos(t * Math.PI);
      c.setLineDash([4, 5]);
      line(200, 25, 200, 171, steel, 1.8);
      c.beginPath();
      c.arc(200, 25, 142, Math.PI / 2 - 0.58, Math.PI / 2 + 0.58);
      c.stroke();
      c.setLineDash([]);
      const x = 200 - 142 * Math.sin(angle);
      const y = 25 + 142 * Math.cos(angle);
      line(200, 25, x, y, ink);
      ball(x, y, 17, amber);
      if (mode === 'timing') {
        text(
          (20 - t).toFixed(1) + ' s / 10 次',
          200,
          210,
          wrong ? red : teal,
          22,
        );
      } else {
        text(
          wrong ? '只到对侧 · 半周期' : '从同侧出发再回到同侧',
          200,
          210,
          wrong ? red : teal,
          17,
        );
      }
      break;
    }
    default:
      return false;
  }
  return true;
}
