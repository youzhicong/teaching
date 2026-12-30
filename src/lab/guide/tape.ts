import type { LabNote } from './notebook';

import { topics } from '../course/catalog';
import { shown } from '../course/topic';
import { cm, frequency, measure, prepare } from '../ticker/model';
import { snap } from './experiment';
import { kit } from './kits';

const topic = topics.acceleration;
if (!topic) {
  throw new Error('缺少纸带测速课例');
}

export const deltaAxis = topic.x;
export const timeAxis = topic.y;
const accelerationOf = topic.read;
export const tapeParts = kit('acceleration');

export interface TapeSetup {
  parts: string[];
  delta: number;
  duration: number;
}

export function tapeSetup(): TapeSetup {
  return { parts: [...tapeParts], delta: deltaAxis[4], duration: timeAxis[4] };
}

export function tapeLink(s: TapeSetup) {
  const mask = tapeParts.map((p) => Number(s.parts.includes(p))).join('');
  return ['#diy/tape', mask, s.delta, s.duration].join('/');
}

function decode(route: string) {
  const [, , mask = '', a, b] = route.split('/');
  const s = {
    parts: tapeParts.filter((_, i) => mask[i] === '1'),
    delta: Number(a),
    duration: Number(b),
  };
  if (
    s.delta === snap(deltaAxis, s.delta) &&
    s.duration === snap(timeAxis, s.duration) &&
    tapeLink(s) === '#' + route
  ) {
    return s;
  }
}

export function parseTape(route: string) {
  return decode(route) ?? tapeSetup();
}

export function validTapeLink(url: string) {
  return (
    url.startsWith('#diy/tape/') &&
    decode(url.slice(1))?.parts.length === tapeParts.length
  );
}

export function tapeFromLesson(scene: string, a: number, b: number) {
  const delta = snap(deltaAxis, a);
  const duration = snap(timeAxis, b);
  if (
    scene !== 'acceleration' ||
    !Number.isFinite(a) ||
    !Number.isFinite(b) ||
    Math.abs(a - delta) > 1e-9 ||
    Math.abs(b - duration) > 1e-9
  ) {
    return '';
  }
  return tapeLink({ ...tapeSetup(), delta, duration });
}

export function tapeFromShelf(picked: string[]) {
  if (!['打点计时器', '纸带', '复写纸'].some((p) => picked.includes(p))) {
    return;
  }
  return tapeLink({
    ...tapeSetup(),
    parts: tapeParts.filter((p) => picked.includes(p)),
  });
}

// 课例给出每段的速度增量。用原纸带模型的 1 kg 空车，把恒定合力设成相应数值。
// 每两点相隔 0.02 s。按原始时刻求位移，最后才对尺上读数去浮点尾差。
export function tapeReading(s: TapeSetup) {
  const ticks = Math.round(s.duration * frequency);
  const a = accelerationOf(s.delta, s.duration);
  const model = { ...prepare(2), pull: a, B: ticks, C: ticks * 2 };
  const { ab, bc, ac } = measure(model);
  const dots = Array.from({ length: model.C + 1 }, (_, n) => cm(model, n));
  return {
    model,
    ticks,
    a,
    dots,
    ab: Number(ab.length.toFixed(1)),
    bc: Number(bc.length.toFixed(1)),
    total: Number(ac.length.toFixed(1)),
    v1: ab.v,
    v2: bc.v,
  };
}

export function tapeCondition(url: string) {
  const s = decode(url.slice(1));
  if (!s || !url.startsWith('#')) {
    return '';
  }
  return [
    '每段 Δv ' + shown(s.delta, deltaAxis[1]),
    '每段 T ' + shown(s.duration, timeAxis[1]),
  ].join(' · ');
}

export function tapeSample(url: string) {
  const s = parseTape(url.slice(1));
  const r = tapeReading(s);
  return {
    fixed: '入段速度 1 m/s · ' + frequency + ' Hz',
    inputs: [
      { name: deltaAxis[0], unit: deltaAxis[1], value: s.delta },
      { name: timeAxis[0], unit: timeAxis[1], value: s.duration },
    ],
    outputs: validTapeLink(url)
      ? [
          { name: '加速度', unit: 'm/s²', value: r.a, digits: 2 },
          { name: 'AB 距离', unit: 'cm', value: r.ab, digits: 1 },
          { name: 'BC 距离', unit: 'cm', value: r.bc, digits: 1 },
        ]
      : [],
  };
}

export interface TapeAnswer {
  gaps: string;
  ab: string;
  bc: string;
  acceleration: string;
}

function decimal(text: string) {
  return /^(?:\d+\.?\d*|\.\d+)$/.test(text.trim()) ? Number(text) : Number.NaN;
}

export function checkTape(
  s: TapeSetup,
  answer: TapeAnswer,
): { hint: string; note?: LabNote } {
  const url = tapeLink(s);
  if (!validTapeLink(url)) {
    return { hint: '先补齐器材，再用计时器打点。' };
  }
  const r = tapeReading(s);
  const gaps = decimal(answer.gaps);
  if (gaps === r.ticks + 1) {
    return { hint: '你填的是点数。算上两端，n 个点之间只有 n − 1 个间隔。' };
  }
  if (gaps === r.model.C) {
    return { hint: '你数的是 AC 全程。只数 AB 或 BC 一段的间隔。' };
  }
  if (gaps !== r.ticks) {
    return {
      hint: '移动游标到 B，数一数从 A 到 B 的间隔。也可用每段时长除以打点周期。',
    };
  }
  if (decimal(answer.ab) !== r.ab) {
    return {
      hint: '分别读取 A、B 两点的刻度，用 B 减去 A，填入 AB 距离，单位为 cm。',
    };
  }
  if (decimal(answer.bc) !== r.bc) {
    return {
      hint: 'C 处显示的是从 A 起的总距离。BC 距离还需减去 B 点的读数。',
    };
  }
  const a = decimal(answer.acceleration);
  if (Math.abs(a - r.a * 100) < 0.005000001) {
    return { hint: '用厘米算出的是 cm/s²，换成 m/s² 要再除以 100。' };
  }
  if (!Number.isFinite(a) || Math.abs(a - r.a) > 0.005000001) {
    return {
      hint: '把两段距离之差换成米，再除以一段时长 T 的平方。加速度保留两位小数或填更精确的值。',
    };
  }
  const result = [
    '每段 ' + r.ticks + ' 个间隔',
    'AB ' + shown(r.ab, 'cm'),
    'BC ' + shown(r.bc, 'cm'),
    '加速度 ' + shown(Number(r.a.toFixed(2)), 'm/s²'),
  ].join(' · ');
  return {
    hint: '核对正确。' + result,
    note: { url, condition: tapeCondition(url), result },
  };
}
