import type { Mistake } from './case';
import type { Pen } from './paint';

import { topics } from '../course/catalog';
import {
  amber,
  blue,
  brown,
  glass,
  ink,
  muted,
  paper,
  red,
  sky,
  steel,
  teal,
} from './paint';

const pink = 'rgb(239 68 152)';
const lilac = 'rgb(169 98 217)';
const clear = 'rgb(168 220 238)';
export function chemical(ex: Mistake, p: Pen, t: number) {
  const { c, line, rect, oval, dot, text, arrow, path, tube } = p;
  const mode = ex.illustration;
  const id = ex.scene;
  const wrong = t > 0.42;
  function grains(x: number, y: number, n: number, color: string, width = 50) {
    for (let i = 0; i < n; i++) {
      dot(
        x + width * Math.sin(i * 71.77),
        y + 13 * Math.cos(i * 2.78),
        2.8,
        color,
      );
    }
  }
  switch (mode) {
    case 'bubble':
    case 'titrate':
    case 'under': {
      const bubble = mode === 'bubble';
      const change = mode === 'under' ? -0.5 : 0.5;
      const dose = bubble ? 20 + 0.3 * t : 20 + change * t;
      const color = mode === 'titrate' && t > 0.002 ? pink : 'rgb(228 242 244)';
      const ph = topics.titration?.read(dose, 20) ?? 7;
      const mark = 43 + 40 * (dose - 20);
      rect(87, 213, 211, 9, ink, 4);
      line(112, 13, 112, 211, steel, 6);
      line(112, 44, 187, 44, ink, 7);
      rect(179, 4, 27, 91, glass, 4, steel);
      rect(182, mark, 21, 92 - mark, sky, 2);
      for (let i = 0; i < 11; i++) {
        line(
          179,
          10 + 7 * i,
          185 + Number(i % 5 === 0) * 6,
          10 + 7 * i,
          ink,
          1.5,
        );
      }
      rect(188, 93, 9, 27, sky, 2, steel);
      if (bubble && t > 0) {
        oval(192.5, 108, 3 * (1 - t), 7 * (1 - t), paper);
      }
      rect(171, 91, 40, 7, teal, 3);
      if (t > 0 && t < 1 && mode === 'titrate') {
        oval(192.5, 122 + ((t * 4) % 1) * 50, 3.8, 5, blue);
      }
      path(
        [
          [173, 127],
          [173, 151],
          [135, 199],
          [143, 211],
          [242, 211],
          [250, 199],
          [212, 151],
          [212, 127],
        ],
        glass,
      );
      for (const d of [-1, 1]) {
        line(192.5 + 19.5 * d, 127, 192.5 + 19.5 * d, 151, steel);
        line(192.5 + 19.5 * d, 151, 192.5 + 57 * d, 205, steel);
      }
      line(136, 207, 249, 207, steel, 4);
      path(
        [
          [159, 175],
          [226, 175],
          [246, 205],
          [139, 205],
        ],
        color,
      );
      oval(192.5, 175, 34, 4, color);
      text(dose.toFixed(2) + ' mL', 301, 45, wrong ? red : ink, 18);
      text(bubble ? '读数差' : '碱液体积', 300, 20, muted, 14);
      if (bubble) {
        arrow(277, 103, 203, 108, red);
        const tip = t > 0.85 ? '气泡已消失' : '尖端气泡';
        text(t > 0 ? tip : '液柱连续', 317, 102, t > 0 ? red : teal, 15);
        text('实际 20 mL', 314, 176, ink);
      } else {
        text('pH ' + ph.toFixed(2), 314, 172, t > 0 ? red : teal, 19);
        text('酚酞示意', 314, 198, muted, 14);
      }
      break;
    }
    case 'cloud':
    case 'color':
    case 'crystal':
    case 'dirty':
    case 'metal':
    case 'rust':
    case 'spill':
    case 'unmixed': {
      let color = clear;
      let fill = 0.56;
      if (mode === 'color') {
        color = wrong ? blue : red;
      } else if (mode === 'metal') {
        color = wrong ? blue : 'rgb(153 216 175)';
      } else if (mode === 'cloud' && wrong) {
        color = steel;
      } else if (mode === 'rust') {
        fill = t * 0.47;
      } else if (mode === 'crystal') {
        fill = 0.64 - 0.54 * t;
      }
      tube(196, 216, 163, 176, fill, color);
      if (mode === 'spill') {
        tube(68, 136, 63, 88, t * 0.19, blue);
        if (t > 0) {
          grains(68, 120, Math.floor(12 * t), blue, 22);
        }
        text(wrong ? '原杯残留' : '原杯已空', 64, 161, wrong ? red : teal, 14);
        grains(195, 162, Math.floor(27 - 13 * t), blue);
      } else if (mode === 'metal' || mode === 'rust') {
        c.save();
        c.translate(185, 133);
        c.rotate(0.28);
        rect(-8, -79, 16, 154, steel, 5, ink);
        rect(-19, -86, 38, 11, ink, 3);
        if (mode === 'rust') {
          for (let i = 0; i < 28 * t; i++) {
            dot(6 * Math.cos(i * 9), 26 + Math.sin(i * 1.32) * 40, 4.6, brown);
          }
        } else if (wrong) {
          rect(-12, -9, 24, 87, 'rgb(41 81 96 / 83%)', 3, amber);
        } else {
          for (let i = 0; i < 21; i++) {
            dot(5 * Math.cos(9 * i), -4 + i * 3.7, 4, red);
          }
        }
        if (mode === 'metal') {
          c.save();
          c.rotate(-0.28);
          text(wrong ? '涂层隔开' : '析出铜', -117, -12, wrong ? ink : red, 16);
          text('铁片', 69, -56, ink, 16);
          c.restore();
        }
        c.restore();
      } else if (mode === 'color') {
        line(291, 26, 226, 82, steel, 12);
        line(226, 82, 215, 92, blue, 4);
        dot(210, 101, 5, blue);
        text('石蕊', 194, 165, paper, 18);
      } else {
        const salt = mode === 'cloud' ? paper : amber;
        if (mode === 'cloud') {
          for (let k = 0; k < 4; k++) {
            grains(196, 138 + 19 * k, Math.floor(16 * t), salt, 62);
          }
        } else {
          grains(195, 194, Math.floor(38 * t), salt, 67);
        }
        if (mode === 'unmixed') {
          for (let i = 0; i < 16; i++) {
            dot(
              194 + Math.sin(i * 8.22) * 64,
              134 + ((i * 23) % 66) * (1 - t) + 60 * t,
              2.5,
              blue,
            );
          }
        }
      }
      break;
    }
    case 'filter':
    case 'overflow':
    case 'separate': {
      const tear = mode === 'filter';
      const salt = mode === 'separate';
      const spill = mode === 'overflow';
      rect(54, 211, 283, 12, ink, 5);
      line(79, 22, 79, 211, steel, 8);
      line(80, 61, 119, 61, ink, 7);
      tube(200, 208, 138, 86, 0.45, wrong && !salt ? 'rgb(175 133 80)' : clear);
      path(
        [
          [92, 22],
          [308, 22],
          [212, 107],
          [212, 141],
          [188, 141],
          [188, 107],
        ],
        glass,
      );
      for (const d of [-1, 1]) {
        line(200 + d * 108, 22, 200 + d * 12, 107, steel, 3);
        line(200 + d * 12, 107, 200 + d * 12, 141, steel, 3);
      }
      const y = spill ? 59 - 27 * t : 59;
      const w = 96 - y;
      path(
        [
          [200 - w, y],
          [200 + w, y],
          [200, 98],
        ],
        'rgb(199 162 98 / 74%)',
      );
      for (const d of [-1, 1]) {
        const gap = tear && d === 1 ? 18 * t : 0;
        line(200 + d * 57, 41, 200 + d * gap, 98 - gap, ink, 3);
      }
      for (let i = 0; i < 10; i++) {
        const u = (i - 4.5) * 5.5;
        dot(200 + u, 86 - Math.abs(u), 3.7, brown);
      }
      if (wrong && !salt) {
        if (tear) {
          arrow(283, 91, 222, 92, red);
          text('破口', 305, 92, red);
        } else {
          line(257, 39, 208, 104, brown, 4);
          arrow(310, 43, 263, 43, red);
          text('绕流', 335, 43, red);
        }
        for (let i = 0; i < 6; i++) {
          dot(203, 105 + ((i * 11 + t * 66) % 62), 2.9, brown);
        }
        grains(200, 186, Math.floor(t * 24), brown);
      } else {
        oval(200, 147 + 12 * t, 3.8, 5.2, blue);
        if (wrong) {
          grains(200, 186, 20, blue);
          text('盐离子示意', 330, 181, blue, 14);
        }
      }
      break;
    }
    case 'flame': {
      const stain = id === 'flame';
      const scale = stain ? 1 : 1 - t;
      rect(152, 172, 96, 40, steel, 10, ink);
      rect(175, 157, 50, 20, ink, 3);
      const color = stain ? lilac : red;
      if (scale > 0) {
        const fire = stain && wrong ? amber : color;
        c.save();
        c.translate(200, 163);
        c.scale(scale, scale);
        c.beginPath();
        c.moveTo(-1, -128);
        c.bezierCurveTo(-5, -78, -85, -32, -5, 0);
        c.bezierCurveTo(79, 1, 15, -88, -1, -128);
        c.fillStyle = fire;
        c.fill();
        oval(0, -33, 17, 28, 'rgb(255 249 182 / 76%)');
        c.restore();
      }
      if (!stain && wrong) {
        text('火焰减弱', 284, 86, muted, 16);
      }
      break;
    }
    case 'gas': {
      tube(92, 208, 116, 109, 0.45, sky);
      rect(31, 92, 122, 12, ink, 4);
      line(92, 92, 92, 54, steel, 8);
      line(92, 54, 185, 54, steel, 8);
      line(187 + 18 * t, 54, 306, 54, steel, 8);
      line(306, 54, 306, 83, steel, 8);
      const base = 195 - 60 * t;
      rect(250, 78, 112, 137, glass, 8, steel);
      rect(252, 81, 108, base - 81, clear, 4);
      rect(249, base, 114, 8, ink, 4);
      text('集气活塞', 307, 232, ink, 15);
      for (let i = 0; i < 10; i++) {
        oval(
          293 + 12 * Math.sin(i * 2),
          87 + (i * (base - 93)) / 9,
          4,
          4,
          paper,
          blue,
          1,
        );
        if (wrong) {
          oval(
            197 + 11 * Math.cos(i),
            51 - ((i * 7 + t * 45) % 44),
            4,
            4,
            glass,
            red,
            1.6,
          );
        }
      }
      if (wrong) {
        arrow(195, 116, 195, 67, red);
        text('气体逸出', 195, 137, red);
      }
      break;
    }
    case 'graduation':
    case 'low': {
      tube(141, 215, 98, 185, 0.5, clear);
      const eye = 122.5 + (mode === 'low' ? 1 : -1) * 85 * t;
      const intersect = 122.5 + ((eye - 122.5) * 49) / 168;
      for (let i = -6; i <= 6; i++) {
        const y = 122.5 - i * 12.397;
        line(169, y, 190, y, ink, 1.6);
        if (i % 2 === 0) {
          text(String(30 + i), 73, y, muted, 14);
        }
      }
      c.beginPath();
      c.moveTo(94, 113);
      c.quadraticCurveTo(141, 132, 188, 113);
      c.lineWidth = 3;
      c.strokeStyle = blue;
      c.stroke();
      c.setLineDash([6, 5]);
      line(141, 122.5, 308, 122.5, teal, 2);
      c.setLineDash([]);
      line(141, 122.5, 309, eye, red, 2.5);
      dot(190, intersect, 5, red);
      oval(326, eye, 21, 13, paper, ink);
      dot(319, eye, 9, teal);
      dot(317, eye, 4, ink);
      const value = 30 + (mode === 'low' ? -2 : 2) * t;
      text(
        value.toFixed(1) + ' mL',
        254,
        mode === 'low' ? 68 : 183,
        wrong ? red : teal,
        20,
      );
      rect(72, 215, 137, 9, steel, 4);
      break;
    }
    case 'prism': {
      rect(39, 24, 322, 180, ink, 16);
      tube(197, 188, 136, 134, 0.83, blue);
      line(54, 123, 129, 123, red, 4);
      c.globalAlpha = 1 - 0.9 * t;
      line(129, 123, 265, 123, amber, 5);
      c.globalAlpha = 1;
      text(wrong ? '观察方向不当' : '侧视光路', 200, 39, paper, 15);
      break;
    }
    default:
      return false;
  }
  return true;
}
