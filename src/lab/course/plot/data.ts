import type { Inquiry } from '../../workshop/inquiry';
import type { Trial } from '../../workshop/lesson-log';
import type { Axis, Topic } from '../topic';

import { topics } from '../catalog';
import { shown } from '../topic';

export type FixedAxis = 'second' | 'value';
export type Source = 'forecast' | 'measurement';
export interface Submission {
  source: Source;
  lock: FixedAxis;
  input: number;
  model: number;
}

export interface Point {
  index: number;
  group: string;
  x: number;
  model: number;
  input?: number;
}
export interface Series {
  topic: Topic;
  question: string;
  lock: FixedAxis;
  fixed: number;
  source: 'model' | Source;
  points: Point[];
}

export const sourceNames = {
  forecast: '预测',
  measurement: '实测',
  model: '模型',
} as const;

export function numeric(value: number) {
  if (value === 0) {
    return '0';
  }
  return String(Number(value.toPrecision(6)));
}
export function reading(value: number, unit: string) {
  return numeric(value) + (unit ? ' ' + unit : '');
}
export function delta(input: number, model: number) {
  const d = input - model;
  if (
    Math.abs(d) <=
    Number.EPSILON * 8 * Math.max(Math.abs(model), Math.abs(input))
  ) {
    return 0;
  }
  return d;
}
export function difference(input: number, model: number, unit: string) {
  const d = delta(input, model);
  return (d > 0 ? '+' : '') + reading(d, unit === '%' ? '个百分点' : unit);
}
export function axes(t: Topic, lock: FixedAxis) {
  return lock === 'second'
    ? { fixed: t.y, changing: t.x }
    : { fixed: t.x, changing: t.y };
}
export function axisName(axis: Axis) {
  return axis[0] + (axis[1] ? ' / ' + axis[1] : '');
}
export function lockedLabel(t: Topic, lock: FixedAxis, value: number) {
  return axes(t, lock).fixed[0] + ' = ' + shown(value, axes(t, lock).fixed[1]);
}
export function submit(
  t: Topic,
  q: Inquiry,
  lock: FixedAxis,
  source: Source,
  input: number,
): Submission | undefined {
  if (t.evidence || t.scene !== q.scene || !Number.isFinite(input)) {
    return;
  }
  const model = t.read(q.value, q.second);
  if (!Number.isFinite(model) || !Number.isFinite(input - model)) {
    return;
  }
  return { lock, source, input, model };
}
export function plotColumns(t: Topic) {
  return [t.x[0], t.y[0], t.output + ' · 模型值', '小组输入 / 差值'];
}
export function plotRow(t: Topic, q: Inquiry, p: Submission) {
  return [
    shown(q.value, t.x[1]),
    shown(q.second, t.y[1]),
    reading(p.model, t.unit),
    sourceNames[p.source] +
      ' ' +
      reading(p.input, t.unit) +
      ' · 差 ' +
      difference(p.input, p.model, t.unit),
  ];
}
export function plotFields(t: Topic, q: Inquiry, p: Submission) {
  return [
    lockedLabel(t, p.lock, q[p.lock]),
    sourceNames[p.source],
    reading(p.input, t.unit),
    reading(p.model, t.unit),
    difference(p.input, p.model, t.unit),
  ];
}
// 同一问题、固定条件与录入来源才可放在同一张图上。专项仪器和排错记录另有读数，不能套用课例默认公式。
export function seriesFor(records: Trial[]) {
  const sets = new Map<string, Series>();
  for (const [index, r] of records.entries()) {
    const q = r.inquiry;
    if (
      !q ||
      r.demo ||
      r.wiring ||
      r.estimate ||
      r.batch ||
      r.rail ||
      r.flask ||
      r.probe ||
      r.spring ||
      r.colorTest ||
      r.cell ||
      r.impact ||
      r.acoustics ||
      r.calorimeter ||
      r.drop ||
      r.kinetics ||
      r.tape ||
      r.corrosion ||
      r.ray ||
      r.burette ||
      r.scale ||
      r.tank
    ) {
      continue;
    }
    const t = topics[q.scene];
    if (
      !t ||
      t.evidence ||
      !Number.isFinite(q.value) ||
      !Number.isFinite(q.second)
    ) {
      continue;
    }
    const p = r.plot;
    const lock = p?.lock ?? 'second';
    const source = p?.source ?? 'model';
    const fixed = q[lock];
    const x = lock === 'second' ? q.value : q.second;
    const model = p?.model ?? t.read(q.value, q.second);
    if (!Number.isFinite(model) || (p && !Number.isFinite(p.input))) {
      continue;
    }
    const key = JSON.stringify([t.scene, r.question, lock, fixed, source]);
    const group: Series = sets.get(key) ?? {
      topic: t,
      question: r.question,
      lock,
      fixed,
      source,
      points: [],
    };
    group.points.push({ index, group: r.group, x, model, input: p?.input });
    sets.set(key, group);
  }
  return [...sets.values()];
}
export function seriesLabel(s: Series) {
  return (
    lockedLabel(s.topic, s.lock, s.fixed) +
    ' · ' +
    sourceNames[s.source] +
    ' ' +
    s.points.length +
    ' 次'
  );
}
// 同一横坐标的各次输入单独统计，重复实验不等同于改变条件。
export function repeats(s: Series) {
  const buckets = new Map<number, number[]>();
  for (const { x, input } of s.points) {
    if (input !== undefined) {
      const values = buckets.get(x) ?? [];
      values.push(input);
      buckets.set(x, values);
    }
  }
  const results = new Map<number, string>();
  const { changing } = axes(s.topic, s.lock);
  const unit = s.topic.unit;
  for (const [x, values] of buckets) {
    if (values.length < 2) {
      continue;
    }
    const lo = Math.min(...values);
    const hi = Math.max(...values);
    const range =
      lo === hi
        ? '均为 ' + reading(lo, unit)
        : reading(lo, unit) + ' 至 ' + reading(hi, unit);
    let text =
      changing[0] +
      ' ' +
      reading(x, changing[1]) +
      ' · ' +
      values.length +
      ' 次' +
      sourceNames[s.source] +
      '，' +
      range;
    if (s.source === 'measurement' && lo !== hi) {
      const scale = Math.max(Math.abs(lo), Math.abs(hi));
      const mean =
        (values.reduce((sum, value) => sum + value / scale, 0) /
          values.length) *
        scale;
      text += '，平均 ' + reading(mean, unit);
    }
    results.set(x, text + '。');
  }
  return results;
}
export function summary(s: Series) {
  const distinct = new Set(s.points.map((p) => p.x)).size;
  const axis = axes(s.topic, s.lock).changing[0];
  if (distinct < 2) {
    return '只有一个' + axis + '取值。换一个取值再记录，才能比较变化。';
  }
  const sorted = [...s.points].sort((a, b) => a.x - b.x);
  const a = sorted.at(0);
  const b = sorted.at(-1);
  if (!a || !b) {
    return '';
  }
  const unit = axes(s.topic, s.lock).changing[1];
  return (
    '比较两端 · ' +
    axis +
    '从 ' +
    shown(a.x, unit) +
    ' 到 ' +
    shown(b.x, unit) +
    '，模型值从 ' +
    reading(a.model, s.topic.unit) +
    ' 到 ' +
    reading(b.model, s.topic.unit) +
    '。'
  );
}
