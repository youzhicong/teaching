// @vitest-environment happy-dom
import type { Lesson } from '@/api/teaching/model';

import type { Entry } from '../photoelectric/model';

import { describe, expect, it } from 'vitest';

import { bracket } from '../photoelectric/measurement';
import { fresh } from '../photoelectric/model';
import { apparatus, report, restore } from '../photoelectric/record';

const lesson: Lesson = {
  stage: '高中',
  subject: '物理',
  scene: 'photoelectric',
  title: '光电效应与截止频率',
  lessonId: 1,
  book: '本校物理选择性必修第三册 · 第三章',
  summary: '',
  published: true,
};
const below: Entry = {
  ...fresh(),
  group: '低频组',
  voltage: -1.31,
  prediction: 'flow',
  answer: 1.86,
  reason: '光很亮，所以一定有电子逸出',
};
const stopped: Entry = {
  ...below,
  group: '高频组',
  frequency: 800,
  prediction: 'stopped',
  answer: 1.31,
  reason: '阴极有电子逸出，但没有到达阳极',
};
const dim: Entry = {
  ...below,
  group: '微电流组',
  frequency: 677,
  voltage: -0.8,
  prediction: 'flow',
  answer: 0.8,
  reason: '读数很小但不等于零',
};

describe('高中光电效应实操记录', () => {
  it('从真实读数中缩小遏止区间，暂存和导出时保留相邻两个刻度', () => {
    const measured = bracket(stopped, [-2, -1.3, -1, -1.31, -1.32, 0, 1]);
    expect(measured.points).toEqual([-1.3, -1.31]);
    expect(measured.interval).toBe('1.30 V < 遏止电压大小 ≤ 1.31 V');
    expect(measured.adjacent).toBe(true);
    const record = { ...stopped, points: measured.points };
    expect(restore(JSON.stringify([record]))).toEqual([record]);
    const html = report(lesson, [record], []);
    expect(html).toContain('1.30 V &lt; 遏止电压大小 ≤ 1.31 V');
    expect(html).toContain('-1.30 V 时 I = 0.017');
    expect(html).toContain('-1.31 V 时 I = 0.000');
  });

  it('只有一个读数或没有电子逸出时不推测区间，越界取点不会计入', () => {
    expect(bracket(stopped, [0, -1.3, -1.309, -4.01]).interval).toBe('');
    expect(bracket(stopped, [0, -1.31]).adjacent).toBe(false);
    expect(bracket(below, [0, -1.31]).points).toEqual([]);
    expect(bracket({ ...stopped, shutter: true }, [0, -1.31]).points).toEqual(
      [],
    );
    expect(
      restore(JSON.stringify([{ ...stopped, points: ['-1', null] }])),
    ).toEqual([stopped]);
  });
  it('跳过损坏和越界记录，保留误答、订正和原始操作顺序', () => {
    for (const text of [null, '', '[', '{}', '"课堂"', 'null']) {
      expect(restore(text)).toEqual([]);
    }
    const overrides = [
      { frequency: 399 },
      { frequency: 1001 },
      { frequency: '450' },
      { intensity: 0 },
      { intensity: 10.5 },
      { work: 4.1 },
      { work: 1.01 },
      { voltage: -4.01 },
      { voltage: 2.01 },
      { voltage: 0.001 },
      { shutter: 'false' },
      { prediction: '其他' },
      { prediction: 'toString' },
      { group: '  ' },
      { answer: '1.31' },
      { answer: -0.1 },
      { answer: null },
      { reason: '甲'.repeat(301) },
    ];
    const revised: Entry = {
      ...below,
      prediction: 'below',
      answer: 0,
      reason: '甲'.repeat(300),
    };
    const text = JSON.stringify([
      { ...below, correct: true, current: 3.2 },
      null,
      false,
      {},
      ...Object.keys(below).map((key) => ({ ...below, [key]: undefined })),
      ...overrides.map((r) => ({ ...below, ...r })),
      revised,
      stopped,
    ]);
    expect(restore(text)).toEqual([below, revised, stopped]);
    const copy = apparatus(stopped);
    expect(copy).toEqual({ ...fresh(), frequency: 800, voltage: -1.31 });
    copy.voltage = 0;
    expect(stopped.voltage).toBe(-1.31);
  });

  it('对照按教师选定顺序，操作仍按课堂顺序，区分两种零电流及微弱电流', () => {
    const html = report(lesson, [below, dim, stopped], [stopped, below]);
    const doc = new DOMParser().parseFromString(html, 'text/html');
    expect(doc.body.textContent).toContain(lesson.book);
    expect(doc.body.textContent).toContain('3 次操作');
    const articles = Array.from(doc.querySelectorAll('article'));
    expect(articles).toHaveLength(4);
    const [pair, low, weak, high] = articles;
    const labels = Array.from(
      pair?.querySelectorAll('p') ?? [],
      (el) => el.textContent,
    );
    expect(labels[0]).toContain('高频组　800 THz');
    expect(labels[1]).toContain('低频组　450 THz');
    expect(labels[2]).toContain('只有高频组跨过了截止频率');
    expect(pair?.textContent).not.toContain(dim.group);
    expect(low?.textContent).toContain('低频组 · 建议复测');
    expect(low?.textContent).toContain(below.reason);
    expect(low?.textContent).toContain('有光电流，初动能填写 1.86 eV');
    expect(low?.textContent).toContain('光子能量不足，相对电流 0.000');
    expect(low?.textContent).toContain('1.8612 eV < 2.0 eV');
    expect(weak?.textContent).toContain('有光电流，相对电流 < 0.001');
    expect(high?.textContent).toContain('高频组 · 两项正确');
    expect(high?.textContent).toContain('电子逸出后被遏止，相对电流 0.000');
    expect(high?.textContent).toContain('最大初动能 1.3088 eV');
    expect(high?.textContent).toContain('遏止电压大小 1.3088 V');
  });

  it('只选一组时不生成对照，遮光记录不把理论动能显示为实测值', () => {
    const row: Entry = {
      ...stopped,
      shutter: true,
      prediction: 'dark',
      answer: 0,
    };
    const html = report(lesson, [row], [row]);
    const doc = new DOMParser().parseFromString(html, 'text/html');
    expect(doc.querySelectorAll('article')).toHaveLength(1);
    expect(doc.body.textContent).not.toContain('分组对照');
    expect(doc.body.textContent).toContain('阴极未受照');
    expect(doc.body.textContent).not.toContain('最大初动能 1.3088 eV');
  });

  it('标题、教材、组名和理由原样保留为纯文本，不导出额外字段', () => {
    const edited = {
      ...lesson,
      title: '</title><b>光电效应</b>',
      book: '校订本 <img> 第一节 & 第二节',
    };
    const row = {
      ...below,
      group: '<i>一组</i>',
      reason: '<script>课堂笔记</script> & <a>说明</a>',
      other: '无关数据',
    };
    const html = report(edited, [row, stopped], [row, stopped]);
    const doc = new DOMParser().parseFromString(html, 'text/html');
    expect(doc.querySelector('a,script,b,img,i')).toBeNull();
    for (const value of [edited.title, edited.book, row.group, row.reason]) {
      expect(doc.body.textContent).toContain(value);
    }
    expect(html).not.toContain(row.other);
    expect(html).toContain('@page');
    expect(html).toContain('charset="utf-8"');
  });
});
