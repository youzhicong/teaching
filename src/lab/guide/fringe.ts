import type { LabNote } from './notebook';

import { topics } from '../course/catalog';
import { shown } from '../course/topic';
import {
  extent,
  fresh,
  gapWidth,
  intensity,
  lights,
  source,
} from '../fringes/model';
import { snap } from './experiment';
import { kit } from './kits';

export const fringeParts = kit('interference');
const topic = topics.interference;
if (!topic) {
  throw new Error('缺少双缝干涉课例');
}
export const wavelengthAxis = topic.x;
export const slitAxis = topic.y;
const pitch = topic.read;
export interface Fringe {
  parts: string[];
  nm: number;
  slit: number;
  distance: number;
}

export function fringeSetup(): Fringe {
  return {
    parts: [...fringeParts],
    nm: wavelengthAxis[4],
    slit: slitAxis[4],
    distance: 1,
  };
}
export function fringeLink(s: Fringe) {
  const mask = fringeParts.map((p) => Number(s.parts.includes(p))).join('');
  return ['#diy/fringe', mask, s.nm, s.slit, s.distance].join('/');
}

export function fringeFromLesson(scene: string, a: number, b: number) {
  const nm = snap(wavelengthAxis, a);
  const slit = snap(slitAxis, b);
  if (
    scene !== 'interference' ||
    nm !== a ||
    !Number.isFinite(b) ||
    Math.abs(slit - b) > 1e-8
  ) {
    return '';
  }
  return fringeLink({ ...fringeSetup(), nm, slit });
}
export function fringeFromShelf(picked: string[]) {
  if (
    !picked.includes('双缝片') &&
    !(picked.includes('单缝片') && picked.includes('测量头'))
  ) {
    return;
  }
  return fringeLink({
    ...fringeSetup(),
    parts: fringeParts.filter((p) => picked.includes(p)),
  });
}
function decode(route: string) {
  const [, , mask = '', nm, slit, distance] = route.split('/');
  const s: Fringe = {
    parts: fringeParts.filter((_, i) => mask[i] === '1'),
    nm: Number(nm),
    slit: Number(slit),
    distance: Number(distance),
  };
  if (
    s.nm === snap(wavelengthAxis, s.nm) &&
    s.slit === snap(slitAxis, s.slit) &&
    s.distance >= 0.5 &&
    s.distance <= 1.5 &&
    Number.isInteger(s.distance * 10) &&
    fringeLink(s) === '#' + route
  ) {
    return s;
  }
}

export function parseFringe(route: string) {
  return decode(route) ?? fringeSetup();
}
export function validFringeLink(url: string) {
  return (
    url.startsWith('#diy/fringe/') &&
    decode(url.slice(1))?.parts.length === fringeParts.length
  );
}
export function fringeCondition(url: string) {
  const s = decode(url.slice(1));
  return s
    ? [
        '波长 ' + shown(s.nm, 'nm'),
        '缝间距 ' + shown(s.slit, 'mm'),
        '屏距 ' + shown(s.distance, 'm'),
      ].join(' · ')
    : '';
}

export function spacing(s: Fringe) {
  return pitch(s.nm, s.slit) * s.distance;
}
export function fringeSample(url: string) {
  const s = parseFringe(url.slice(1));
  return {
    fixed: '双缝全开 · 单缝宽度 ' + gapWidth + ' mm',
    inputs: [
      { name: wavelengthAxis[0], unit: wavelengthAxis[1], value: s.nm },
      { name: slitAxis[0], unit: slitAxis[1], value: s.slit },
      { name: '屏距', unit: 'm', value: s.distance },
    ],
    outputs: validFringeLink(url)
      ? [{ name: '模型条纹间距', unit: 'mm', value: spacing(s) }]
      : [],
  };
}

// 复用双缝光强模型。相位取决于光程差与波长的比值，按参考波长等效缩放横坐标。
export function screenIntensity(s: Fringe, covered: boolean) {
  const model = {
    ...fresh(false),
    slit: s.slit,
    distance: s.distance,
    covered,
  };
  const scale = source(model).nm / s.nm;
  return (x: number) => intensity(model, x * scale);
}
export function beamColour(nm: number) {
  const known = lights.find((light) => light.nm === nm);
  if (known) {
    return known.colour;
  }
  // 屏幕显示仅示意可见光颜色，亮度分布由光强模型独立计算。
  const stops = [
    [400, 272],
    [450, 226],
    [490, 185],
    [530, 137],
    [550, 127],
    [580, 58],
    [600, 35],
    [650, 2],
    [750, 0],
  ] as const;
  for (const [i, [wave, hue]] of stops.entries()) {
    const next = stops[i + 1];
    if (next && nm >= wave && nm <= next[0]) {
      return (
        'hsl(' +
        (hue + ((next[1] - hue) * (nm - wave)) / (next[0] - wave)) +
        ' 95% 63%)'
      );
    }
  }
  return 'currentColor';
}

export interface Reading {
  left: number;
  right: number;
}
export function markers(s: Fringe, aligned = false): Reading {
  const u = spacing(s);
  const order = 2 * u <= extent ? 2 : 1;
  const target = Number(((aligned ? order : order - 0.35) * u).toFixed(2));
  return { left: -target, right: target };
}

export function checkFringe(
  s: Fringe,
  reading: Reading,
  covered: boolean,
  count: string,
  answer: string,
): { hint: string; note?: LabNote } {
  const url = fringeLink(s);
  if (!validFringeLink(url)) {
    return { hint: '先配齐光路和测量器材。' };
  }
  if (covered) {
    return {
      hint: '遮住一条缝后只剩单缝衍射。中央光强降至双缝全开时的 1/4，重新开缝后再测量。',
    };
  }
  const u = spacing(s);
  const { left, right } = reading;
  const a = Math.round(left / u);
  const b = Math.round(right / u);
  const tolerance = Math.min(0.08, u * 0.15);
  if (
    !Number.isFinite(left) ||
    !Number.isFinite(right) ||
    left < -extent ||
    right > extent ||
    b <= a ||
    Math.abs(left - a * u) > tolerance ||
    Math.abs(right - b * u) > tolerance
  ) {
    return {
      hint: '拖动 A、B 两条测量线，分别对准不同的亮纹中心。可看下方光强曲线的峰顶。',
    };
  }
  if (Math.max(Math.abs(a), Math.abs(b)) * gapWidth >= s.slit) {
    return { hint: '外侧亮纹可能缺级，请在中央较亮的区域重新选两条亮纹。' };
  }
  const gaps = b - a;
  if (!count.trim()) {
    return {
      hint: '数清两条测量线之间的间隔。包含两端在内，n 条亮纹有 n − 1 个间隔。',
    };
  }
  if (Number(count) !== gaps) {
    return {
      hint:
        Number(count) === gaps + 1
          ? '你填的是亮纹条数。n 条亮纹对应 n − 1 个间隔。'
          : '重新数一数相邻亮纹之间的间隔。',
    };
  }
  const width = Number((right - left).toFixed(2));
  const measured = width / gaps;
  if (Math.abs(measured - u) > 0.03 * u) {
    return {
      hint: '实测间距偏差超过 3%。微调测量线，或选择相隔更远的两条亮纹。',
    };
  }
  if (
    !answer.trim() ||
    !Number.isFinite(Number(answer)) ||
    Math.abs(Number(answer) - measured) > 0.00500001
  ) {
    return {
      hint: '把 B 与 A 的读数差除以间隔数，填入实测间距，保留两位小数或填更精确的值。',
    };
  }
  const result = [
    'A ' + left.toFixed(2) + ' mm',
    'B ' + right.toFixed(2) + ' mm',
    gaps + ' 个间隔',
    '实测间距 ' + shown(measured, 'mm'),
    '模型间距 ' + shown(u, 'mm'),
  ].join(' · ');
  return {
    hint: '核对正确。' + result,
    note: { url, condition: fringeCondition(url), result },
  };
}
