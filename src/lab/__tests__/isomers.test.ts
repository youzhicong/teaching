// @vitest-environment happy-dom
import type { Lesson } from '@/api/teaching/model';

import type { Entry } from '../isomers/model';

import { describe, expect, it } from 'vitest';

import {
  atoms,
  code,
  collected,
  compare,
  evaluate,
  examples,
  fix,
  fresh,
  inspect,
  links,
  match,
  neighbors,
  pairs,
  route,
  sketch,
  toggle,
} from '../isomers/model';
import { report, restore } from '../isomers/record';
import { molecule } from '../isomers/spatial';

const linear = examples.五碳长链.bonds;
const branched = [12, 23, 34, 25];
const mirrored = [12, 23, 34, 35];
const cross = [13, 23, 34, 35];
const good: Entry = {
  ...fresh(),
  bonds: branched,
  slot: 0,
  group: '第一组',
  guess: '异戊烷',
  path: [5, 2, 3, 4],
  reason: '最长链有四个碳',
};
const duplicate: Entry = {
  ...good,
  bonds: mirrored,
  slot: 1,
  group: '第二组',
  guess: '新戊烷',
  path: [],
  reason: '<script>左右不同</script>',
};

describe('五个碳的自由连键', () => {
  it('穷举十条可能的单键，只接收 125 种带编号的树，并归并为三种戊烷', () => {
    const totals = new Map<string, number>();
    for (let mask = 0; mask < 1024; mask++) {
      const bonds = pairs.filter((_, i) => mask & (1 << i)).map((p) => p.id);
      const g = inspect(bonds);
      expect(g.hydrogens).toBe(
        atoms.reduce((sum, i) => sum + 4 - neighbors(bonds, i).length, 0),
      );
      if (!g.valid) {
        let s = { ...fresh(), bonds };
        for (let i = 0; i < 10 && !inspect(s.bonds).valid; i++) {
          const edit = fix(s.bonds);
          if (!edit) {
            throw new Error('未提供纠正步骤');
          }
          s = toggle(s, edit.id);
        }
        expect(inspect(s.bonds).valid).toBe(true);
        continue;
      }
      totals.set(g.name, (totals.get(g.name) ?? 0) + 1);
      expect(bonds.length).toBe(4);
      expect(g.formula).toBe('C₅H₁₂');
      expect(route(bonds, g.longest)).toBe(true);
      expect(fix(bonds)).toBeUndefined();
      const maps = [linear, branched, cross].map((ref) => match(bonds, ref));
      expect(maps.filter(Boolean)).toHaveLength(1);
      for (const map of maps) {
        if (map) {
          expect(new Set(Object.values(map)).size).toBe(5);
        }
      }
    }
    expect(Object.fromEntries(totals)).toEqual({
      正戊烷: 60,
      异戊烷: 60,
      新戊烷: 5,
    });
  });
  it('闭环和断键分别算氢，四根键也可能构成环和分离的片段', () => {
    expect(inspect(examples.围成一圈.bonds)).toMatchObject({
      valid: false,
      cyclic: true,
      formula: 'C₅H₁₀',
    });
    expect(inspect(fresh().bonds).formula).toBe('C₄H₁₀ + CH₄');
    expect(inspect([12, 23, 13, 45])).toMatchObject({
      formula: 'C₃H₆ + C₂H₆',
      valid: false,
      hydrogens: 12,
    });
    expect(inspect([]).fragments).toHaveLength(5);
    expect(toggle(toggle(fresh(), 25), 25)).toEqual(fresh());
    const original = fresh();
    const clone = sketch(original);
    clone.dots[1].x = 19;
    expect(original.dots[1].x).not.toBe(19);
  });
  it('两组颠倒编号后仍能逐键匹配，主链可从任意一端开始', () => {
    const remap = match(branched, mirrored);
    if (!remap) {
      throw new Error('异戊烷应当可以叠合');
    }
    for (const { a, b } of links(branched)) {
      expect(mirrored).toContain(code(remap[a], remap[b]));
    }
    expect(compare(good, duplicate)).toContain('同一种分子');
    expect(compare(good, { ...good, bonds: cross })).toContain('构造异构体');
    expect(evaluate(good).correct).toBe(true);
    expect(evaluate({ ...good, path: [4, 3, 2, 1] }).correct).toBe(true);
    expect(evaluate({ ...good, path: [1, 3, 2, 4] }).feedback).toContain(
      '跳步',
    );
    expect(evaluate({ ...good, path: [1, 2, 5] }).feedback).toContain('更长');
    expect(evaluate(duplicate).correct).toBe(false);
    expect(
      collected([
        good,
        duplicate,
        { ...good, bonds: linear },
        { ...good, bonds: cross },
        { ...good, bonds: [] },
      ]).size,
    ).toBe(3);
  });
});
describe('立体球棍与记录', () => {
  it('三种骨架各有 12 个氢，四面体键角与两类键长符合模型', () => {
    for (const bonds of [linear, branched, cross]) {
      const { sites, sticks } = molecule(bonds);
      expect(sites).toHaveLength(17);
      expect(sticks).toHaveLength(16);
      for (const { from, to } of sticks) {
        expect(from.pos.distanceTo(to.pos)).toBeCloseTo(to.id ? 1.54 : 1.09, 9);
        if (from.id && to.id) {
          expect(bonds).toContain(code(from.id, to.id));
        }
      }
      for (const c of sites.filter((p) => p.id)) {
        const axes = sticks
          .filter((s) => s.from === c || s.to === c)
          .map((s) =>
            (s.from === c ? s.to : s.from).pos.clone().sub(c.pos).normalize(),
          );
        expect(axes).toHaveLength(4);
        for (const [i, v] of axes.entries()) {
          for (const other of axes.slice(i + 1)) {
            expect(v.dot(other)).toBeCloseTo(-1 / 3, 9);
          }
        }
      }
    }
    expect(molecule(examples.围成一圈.bonds).sites).toHaveLength(0);
  });
  it('忽略非法连线、坐标、重复编号和外部判分', () => {
    const bad = [
      { dots: null },
      { dots: { ...good.dots, 1: { x: 4, y: 50 } } },
      { bonds: [21] },
      { bonds: [12, 12] },
      { path: [1, 1] },
      { path: [6] },
      { group: '' },
      { reason: 'x'.repeat(301) },
      { slot: -1 },
      { guess: '乙烷' },
    ];
    expect(restore('bad')).toEqual([]);
    expect(
      restore(
        JSON.stringify([
          null,
          ...bad.map((b) => ({ ...good, ...b })),
          { ...good, result: 42 },
        ]),
      ),
    ).toEqual([good]);
  });
  it('导出带编号原图、学生原答、判重依据及可编辑教材版本', () => {
    const lesson: Lesson = {
      lessonId: 1,
      stage: '高中',
      subject: '化学',
      title: '相同分子式与不同连接方式',
      scene: 'isomers',
      published: true,
      book: '自选<有机化学>',
      summary: '',
    };
    const html = report(lesson, [good, duplicate], [good, duplicate]);
    for (const t of [
      '自选&lt;有机化学&gt;',
      '同一种分子',
      '&lt;script&gt;左右不同',
      '最长链示例',
      '<svg',
      '1–2',
      '需要复核',
      '已拼出 1 / 3',
    ]) {
      expect(html).toContain(t);
    }
    expect(html).not.toContain('<script>');
  });
});
