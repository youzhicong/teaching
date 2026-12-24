// @vitest-environment happy-dom
import type { Lesson } from '@/api/teaching/model';

import type { Entry } from '../polarization/model';

import { describe, expect, it } from 'vitest';

import { fresh } from '../polarization/model';
import { apparatus, report, restore } from '../polarization/record';

const lesson: Lesson = {
  stage: '高中',
  subject: '物理',
  scene: 'polarization',
  title: '偏振片的透光强度',
  lessonId: 1,
  book: '本校物理选修课',
  summary: '',
  published: true,
};
const entry: Entry = {
  ...fresh(),
  group: '第一组',
  prediction: '熄灭',
  answer: 0,
  reason: '两片正交',
};

describe('高中偏振实操记录', () => {
  it('跳过损坏记录，保留原始误答和订正，恢复摆法不会复制回答', () => {
    for (const damaged of [null, '', '{', '{}', '"课堂"']) {
      expect(restore(damaged)).toEqual([]);
    }
    const overrides = [
      { angle: -1 },
      { angle: 181 },
      { middle: 2.5 },
      { middle: '45' },
      { source: 0 },
      { source: 11 },
      { source: 4.5 },
      { placement: 'first' },
      { natural: 'true' },
      { prediction: '变亮' },
      { answer: -1 },
      { answer: '0.0' },
      { answer: null },
      { group: '' },
      { reason: '甲'.repeat(301) },
    ];
    const invalid = [
      null,
      {},
      false,
      [],
      1,
      ...Object.keys(entry).map((key) => ({ ...entry, [key]: undefined })),
      ...overrides.map((r) => ({ ...entry, ...r })),
    ];
    const wrong = {
      ...entry,
      answer: 17.3,
      prediction: '不变',
      reason: '甲'.repeat(300),
    };
    const stored = JSON.stringify([
      { ...wrong, extra: '不用保存的字段' },
      ...invalid,
      entry,
    ]);
    expect(restore(stored)).toEqual([wrong, entry]);
    const copy = apparatus(entry);
    expect(copy).toEqual(fresh());
    copy.angle = 30;
    expect(entry.angle).toBe(90);
  });
  it('区分空架、附加片插入中间与放在最后时各处的强度，保留先后次序', () => {
    const html = report(lesson, [
      entry,
      { ...entry, placement: 'between', reason: '忽略中间片' },
      { ...entry, placement: 'after' },
      {
        ...entry,
        placement: 'between',
        natural: true,
        answer: 1,
        prediction: '减弱',
      },
    ]);
    const doc = new DOMParser().parseFromString(html, 'text/html');
    expect(doc.querySelectorAll('article')).toHaveLength(4);
    const tables = Array.from(doc.querySelectorAll('table'));
    const titles = tables.map((t) =>
      Array.from(t.querySelectorAll('th'), (el) => el.textContent),
    );
    const values = tables.map((t) =>
      Array.from(t.querySelectorAll('td'), (el) => Number(el.textContent)),
    );
    expect(titles[0]?.slice(2)).toEqual(['空架', '检偏片 90°']);
    expect(titles[1]?.slice(2)).toEqual(['附加片 45°', '检偏片 90°']);
    expect(titles[2]?.slice(2)).toEqual(['检偏片 90°', '附加片 45°']);
    expect(values).toEqual([
      [8, 8, 8, 0],
      [8, 8, 4, 2],
      [8, 8, 0, 0],
      [8, 4, 2, 1],
    ]);
    expect(doc.querySelectorAll('h2')[1]?.textContent).toContain('待订正');
    expect(doc.querySelectorAll('h2')[3]?.textContent).toContain('两项正确');
    expect(doc.body.textContent).toContain('忽略中间片');
    expect(doc.body.textContent).toContain(lesson.book);
  });
  it('标题、组名和说明均为纯文本，报告只输出讲评需要的字段', () => {
    const edited = {
      ...lesson,
      title: '</title><b>标题</b>',
      book: '<img>课本',
    };
    const row = {
      ...entry,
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
    expect(html).not.toContain(row.extra);
    expect(html).toContain('@page');
    expect(html).toContain('charset="utf-8"');
  });
});
