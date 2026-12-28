// @vitest-environment happy-dom
import type { Lesson } from '@/api/teaching/model';

import type { Entry } from '../potential/model';

import { describe, expect, it } from 'vitest';

import { presets } from '../potential/model';
import { report, restore } from '../potential/record';

const direct: Entry = {
  ...presets.沿等势线,
  group: '第一组',
  slot: 0,
  voltage: 180,
  work: 0,
  reason: '沿等势线走',
};
const detour: Entry = {
  ...presets.绕近再回,
  group: '第二组<甲>',
  slot: 1,
  voltage: 180,
  work: 180,
  reason: '<script>走得越远功越大</script>',
};
const lesson: Lesson = {
  lessonId: 1,
  stage: '高中',
  subject: '物理',
  title: '点电荷的电场线与等势面',
  scene: 'equipotential',
  published: true,
  book: '本校<必修>',
  summary: '',
};

describe('电势实操课堂记录', () => {
  it('只恢复有效条件和学生原答，保留同组再次作答的次序', () => {
    const edge: Entry = {
      ...direct,
      source: -10,
      probe: -1,
      a: 5,
      via: 40,
      b: 5,
      alpha: 355,
      beta: 0,
      voltage: -9999,
      work: 9999,
      reason: '测'.repeat(300),
    };
    const bad = [
      { source: 0 },
      { source: -11 },
      { source: 2.2 },
      { probe: 0 },
      { probe: 2 },
      { a: 4 },
      { via: 41 },
      { b: 9.5 },
      { alpha: 7 },
      { beta: -5 },
      { beta: 360 },
      { alpha: '5' },
      { voltage: -10_000 },
      { voltage: null },
      { work: '0' },
      { work: 10_000 },
      { slot: -1 },
      { slot: 0.1 },
      { group: '  ' },
      { reason: '测'.repeat(301) },
    ];
    const raw = [
      direct,
      null,
      ...bad.map((patch) => ({ ...direct, ...patch })),
      { ...detour, correct: true, feedback: '旧结果' },
      edge,
    ];
    expect(restore(JSON.stringify(raw))).toEqual([direct, detour, edge]);
    for (const broken of [null, '[', '{}', '123', 'null']) {
      expect(restore(broken)).toEqual([]);
    }
  });

  it('报告展示原答、各段电势和功、同端点的路径比较，教材及输入均为纯文本', () => {
    const rows = [direct, detour];
    const html = report(lesson, rows, rows);
    for (const text of [
      '本校&lt;必修&gt;',
      '第二组&lt;甲&gt;',
      '&lt;script&gt;走得越远功越大&lt;/script&gt;',
      '双组对照',
      '路程 43.63 cm',
      '路程 41.82 cm',
      '总功相同',
      '预测 φB 180 V · W 180 pJ',
      '绕行圆电势 +360.00 V',
      '-180.00 / 0 / +180.00 → 0.00 pJ',
      '两项预测正确',
      '再核对电场力做功',
    ]) {
      expect(html).toContain(text);
    }
    expect(html).not.toContain('<script>');
    expect(report(lesson, rows, [detour])).not.toContain('双组对照');
  });
});
