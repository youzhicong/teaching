// @vitest-environment happy-dom
import type { Lesson } from '@/api/teaching/model';

import type { Entry } from '../carbon/model';

import { describe, expect, it } from 'vitest';

import { fresh } from '../carbon/model';
import { report, restore } from '../carbon/record';

const lesson: Lesson = {
  lessonId: 1,
  stage: '高中',
  subject: '化学',
  title: '碳碳键与分子空间结构',
  scene: 'organic',
  published: true,
  book: '本校<必修>',
  summary: '',
};
const ethene: Entry = {
  ...fresh('ethene'),
  shape: 'plane',
  angle: 120,
  slot: 0,
  group: '甲组',
  reason: '每个碳接两个氢',
};
const missing: Entry = {
  ...ethene,
  order: 1,
  twist: 60,
  shape: 'space',
  angle: 109.5,
  reason: '<script>少画一根键</script>',
};
const wrongMolecule: Entry = {
  ...missing,
  group: '乙组<一>',
  slot: 1,
  twist: 180,
  left: 3,
  right: 3,
  reason: '两个碳都满足四价',
};

describe('碳键实操课堂记录', () => {
  it('保留错式、合法的其他分子和同组订正，过滤非法字段与无效记录', () => {
    const uneven = { ...ethene, left: 1, right: 3 };
    const edge = {
      ...missing,
      twist: 5,
      left: 0,
      angle: 0,
      reason: '氢'.repeat(300),
    };
    const triple = { ...ethene, ...fresh('ethyne'), shape: 'line', angle: 180 };
    const bad = [
      { kind: '__proto__' },
      { kind: ['ethene'] },
      { shape: 'constructor' },
      { shape: 'planar' },
      { order: 0 },
      { order: 4 },
      { order: '2' },
      { left: -1 },
      { right: 4 },
      { left: 1.5 },
      { twist: 5 },
      { order: 3, twist: 60 },
      { order: 1, twist: -5 },
      { order: 1, twist: 21 },
      { order: 1, twist: 185 },
      { angle: null },
      { angle: '120' },
      { angle: -1 },
      { angle: 181 },
      { slot: -1 },
      { slot: 0.5 },
      { group: ' ' },
      { reason: '氢'.repeat(301) },
    ];
    const raw = [
      { ...missing, correct: true, feedback: '错误缓存' },
      null,
      ...bad.map((patch) => ({ ...ethene, ...patch })),
      uneven,
      wrongMolecule,
      ethene,
      edge,
      triple,
    ];
    expect(restore(JSON.stringify(raw))).toEqual([
      missing,
      uneven,
      wrongMolecule,
      ethene,
      edge,
      triple,
    ]);
    for (const broken of [null, 'null', '{}', '[']) {
      expect(restore(broken)).toEqual([]);
    }
  });

  it('双组报告区分满足四价的其他分子和正确目标，保留原答并重新判分', () => {
    const rows = restore(
      JSON.stringify([
        { ...wrongMolecule, correct: true, feedback: '旧判定' },
        missing,
        ethene,
      ]),
    );
    const html = report(lesson, rows, [wrongMolecule, ethene]);
    for (const text of [
      '本校&lt;必修&gt;',
      '乙组&lt;一&gt;',
      '&lt;script&gt;少画一根键&lt;/script&gt;',
      '双组对照',
      '两个碳都满足四价，还要核对',
      '乙烷 C₂H₆',
      '目标乙烯 C₂H₄',
      '左右接氢 3 / 3',
      '扭转 180°',
      'H–C–C 109.5°',
      '成键数 3 / 3',
      '先检查搭建',
      '结构与判断正确',
    ]) {
      expect(html).toContain(text);
    }
    expect(html).not.toContain('<script>');
    expect(html).not.toContain('旧判定');
    expect(report(lesson, rows, [ethene])).not.toContain('双组对照');
  });
});
