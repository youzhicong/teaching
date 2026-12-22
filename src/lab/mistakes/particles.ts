import type { Mistake } from './case';
import type { Pen } from './paint';

import { blue, glass, ink, paper, red, steel, teal } from './paint';

export function particles(ex: Mistake, p: Pen, t: number) {
  const { line, oval, rect, ball, text, arrow } = p;
  const mode = ex.illustration;
  const id = ex.scene;
  const wrong = t >= 0.5;
  switch (mode) {
    case 'atom': {
      ball(133, 116, 52, steel);
      text('失电子侧', 133, 116, ink, 15);
      const x = 187 + 108 * (wrong ? 1 - t : t);
      if (wrong) {
        arrow(294, 116, 194, 116, red);
      } else {
        arrow(194, 116, 294, 116, teal);
      }
      ball(x, 116, 13, blue);
      text('−', x, 116, paper);
      text(wrong ? '方向画反' : '电子移出', 213, 194, wrong ? red : teal);
      break;
    }
    case 'bond': {
      if (id === 'aromatic' || id === 'isomers') {
        const ring = id === 'aromatic';
        const n = ring ? 6 : 5;
        const points = Array.from({ length: n }, (_, i): [number, number] => {
          const u = (i * Math.PI) / 3;
          const x = (i - 2) * 63;
          const y = (i % 2 ? 1 : -1) * 28;
          const angle = t * Math.PI;
          return ring
            ? [200 + 93 * Math.sin(u), 112 + 93 * Math.cos(u)]
            : [
                200 + x * Math.cos(angle) - y * Math.sin(angle),
                112 + (x * Math.sin(angle) + y * Math.cos(angle)) * 0.69,
              ];
        });
        for (let i = 0; i < (ring ? n : n - 1); i++) {
          const a = points[i];
          const b = points[(i + 1) % n];
          if (!a || !b) {
            continue;
          }
          const shift = i % 2 ? 5 : -5;
          line(a[0], a[1], b[0], b[1], steel, ring ? 8 + shift * t : 9);
        }
        for (const pt of points) {
          ball(pt[0], pt[1], 18, ink);
        }
        if (ring) {
          if (!wrong) {
            oval(200, 112, 52, 52, 'transparent', teal, 4);
          } else {
            text('误画为局部单双键', 200, 112, red, 15);
          }
        }
      } else {
        for (const d of [-1, 1]) {
          line(
            142,
            117 + 11 * d * (1 - t),
            258,
            117 + 11 * d * (1 - t),
            steel,
            9,
          );
          for (const sign of [-1, 1]) {
            if (d > 0 && id === 'groups') {
              continue;
            }
            line(200 + d * 58, 117, 200 + d * 126, 117 + sign * 64, steel, 7);
            if (id === 'groups' && sign < 0) {
              ball(74, 53, 21, ink);
              text('CH₃', 74, 53, paper, 14);
            } else {
              ball(200 + d * 126, 117 + sign * 64, 16, 'rgb(218 232 242)');
            }
          }
          ball(200 + d * 58, 117, 28, d > 0 && id === 'groups' ? red : ink);
        }
        if (wrong) {
          text('少一根键', 200, 63, red);
        }
      }
      break;
    }
    case 'methane':
    case 'water': {
      const water = mode === 'water';
      const r = 98;
      const arms = water ? 2 : 4;
      const angle = 52.25 + t * 37.75;
      for (let i = 0; i < arms; i++) {
        let u = (i * Math.PI) / 2 + (Math.PI / 4) * (1 - t);
        if (water) {
          u = ((i ? 1 : -1) * angle * Math.PI) / 180;
        }
        const x = 200 + Math.sin(u) * r;
        const y = 103 + Math.cos(u) * r * (water ? 1 : 0.79);
        const z = water ? 0 : (i % 2 ? -1 : 1) * (1 - t);
        line(200, 103, x, y, steel, 11 + 3 * z);
        ball(x, y, 21 + 6 * z, 'rgb(226 235 244)');
      }
      ball(200, 103, 35, water ? red : ink);
      text(water ? 'O' : 'C', 200, 103, paper, 22);
      const degrees = water ? (angle * 2).toFixed(1) + '°' : '正四面体投影';
      const caption = !water && wrong ? '压成平面十字' : degrees;
      text(caption, 200, 213, wrong ? red : teal, 18);
      break;
    }
    case 'particle': {
      rect(65, 32, 270, 173, glass, 14, steel);
      const count = 8 + Math.round((id === 'particles' ? t : 0) * 8);
      for (let i = 0; i < count; i++) {
        const x = 98 + (i % 4) * 68;
        const y =
          count > 8 ? 55 + Math.floor(i / 4) * 41 : 75 + Math.floor(i / 4) * 77;
        if (id === 'crystal') {
          oval(x, y, 21, 21, glass, steel);
          p.c.beginPath();
          p.c.moveTo(x, y);
          p.c.arc(x, y, 21, 0, Math.PI * (0.25 + 1.75 * t));
          p.c.closePath();
          p.c.fillStyle = teal;
          p.c.fill();
        } else {
          ball(x, y, 14, blue);
          if (id === 'pure' && i % 2 && wrong) {
            ball(x + 17, y - 7, 9, red);
          }
        }
      }
      if (id === 'crystal') {
        text(wrong ? '整颗计入' : '只计八分之一', 200, 17, ink);
      }
      break;
    }
    default:
      return false;
  }
  return true;
}
