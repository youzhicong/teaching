import type { Topic } from '../course/topic';

import { topics } from '../course/catalog';
import { shown } from '../course/topic';

export type Illustration =
  | 'atom'
  | 'bond'
  | 'break'
  | 'bubble'
  | 'charge'
  | 'circuit'
  | 'cloud'
  | 'color'
  | 'crystal'
  | 'dirty'
  | 'filter'
  | 'flame'
  | 'focus'
  | 'gas'
  | 'graduation'
  | 'heat'
  | 'lens'
  | 'lever'
  | 'low'
  | 'metal'
  | 'methane'
  | 'mist'
  | 'open'
  | 'overflow'
  | 'parallel'
  | 'particle'
  | 'prism'
  | 'reverse'
  | 'rust'
  | 'separate'
  | 'spectrum'
  | 'spill'
  | 'swing'
  | 'timing'
  | 'titrate'
  | 'under'
  | 'unmixed'
  | 'water';
export interface Mistake {
  scene: string;
  title: string;
  correct: string;
  observed: string;
  why: string;
  fix: string;
  illustration?: Illustration;
  change?: { axis: 'x' | 'y'; target: number; topic: Topic };
}
export type Examples = Record<string, Mistake[]>;
export type Settings = [number, number, number];
export interface Attempt {
  values: Settings;
  checks: number;
  checked: boolean;
}
export interface Demonstration {
  scene: string;
  index: number;
  phase: 'before' | 'error' | 'fixed';
  attempt?: Attempt;
}
export function cases() {
  const catalog: Examples = {};
  function add(example: Mistake) {
    (catalog[example.scene] ??= []).push(example);
  }
  function illustrate(
    scenes: string[],
    title: string,
    illustration: Illustration,
    correct: string,
    observed: string,
    why: string,
    fix: string,
  ) {
    for (const scene of scenes) {
      add({ scene, title, illustration, correct, observed, why, fix });
    }
  }
  // 一次只改变明确指定的一个量，使用本节课的计算公式和初始参数作为对照。
  function vary(
    scene: string,
    title: string,
    axis: 'x' | 'y',
    target: number,
    why: string,
    fix: string,
  ) {
    const t = topics[scene];
    if (!t || t.evidence) {
      throw new Error('错误示例需要可计算的课例 ' + scene);
    }
    const change = { topic: t, axis, target };
    const correct = reading(change, 0).result;
    const observed = reading(change, 1).result;
    add({ scene, title, correct, observed, why, fix, change });
  }
  return { catalog, illustrate, vary };
}
export function reading(
  change: NonNullable<Mistake['change']>,
  fraction: number,
) {
  const { topic: t, axis, target } = change;
  const a = t[axis];
  const step = a[5] ?? 1;
  const position = Number(
    (a[4] + Math.round(((target - a[4]) * fraction) / step) * step).toFixed(6),
  );
  return readingAt(change, position);
}
export function readingAt(
  change: NonNullable<Mistake['change']>,
  position: number,
) {
  const { topic: t, axis } = change;
  const a = t[axis];
  const x = axis === 'x' ? position : t.x[4];
  const y = axis === 'y' ? position : t.y[4];
  const value = t.read(x, y);
  return {
    x,
    y,
    value,
    input: a[0] + ' ' + shown(position, a[1]),
    result: t.output + ' ' + shown(value, t.unit),
  };
}
