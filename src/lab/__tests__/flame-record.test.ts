// @vitest-environment happy-dom
import type { Lesson } from '@/api/teaching/model';

import type { Entry } from '../flame/model';

import { describe, expect, it } from 'vitest';

import { initial } from '../flame/model';
import { report, restore } from '../flame/record';

const lesson: Lesson = {
  title: '焰色试验的颜色辨别',
  scene: 'flame',
  stage: '高中',
  subject: '化学',
  lessonId: 1,
  book: '本校 <必修一>',
  summary: '',
  published: true,
};
const first: Entry = {
  ...initial('mix'),
  blind: 8,
  directSeen: true,
  group: '直视组',
  answer: 'na',
  reason: '直视只看见黄色。',
};
const second: Entry = {
  ...first,
  glass: 100,
  filterSeen: true,
  group: '滤光组',
  answer: 'mix',
  reason: '透过钴玻璃能见紫色。',
};

describe('焰色实操记录', () => {
  it('保留错答和异常空白，移除旧判定与多余字段', () => {
    const blank = {
      ...initial('cu', 3),
      group: '空白组',
      dirty: true,
      blank: true,
      inserted: true,
      answer: 'unsure',
      reason: '字'.repeat(300),
    };
    const json = JSON.stringify([{ ...first, correct: true }, blank, second]);
    expect(restore(json)).toEqual([first, blank, second]);
  });
  it('过滤残缺条件、非法答案和损坏的暂存数据', () => {
    const bad = [
      null,
      { ...first, glass: 101 },
      { ...first, loaded: false },
      { ...first, blind: -1 },
      { ...first, group: 3 },
      { ...first, group: '  ' },
      { ...first, answer: 'constructor' },
      { ...first, answer: ['na'] },
      { ...first, reason: '字'.repeat(301) },
      { ...first, reason: null },
    ];
    expect(restore(JSON.stringify([...bad, first]))).toEqual([first]);
    for (const text of [null, '损坏', '{}']) {
      expect(restore(text)).toEqual([]);
    }
  });
  it('盲样只有黄焰记录时，钠盐与混样报告相同', () => {
    const html = report(lesson, [first], []);
    expect(html).toBe(report(lesson, [{ ...first, sample: 'na' }], []));
    expect(html).toContain('盲样 08');
    expect(html).toContain('滤光 未记录');
    expect(html).toContain('建议复测');
    expect(html).not.toContain('钠钾混样');
    expect(html).not.toContain('分组对照');
  });
  it('先按所选顺序并排展示，再按提交顺序保留条件、观察、原答与理由', () => {
    const dirty: Entry = {
      ...initial('k'),
      dirty: true,
      loaded: false,
      inserted: false,
      glass: 50,
      group: '<空白组>',
      answer: 'unsure',
      reason: '<script>原答</script>',
    };
    const html = report(lesson, [first, second, dirty], [second, first]);
    expect(html).toContain('本校 &lt;必修一&gt;');
    expect(html).toContain('分组对照');
    expect(html.indexOf('滤光组')).toBeLessThan(html.indexOf('直视组'));
    expect(html.indexOf(first.reason)).toBeLessThan(
      html.indexOf(second.reason),
    );
    expect(html).toContain('直视 亮黄色 · 滤光 可见紫色');
    expect(html).toContain('原答　钠钾混样');
    expect(html).toContain('铂丝残钠 · 未蘸样 · 未入焰 · 钴玻璃位置 50%');
    expect(html).toContain('空白 亮黄色，异常');
    expect(html).toContain('&lt;空白组&gt;');
    expect(html).toContain('&lt;script&gt;原答&lt;/script&gt;');
  });
});
