import type { LabNote } from './notebook';

import { plate } from '../beam/model';
import { topics } from '../course/catalog';
import { shown } from '../course/topic';
import { fixed } from '../flask/model';
import { snap } from './experiment';
import {
  fieldProgress,
  fieldReading,
  fields,
  lightAndMatter,
  orbitPeriod,
  photonReading,
} from './field-optics';
import { kit } from './kits';
import { oscillators, waveReading } from './oscillation';
export const physicsBenches = [
  ...fields,
  ...lightAndMatter,
  ...oscillators,
] as const;
type Profile = (typeof physicsBenches)[number];

function makeSetup(meta: Profile) {
  const lesson = topics[meta.scene];
  if (!lesson) {
    throw new Error('缺少物理实验课例');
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
export type PhysicsBench = ReturnType<typeof makeSetup>;

export function physicsLink(s: PhysicsBench) {
  const mask = s.kit.map((name) => Number(s.parts.includes(name))).join('');
  return ['#diy', s.key, mask, s.a, s.b].join('/');
}
function inRange(s: PhysicsBench) {
  return snap(s.lesson.x, s.a) === s.a && snap(s.lesson.y, s.b) === s.b;
}
export function physicsFromLesson(scene: string, a: number, b: number) {
  const meta = physicsBenches.find((m) => m.scene === scene);
  if (!meta) {
    return '';
  }
  const s = { ...makeSetup(meta), a, b };
  return inRange(s) ? physicsLink(s) : '';
}
export function physicsFromShelf(meta: Profile, picked: string[]) {
  if (!meta.matches.some((part) => picked.includes(part))) {
    return;
  }
  const s = makeSetup(meta);
  return physicsLink({
    ...s,
    parts: s.parts.filter((p) => picked.includes(p)),
  });
}
function decode(url: string) {
  const [, key, mask = '', a, b] = url.split('/');
  const meta = physicsBenches.find((m) => m.key === key);
  if (!meta) {
    return;
  }
  const s = makeSetup(meta);
  s.parts = s.kit.filter((_, i) => mask[i] === '1');
  s.a = Number(a);
  s.b = Number(b);
  if (inRange(s) && physicsLink(s) === url) {
    return s;
  }
}
export function parsePhysics(route: string) {
  return (
    decode('#' + route) ??
    makeSetup(
      physicsBenches.find((m) => m.key === route.split('/')[1]) ??
        oscillators[0],
    )
  );
}
export function validPhysicsLink(url: string) {
  const s = decode(url);
  return !!s && s.parts.length === s.kit.length;
}

function condition({ lesson, a, b }: PhysicsBench) {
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
export function physicsCondition(url: string) {
  const s = decode(url);
  return s ? condition(s) : '';
}

export function primaryValue(s: PhysicsBench) {
  return s.lesson.read(s.a, s.b);
}
export function isWave(s: PhysicsBench) {
  return oscillators.some((item) => item.key === s.key);
}
// 回放周期表统一用秒。只有时长有物理意义的装置才能按同一时刻比较。
export function observationSeconds(s: PhysicsBench) {
  switch (s.key) {
    case 'deflector':
      return (plate / s.b) * 1e-9;
    case 'proton-orbit':
      return orbitPeriod(primaryValue(s), s.a) * 1e-6;
    case 'resonator':
    case 'wave-rope':
      return s.a ? 4 / s.a : undefined;
    case 'sound-cart':
      return 12 / s.b;
  }
}
export function alignClocks(s: PhysicsBench, reference: PhysicsBench) {
  if (s.key !== reference.key) {
    return;
  }
  const a = observationSeconds(s);
  const b = observationSeconds(reference);
  if (!a || !b) {
    return;
  }
  const end = Math.max(a, b);
  return { current: end / a, reference: end / b };
}
export function physicsProgress(s: PhysicsBench, fraction: number) {
  if (!isWave(s)) {
    return fieldProgress(s.key, s.a, s.b, primaryValue(s), fraction);
  }
  if (!s.a && s.key === 'resonator') {
    return '恒力静载';
  }
  const sound = s.key === 'sound-cart';
  const n = (sound ? 12 : 4) * fraction;
  const t = n / (sound ? s.b : s.a);
  const clock = sound ? (1000 * t).toFixed(2) + ' ms' : t.toFixed(3) + ' s';
  return n.toFixed(2) + ' 周期 · ' + clock;
}
export function compareSetups(reference: PhysicsBench, current: PhysicsBench) {
  if (
    reference.key !== current.key ||
    !validPhysicsLink(physicsLink(reference)) ||
    !validPhysicsLink(physicsLink(current))
  ) {
    return;
  }
  const changes = [];
  if (reference.a !== current.a) {
    changes.push(current.lesson.x[0]);
  }
  if (reference.b !== current.b) {
    changes.push(current.lesson.y[0]);
  }
  const { digits } = current.meta;
  const left = fixed(primaryValue(reference), digits);
  const right = fixed(primaryValue(current), digits);
  const delta = Number(right) - Number(left);
  let clue = '两侧条件相同，调节一项条件进行对照。';
  if (changes.length === 1) {
    clue = '只改变了' + changes.join('') + '。';
  } else if (changes.length > 1) {
    clue = '两项条件都发生了变化。要判断单个因素的影响，请还原其中一项。';
  }
  const difference = (delta > 0 ? '+' : '') + fixed(delta, digits);
  return { clue, changes, left, right, difference };
}
function quantities(s: PhysicsBench) {
  const { a, b, lesson, meta } = s;
  const value = primaryValue(s);
  const extra = waveReading(s) ?? fieldReading(s.key, a, b, value);
  return [
    {
      name: lesson.output,
      unit: lesson.unit,
      value,
      digits: meta.digits,
    },
    ...(extra ? [extra] : []),
  ];
}
export function physicsSample(url: string) {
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

export function checkPhysics(
  s: PhysicsBench,
  answer: string,
): { hint: string; note?: LabNote } {
  const url = physicsLink(s);
  if (!validPhysicsLink(url)) {
    return { hint: '请补齐器材并检查实验条件。' };
  }
  const raw = answer.trim();
  if (!/^(?:\d+\.?\d*|\.\d+)$/.test(raw)) {
    return {
      hint: '请填写数值，保留 ' + s.meta.digits + ' 位小数，单位不用填。',
    };
  }
  const value = primaryValue(s);
  // 按仪表精度核对，恰好半格时也应与表头和导出的结果一致。
  if (fixed(Number(raw), s.meta.digits) !== fixed(value, s.meta.digits)) {
    return { hint: s.meta.tip };
  }
  const label = s.key === 'resonator' && !s.a ? '静态响应比' : '';
  let result = quantities(s)
    .map(({ name, unit, value, digits }) =>
      ((label || name) + ' ' + fixed(value, digits) + ' ' + unit).trim(),
    )
    .join(' · ');
  if (s.key === 'phototube' && photonReading(s.a, s.b).phase === 'below') {
    result = '无光电子逸出（按约定记零） · ' + result;
  }
  return { hint: s.meta.next, note: { url, condition: condition(s), result } };
}
