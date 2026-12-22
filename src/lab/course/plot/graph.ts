import type { Series } from './data';

import { axes, axisName, numeric, reading, sourceNames } from './data';

const ink = 'rgb(25,59,58)';
const muted = 'rgb(69,96,96)';
const accent = 'rgb(0,117,105)';
const orange = 'rgb(188,74,22)';
const rule = 'rgb(209,225,220)';
const violet = 'rgb(101,78,176)';

export function scale(values: number[], start: number, end: number) {
  // 先按数量级归一，防止正负大数相减溢出。重复横坐标保留在同一位置。
  const k = Math.max(...values.map(Math.abs)) || 1;
  let lo = Math.min(...values) / k;
  let hi = Math.max(...values) / k;
  // 避免把浮点尾差画成跨越整张图的偏差。
  if (hi - lo < 0.0001) {
    const mid = (hi + lo) / 2;
    const pad = hi === lo ? 0.5 : 0.0001;
    lo = mid - pad;
    hi = mid + pad;
  }
  const at = (v: number) => start + ((v / k - lo) / (hi - lo)) * (end - start);
  // 用 1、2、2.5、5 的十进制倍数作刻度，便于学生在纸上复绘。
  const interval = ((hi - lo) / 5) * k;
  const base = 10 ** Math.floor(Math.log10(interval));
  const multiple = [1, 2, 2.5, 5, 10].find((x) => x * base >= interval);
  const step = (multiple ?? 10) * base;
  const ticks: number[] = [];
  if (step > 0 && Number.isFinite(step)) {
    const first = Math.ceil(lo / (step / k) - 1e-9);
    const last = Math.floor(hi / (step / k) + 1e-9);
    for (let i = first; i <= last; i++) {
      if (Number.isFinite(i * step)) {
        ticks.push(i * step);
      }
    }
  }
  if (!ticks.length) {
    ticks.push(...new Set([Math.max(...values), Math.min(...values)]));
  }
  return { at, ticks };
}

// 投屏与离线报告使用同一张矢量图。小组名只写入文本节点。
export function graph(
  doc: Document,
  s: Series,
  active?: number,
  covered = false,
  height = 336,
) {
  const svg = doc.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 860 ' + height);
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', s.topic.output + '分组数据图');
  function shape(
    tag: string,
    attrs: Record<string, number | string>,
    parent: Element = svg,
  ) {
    const el = doc.createElementNS(svg.namespaceURI, tag);
    for (const [key, value] of Object.entries(attrs)) {
      el.setAttribute(key, String(value));
    }
    parent.append(el);
    return el;
  }
  function text(
    str: string,
    x: number,
    y: number,
    anchor = 'middle',
    color = muted,
    size = 16,
  ) {
    const el = shape('text', {
      x,
      y,
      'text-anchor': anchor,
      fill: color,
      'font-size': size,
      'font-weight': 600,
      'font-family': 'Microsoft YaHei, sans-serif',
    });
    el.textContent = str;
    return el;
  }
  function line(x1: number, y1: number, x2: number, y2: number, color = rule) {
    return shape('line', {
      x1,
      y1,
      x2,
      y2,
      stroke: color,
      'stroke-width': 1.4,
    });
  }
  function dot(x: number, y: number, parent: Element) {
    shape(
      'circle',
      { cx: x, cy: y, r: 9, fill: 'white', stroke: accent, 'stroke-width': 3 },
      parent,
    );
  }
  const markColor = s.source === 'measurement' ? violet : orange;
  function diamond(x: number, y: number, parent: Element) {
    shape(
      'path',
      {
        d: 'M ' + x + ' ' + (y - 7) + ' l 7 7 -7 7 -7 -7 Z',
        fill: markColor,
        stroke: 'white',
        'stroke-width': 1.2,
      },
      parent,
    );
  }
  const showModel = !covered || s.source === 'model';
  const left = 137;
  const right = 797;
  const top = 68;
  const bottom = height - 80;
  const xs = scale(
    s.points.map((p) => p.x),
    left,
    right,
  );
  const levels: number[] = [];
  for (const point of s.points) {
    if (showModel) {
      levels.push(point.model);
    }
    if (point.input !== undefined) {
      levels.push(point.input);
    }
  }
  const ys = scale(levels, bottom, top);
  const unit = s.topic.unit;
  shape('rect', {
    x: 0,
    y: 0,
    width: 860,
    height,
    rx: 16,
    fill: 'rgb(249,252,249)',
  });
  text(s.topic.output + (unit ? ' / ' + unit : ''), 22, 32, 'start', ink, 19);
  if (showModel) {
    dot(698, 26, svg);
    text('模型', 717, 32, 'start', accent);
  }
  if (s.source !== 'model') {
    diamond(783, 26, svg);
    text(sourceNames[s.source], 800, 32, 'start', markColor);
  }
  const positions = [...new Set(s.points.map((p) => p.x))].sort(
    (a, b) => a - b,
  );
  const overlap = positions.some(
    (v, i) => i > 0 && xs.at(v) - xs.at(positions[i - 1] ?? v) < 112,
  );
  const steps = overlap ? xs.ticks : positions;
  for (const x of steps) {
    const at = xs.at(x);
    line(at, top - 12, at, bottom + 17);
    text(numeric(x), at, bottom + 40);
  }
  const same = levels.every((v) => v === levels[0]);
  for (const y of same ? levels.slice(0, 1) : ys.ticks) {
    const at = ys.at(y);
    line(left - 9, at, right + 10, at, y === 0 ? muted : rule);
    const label = text(numeric(y), left - 18, at + 6, 'end');
    if ((label.textContent ?? '').length > 11) {
      label.setAttribute('textLength', '100');
      label.setAttribute('lengthAdjust', 'spacingAndGlyphs');
    }
  }
  line(left - 10, top - 12, left - 10, bottom + 17, muted);
  line(left - 10, bottom + 17, right + 10, bottom + 17, muted);
  text(
    axisName(axes(s.topic, s.lock).changing),
    453,
    height - 12,
    'middle',
    ink,
    18,
  );
  for (const point of [...s.points].sort(
    (a, b) => Number(a.index === active) - Number(b.index === active),
  )) {
    const { index, input, model } = point;
    const x = xs.at(point.x);
    const g = shape('g', { 'data-point': index });
    if (index === active) {
      shape(
        'rect',
        {
          x: x - 15,
          y: top - 13,
          width: 30,
          height: bottom - top + 30,
          rx: 10,
          fill: 'rgb(34 140 129 / 10%)',
        },
        g,
      );
    }
    const labels = [String(index + 1) + ' · ' + point.group];
    if (showModel) {
      if (input !== undefined) {
        shape(
          'line',
          {
            x1: x,
            x2: x,
            y1: ys.at(input),
            y2: ys.at(model),
            stroke: markColor,
            'stroke-width': 2.4,
            'stroke-dasharray': '5 4',
          },
          g,
        );
      }
      dot(x, ys.at(model), g);
      labels.push('模型 ' + reading(model, unit));
    }
    if (input !== undefined) {
      diamond(x, ys.at(input), g);
      labels.push(sourceNames[s.source] + ' ' + reading(input, unit));
    }
    shape('title', {}, g).textContent = labels.join(' · ');
  }
  return svg;
}
