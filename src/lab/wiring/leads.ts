import type { Pen } from '../mistakes/paint';
import type { Wire } from './board';

import { amber, ink, paper, red } from '../mistakes/paint';
import { sockets } from './meters';

type Point = [number, number];
const colors = [
  'rgb(191 62 44)',
  'rgb(41 93 179)',
  'rgb(8 128 110)',
  'rgb(134 67 162)',
  'rgb(171 107 11)',
];

// 导线走接线区的不同高度。两线交叉处保留白边，只有端子上的连接才算电气节点。
export function routes(wires: Wire[]) {
  const used: { end: number; start: number; y: number }[] = [];
  return wires.map((wire, i) => {
    const [a, b] = wire;
    const [u, v] = sockets[b];
    const [x, y] = sockets[a];
    const end = Math.max(x, u);
    const start = Math.min(x, u);
    let lanes = [194, 208, 181, 220, 170];
    if (y === v) {
      lanes = y < 190 ? [167, 178, 189, 200, 211] : [219, 208, 197, 186, 175];
    }
    const track =
      lanes.find(
        (h) =>
          !used.some(
            (d) =>
              Math.abs(d.y - h) < 10 &&
              d.end >= start - 4 &&
              d.start <= end + 4,
          ),
      ) ?? 170 + ((i * 11) % 50);
    used.push({ start, end, y: track });
    const points: Point[] = [];
    const sign = Math.sign(u - x);
    const span = Math.min(48, Math.abs(u - x) * 0.28);
    // 两侧曲线平滑接入中间直线，动点按整根导线的弧长移动。
    function arc(
      x0: number,
      y0: number,
      x1: number,
      y1: number,
      reverse: boolean,
    ) {
      for (let n = 0; n <= 12; n++) {
        const t = n / 12;
        const s = 1 - t;
        const dx = reverse ? 1 - s * s : t * t;
        const dy = reverse ? t * t : 1 - s * s;
        points.push([x0 + dx * (x1 - x0), y0 + dy * (y1 - y0)]);
      }
    }
    arc(x, y, x + span * sign, track, false);
    arc(u - span * sign, track, u, v, true);
    const cumulative = [0];
    let length = 0;
    for (let k = 1; k < points.length; k++) {
      const next = points[k];
      const prev = points[k - 1];
      if (prev && next) {
        length += Math.hypot(next[0] - prev[0], next[1] - prev[1]);
        cumulative.push(length);
      }
    }
    let color = colors[(i + 1) % colors.length] ?? ink;
    if (wire.includes('P+')) {
      color = red;
    }
    if (wire.includes('P-')) {
      color = ink;
    }
    return { color, points, length, cumulative };
  });
}
type Route = ReturnType<typeof routes>[number];
export function leadAt(lines: Route[], x: number, y: number) {
  for (let j = lines.length - 1; j >= 0; j--) {
    const pts = lines[j]?.points ?? [];
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1];
      const b = pts[i];
      if (!a || !b) {
        continue;
      }
      const dx = b[0] - a[0];
      const dy = b[1] - a[1];
      const t = Math.min(
        1,
        Math.max(
          0,
          ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1),
        ),
      );
      if (Math.hypot(a[0] + dx * t - x, a[1] + dy * t - y) < 9) {
        return j;
      }
    }
  }
  return -1;
}
export function drawLead(
  p: Pen,
  wire: Route,
  highlight: boolean,
  current: number,
  time: number,
) {
  const { points, color, length, cumulative } = wire;
  const c = p.c;
  c.beginPath();
  for (const [x, y] of points) {
    c.lineTo(x, y);
  }
  c.strokeStyle = highlight ? amber : paper;
  c.lineWidth = highlight ? 15 : 11;
  c.stroke();
  c.strokeStyle = highlight ? red : color;
  c.lineWidth = 7;
  c.stroke();
  c.strokeStyle = 'rgb(255 255 255 / 26%)';
  c.lineWidth = 2;
  c.stroke();
  if (!current) {
    return;
  }
  const gap = length / Math.max(2, Math.floor(length / 47));
  let offset =
    ((time * (45 + Math.min(1, Math.abs(current)) * 60)) / 1000) % gap;
  if (current < 0) {
    offset = gap - offset;
  }
  for (let d = offset; d < length; d += gap) {
    const i = cumulative.findIndex((value) => value > d);
    const a = points[i - 1];
    const b = points[i];
    if (!a || !b) {
      continue;
    }
    const start = cumulative[i - 1] ?? 0;
    const t = (d - start) / ((cumulative[i] ?? 0) - start || 1);
    p.dot(
      a[0] + (b[0] - a[0]) * t,
      a[1] + (b[1] - a[1]) * t,
      3.1,
      'rgb(255 228 84)',
    );
  }
}
