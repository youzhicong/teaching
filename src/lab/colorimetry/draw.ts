import type { Pen } from '../mistakes/paint';
import type { Desk, Index, Target } from './model';
import type { Flight } from './use-colorimetry';

import {
  amber,
  blue,
  ink,
  muted,
  paper,
  red,
  steel,
  teal,
} from '../mistakes/paint';
import { litmus, palette, paperColor, phenol } from './colors';
import { bandOf, cups, label, sampleAt, status } from './model';
export const width = 1000;
export const height = 480;
export const xAt = (i: number) => 107 + i * 214;
export const scaleX = (i: number) => 45 + 65 * i;
const white = 'rgb(255 255 255 / 82%)';
const pale = 'rgb(223 237 233)';
const liquid = 'rgb(157 211 228 / 50%)';
const shade = 'rgb(26 65 69 / 14%)';
const dark = 'rgb(19 59 60)';
export function spot(i: Index, target: Target) {
  const x = xAt(i);
  if (target === 'paper') {
    return { x, y: 207 };
  }
  return { x: x + (target === 'litmus' ? -47 : 47), y: 279 };
}
type Hit =
  | { index: Index; kind: 'cup' }
  | { index: Index; kind: 'test'; target: Target }
  | { kind: 'band'; value: number };
export function hit(x: number, y: number): Hit | undefined {
  if (y >= 392 && y <= 471) {
    const band = Math.floor((x - scaleX(0)) / 65 + 0.5);
    if (band >= 0 && band <= 14 && Math.abs(x - scaleX(band)) <= 31) {
      return { kind: 'band', value: band };
    }
  }
  const i = Math.floor((x - xAt(0)) / 214 + 0.5);
  if (i < 0 || i > 2 || Math.abs(x - xAt(i)) > 99) {
    return;
  }
  const index = i as Index;
  if (y > 6 && y < 170) {
    return { kind: 'cup', index };
  }
  if (y >= 176 && y <= 238) {
    return { kind: 'test', index, target: 'paper' };
  }
  if (y > 243 && y < 342) {
    return { kind: 'test', index, target: x < xAt(i) ? 'litmus' : 'phenol' };
  }
}
export function pipette(
  p: Pen,
  x: number,
  y: number,
  filled: boolean,
  dirty: boolean,
) {
  const { c, rect, oval, line } = p;
  c.save();
  c.translate(x, y);
  c.rotate(0.26);
  const color = dirty ? red : teal;
  rect(-4, -62, 8, 62, 'rgb(224 242 250 / 84%)', 3, steel, 1.5);
  rect(-10, -108, 20, 77, 'rgb(213 236 249)', 8, steel, 1.8);
  if (filled) {
    rect(-6, -83, 12, 50, liquid, 3);
    line(0, -37, 0, -3, blue, 3);
    if (dirty) {
      line(0, -15, 0, -6, red, 3);
    }
  }
  for (let i = 0; i < 5; i++) {
    line(3, -90 + i * 9, 10, -90 + i * 9, ink, 1.3);
  }
  rect(-16, -143, 32, 50, color, 14);
  oval(-6, -128, 4, 9, white);
  rect(-18, -103, 36, 10, dark, 4);
  line(-6, -93, -6, -41, white, 3.5);
  c.restore();
}
function beaker(p: Pen, x: number) {
  const { c, rect, line, oval } = p;
  oval(x, 152, 71, 9, shade);
  const body = c.createLinearGradient(x - 58, 0, x + 58, 0);
  body.addColorStop(0, 'rgb(145 183 196 / 70%)');
  body.addColorStop(0.22, white);
  body.addColorStop(0.77, 'rgb(200 231 240 / 35%)');
  body.addColorStop(1, 'rgb(130 173 190 / 66%)');
  rect(x - 57, 60, 114, 91, body, 9, steel, 2);
  rect(x - 53, 98, 106, 48, liquid, 5);
  oval(x, 98, 53, 7, 'rgb(198 231 238)', blue, 1.4);
  oval(x, 60, 59, 8, white, steel, 2);
  line(x - 49, 71, x - 49, 136, white, 5);
  for (let n = 0; n < 6; n++) {
    line(x + 32, 82 + n * 10, x + (n % 2 ? 44 : 49), 82 + n * 10, steel, 1.9);
  }
}
function well(
  p: Pen,
  x: number,
  y: number,
  name: string,
  t?: { ph: number; tainted: boolean },
) {
  const { oval, text, dot } = p;
  const value = name === '石蕊' ? litmus(t?.ph ?? 7) : phenol(t?.ph ?? 7);
  oval(x, y + 4, 35, 25, shade);
  oval(x, y, 35, 25, white, steel, 1.6);
  oval(x, y, 29, 20, t ? value.color : pale, shade, 1.3);
  if (t) {
    oval(x - 9, y - 9, 9, 3, white);
    if (t.tainted) {
      dot(x + 27, y - 17, 6, red);
    }
  } else {
    text('+', x, y - 1, muted, 24);
  }
  text(t ? name + '·' + value.name : name, x, y + 44, t ? ink : muted, 15, 93);
}
function column(p: Pen, s: Desk, i: Index, show: boolean) {
  const { text, rect, oval, line } = p;
  const row = s.rows[i];
  const x = xAt(i);
  const on = i === s.selected;
  const sample = sampleAt(s, i);
  rect(x - 101, 5, 202, 342, paper, 17, on ? teal : pale, on ? 3.5 : 1.6);
  let caption = sample.name;
  if (!show && s.task === 0) {
    caption = '待鉴别';
  }
  rect(x - 87, 15, 174, 29, on ? teal : pale, 10);
  text(label(i) + ' · ' + caption, x, 30, on ? paper : ink, 17, 164);
  beaker(p, x);
  if (show) {
    rect(x - 35, 105, 70, 30, paper, 8);
    text('pH ' + sample.ph, x, 120, ink, 17, 69);
  } else {
    text(cups[i], x, 116, ink, 25);
  }
  line(x - 83, 168, x + 83, 168, pale, 2);
  rect(x - 82, 186, 164, 44, shade, 6);
  rect(
    x - 82,
    183,
    164,
    44,
    row.wet ? 'rgb(181 222 236)' : 'rgb(250 236 197)',
    5,
    steel,
    1.2,
  );
  const sheet = row.paper;
  if (sheet) {
    const old = sheet.previous;
    if (old !== undefined) {
      oval(x - 20, 205, 32, 18, paperColor(old));
    }
    const u = x + (old === undefined ? 0 : 15);
    oval(u, 205, 34, 18, paperColor(sheet.ph));
    if (old !== undefined) {
      text('叠滴', x + 57, 205, red, 14, 39);
    } else if (show) {
      text(String(bandOf(sheet.ph)), x + 57, 205, ink, 17, 38);
    }
    if (sheet.tainted) {
      oval(x - 64, 205, 5, 5, red);
    }
  } else {
    text(row.wet ? '已润湿 · 点此滴样' : '+  pH 试纸', x, 206, ink, 16, 154);
  }
  well(p, x - 47, 279, '石蕊', row.litmus);
  well(p, x + 47, 279, '酚酞', row.phenol);
}
function panel(p: Pen, s: Desk, show: boolean, flight?: Flight) {
  const { rect, text, line } = p;
  const sample = sampleAt(s);
  const c = s.rows[s.selected];
  const dirty = c.paper?.tainted || c.litmus?.tainted || c.phenol?.tainted;
  const cue = dirty ? '红点标出了带入残液的位置。' : '比较石蕊和酚酞的显色。';
  rect(655, 5, 339, 342, dark, 18);
  if (!flight) {
    pipette(p, 692, 177, !!s.tip, !!s.tip?.tainted);
  }
  text(
    label(s.selected) + ' · ' + (s.shared ? '共用滴管' : '分杯专用'),
    752,
    40,
    paper,
    19,
    225,
    'left',
  );
  let tip = s.tip ? '已取样' : '待取样';
  if (s.tip?.tainted) {
    tip = '带入残液';
  }
  text(tip, 752, 89, amber, 25, 210, 'left');
  let ratio = '一杯一支净滴管';
  if (s.shared) {
    ratio = s.tip?.tainted ? '新样 9 份 + 残液 1 份' : '换杯时会带入残液';
  }
  text(ratio, 752, 132, pale, 16, 222, 'left');
  text('25 ℃ · 模拟比色', 752, 163, pale, 15, 216, 'left');
  line(676, 193, 973, 193, steel, 1.5);
  let title = '先选一杯样品';
  let first = '从杯中拖一滴到下方试纸，';
  let second = '也可以点石蕊、酚酞孔对照。';
  if (flight) {
    title = '观察颜色变化';
    first = '试纸和两种指示剂分开检验。';
    second = '等颜色稳定再读数。';
  } else if (c.paper?.previous !== undefined) {
    title = '色斑重叠';
    first = '同一张纸不能分辨两次显色。';
    second = '请换新试纸后再比较。';
  } else if (show) {
    title = sample.name + ' · pH ' + sample.ph;
    first = '试纸状态 · ' + status(c);
    second = c.paper ? cue : '先滴样，再判断试纸颜色。';
    if (c.paper?.tainted) {
      second = c.wet
        ? '混合样又被纸上水膜稀释。'
        : '纸面显示的是混合样的颜色。';
    } else if (c.paper && c.wet) {
      second = '纸上水膜稀释了这滴样品。';
    } else if (c.paper && s.task === 1 && !dirty) {
      second = '本例每稀释 10 倍，pH 增加 1。';
    }
  } else if (c.wet) {
    title = '试纸上有水膜';
    first = '本例水膜 9 份，样滴 1 份。';
    second = '比较干纸与湿纸的颜色。';
  } else if (c.paper) {
    title = '选择最接近的色阶';
    first = '与色卡对照，点击颜色作答。';
    second = cue;
  } else if (c.litmus || c.phenol || s.tip) {
    title = '三处分别滴样';
    first = '先看指示剂，再用试纸估读。';
    second = '无色就一定是中性吗？';
  }
  text(title, 677, 229, amber, 22, 295, 'left');
  text(first, 677, 273, paper, 17, 299, 'left');
  text(second, 677, 310, pale, 17, 299, 'left');
}
export function draw(
  p: Pen,
  s: Desk,
  show: boolean,
  flight?: Flight,
  guess?: '' | number,
) {
  const { rect, text, oval } = p;
  for (const i of [0, 1, 2] as const) {
    column(p, s, i, show);
  }
  panel(p, s, show, flight);
  rect(5, 357, 990, 119, paper, 15);
  text('pH 比色卡 · 点击选色', 22, 379, ink, 17, 296, 'left');
  text('整数估读 · 颜色示意', 971, 379, muted, 15, 300, 'right');
  const answer = s.rows[s.selected].answer;
  palette.forEach((color, i) => {
    const x = scaleX(i);
    if ((guess ?? answer?.band) === i) {
      rect(x - 31, 393, 62, 76, pale, 7, teal, 3);
    }
    rect(x - 28, 397, 56, 42, color, 5);
    text(String(i), x, 455, ink, 17);
  });
  if (flight) {
    const { x, y } = spot(flight.index, flight.target);
    const f = Math.min(1, flight.progress / 0.59);
    pipette(p, x, y - 60, true, !!s.tip?.tainted);
    if (f < 1) {
      oval(x, y - 54 + 54 * f * f, 5, 7, blue, white, 1);
    } else {
      const r = 8 + 50 * (flight.progress - 0.59);
      oval(x, y, r, r * 0.6, 'transparent', teal, 2);
    }
  }
}
