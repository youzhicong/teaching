import type { LabNote } from './notebook';

import { prepare, speed } from '../acoustics/model';
import { topics } from '../course/catalog';
import { shown } from '../course/topic';
import { fixed } from '../flask/model';
import { snap } from './experiment';
import { kit } from './kits';

export const oscillators = [
  {
    key: 'wave-rope',
    scene: 'wave',
    task: '追波峰，测波长',
    matches: ['波动绳', '振动器'],
    digits: 3,
    model: '均匀绳 · 忽略反射',
    observe: '盯住绳上的标记点，再看一个波峰。哪个在向右传播？',
    tip: '读相邻两个波峰的水平间距，注意标尺单位。',
    next: '保持波速不变，把频率加倍，试试能否将波长减半。',
    presets: [2, 4, 8],
    names: ['2 Hz', '4 Hz', '8 Hz'],
  },
  {
    key: 'resonator',
    scene: 'resonance',
    task: '调节驱动，寻找峰值',
    matches: ['驱动器'],
    digits: 3,
    model: '阻尼比 0.1 · 稳态响应',
    observe: '改变驱动频率，比较振幅和峰顶的位置。相对振幅以静态位移为单位。',
    tip: '读稳态相对振幅，留意它与瞬时位移的区别。',
    next: '试着在峰顶附近每隔 0.1 Hz 测一次。峰值频率和固有频率有差别吗？',
    presets: [3, 5, 7],
    names: ['3 Hz', '5 Hz', '7 Hz'],
  },
  {
    key: 'sound-cart',
    scene: 'doppler',
    task: '听原声和接收音',
    matches: ['声源', '接收器', '频率计'],
    digits: 2,
    model: '声速 340 m/s · 听者静止',
    observe:
      '接收器在右侧。正速度表示靠近，负速度表示远离。比较右侧波面间距和音调。',
    tip: '看右侧接收器的频率计。小车运动时，接收频率与发声频率有差别。',
    next: '把声源速度改成相反数，看看接收频率的改变量是否对称。',
    presets: [-60, 0, 60],
    names: ['远离', '静止', '靠近'],
  },
] as const;
type Profile = (typeof oscillators)[number];

function makeSetup(meta: Profile) {
  const lesson = topics[meta.scene];
  if (!lesson) {
    throw new Error('缺少振动与波课例');
  }
  const parts = kit(meta.scene);
  return {
    key: meta.key,
    a: lesson.x[4],
    b: lesson.y[4],
    parts,
    kit: [...parts],
    meta,
    lesson,
  };
}
export type Oscillation = ReturnType<typeof makeSetup>;

export function oscLink(s: Oscillation) {
  const mask = s.kit.map((name) => Number(s.parts.includes(name))).join('');
  return ['#diy', s.key, mask, s.a, s.b].join('/');
}
function inRange(s: Oscillation) {
  return snap(s.lesson.x, s.a) === s.a && snap(s.lesson.y, s.b) === s.b;
}
export function oscFromLesson(scene: string, a: number, b: number) {
  const meta = oscillators.find((m) => m.scene === scene);
  if (!meta) {
    return '';
  }
  const s = { ...makeSetup(meta), a, b };
  return inRange(s) ? oscLink(s) : '';
}
export function oscFromShelf(meta: Profile, picked: string[]) {
  if (!meta.matches.some((part) => picked.includes(part))) {
    return;
  }
  const s = makeSetup(meta);
  return oscLink({ ...s, parts: s.parts.filter((p) => picked.includes(p)) });
}
function decode(url: string) {
  const [, key, mask = '', a, b] = url.split('/');
  const meta = oscillators.find((m) => m.key === key);
  if (!meta) {
    return;
  }
  const s = makeSetup(meta);
  s.parts = s.kit.filter((_, i) => mask[i] === '1');
  s.a = Number(a);
  s.b = Number(b);
  if (inRange(s) && oscLink(s) === url) {
    return s;
  }
}
export function parseOscillation(route: string) {
  return (
    decode('#' + route) ??
    makeSetup(
      oscillators.find((m) => m.key === route.split('/')[1]) ?? oscillators[0],
    )
  );
}
export function validOscLink(url: string) {
  const s = decode(url);
  return !!s && s.parts.length === s.kit.length;
}

function condition({ lesson, a, b }: Oscillation) {
  return (
    lesson.x[0] +
    ' ' +
    shown(a, lesson.x[1]) +
    ' · ' +
    lesson.y[0] +
    ' ' +
    shown(b, lesson.y[1])
  );
}
export function oscCondition(url: string) {
  const s = decode(url);
  return s ? condition(s) : '';
}

export function phaseLag(a: number, b: number) {
  const ratio = a / b;
  return Math.atan2(0.2 * ratio, 1 - ratio ** 2);
}
function secondary({ key, a, b }: Oscillation) {
  if (key === 'wave-rope') {
    return { name: '周期', unit: 's', value: 1 / a, digits: 4 };
  }
  if (key === 'resonator') {
    return {
      name: '相位滞后',
      unit: '°',
      value: (phaseLag(a, b) * 180) / Math.PI,
      digits: 2,
    };
  }
  return { name: '右侧波面间距', unit: 'm', value: (speed - a) / b, digits: 4 };
}
function quantities(s: Oscillation) {
  const { a, b, lesson, meta } = s;
  return [
    {
      name: lesson.output,
      unit: lesson.unit,
      value: lesson.read(a, b),
      digits: meta.digits,
    },
    ...(s.key === 'resonator' && s.a === 0 ? [] : [secondary(s)]),
  ];
}
export function oscSample(url: string) {
  const s = decode(url);
  if (!s || s.parts.length !== s.kit.length) {
    return;
  }
  const { x, y } = s.lesson;
  return {
    fixed: s.meta.model,
    inputs: [
      { name: x[0], unit: x[1], value: s.a },
      { name: y[0], unit: y[1], value: s.b },
    ],
    outputs: quantities(s),
  };
}

export function checkOscillation(
  s: Oscillation,
  answer: string,
): { hint: string; note?: LabNote } {
  const url = oscLink(s);
  if (!validOscLink(url)) {
    return { hint: '请补齐器材并检查实验条件。' };
  }
  const raw = answer.trim();
  if (!/^(?:\d+\.?\d*|\.\d+)$/.test(raw)) {
    return {
      hint: '请填写数值，保留 ' + s.meta.digits + ' 位小数，单位不用填。',
    };
  }
  const value = s.lesson.read(s.a, s.b);
  // 按仪表精度核对，恰好半格时也应与表头和导出的结果一致。
  if (fixed(Number(raw), s.meta.digits) !== fixed(value, s.meta.digits)) {
    return { hint: s.meta.tip };
  }
  const label = s.key === 'resonator' && !s.a ? '静态响应比' : '';
  const result = quantities(s)
    .map(({ name, unit, value, digits }) =>
      ((label || name) + ' ' + fixed(value, digits) + ' ' + unit).trim(),
    )
    .join(' · ');
  return { hint: s.meta.next, note: { url, condition: condition(s), result } };
}

// 试听沿用声学课的短纯音和音量包络，动画慢放不改变真实音高。
export function toneSetup(s: Oscillation, receiver: boolean) {
  return { ...prepare(2), frequency: s.b, velocity: receiver ? s.a : 0 };
}
