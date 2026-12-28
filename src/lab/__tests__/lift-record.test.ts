// @vitest-environment happy-dom
import type { Lesson } from '@/api/teaching/model';

import type { Entry } from '../lift/model';

import { describe, expect, it } from 'vitest';

import { report, restore } from '../lift/record';

const lesson: Lesson = {
  lessonId: 1,
  stage: '高中',
  subject: '物理',
  title: '升降机里的超重与失重',
  scene: 'weight',
  published: true,
  book: '本校<必修>',
  summary: '',
};
const start: Entry = {
  mode: 'up',
  mass: 50,
  power: 2,
  tick: 40,
  group: '第一组',
  slot: 0,
  state: 'heavy',
  force: 590,
  reason: '加速度向上',
};
const brake: Entry = {
  ...start,
  tick: 120,
  group: '第二组<乙>',
  slot: 1,
  reason: '<script>向上运动就会超重</script>',
};
const fall: Entry = {
  ...start,
  mode: 'fall',
  state: 'zero',
  force: 0,
  reason: '人与秤一起下落',
};

describe('升降机实操课堂记录', () => {
  it('保留错答、同组订正和合法端点，按运动模式核对时刻范围', () => {
    const retry: Entry = { ...brake, force: 390.5, state: 'light' };
    const low: Entry = {
      ...start,
      mode: 'down',
      tick: 0,
      mass: 10,
      power: 0.2,
      state: 'normal',
      reason: '测'.repeat(300),
    };
    const high = { ...low, tick: 160, mass: 80, power: 5, force: 2000 };
    const bad = [
      { mode: 'constructor' },
      { mode: ['up'] },
      { state: '__proto__' },
      { state: 'other' },
      { mass: 9 },
      { mass: 85 },
      { mass: 12 },
      { mass: '50' },
      { power: 0 },
      { power: 5.2 },
      { power: 0.3 },
      { power: '2' },
      { tick: -1 },
      { tick: 161 },
      { tick: 0.1 },
      { tick: 41, mode: 'fall' },
      { force: -1 },
      { force: 2001 },
      { force: null },
      { force: '490' },
      { slot: -1 },
      { slot: 0.5 },
      { group: ' ' },
      { reason: '测'.repeat(301) },
    ];
    const raw = [
      { ...brake, correct: true, feedback: '旧判定' },
      null,
      ...bad.map((patch) => ({ ...start, ...patch })),
      retry,
      fall,
      low,
      high,
    ];
    expect(restore(JSON.stringify(raw))).toEqual([
      brake,
      retry,
      fall,
      low,
      high,
    ]);
    for (const broken of [null, 'null', '[', '{}', '42']) {
      expect(restore(broken)).toEqual([]);
    }
  });

  it('对照同速不同加速度的原答和重算结果，教材、组名、理由均为纯文本', () => {
    const rows = [start, brake, fall];
    const html = report(lesson, rows, [start, brake]);
    for (const text of [
      '本校&lt;必修&gt;',
      '第二组&lt;乙&gt;',
      '&lt;script&gt;向上运动就会超重&lt;/script&gt;',
      '双组对照',
      '运动方向相同，加速度方向相反',
      'a -2.0 m/s²',
      'v +2.00 m/s',
      '上行制动 · 失重 · 支持力 390 N',
      '原答　超重 · 590 N',
      '再看状态与秤示数',
      '完全失重 · 支持力 0 N · 重力 490 N',
      'N = m(g + a)',
      '±0.5 N',
      '不演示碰撞',
    ]) {
      expect(html).toContain(text);
    }
    expect(html).not.toContain('<script>');
    const single = report(lesson, [fall], [fall]);
    expect(single).not.toContain('双组对照');
    expect(single).not.toContain('加速与制动时的加速度大小');
  });
});
