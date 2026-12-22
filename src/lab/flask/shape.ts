import { capacity } from './model';

interface Point {
  radius: number;
  height: number;
}
const neckArea = 0.5;
const neck = Math.sqrt(neckArea / Math.PI);
const shoulder = 247;
// 将瓶身近似成一组圆台。瓶肩以下合计 247 mL，瓶颈截面为 0.50 cm²。
const base: Point[] = [
  { radius: 2.8, height: 0 },
  { radius: 3.2, height: 0.4 },
  { radius: 3.5, height: 2.3 },
  { radius: 3.4, height: 4.8 },
  { radius: 3, height: 6.6 },
  { radius: 2.1, height: 8.2 },
  { radius: 0.8, height: 9.7 },
  { radius: 0.48, height: 10.3 },
  { radius: neck, height: 11 },
];
function frustum(a: Point, b: Point) {
  return (
    (Math.PI *
      (b.height - a.height) *
      (a.radius ** 2 + a.radius * b.radius + b.radius ** 2)) /
    3
  );
}
function volumeOf(points: Point[]) {
  return points.reduce((total, b, i) => {
    const a = points[i - 1];
    return a ? total + frustum(a, b) : total;
  }, 0);
}
const ratio = shoulder / volumeOf(base);
const body = base.map((p) => ({ ...p, height: p.height * ratio }));
export const shoulderHeight = 11 * ratio;
export const lineHeight = shoulderHeight + (capacity - shoulder) / neckArea;
export const rim = shoulderHeight + 14;
export const outline = [...body, { radius: neck, height: rim }];
export function filled(ml: number) {
  if (ml >= shoulder) {
    return [
      ...body,
      { radius: neck, height: shoulderHeight + (ml - shoulder) / neckArea },
    ];
  }
  const points: Point[] = [];
  let remaining = ml;
  for (const b of body) {
    const a = points.at(-1);
    if (a) {
      const part = frustum(a, b);
      if (part > remaining) {
        let lo = 0;
        let hi = 1;
        const cut = (k: number) => ({
          height: a.height + k * (b.height - a.height),
          radius: a.radius + k * (b.radius - a.radius),
        });
        for (let i = 0; i < 24; i++) {
          const mid = (lo + hi) / 2;
          if (frustum(a, cut(mid)) < remaining) {
            lo = mid;
          } else {
            hi = mid;
          }
        }
        points.push(cut(hi));
        break;
      }
      remaining -= part;
    }
    points.push(b);
  }
  return points;
}
