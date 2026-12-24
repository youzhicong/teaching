// @vitest-environment happy-dom
import type { Lesson } from '@/api/teaching/model';

import type { Entry } from '../dilution/model';

import { describe, expect, it } from 'vitest';

import { fresh, standard } from '../dilution/model';
import { apparatus, report, restore } from '../dilution/record';

const lesson: Lesson = {
  stage: '高中',
  subject: '化学',
  scene: 'dissociation',
  title: '弱电解质稀释与电离程度',
  lessonId: 1,
  book: '本校化学选修课',
  summary: '',
  published: true,
};
const corrected: Entry = {
  ...standard(fresh()),
  group: '第一组',
  trend: '减小',
  answer: 9.05,
  reason: '总体积要包括原液',
};
const mistake: Entry = {
  ...corrected,
  steps: [
    { kind: 'water', ml: 50 },
    { kind: 'remove', ml: 10 },
  ],
  trend: '增大',
  reason: '取回刻线就能纠正',
};

describe('高中稀释实操记录', () => {
  it('逐条验证操作和预测，保留错答和订正，丢弃缓存结果', () => {
    for (const damaged of [null, '', '{', '{}', '"课堂"']) {
      expect(restore(damaged)).toEqual([]);
    }
    const overrides = [
      { stock: 0 },
      { target: 21 },
      { steps: [null] },
      { steps: [{ kind: 'remove', ml: 1 }] },
      { steps: [{ kind: 'water', ml: 200 }] },
      { steps: [{ kind: 'acid', ml: 1 }] },
      { trend: '偏多' },
      { answer: -1 },
      { answer: '9.05' },
      { answer: null },
      { group: ' ' },
      { group: false },
      { reason: null },
      { reason: '甲'.repeat(301) },
    ];
    const wrong = { ...mistake, answer: 200, reason: '甲'.repeat(300) };
    const saved = JSON.stringify([
      {
        ...wrong,
        pass: true,
        steps: wrong.steps.map((s) => ({ ...s, volume: 500 })),
      },
      null,
      {},
      ...Object.keys(corrected).map((key) => ({
        ...corrected,
        [key]: undefined,
      })),
      ...overrides.map((r) => ({ ...corrected, ...r })),
      corrected,
    ]);
    expect(restore(saved)).toEqual([wrong, corrected]);
  });
  it('取回复测的装置只包含原液、目标和独立步骤', () => {
    const copy = apparatus(mistake);
    expect(copy).toEqual({ ...fresh(), steps: mistake.steps });
    expect(copy.steps).not.toBe(mistake.steps);
    expect(copy.steps[0]).not.toBe(mistake.steps[0]);
    copy.steps.pop();
    expect(mistake.steps).toHaveLength(2);
  });
  it('逐步打印加水和取液后的读数，区分体积相同而浓度不同的两次操作', () => {
    const html = report(lesson, [mistake, corrected]);
    const doc = new DOMParser().parseFromString(html, 'text/html');
    const articles = doc.querySelectorAll('article');
    expect(articles).toHaveLength(2);
    const readings = Array.from(doc.querySelectorAll('tbody tr'), (tr) =>
      Array.from(tr.querySelectorAll('td'), (td) => Number(td.textContent)),
    );
    expect(readings).toEqual([
      [10, 1, 100, 10, 4.154, 0.415],
      [60, 6, 100, 1.667, 9.866, 0.164],
      [50, 6, 83.333, 1.667, 9.866, 0.164],
      [10, 1, 100, 10, 4.154, 0.415],
      [50, 5, 100, 2, 9.047, 0.181],
    ]);
    const wrong = articles[0]?.textContent;
    expect(wrong).toContain('取出混合液 10 mL');
    expect(wrong).toContain('目标浓度 2 mmol/L');
    expect(wrong).toContain('配制未达标');
    expect(wrong).toContain('电离度待订正');
    expect(wrong).toContain('浓度趋势待订正');
    expect(wrong).toContain(mistake.reason);
    expect(articles[1]?.textContent).toContain('三项正确');
    expect(articles[1]?.textContent).toContain('最终电离度 9.05%');
    expect(doc.body.textContent).toContain(lesson.book);
    expect(doc.body.textContent).toContain('忽略水的电离');
  });
  it('教材名、课题、组名和理由都以文本写入，未操作的原液也可打印', () => {
    const edited = {
      ...lesson,
      title: '</title><b>课题</b>',
      book: '<img>教材',
    };
    const row = {
      ...corrected,
      steps: [],
      group: '<i>甲组</i>',
      reason: '<script>演示</script> & <a>说明</a>',
      extra: '其他个人信息',
    };
    const html = report(edited, [row]);
    const doc = new DOMParser().parseFromString(html, 'text/html');
    expect(doc.querySelector('a,script,b,img,i')).toBeNull();
    for (const value of [edited.title, edited.book, row.group, row.reason]) {
      expect(doc.body.textContent).toContain(value);
    }
    expect(doc.querySelectorAll('tbody tr')).toHaveLength(1);
    expect(html).not.toContain(row.extra);
    expect(html).toContain('@page');
    expect(html).toContain('charset="utf-8"');
  });
});
