// @vitest-environment happy-dom
import type { Lesson } from '@/api/teaching/model';

import type { Trial } from '../investigate/model';

import { describe, expect, it } from 'vitest';

import { topics } from '../course/catalog';
import {
  archiveTasks,
  budgets,
  fieldValue,
  meadows,
  randomCells,
  verseTasks,
} from '../investigate/cases';
import {
  assess,
  challenge,
  describe as describeWork,
  equilibrium,
  mode,
  ready,
  validNumber,
} from '../investigate/model';
import { report, restore } from '../investigate/record';

function required<T>(value: T | undefined): T {
  if (value === undefined) {
    throw new Error('本轮缺少任务数据');
  }
  return value;
}
const scenes = [
  ...Object.values(topics)
    .filter((t) => t.stage === '高中')
    .map((t) => t.scene),
  'pendulum',
  'dna',
  'cone',
  'methane',
  'cliff',
  'council',
  'print',
  'slice',
];
const lesson: Lesson = {
  title: '两力的合成',
  scene: 'forces',
  lessonId: 1,
  stage: '高中',
  subject: '物理',
  summary: '',
  published: true,
  book: '通用课标',
};
describe('高中小组探究', () => {
  it('全部 140 节高中课都能完成，错误方案也能被识别，提交记录可恢复', () => {
    expect(new Set(scenes).size).toBe(140);
    expect(scenes.filter((s) => mode(s) === 'target')).toHaveLength(88);
    expect(scenes.filter((s) => mode(s) === 'match')).toHaveLength(38);
    for (const scene of scenes) {
      const rows: Trial[] = [];
      const tasks = new Set<string>();
      for (const v of [0, 1, 2]) {
        const key = scene + '-' + v;
        const { m, w } = challenge(scene, v);
        expect(m.title, key).toBeTruthy();
        expect(ready(m, w), key).toBe(false);
        tasks.add(
          JSON.stringify([
            m.title,
            w.a,
            w.b,
            m.kind === 'field' ? meadows[v] : undefined,
          ]),
        );
        w.reason = '依据已说明';
        w.answer = '-70000';
        switch (m.kind) {
          case 'archive':
            w.marks = [0, 1];
            expect(assess(m, w).pass, key).toBe(false);
            w.marks = [...required(archiveTasks[v]).key];
            break;
          case 'budget':
            expect(assess(m, w).message, key).toContain('超支');
            w.a = required(budgets[v]).green;
            w.b = required(budgets[v]).light;
            break;
          case 'circle':
          case 'vectors':
            expect(assess(m, w).pass, key).toBe(false);
            w.answer = required(m.topic).read(w.a, w.b).toFixed(2);
            break;
          case 'equilibrium':
            expect(assess(m, w).pass, key).toBe(false);
            w.answer = equilibrium(scene, w).target.toFixed(2);
            break;
          case 'field':
            w.marks = [0, 1, 2, 3];
            expect(assess(m, w).pass, key).toBe(false);
            w.answer = String(fieldValue(scene, w.marks, v));
            break;
          case 'match':
            expect(m.items, key).toHaveLength(3);
            expect(new Set(m.items.map((p) => p[1])).size, key).toBe(3);
            w.marks = [0, 2, 1];
            expect(assess(m, w).pass, key).toBe(false);
            w.marks = [0, 1, 2];
            break;
          case 'target': {
            const points = required(m.plot);
            expect(
              points.every((p) => Number.isFinite(p.x) && Number.isFinite(p.y)),
              key,
            ).toBe(true);
            expect(new Set(points.map((p) => p.y)).size, key).toBeGreaterThan(
              1,
            );
            const target = required(points.find((p) => p.y === m.target));
            w.answer = String(target.x);
            expect(assess(m, w).pass, key).toBe(false);
            w.a = target.x;
            break;
          }
          case 'verse': {
            const task = required(verseTasks[v]);
            w.marks = [0, 4];
            expect(assess(m, w).pass, key).toBe(false);
            w.marks = [required(task.first[0]), required(task.second[0])];
            break;
          }
        }
        expect(assess(m, w).pass, key).toBe(true);
        expect(describeWork(m, w), key).toBeTruthy();
        rows.push({ ...w, slot: v, group: '第' + (v + 1) + '组' });
      }
      expect(tasks.size, scene).toBe(3);
      expect(restore(scene, JSON.stringify(rows)), scene).toEqual(rows);
    }
  });
  it('同一夹角下识别误加与负投影', () => {
    const { m, w } = challenge('forces', 0);
    expect(assess(m, { ...w, answer: '10' }).message).toContain('同向');
    expect(assess(m, { ...w, answer: '8.66' }).pass).toBe(true);
    expect(assess(m, { ...w, a: 180, answer: '0' }).pass).toBe(true);
    const dot = challenge('dot', 1);
    expect(assess(dot.m, { ...dot.w, answer: '6' }).message).toContain(
      '正负号',
    );
    expect(assess(dot.m, { ...dot.w, answer: '-6' }).pass).toBe(true);
  });
  it('化学平衡满足总量守恒，覆盖正向、逆向与初始平衡', () => {
    const first = challenge('chemicalbalance', 0);
    expect(assess(first.m, { ...first.w, answer: '.67' }).pass).toBe(true);
    expect(
      [0, 1, 2].map((v) => {
        const { w } = challenge('equilibriumconstant', v);
        const r = equilibrium('equilibriumconstant', w);
        expect(r.target / (r.total - r.target)).toBeCloseTo(r.k);
        return r.direction;
      }),
    ).toEqual([-1, 1, 0]);
  });
  it('抽取四个不重样的样方，区分物种数与株数', () => {
    const ids = randomCells();
    expect(new Set(ids).size).toBe(4);
    expect(ids.every((i) => i >= 0 && i < 16)).toBe(true);
    expect(fieldValue('population', [5, 9, 10, 13], 0)).toBe(8.5);
    expect(fieldValue('richness', [0, 3, 6, 9], 0)).toBe(1);
  });
  it('允许多个解，记录未命中的预测，不把预测当成实测', () => {
    const { m, w } = challenge('precipitate', 0);
    const candidates = required(m.plot).filter((p) => p.y === m.target);
    expect(candidates.length).toBeGreaterThan(1);
    for (const p of candidates) {
      const result = assess(m, { ...w, a: p.x, answer: String(w.a) });
      expect(result.pass).toBe(true);
      expect(result.message).toContain('预测得到');
    }
    const budget = challenge('budget', 0);
    for (const a of [25, 35]) {
      expect(
        assess(budget.m, {
          ...budget.w,
          a,
          b: 35,
          reason: '为居民保留夜间照明',
        }).pass,
      ).toBe(true);
    }
  });
  it('第三轮配对要输入依据，拒绝无效数值及损坏的存档', () => {
    const { m, w } = challenge('slice', 2);
    expect(ready(m, w)).toBe(false);
    expect(assess(m, { ...w, reason: '角部切出三角形' }).pass).toBe(false);
    expect(['', ' ', 'NaN', '0x0', 'Infinity', '1e999'].some(validNumber)).toBe(
      false,
    );
    expect(validNumber('2.4e-5')).toBe(true);
    const row = {
      ...w,
      marks: [0, 1, 2],
      reason: '证据',
      group: '第一组',
      slot: 0,
    };
    expect(restore('slice', '{')).toEqual([]);
    expect(
      restore(
        'slice',
        JSON.stringify([
          null,
          row,
          { ...row, version: 3 },
          { ...row, marks: [2, 0, 0] },
          { ...row, marks: [1, 2, 5] },
        ]),
      ),
    ).toEqual([row]);
  });
  it('离开投影画面后，仍能区分异常实测、学生预测与虚构史料', () => {
    const { m, w } = challenge('gravity', 2);
    const trial = { ...w, a: 1.225, answer: '1.2', group: '甲组', slot: 0 };
    expect(assess(m, trial).message).toContain('四倍');
    const html = report({ ...lesson, scene: 'gravity' }, [trial]);
    expect(html).toContain('实测重力加速度 39.2 m/s²');
    expect(html).toContain('预测实测距离');
    const source = {
      ...challenge('documents', 0).w,
      marks: [1, 3],
      group: '乙组',
      slot: 1,
      reason: '相互支持',
    };
    const materials = report({ ...lesson, scene: 'documents' }, [source]);
    expect(materials).toContain('虚构教学材料');
    expect(materials).toContain('收船资二十笔');
  });
  it('导出的记录保留首次错误与订正，学生输入只按文本显示', () => {
    const { w } = challenge('forces', 0);
    const trial = {
      ...w,
      group: '<甲组>',
      slot: 0,
      reason: '<b>我的理由</b>',
      answer: '10',
    };
    const html = report(lesson, [trial, { ...trial, answer: '8.66' }]);
    expect(html).toContain('需要再试');
    expect(html).toContain('任务条件满足');
    expect(html).toContain('&lt;b&gt;我的理由&lt;/b&gt;');
    expect(html).toContain('&lt;甲组&gt;');
  });
});
