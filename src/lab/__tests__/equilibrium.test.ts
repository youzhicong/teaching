// @vitest-environment happy-dom
import type { Lesson } from '@/api/teaching/model';

import type { Attempt } from '../equilibrium/record';

import { describe, expect, it } from 'vitest';

import { topics } from '../course/catalog';
import {
  compare,
  constants,
  direction,
  evaluate,
  fresh,
  isSetup,
  sample,
} from '../equilibrium/model';
import {
  apparatus,
  conclusion,
  momentName,
  report,
  restore,
  settings,
} from '../equilibrium/record';

const lesson: Lesson = {
  stage: '高中',
  subject: '化学',
  scene: 'chemicalbalance',
  title: '化学平衡与转化率',
  lessonId: 1,
  book: '本校化学选择性必修第一册',
  summary: '',
  published: true,
};
const addA: Attempt = {
  ...fresh(lesson.scene),
  group: '甲组',
  prediction: 'forward',
  answer: 1.4,
  moment: 1.3,
  reason: '补入 A，Q 小于 K',
};
const addB: Attempt = {
  ...addA,
  addA: 0,
  addB: 0.6,
  group: '乙组',
  prediction: 'reverse',
  moment: null,
  reason: '补入 B，Q 大于 K',
};

describe('高中化学平衡扰动', () => {
  it('两节课采用各自的 K，与原课例的平衡浓度和反应商一致', () => {
    expect(fresh(lesson.scene)).toEqual({
      k: 2,
      addA: 0.6,
      addB: 0,
      volume: 1,
      catalyst: false,
    });
    expect(fresh('equilibriumconstant')).toEqual({
      ...fresh(lesson.scene),
      k: 1,
    });
    expect(constants).toEqual([0.5, 1, 2, 4]);
    for (const k of constants) {
      const s = { ...addA, k, addA: 0.3, addB: 0.2, volume: 2 };
      const now = sample(s, 0);
      expect(now.q).toBeCloseTo(
        topics.equilibriumconstant?.read(now.a, now.b) ?? Number.NaN,
        12,
      );
      expect(sample(s, null).b).toBeCloseTo(
        topics.chemicalbalance?.read(k, 1) ?? Number.NaN,
        12,
      );
    }
  });

  it('等量补入 A 与 B 得到相同终点，但操作瞬间净反应方向相反', () => {
    expect(sample(addA, -1)).toMatchObject({ a: 0.5, b: 1, volume: 1, q: 2 });
    expect(sample(addB, -1)).toEqual(sample(addA, -1));
    const a = sample(addA, 0);
    const b = sample(addB, 0);
    expect(a.a).toBeCloseTo(1.1);
    expect(a.q).toBeCloseTo(1 / 1.1);
    expect(a.forward).toBeGreaterThan(a.reverse);
    expect(b.b).toBeCloseTo(1.6);
    expect(b.q).toBeCloseTo(3.2);
    expect(b.reverse).toBeGreaterThan(b.forward);
    expect(direction(addA)).toBe('forward');
    expect(direction(addB)).toBe('reverse');
    expect(sample(addA, null)).toEqual(sample(addB, null));
    expect(sample(addB, null).b).toBeCloseTo(1.4);
    expect(sample(addB, null).b).toBeGreaterThan(sample(addB, -1).b);
    expect(sample(addB, null).b).toBeLessThan(b.b);
    expect(compare(addA, addB)).toContain('方向相反');
    expect(compare(addB, addA)).toContain('终点相同');
  });

  it('改变加料、体积和催化剂时物质总量守恒，有限时刻按指数规律趋近平衡', () => {
    for (const k of constants) {
      for (const catalyst of [false, true]) {
        const s = { ...addA, k, catalyst, addA: 1.5, addB: 0.2, volume: 1.7 };
        const end = sample(s, null);
        const before = sample(s, -1);
        const initial = (before.b + 0.2) / 1.7;
        expect(before.a + before.b).toBeCloseTo(1.5, 12);
        expect(end.q).toBeCloseTo(k, 12);
        expect(end.forward).toBeCloseTo(end.reverse, 12);
        expect(end.reverse).toBeGreaterThan(0);
        for (const t of [0, 0.1, 1, 4.2, 12]) {
          const state = sample(s, t);
          const rate = catalyst ? 1.8 : 0.6;
          expect((state.a + state.b) * state.volume).toBeCloseTo(3.2, 12);
          expect(state.b).toBeCloseTo(
            end.b + (initial - end.b) * Math.exp(-rate * t),
            12,
          );
          expect(state.forward - state.reverse).toBeCloseTo(
            rate * (end.b - state.b),
            12,
          );
        }
      }
    }
    expect(sample(addA, 12).b).toBeLessThan(sample(addA, null).b);
  });

  it('催化剂同时增大正逆速率，平衡前时间缩短，平衡组成不变', () => {
    const accelerated = { ...addA, catalyst: true };
    expect(sample(accelerated, -1)).toEqual(sample(addA, -1));
    expect(sample(accelerated, 1).b).toBeCloseTo(sample(addA, 3).b, 12);
    for (const t of [0, null]) {
      const control = sample(addA, t);
      const fast = sample(accelerated, t);
      expect(fast.a).toBeCloseTo(control.a, 12);
      expect(fast.b).toBeCloseTo(control.b, 12);
      expect(fast.forward).toBeCloseTo(control.forward * 3, 12);
      expect(fast.reverse).toBeCloseTo(control.reverse * 3, 12);
    }
    expect(compare(addA, accelerated)).toContain('催化剂');
    const steady = { ...accelerated, addA: 0 };
    expect(direction(steady)).toBe('stay');
    expect(evaluate(steady).feedback).toContain('催化剂');
    expect(compare(steady, { ...steady, catalyst: false })).toContain('平衡');
  });

  it('单独加水或按原比例补料都不移动，补 B 同时加水应根据操作瞬间判断', () => {
    const control = { ...addA, addA: 0 };
    const water = { ...control, volume: 2 };
    expect(direction(water)).toBe('stay');
    expect(sample(water, 0)).toMatchObject({
      a: 0.25,
      b: 0.5,
      q: 2,
      volume: 2,
    });
    expect(sample(water, 0)).toEqual(sample(water, null));
    expect(compare(water, control)).toContain('体积');
    expect(evaluate(water).feedback).toContain('Q 不变');
    for (const k of constants) {
      expect(direction({ ...water, k, addA: 0.1, addB: 0.1 * k })).toBe('stay');
    }
    const mixed = { ...addB, volume: 2 };
    expect(direction(mixed)).toBe('reverse');
    expect(sample(mixed, 0).b).toBeCloseTo(0.8);
    expect(sample(mixed, null).b).toBeCloseTo(0.7);
  });

  it('预测和终态浓度均正确才通过，能识别将操作瞬间浓度当终态的错误', () => {
    expect(evaluate(addA).correct).toBe(true);
    expect(evaluate(addB).correct).toBe(true);
    expect(evaluate({ ...addB, prediction: 'forward' }).correct).toBe(false);
    const wrong = evaluate({ ...addB, answer: 1.6 });
    expect(wrong.correct).toBe(false);
    expect(wrong.feedback).toContain('操作瞬间');
    expect(evaluate({ ...addA, volume: 1.5, answer: 0.93 }).correct).toBe(true);
    expect(evaluate({ ...addA, volume: 1.5, answer: 0.94 }).correct).toBe(
      false,
    );
    expect(
      evaluate({ ...addA, addA: 0, volume: 2, answer: 0.5, prediction: 'stay' })
        .correct,
    ).toBe(true);
  });
});

describe('平衡实验记录与离线报告', () => {
  it('校验加料量、量程与时间步长，丢弃损坏记录，保留错答和订正', () => {
    for (const text of [null, '', '{', 'null', '{}', '1']) {
      expect(restore(text)).toEqual([]);
    }
    for (let i = 0; i <= 30; i++) {
      expect(
        isSetup({
          ...addA,
          addA: i / 20,
          addB: (30 - i) / 20,
          volume: 1 + (i % 11) / 10,
        }),
      ).toBe(true);
    }
    const wrong = { ...addB, answer: 1.6, moment: -1 };
    const end = { ...addA, moment: 12, reason: '甲'.repeat(300) };
    const invalid = [
      { k: 0 },
      { k: 3 },
      { addA: 1.51 },
      { addB: -0.05 },
      { addA: 0.01 },
      { addB: '1' },
      { volume: 0.9 },
      { volume: 2.1 },
      { volume: 1.05 },
      { catalyst: 1 },
      { prediction: 'toString' },
      { prediction: '错误' },
      { answer: -1 },
      { answer: '1.4' },
      { answer: null },
      { group: '  ' },
      { reason: '甲'.repeat(301) },
      { moment: -0.1 },
      { moment: 0.05 },
      { moment: 12.1 },
      { moment: '0' },
    ];
    const raw = JSON.stringify([
      { ...wrong, correct: true, forward: 99 },
      null,
      false,
      {},
      ...Object.keys(addA).map((key) => ({ ...addA, [key]: undefined })),
      ...invalid.map((value) => ({ ...addA, ...value })),
      addB,
      end,
    ]);
    expect(restore(raw)).toEqual([wrong, addB, end]);
    expect(apparatus(addA)).toEqual(fresh(lesson.scene));
    expect(settings({ ...addB, volume: 1.8, catalyst: true })).toContain(
      '加水至 1.8 L',
    );
    expect(conclusion(addA)).toContain('1.400 mol/L');
  });

  it('对照遵循教师的选组顺序，表格重算原平衡、操作瞬间、取样时间和终态', () => {
    const wrong = { ...addB, answer: 1.6 };
    const html = report(lesson, [addA, wrong], [wrong, addA]);
    const doc = new DOMParser().parseFromString(html, 'text/html');
    const articles = doc.querySelectorAll('article');
    expect(articles).toHaveLength(3);
    const pair = articles.item(0).textContent;
    expect(pair).toContain('乙组');
    expect(pair.indexOf('乙组')).toBeLessThan(pair.indexOf('甲组'));
    expect(pair).toContain('方向相反');
    expect(articles.item(1).textContent).toContain('甲组 · 两项正确');
    expect(articles.item(2).textContent).toContain('乙组 · 建议复测');
    const table = doc.querySelectorAll('table');
    const times = [-1, 0, 1, 1.3, 2, 4, 8, 12, null];
    expect(
      Array.from(
        table.item(0).querySelectorAll('tbody th'),
        (el) => el.textContent,
      ),
    ).toEqual(times.map(momentName));
    const rows = table.item(1).querySelectorAll('tbody tr');
    expect(rows).toHaveLength(8);
    const instant = rows.item(1);
    expect(
      Array.from(instant.querySelectorAll('td'), (el) => el.textContent),
    ).toEqual(['0.5000', '1.6000', '3.2000', '0.2000', '0.3200']);
    expect(html).toContain('@page');
  });

  it('保留编辑后的教材与学生理由，尖括号和符号按文字输出', () => {
    const edited = {
      ...lesson,
      title: '<b>可逆反应</b>',
      book: '江西试讲本 <i>第二章</i> & 选修',
    };
    const row = {
      ...addA,
      group: '<u>第一组</u>',
      reason: 'Q < K 且 <em>正速率较大</em> & v > 0',
    };
    const html = report(edited, [row], [row]);
    const doc = new DOMParser().parseFromString(html, 'text/html');
    expect(doc.querySelector('b,i,u,em')).toBeNull();
    expect(doc.body.textContent).not.toContain('分组对照');
    for (const text of [edited.title, edited.book, row.group, row.reason]) {
      expect(doc.body.textContent).toContain(text);
    }
  });
});
