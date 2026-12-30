import type { Axis } from '../course/topic';
import type { Task } from './task';

import { experiment, snap } from './experiment';
import { extensionLimit } from './extension';
import { missions } from './missions';
import { noteCondition, validNoteLink } from './notebook';
import { plotLines } from './plot';
import { labels, questionLimit, taskLink } from './task';

export type Control = 'x' | 'y';
export interface Design {
  scene: string;
  handsOn: boolean;
  change: Control;
  fixed: string;
  values: string[];
  question: string;
}

function axes(scene: string, handsOn: boolean) {
  const model = experiment(scene);
  const mission = handsOn
    ? missions.find((item) => item.scene === scene)
    : undefined;
  return { model, mission, x: mission?.x ?? model.x, y: model.y };
}

export function designFor(scene: string, handsOn = true): Design {
  const { model, mission } = axes(scene, handsOn);
  if (mission) {
    return {
      scene,
      handsOn: true,
      change: mission.change,
      fixed: String(mission.fixed),
      values: mission.values.map(String),
      question: mission.question,
    };
  }
  const { pointA, pointB } = model;
  const second = model.axis === 'y' && !!model.y;
  return {
    scene,
    handsOn: false,
    change: second ? 'y' : 'x',
    fixed: String(second ? pointA.a : pointA.b),
    values: [pointA, pointB].map((p) => String(second ? p.b : p.a)),
    question: model.task.slice(0, questionLimit),
  };
}

export function controls(d: Design) {
  const { x, y, model, mission } = axes(d.scene, d.handsOn);
  const vertical = d.change === 'y' && !!y;
  const variable = vertical && y ? y : x;
  const constant = vertical ? x : y;
  const ticks = Math.floor(
    (variable[3] - variable[2]) / (variable[5] ?? 1) + 1e-7,
  );
  const limit = Math.min(ticks + 1, labels.length);
  return { variable, constant, limit, model, mission, x, y };
}

export function changeVariable(d: Design, change: Control) {
  const next = { ...d, change };
  const { variable, constant, limit, mission } = controls(next);
  const original = designFor(d.scene, d.handsOn);
  if (original.change === change) {
    return original;
  }
  next.fixed = String(constant?.[4] ?? 0);
  if (mission?.scene === 'hooke') {
    next.fixed = '100';
  }
  next.values = spread(variable, Math.min(3, limit));
  next.question =
    '保持' +
    (constant?.[0] ?? '其他条件') +
    '不变，改变' +
    variable[0] +
    '，你观察到什么变化？';
  return next;
}

export function appendValue(d: Design) {
  const { variable, limit } = controls(d);
  const values = d.values.map(Number);
  if (values.length >= limit) {
    return;
  }
  const step = variable[5] ?? 1;
  const last = values.at(-1) ?? variable[2];
  const delta = last - (values.at(-2) ?? last);
  const options = [last + delta, last + step, last - step];
  const ticks = Math.round((variable[3] - variable[2]) / step);
  for (let i = 0; i <= ticks; i++) {
    options.push(variable[2] + i * step);
  }
  for (const v of options) {
    const candidate = snap(variable, v);
    if (!values.includes(candidate)) {
      const expanded = [...d.values, String(candidate)];
      if (
        d.scene !== 'hooke' ||
        !d.handsOn ||
        designPreview({ ...d, values: expanded }).task
      ) {
        d.values = expanded;
        return;
      }
    }
  }
}

// 按刻度序号取点，避免负值、浮点步长和离散观察选项出现非课内数值。
export function spread(
  axis: Axis,
  count: number,
  from = axis[2],
  to = axis[3],
) {
  const step = axis[5] ?? 1;
  const start = snap(axis, from);
  const distance = Math.round((snap(axis, to) - start) / step);
  const size = Math.min(count, labels.length, Math.abs(distance) + 1);
  if (size < 2) {
    return [];
  }
  return Array.from({ length: size }, (_, i) =>
    String(snap(axis, start + Math.round((i * distance) / (size - 1)) * step)),
  );
}
function allowed(axis: Axis, raw: string) {
  const n = Number(raw);
  return !!raw.trim() && Number.isFinite(n) && n === snap(axis, n);
}
export function bounds(axis: Axis) {
  return (
    axis[2] + ' 至 ' + axis[3] + ' ' + axis[1] + '，每格 ' + (axis[5] ?? 1)
  );
}

export function designPreview(d: Design) {
  const { variable, constant, limit, mission } = controls(d);
  if (d.values.length < 2 || d.values.length > limit) {
    return { error: '这项变量可设置 2 到 ' + limit + ' 组条件。' };
  }
  if (constant && !allowed(constant, d.fixed)) {
    return {
      error: '请检查' + constant[0] + '。范围为 ' + bounds(constant) + '。',
    };
  }
  const urls: string[] = [];
  for (const [i, raw] of d.values.entries()) {
    if (!allowed(variable, raw)) {
      return {
        error: labels[i] + ' 组的' + variable[0] + '超出范围或不在刻度上。',
      };
    }
    const a = Number(d.change === 'x' ? raw : d.fixed);
    const b = constant ? Number(d.change === 'y' ? raw : d.fixed) : 0;
    const url = mission
      ? mission.build(d.scene, a, b)
      : ['#diy', d.scene, a, b].join('/');
    if (!validNoteLink(url)) {
      let reason = '装置无法还原指定条件，请调整数值。';
      if (d.handsOn && d.scene === 'hooke') {
        reason =
          '挂重超过标定范围。当前弹簧最多可挂 ' + extensionLimit * b + ' g。';
      }
      return { error: labels[i] + ' 组' + reason };
    }
    if (urls.includes(url)) {
      return {
        error:
          labels[i] +
          ' 组与 ' +
          labels[urls.indexOf(url)] +
          ' 组条件相同，请调整。',
      };
    }
    urls.push(url);
  }
  const task: Task = {
    urls,
    question: d.question.trim().replace(/\s+/gu, ' '),
  };
  if (!taskLink(urls, task.question)) {
    return { error: '请将问题控制在 ' + questionLimit + ' 字以内。' };
  }
  const lines = plotLines(urls).filter(
    (line) => line.points.length === urls.length,
  );
  return { task, lines, conditions: urls.map(noteCondition) };
}
