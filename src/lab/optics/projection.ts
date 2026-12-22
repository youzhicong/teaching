import type { Rail } from './model';

import { radius, screenHalf } from './model';

export const dark = 'rgb(13 34 45)';
export const lamp = 'rgb(255 211 103)';
export const mark = 'rgb(255 104 55)';

// 非对称字母和圆点，便于同时判断上下和左右。坐标原点在发光板中心。
export function target(c: CanvasRenderingContext2D) {
  c.fillStyle = lamp;
  c.beginPath();
  c.moveTo(-1.36, -2);
  c.lineTo(1.36, -2);
  c.lineTo(1.36, -1.28);
  c.lineTo(-0.61, -1.28);
  c.lineTo(-0.61, -0.35);
  c.lineTo(0.84, -0.35);
  c.lineTo(0.84, 0.34);
  c.lineTo(-0.61, 0.34);
  c.lineTo(-0.61, 2);
  c.lineTo(-1.36, 2);
  c.closePath();
  c.fill();
  c.fillStyle = mark;
  c.beginPath();
  c.arc(0.89, 1.45, 0.44, 0, 2 * Math.PI);
  c.fill();
}
// 在圆形通光孔内对称取样，叠加各小孔的投影。半遮挡只移除被挡住的那一半光线。
export function project(
  c: CanvasRenderingContext2D,
  r: Rail,
  x: number,
  y: number,
  size: number,
) {
  c.save();
  c.fillStyle = dark;
  c.fillRect(x, y, size, size);
  c.beginPath();
  c.rect(x, y, size, size);
  c.clip();
  if (r.mask !== 'closed') {
    const u = r.lens - r.source;
    const s = r.screen - r.lens;
    const scale = size / (2 * screenHalf);
    const defocus = 1 + s / u - s / r.f;
    const centre = r.lift + (r.rise * s) / u;
    c.translate(x + size / 2, y + size / 2);
    c.scale(scale, scale);
    c.globalCompositeOperation = 'lighter';
    // 均匀照明，固定总通光量。对焦时直接绘一次，避免重复栅格化。
    const count = Math.abs(defocus) < 1e-7 ? 1 : 48;
    c.globalAlpha = 1 / (2 * count);
    for (let i = 0; i < count; i++) {
      const rho = radius * Math.sqrt((i + 0.5) / count) * defocus;
      const a = i * Math.PI * (3 - Math.sqrt(5));
      for (const side of [-1, 1]) {
        if (
          (r.mask === 'upper' && side === 1) ||
          (r.mask === 'lower' && side === -1)
        ) {
          continue;
        }
        c.save();
        c.translate(
          rho * Math.cos(a),
          centre - side * rho * Math.abs(Math.sin(a)),
        );
        c.scale(-s / u, -s / u);
        target(c);
        c.restore();
      }
    }
  }
  c.restore();
}
