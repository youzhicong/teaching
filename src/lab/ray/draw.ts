import type { Pen } from '../mistakes/paint';
import type { Ray } from './model';

import { fixed } from '../flask/model';
import { amber, ink, paper, teal } from '../mistakes/paint';
import {
  critical,
  degree,
  degToRad,
  description,
  indicated,
  medium,
  pairOf,
  prediction,
  radToDeg,
  rotation,
  trace,
} from './model';
import { extra } from './record';

export const width = 1000;
export const height = 480;
export const cx = 311;
export const cy = 240;
export const navy = 'rgb(13 39 53)';
const dial = 'rgb(22 54 65)';
const ice = 'rgb(209 236 238)';
const light = 'rgb(162 200 209)';
const gold = 'rgb(255 199 75)';
const rose = 'rgb(255 111 124)';
const cyan = 'rgb(82 239 248)';
const white = 'rgb(255 255 248)';
export function polar(angle: number, r: number) {
  return {
    x: r * Math.sin(degToRad(angle)),
    y: -r * Math.cos(degToRad(angle)),
  };
}
export function marker(s: Ray, value = s.cursor) {
  if (s.task === 0) {
    return s.source < s.turn ? -value : value;
  }
  return 180 - value;
}
export function direction(
  s: Ray,
  kind: 'cursor' | 'source',
  x: number,
  y: number,
) {
  const dx = x - cx;
  const dy = y - cy;
  if (kind === 'source') {
    return radToDeg(Math.atan2(Math.max(0, -dx), -dy));
  }
  const a = degToRad(s.turn);
  const u = dx * Math.cos(a) - dy * Math.sin(a);
  const v = dx * Math.sin(a) + dy * Math.cos(a);
  return radToDeg(Math.atan2(Math.abs(u), s.task === 0 ? -v : v));
}
export function target(s: Ray, x: number, y: number) {
  const a = x - cx;
  const b = y - cy;
  const r = Math.hypot(a, b);
  if (r < 30 || r > 248) {
    return;
  }
  const lamp = polar(-s.source, 149);
  const knob = polar(marker(s) - s.turn, 173);
  if (Math.hypot(a - lamp.x, b - lamp.y) < 22) {
    return 'source';
  }
  if (Math.hypot(a - knob.x, b - knob.y) < 24) {
    return 'cursor';
  }
  if (a <= 0 && b < 0) {
    return 'source';
  }
  if ((s.task === 0 && b < 60) || (s.task !== 0 && b >= 0 && a >= 0)) {
    return 'cursor';
  }
}

export function dialFace(p: Pen, s: Ray) {
  const { c, rect, line, dot, text } = p;
  dot(0, 5, 233, 'rgb(0 0 0 / 24%)');
  dot(0, 0, 233, 'rgb(110 154 163)');
  dot(0, 0, 230, dial);
  dot(0, 0, 183, navy);
  c.save();
  c.beginPath();
  c.arc(0, 0, 181, 0, Math.PI * 2);
  c.clip();
  const [, , n1, n2] = pairOf(s);
  for (const n of [-1, 1]) {
    const gradient = c.createLinearGradient(0, 0, 0, n * 186);
    gradient.addColorStop(0, n < 0 ? 'rgb(38 73 88)' : 'rgb(21 90 111)');
    gradient.addColorStop(1, navy);
    rect(-182, n < 0 ? -184 : 0, 364, 184, gradient);
    const density = n < 0 ? n1 : n2;
    if (s.task !== 0 && density > 1) {
      rect(-182, n < 0 ? -184 : 0, 364, 184, 'rgb(92 196 224 / 18%)');
    }
  }
  for (let i = -8; i <= 8; i++) {
    line(i * 22, -185, i * 22, 185, 'rgb(191 237 245 / 7%)', 1);
    line(-185, i * 22, 185, i * 22, 'rgb(191 237 245 / 7%)', 1);
  }
  if (s.task === 0) {
    rect(-183, 0, 366, 13, light);
    for (let i = -180; i < 181; i += 13) {
      line(i, 4, i - 7, 12, dial, 2);
    }
    text('平 面 镜', 0, 97, light, 17);
    text('法线跟随镜面转动', 0, 129, light, 16, 228);
  }
  c.restore();
  for (let a = 0; a < 360; a++) {
    const big = a % 10 === 0;
    const small = a % 5 !== 0;
    let end = 196;
    if (big) {
      end = 201;
    } else if (small) {
      end = 189;
    }
    const u = polar(a, 182);
    const v = polar(a, end);
    line(u.x, u.y, v.x, v.y, big ? white : light, big ? 2 : 1);
    if (big) {
      const t = polar(a, 215);
      const val = indicated(s, Math.min(a % 180, 180 - (a % 180)));
      c.save();
      c.translate(t.x, t.y);
      c.rotate(degToRad(s.turn));
      text(String(val), 0, 0, val ? ice : gold, val ? 15 : 19, 28);
      c.restore();
    }
  }
  const surface = s.surface;
  line(-182, 0, 182, 0, surface ? gold : ice, surface ? 4 : 2);
  c.setLineDash([9, 6]);
  line(0, -181, 0, s.task === 0 ? 50 : 181, surface ? light : gold, 2);
  c.setLineDash([]);
}
function beam(
  p: Pen,
  a: number,
  color: string,
  energy: number,
  phase: number,
  incoming = false,
) {
  const { c, line, dot, path } = p;
  c.save();
  c.rotate(degToRad(a));
  // 低强度光束增亮以便投影识别，定量值见分析栏。
  c.globalAlpha = 0.58 + 0.42 * Math.sqrt(energy);
  c.shadowColor = color;
  c.shadowBlur = 12;
  const w = 2.6 + 3.2 * Math.sqrt(energy);
  const sign = incoming ? 1 : -1;
  const length = incoming ? 130 : 181;
  line(0, 0, 0, -length, color, w);
  c.shadowBlur = 0;
  line(0, 0, 0, -length, white, 1.3);
  if (incoming) {
    line(0, -172, 0, -182, gold, 1.7);
  }
  const m = incoming ? -74 : -112;
  path(
    [
      [0, m + 10 * sign],
      [-8, m - 9 * sign],
      [8, m - 9 * sign],
    ],
    color,
  );
  if (phase > 0 && phase < 1) {
    dot(0, -length * (incoming ? 1 - phase : phase), 5.6, white);
  }
  c.restore();
}
function lamp(p: Pen, a: number) {
  const { c, rect, line } = p;
  c.save();
  c.rotate(degToRad(a));
  c.translate(0, 65);
  const g = c.createLinearGradient(-15, 0, 15, 0);
  g.addColorStop(0, 'rgb(180 86 25)');
  g.addColorStop(0.35, 'rgb(255 205 77)');
  g.addColorStop(1, 'rgb(233 125 22)');
  rect(-13, -237, 26, 42, g, 6, navy, 2);
  rect(-10, -201, 20, 8, ink, 3);
  rect(-5, -197, 10, 6, gold, 2);
  for (let n = 0; n < 3; n++) {
    line(-6, -226 + n * 6, 6, -226 + n * 6, ink, 2);
  }
  c.restore();
}
function panel(p: Pen, s: Ray, show: boolean) {
  const { text, rect, dot, line } = p;
  const t = trace(s);
  const c = critical(s);
  const angle = indicated(s, s.cursor);
  const [, , n1, n2] = pairOf(s);
  rect(613, 6, 376, 468, 'rgb(222 243 238)', 19);
  rect(624, 17, 354, 88, dial, 12);
  text(medium(s), 643, 44, paper, 23, 321, 'left');
  let subtitle = '入射光从上方射向镜面';
  if (s.task !== 0) {
    subtitle = '上方 n = ' + fixed(n1) + '     下方 n = ' + fixed(n2);
    if (s.task === 3 && !show) {
      subtitle = '上方为空气 · 下方折射率待测';
    }
  }
  text(subtitle, 643, 80, ice, 17, 316, 'left');
  text('黄环游标', 640, 142, ink, 18, 144, 'left');
  text(degree(angle), 955, 142, teal, 31, 165, 'right');
  const guess = prediction(s);
  let guide = s.surface ? '0° 在界面 · 读到的是余角' : '0° 在法线 · 每小格 1°';
  if (guess !== undefined) {
    guide = '紫色虚线 · 按作答从法线量 ' + degree(guess);
  }
  text(guide, 640, 177, ink, 17, 311, 'left');
  line(639, 198, 962, 198, 'rgb(152 194 190)', 1.6);
  if (show) {
    text('入射角 ' + degree(t.incident), 640, 230, ink, 20, 312, 'left');
    text(description(s), 640, 266, teal, 21, 318, 'left');
    text(extra(s), 640, 303, ink, 16, 323, 'left');
    if (s.task === 0) {
      text(
        s.turn ? '青色圆弧 · 反射方向转过' : '镜面转动，反射光转角为其两倍',
        640,
        357,
        ink,
        17,
        322,
        'left',
      );
      text(degree(rotation(s)), 640, 402, teal, 29, 320, 'left');
    } else {
      text('光功率占比 · 单个界面', 640, 347, ink, 16, 319, 'left');
      rect(640, 366, 317, 13, 'rgb(5 143 157)', 4);
      if (t.reflected > 0) {
        rect(640, 366, 317 * t.reflected, 13, 'rgb(200 56 74)', 3);
      }
      text(
        '反射 ' + fixed(100 * t.reflected, 1) + '%',
        640,
        402,
        ink,
        17,
        150,
        'left',
      );
      text(
        '透射 ' + fixed(100 * (1 - t.reflected), 1) + '%',
        957,
        402,
        teal,
        17,
        150,
        'right',
      );
    }
  } else {
    let title = '让黄环对准光束中心';
    let first = '拖橙色光源改变入射方向。';
    let second = '拖黄环，在右侧填入游标读数。';
    if (guess !== undefined) {
      title = '预测和实际方向不同';
      first = '比较紫色虚线和实际光束。';
      second = '从法线起量，检查游标位置。';
    } else if (s.covered) {
      title = '先预测，再亮出光路';
      first = '把黄环拖到你猜测的方向。';
      second = '填好读数，点「核对」验证。';
    } else if (s.task === 0) {
      title = '转动镜面，找新法线';
      first = '橙色光源保持在原位。';
      second = '反射光会跟着镜面转多少度？';
    } else if (s.task === 3) {
      title = '测两角的正弦比';
      first = '从法线起量入射角 i、折射角 r。';
      second = '用角度制算 n = sin i ÷ sin r。';
    } else if (c !== undefined) {
      title = '找折射光消失的边界';
      first = '从小到大缓慢改变光源角度。';
      second = '观察下方光束和界面切线。';
    }
    text(title, 640, 238, teal, 21, 316, 'left');
    text(first, 640, 281, ink, 18, 318, 'left');
    text(second, 640, 317, ink, 18, 318, 'left');
    rect(636, 348, 327, 63, white, 12);
    text(
      s.task === 0 ? '拖动上半盘的黄环量反射角' : '拖动下半盘的黄环量折射角',
      800,
      380,
      teal,
      17,
      302,
    );
  }
  rect(625, 426, 352, 38, dial, 10);
  for (const [j, name] of ['入射', '反射', '折射'].entries()) {
    const x = 658 + j * 114;
    dot(x, 445, 6, [gold, rose, cyan][j] ?? ice);
    text(name, x + 17, 445, white, 16, 70, 'left');
  }
}
export function draw(p: Pen, s: Ray, show: 'question' | boolean, phase = 1) {
  const { c, line, dot, oval, text } = p;
  const t = trace(s);
  const relative = s.source - s.turn;
  c.save();
  c.translate(cx, cy);
  c.rotate(-degToRad(s.turn));
  dialFace(p, s);
  // 双组提问时只画装置和入射光，避免截图中的游标与分析泄露答案。
  if (show === 'question') {
    beam(p, -relative, gold, 1, 1, true);
    lamp(p, -relative);
    dot(0, 0, 6, white);
    c.restore();
    return;
  }
  if (show && s.turn) {
    c.save();
    c.rotate(degToRad(s.turn));
    c.setLineDash([3, 5]);
    line(0, 0, 0, -178, light, 2);
    const old = polar(s.source, 170);
    line(0, 0, old.x, old.y, light, 2);
    c.setLineDash([]);
    c.beginPath();
    c.arc(
      0,
      0,
      92,
      degToRad(s.source - rotation(s) - 90),
      degToRad(s.source - 90),
    );
    c.lineWidth = 4;
    c.strokeStyle = cyan;
    c.stroke();
    c.restore();
  }
  beam(p, -relative, gold, 1, phase * 2, true);
  if (!s.covered) {
    if (t.reflected > 0) {
      beam(p, relative, rose, t.reflected, phase * 2 - 1);
    }
    if (t.kind === 'pass' && t.output !== undefined) {
      beam(p, 180 - t.output, cyan, 1 - t.reflected, phase * 2 - 1);
    }
    if (t.kind === 'edge') {
      c.setLineDash([10, 7]);
      line(0, 0, 182, 0, cyan, 5);
      c.setLineDash([]);
      text('临界方向', 113, 20, cyan, 15, 114);
    }
  }
  lamp(p, -relative);
  const guess = prediction(s);
  if (guess !== undefined) {
    const q = polar(marker(s, guess), 181);
    c.setLineDash([10, 6]);
    line(0, 0, q.x, q.y, 'rgb(221 154 255)', 4.5);
    c.setLineDash([]);
  }
  const a = marker(s);
  const end = polar(a, 174);
  c.setLineDash([5, 6]);
  line(0, 0, end.x, end.y, amber, 2);
  c.setLineDash([]);
  oval(end.x, end.y, 12, 12, 'rgb(33 69 74 / 30%)', gold, 4);
  dot(end.x, end.y, 3.4, white);
  dot(0, 0, 6, white);
  c.restore();
  panel(p, s, show && !s.covered);
}
