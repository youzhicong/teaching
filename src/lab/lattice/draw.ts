import type { Vector3 } from 'three';

import type { Point } from '../workshop/drawing';
import type { Place, Site, Work } from './model';

import { Desk } from '../workshop/drawing';
import { corners, edges } from '../workshop/section';
import { lattice, regions } from './model';

export const width = 920;
export const height = 484;
export const home = { yaw: 29, tilt: 13 };
export interface View {
  yaw: number;
  tilt: number;
  opening: number;
  clipped: boolean;
  filter: null | Place;
  checking: boolean;
}
export interface Hit extends Point {
  site: Site;
  radius: number;
}
type Color = [number, number, number];
const cyan: Color = [39, 195, 188];
const gold: Color = [255, 174, 65];
const gray: Color = [99, 134, 162];
const white = 'rgb(233 249 255)';
const ice = 'rgb(173 213 232)';
const warm = 'rgb(255 205 99)';
function color(site: Site) {
  return ['Cs⁺', 'Na⁺'].includes(site.species) ? gold : cyan;
}
function pigment(c: Color, level: number) {
  return 'rgb(' + c.map((n) => Math.round(n * level)).join(' ') + ')';
}
const axes = ['x', 'y', 'z'] as const;
// 与主图使用相同的三维正交视角。对每条视线求球内区间，再按晶胞分界面裁剪，保留朝向观察者的切面。
function piece(
  d: Desk,
  center: Point,
  r: number,
  dir: Vector3,
  rgb: Color,
  buffer: CanvasRenderingContext2D,
) {
  const n = Math.ceil(r * 3);
  const img = buffer.createImageData(n, n);
  const planes = axes
    .filter((k) => dir[k] !== 0)
    .map((k) => ({
      u: d.right[k] * dir[k],
      v: d.up[k] * dir[k],
      w: d.eye[k] * dir[k],
    }));
  const pixels = img.data;
  for (let j = 0; j < n; j++) {
    const v = 1 - (2 * j + 1) / n;
    for (let i = 0; i < n; i++) {
      const u = (2 * i + 1) / n - 1;
      const radius = 1 - u * u - v * v;
      if (radius <= 0) {
        continue;
      }
      let front = Math.sqrt(radius);
      let back = -front;
      let nx = u;
      let ny = v;
      let nz = front;
      for (const plane of planes) {
        const dist = plane.u * u + plane.v * v;
        if (Math.abs(plane.w) < 1e-10) {
          if (dist < 0) {
            front = -2;
            break;
          }
          continue;
        }
        const t = -dist / plane.w;
        if (plane.w > 0) {
          back = Math.max(back, t);
        } else if (t < front) {
          front = t;
          nx = -plane.u;
          ny = -plane.v;
          nz = -plane.w;
        }
      }
      if (back > front) {
        continue;
      }
      const light =
        0.38 + 0.74 * Math.max(0, -0.42 * nx + 0.65 * ny + 0.63 * nz);
      const shine =
        105 * Math.max(0, -0.26 * nx + 0.39 * ny + 0.881 * nz) ** 32;
      const k = (j * n + i) * 4;
      pixels[k] = rgb[0] * light + shine;
      pixels[k + 1] = rgb[1] * light + shine;
      pixels[k + 2] = rgb[2] * light + shine;
      pixels[k + 3] = 255;
    }
  }
  buffer.putImageData(img, 0, 0);
  d.ctx.drawImage(
    buffer.canvas,
    0,
    0,
    n,
    n,
    center.x - r,
    center.y - r,
    2 * r,
    2 * r,
  );
}
function text(
  ctx: CanvasRenderingContext2D,
  label: string,
  x: number,
  y: number,
  size = 20,
  fill = white,
) {
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '600 ' + size + 'px "Microsoft YaHei", sans-serif';
  ctx.fillStyle = fill;
  ctx.fillText(label, x, y);
}
function diagram(
  d: Desk,
  site: Site,
  v: View,
  buffer: CanvasRenderingContext2D,
) {
  const { ctx: c } = d;
  d.cx = 711;
  d.cy = 238;
  const center = d.point(0, 0, 0);
  const parts = regions(site.pos);
  const rgb = color(site);
  const opened = v.opening > 0 || v.clipped;
  const title = site.place + ' · ' + site.species;
  text(c, title, d.cx, 36, 25, pigment(rgb, 1.2));
  const scale = v.opening / 100;
  const r = 106 - 22 * scale;
  d.shadow({ ...center, y: 391 }, 157, 18);
  if (!opened || parts.length === 1) {
    d.jewel(center, r, [
      white,
      pigment(rgb, 1.15),
      pigment(rgb, 0.72),
      pigment(rgb, 0.25),
    ]);
  } else {
    const segments = parts.map((dir, index) => {
      const pos = d.project(dir.clone().multiplyScalar((scale * 52) / d.scale));
      return { dir, index, pos };
    });
    for (const seg of segments.sort((a, b) => a.pos.depth - b.pos.depth)) {
      if (v.clipped && seg.index !== 0) {
        continue;
      }
      piece(d, seg.pos, r, seg.dir, seg.index === 0 ? rgb : gray, buffer);
    }
  }
  if (opened) {
    const fraction = parts.length === 1 ? '1' : '1/' + parts.length;
    text(c, '本胞计入 ' + fraction + ' 颗', d.cx, 421, 24, warm);
    text(
      c,
      parts.length === 1
        ? '体心完全在本胞内'
        : parts.length + ' 个晶胞共享 · 亮色归本胞',
      d.cx,
      455,
      19,
      ice,
    );
  } else {
    text(c, '这颗粒子由几个晶胞共享？', d.cx, 427, 22);
    text(c, '转动左侧模型，同步观察', d.cx, 457, 18, ice);
  }
}
export function draw(
  c: CanvasRenderingContext2D,
  buffer: CanvasRenderingContext2D,
  s: Work,
  v: View,
) {
  const d = new Desk(
    c,
    width,
    height,
    (v.yaw * Math.PI) / 180,
    (v.tilt * Math.PI) / 180,
    125,
  );
  d.cx = 246;
  d.cy = 240;
  const vertical = Math.max(...corners.map((p) => Math.abs(p.dot(d.up))));
  d.scale = Math.min(d.scale, 171 / vertical);
  c.fillStyle = d.gradient(0, 0, 0, height, ['rgb(17 62 77)', 'rgb(9 36 56)']);
  c.fillRect(0, 0, width, height);
  c.fillStyle = 'rgb(5 25 43 / 44%)';
  c.fillRect(502, 0, 418, height);
  c.fillStyle = 'rgb(137 201 221 / 32%)';
  c.fillRect(501, 22, 1, 440);
  d.shadow(d.point(0, 0, 0.4), 218, 124);
  const grid = lattice(s.kind);
  const selected = new Set(s.marked);
  const focus = grid.sites[s.focus];
  if (!focus) {
    return [];
  }
  const projected = corners.map((p) => d.project(p));
  const visible = grid.sites.filter((p) => !v.filter || v.filter === p.place);
  const hits: Hit[] = visible.map((site) => {
    let radius = s.kind === 'nacl' ? 22 : 27;
    if (['Cs⁺', 'Na⁺'].includes(site.species)) {
      radius = s.kind === 'nacl' ? 17 : 34;
    }
    return { ...d.project(site.pos), site, radius };
  });
  // 保留球体内的棱作为定位依据，只画露在球外的部分。
  function trim(p: Point) {
    if (v.clipped) {
      return 0;
    }
    const hit = hits.find(
      (h) => Math.hypot(h.x - p.x, h.y - p.y, h.depth - p.depth) < 1e-6,
    );
    return hit?.radius ?? 0;
  }
  // 将棱分为短段和粒子一起按深度绘制，后方的棱不会盖住前方粒子。
  const layers: { depth: number; paint: () => void }[] = [];
  for (const [i, j] of edges) {
    const a = projected[i];
    const b = projected[j];
    if (!a || !b) {
      continue;
    }
    const mid = {
      x: (a.x + b.x) / 2,
      y: (a.y + b.y) / 2,
      depth: (a.depth + b.depth) / 2,
    };
    for (const end of [a, b]) {
      const length = Math.hypot(end.x - mid.x, end.y - mid.y);
      const startGap = trim(mid);
      const endGap = trim(end);
      if (length <= startGap + endGap) {
        continue;
      }
      const along = (distance: number) => ({
        ...mid,
        x: mid.x + ((end.x - mid.x) * distance) / length,
        y: mid.y + ((end.y - mid.y) * distance) / length,
      });
      const from = along(startGap);
      const to = along(length - endGap);
      layers.push({
        depth: (mid.depth + end.depth) / 2 - 0.01,
        paint: () => {
          d.line(from, to, 5, 'rgb(10 34 54)');
          d.line(
            from,
            to,
            2.8,
            mid.depth < 0 ? 'rgb(103 151 174)' : 'rgb(170 224 239)',
            mid.depth < -0.25,
          );
        },
      });
    }
  }
  for (const hit of hits) {
    const { site, radius } = hit;
    const rgb = color(site);
    const marked = selected.has(site.id);
    const wrong =
      v.checking && s.divisors[site.band] !== grid.bands[site.band]?.share;
    layers.push({
      depth: hit.depth + 0.04,
      paint: () => {
        if (v.clipped) {
          piece(d, hit, radius, site.pos.clone().negate(), rgb, buffer);
        } else {
          d.jewel(hit, radius, [
            white,
            pigment(rgb, 1.18),
            pigment(rgb, 0.72),
            pigment(rgb, 0.25),
          ]);
        }
        if (site.id === s.focus) {
          d.dot(hit, radius + 5, 'transparent', warm, 2.8);
        }
        if (marked && v.clipped) {
          d.dot(hit, radius + 1, 'transparent', 'rgb(164 236 224 / 65%)', 1.5);
        }
        if (
          (marked && !v.clipped) ||
          (v.checking && (!v.clipped || !marked || wrong))
        ) {
          const p = {
            ...hit,
            x: hit.x + (v.clipped ? 0 : radius * 0.65),
            y: hit.y - (v.clipped ? 0 : radius * 0.65),
          };
          let ink = 'rgb(8 100 80)';
          let symbol = '✓';
          if (!marked) {
            ink = 'rgb(30 89 195)';
            symbol = '+';
          } else if (wrong) {
            ink = 'rgb(179 53 42)';
            symbol = '!';
          }
          d.dot(p, 11, ink, white, 1.6);
          text(c, symbol, p.x, p.y + 0.3, 17);
        }
      },
    });
  }
  for (const layer of layers.sort((a, b) => a.depth - b.depth)) {
    layer.paint();
  }
  text(c, v.filter ? '只看' + v.filter : '晶胞全貌', 82, 28, 19, ice);
  text(c, '已圈 ' + selected.size, 420, 28, 19, white);
  text(
    c,
    v.checking
      ? '蓝色 ＋ 漏圈　红色 ! 共享数有误'
      : '拖动旋转 · 点击粒子圈选或取消',
    246,
    458,
    19,
    ice,
  );
  diagram(d, focus, v, buffer);
  return hits.sort((a, b) => b.depth - a.depth);
}
export function at(hits: Hit[], x: number, y: number) {
  return hits.find((p) => Math.hypot(p.x - x, p.y - y) <= p.radius + 2)?.site
    .id;
}
