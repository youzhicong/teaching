import type { Demonstration, Examples } from './case';

import { chemistryMistakes } from './chemistryMistakes';
import { physicsMistakes } from './physicsMistakes';

export const examples: Examples = { ...chemistryMistakes };
for (const [scene, list] of Object.entries(physicsMistakes)) {
  examples[scene] = [...(examples[scene] ?? []), ...list];
}
export const mistakeColumns = ['演示情境', '正确对照', '实际现象', '改正方法'];
export function lookup(d?: Demonstration) {
  return d && examples[d.scene]?.[d.index];
}
export function mistakeData(d: Demonstration) {
  const c = lookup(d);
  if (!c) {
    return ['示例已更新', '', '', ''];
  }
  const fixed = d.phase === 'fixed';
  return [
    (fixed ? '改正 · ' : '错误 · ') + c.title,
    c.correct,
    fixed ? c.correct : c.observed,
    c.fix,
  ];
}
