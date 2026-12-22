import type { Demonstration, Examples } from './case';

import { chemistryMistakes } from './chemistryMistakes';
import { diagnose, settingsText } from './diagnosis';
import { physicsMistakes } from './physicsMistakes';
import { taskFor } from './tasks';

export const examples: Examples = { ...chemistryMistakes };
for (const [scene, list] of Object.entries(physicsMistakes)) {
  examples[scene] = [...(examples[scene] ?? []), ...list];
}
export const mistakeColumns = ['演示情境', '正确对照', '实际现象', '改正方法'];
export function lookup(d?: Demonstration) {
  return d && examples[d.scene]?.[d.index];
}
export function diagnosisNote(d?: Demonstration) {
  const ex = lookup(d);
  if (ex && d?.attempt) {
    const result = diagnose(ex, taskFor(ex), d.attempt.values);
    return '第 ' + d.attempt.checks + ' 次核对 · ' + result.reason;
  }
  return ex?.why;
}
export function mistakeData(d: Demonstration) {
  const c = lookup(d);
  if (!c) {
    return ['示例已更新', '', '', ''];
  }
  if (d.attempt) {
    const task = taskFor(c);
    const values = d.attempt.values;
    const result = diagnose(c, task, values);
    return [
      (result.pass ? '已通过' : '待改进') + ' · ' + settingsText(task, values),
      result.reference,
      result.observation,
      result.fix,
    ];
  }
  const fixed = d.phase === 'fixed';
  return [
    (fixed ? '改正 · ' : '错误 · ') + c.title,
    c.correct,
    fixed ? c.correct : c.observed,
    c.fix,
  ];
}
