// @vitest-environment happy-dom
import type { Lesson } from '@/api/teaching/model';

import type { Entry, Kind } from '../lattice/model';

import { describe, expect, it } from 'vitest';

import { at } from '../lattice/draw';
import {
  compare,
  count,
  evaluate,
  expression,
  formula,
  fresh,
  lattice,
  outcome,
  pick,
  regions,
  structures,
  work,
} from '../lattice/model';
import { report, restore } from '../lattice/record';
import { corners } from '../workshop/section';

function complete(kind: Kind): Entry {
  const model = lattice(kind);
  const s = {
    ...fresh(kind),
    marked: model.sites.map((p) => p.id),
    divisors: model.bands.map((r) => r.share),
  };
  return {
    ...s,
    group: '第一组',
    slot: 0,
    reason: '同种粒子相加',
    totals: count(s).sums.map((r) => r.expected),
  };
}
const face = complete('fcc');
const wrong = {
  ...face,
  group: '第二组',
  slot: 1,
  divisors: [1, 1],
  totals: [14],
};
describe('立方晶胞三维位点与分摊', () => {
  it('NaCl 的 27 个位点无重复且与工作台立方体共用同一边界', () => {
    const { sites, bands } = lattice('nacl');
    expect(sites).toHaveLength(27);
    expect(new Set(sites.map((p) => p.pos.toArray().join(','))).size).toBe(27);
    expect(sites.slice(0, 8).map((p) => p.pos)).toEqual(corners);
    expect(bands.map((r) => [r.place, r.members.length, r.share])).toEqual([
      ['顶点', 8, 8],
      ['棱中点', 12, 4],
      ['面心', 6, 2],
      ['体心', 1, 1],
    ]);
  });
  it('每个球的八个方向各归入唯一的切分区域，只有第一份朝向主晶胞内部', () => {
    for (const site of lattice('nacl').sites) {
      const parts = regions(site.pos);
      const share = 8 / parts.length;
      for (const [i, part] of parts.entries()) {
        const inside = corners.filter(
          (c) => part.x * c.x >= 0 && part.y * c.y >= 0 && part.z * c.z >= 0,
        );
        expect(inside).toHaveLength(share);
        for (const c of inside) {
          const p = site.pos.clone().addScaledVector(c, 0.1);
          expect(p.toArray().every((v) => Math.abs(v) < 1)).toBe(i === 0);
        }
      }
      for (const c of corners) {
        expect(
          parts.filter(
            (p) => p.x * c.x >= 0 && p.y * c.y >= 0 && p.z * c.z >= 0,
          ),
        ).toHaveLength(1);
      }
    }
  });
  it('五种结构均按种类独立求和，正确区分离子数和化学式单位', () => {
    expect(structures.map((k) => complete(k).totals)).toEqual([
      [1],
      [2],
      [4],
      [4, 4],
      [1, 1],
    ]);
    expect(structures.every((k) => evaluate(complete(k)).correct)).toBe(true);
    expect(outcome(complete('nacl'))).toBe('Cl⁻ 4 个 · Na⁺ 4 个');
    expect(formula(complete('nacl'))).toContain('12÷4 + 1÷1 = 4');
    expect(evaluate(complete('nacl')).feedback).toContain('4 个 NaCl');
    expect(compare(complete('bcc'), complete('cscl'))).toContain('种类');
  });
  it('重叠位置取靠前粒子，空白处不命中，重复点选撤销', () => {
    const hits = lattice('sc').sites.map((site, i) => ({
      site,
      radius: 24,
      x: 55,
      y: 55,
      depth: 4 - i,
    }));
    expect(at(hits, 58, 51)).toBe(0);
    expect(at(hits, 0, 0)).toBeUndefined();
    const first = pick(fresh('fcc'), 9);
    expect(first.marked).toEqual([9]);
    expect(pick(first, 9).marked).toEqual([]);
    expect(pick(first, 99)).toBe(first);
  });
});
describe('晶胞均摊的错因与复测', () => {
  it('把所有粒子当整颗时总数计算正确但分母错误', () => {
    const check = evaluate(wrong);
    expect(check).toMatchObject({
      arithmetic: true,
      correct: false,
      totalOK: false,
    });
    expect(check.wrong).toHaveLength(2);
    expect(check.feedback).toContain('1/8');
    expect(expression(wrong)).toContain('顶点 8÷1');
    expect(compare(wrong, face)).toContain('顶点的共享数不同');
  });
  it('漏掉四个顶点并把分母改成四时仍然得四，核对不能仅依赖总数', () => {
    const row = { ...face, marked: face.marked.slice(4), divisors: [4, 2] };
    const check = evaluate(row);
    expect(check).toMatchObject({
      totalOK: true,
      arithmetic: true,
      correct: false,
    });
    expect(check.missing.map((p) => p.id)).toEqual([0, 1, 2, 3]);
    expect(check.feedback).toContain('碰巧相同');
    expect(compare(row, face)).toContain('圈点位置不同');
  });
  it('两种离子合计不能互抵，恢复后重新圈点不覆盖原答', () => {
    const row = { ...complete('nacl'), totals: [5, 3] };
    expect(evaluate(row).arithmetic).toBe(false);
    expect(evaluate(row).feedback).toContain('核对加法');
    const copy = work(row);
    copy.marked.pop();
    copy.divisors[0] = 1;
    expect(row.marked).toHaveLength(27);
    expect(row.divisors[0]).toBe(8);
  });
  it('暂存只接受模型可用的标号、分母、总数和座位', () => {
    const bad = [
      { kind: '假模型' },
      { slot: -1 },
      { focus: 14 },
      { marked: [0, 0] },
      { marked: [14] },
      { divisors: [8, 3] },
      { divisors: [8] },
      { totals: [4, 0] },
      { totals: [-1] },
      { reason: 3 },
    ];
    expect(restore(null)).toEqual([]);
    expect(restore('损坏')).toEqual([]);
    expect(
      restore(
        JSON.stringify([
          null,
          ...bad.map((b) => ({ ...face, ...b })),
          { ...face, correct: false },
        ]),
      ),
    ).toEqual([face]);
  });
  it('报告保留分组原答与漏圈坐标，按纯文本输出教材和学生理由', () => {
    const lesson: Lesson = {
      lessonId: 1,
      stage: '高中',
      subject: '化学',
      title: '晶胞中粒子的均摊',
      scene: 'crystal',
      published: true,
      book: '学校<必修>',
      summary: '',
    };
    const html = report(
      lesson,
      [
        {
          ...wrong,
          marked: wrong.marked.slice(1),
          reason: '<script>原答</script>',
        },
        face,
      ],
      [wrong, face],
    );
    for (const t of [
      '两组对照',
      '漏圈坐标',
      '(-1, -1, 1)',
      '面心 6÷2',
      '学校&lt;必修&gt;',
      '&lt;script&gt;原答',
      '粒子 14 个',
    ]) {
      expect(html).toContain(t);
    }
    expect(html).not.toContain('<script>');
  });
});
