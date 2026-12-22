import type { Spring } from '../spring/model';
import type { Trial } from '../workshop/lesson-log';

import { effectScope, nextTick, ref } from 'vue';

import { describe, expect, it } from 'vitest';

import { topics } from '../course/catalog';
import { seriesFor } from '../course/plot/data';
import { hookY, scaleAt } from '../spring/draw';
import {
  advice,
  assessment,
  canAdd,
  displacement,
  firstTask,
  grade,
  mass,
  operate,
  point,
  prepare,
  read,
  springs,
  travel,
  valid,
} from '../spring/model';
import {
  pointRows,
  slope,
  springColumns,
  springSummary,
} from '../spring/record';
import { useSpring } from '../spring/use-spring';
import { initialInquiry } from '../workshop/inquiry';
import {
  entryColumns,
  entryData,
  experimentTable,
} from '../workshop/lesson-log';
import { lessonReport } from '../workshop/lesson-report';

const add = (s: Spring, grams: number) =>
  operate(s, { kind: 'add', mass: grams });
const change = (s: Spring, k: number) => operate(s, { kind: 'change', k });
const empty = (s: Spring) => operate(s, { kind: 'empty' });
const zero = (s: Spring) => operate(s, { kind: 'zero' });
const lower = prepare(0);
const clean = prepare(1);
const upper = prepare(2);
const answer = (s: Spring, reading: number, usable = true, division = 0.1) =>
  grade(s, { reading, division, usable });
const length = (s: Spring, l: number, x: number, k?: number) =>
  grade(s, { length: l, extension: x, k });
describe('弹簧操作与测点', () => {
  it('初中先检查零点，高中先读弹簧原长', () => {
    expect(firstTask('elastic')).toBe(0);
    expect(firstTask('hooke')).toBe(2);
    expect(firstTask('friction')).toBeUndefined();
    expect(read(lower)).toMatchObject({
      reading: 0.5,
      force: 0,
      division: 0.1,
      status: '零点偏移',
    });
    expect(read(upper)).toMatchObject({
      length: 10,
      extension: 0,
      reading: undefined,
    });
    expect(read(change(clean, 100))).toMatchObject({
      division: 0.2,
      limit: 10,
    });
  });
  it('偏零影响指针读数，不改变钩码重力或伸长量，挂码时不可校零和换表', () => {
    const s = add(lower, 200);
    expect(read(s)).toMatchObject({
      force: 2,
      reading: 2.5,
      extension: 4,
      usable: false,
    });
    expect(zero(s)).toBe(s);
    expect(operate(s, { kind: 'trim', step: -1 })).toBe(s);
    expect(change(s, 100)).toBe(s);
    const corrected = add(zero(empty(s)), 200);
    expect(read(corrected)).toMatchObject({
      force: 2,
      reading: 2,
      extension: 4,
      usable: true,
    });
    expect(read(s).reading).toBe(2.5);
    const below = operate(clean, { kind: 'trim', step: -1 });
    expect(read(below)).toMatchObject({
      offScale: true,
      overload: false,
      reading: undefined,
    });
    expect(read(add(below, 100)).reading).toBe(0.9);
    expect(read(add(lower, 500)).status).toBe('指针越界');
  });
  it('600 g 超过 5 N 量程，换 10 N 后相同质量对应 6 N，限位不是有效示数', () => {
    const s = add(add(clean, 500), 100);
    expect(read(s)).toMatchObject({
      overload: true,
      force: 6,
      position: 10,
      reading: undefined,
      extension: undefined,
    });
    expect(advice(s)).toContain('再换大量程');
    expect(answer(s, 5)).toBe(s);
    expect(canAdd(s, 50)).toBe(false);
    expect(read(operate(s, { kind: 'remove' }))).toMatchObject({
      reading: 5,
      usable: true,
    });
    const larger = add(add(change(empty(s), 100), 500), 100);
    expect(read(larger)).toMatchObject({
      force: 6,
      reading: 6,
      division: 0.2,
      extension: 6,
    });
    expect(read(add(change(upper, 25), 500))).toMatchObject({
      status: '超出标定范围',
      length: undefined,
    });
  });
  it('原模型和实操各档位满足胡克定律，主尺与放大尺保持一致', () => {
    for (const k of springs) {
      const s = change(upper, k);
      for (let grams = 0; grams <= 10 * k; grams += 50) {
        const t = read(s, grams);
        expect(t.force).toBe(topics.hooke?.read(t.position, k));
        expect(hookY(t.position) - hookY(0)).toBeCloseTo(12.5 * t.position);
        const ruler = scaleAt(s, t.position);
        expect(ruler.value).toBe(t.length);
        expect(ruler.step).toBe(0.1);
        expect(ruler.y(ruler.value / ruler.step)).toBeLessThanOrEqual(293);
        expect(ruler.y(ruler.value / ruler.step)).toBeGreaterThanOrEqual(73);
        if (k >= 50) {
          const meter = change(clean, k);
          expect(t.force).toBe(topics.elastic?.read(t.position, k / 100));
          expect(scaleAt(meter, t.position).value).toBe(t.force);
          expect(read(meter, grams).reading).toBe(t.force);
        }
      }
    }
  });
  it('挂码后越过平衡点再衰减，卸载回零，模拟限位约束最大位移', () => {
    const s = add(clean, 200);
    expect(displacement(s, 0, 0)).toBe(0);
    expect(displacement(s, 0, 0.24)).toBeGreaterThan(4);
    expect(displacement(s, 0, 0.49)).toBeLessThan(4);
    expect(displacement(s, 0, 3)).toBe(4);
    expect(displacement(clean, 4, 0)).toBe(4);
    expect(displacement(clean, 4, 1)).toBe(0);
    const heavy = add(add(clean, 500), 500);
    for (let i = 0; i < 200; i++) {
      const x = displacement(heavy, 0, i / 100);
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThanOrEqual(travel);
    }
    expect(displacement(heavy, 0, 4)).toBe(travel);
  });
  it('分开核对分度值、读数、零点和测量条件', () => {
    const s = add(lower, 200);
    expect(assessment(answer(s, 2.5, true, 0.5))).toBe('分度值有误');
    expect(assessment(answer(s, 2))).toBe('混淆示数与重力');
    expect(assessment(answer(s, 2.4))).toBe('示数有误');
    expect(assessment(answer(s, 2.5))).toBe('漏查零点');
    const right = answer(s, 2.5, false);
    expect(assessment(right)).toBe('作答正确');
    expect(read(right).usable).toBe(false);
    expect(zero(empty(right)).points).toHaveLength(0);
  });
  it('按学生的伸长描点，提示漏减原长、厘米未换米和相同横坐标', () => {
    const a = length(upper, 10, 0);
    expect(assessment(a)).toBe('作答正确');
    const s = add(a, 100);
    expect(assessment(length(s, 12, 12, 50))).toBe('未扣原长');
    expect(assessment(length(s, 12, 2, 0.5))).toBe('厘米未换米');
    expect(assessment(length(s, 12, 2, 40))).toBe('劲度系数有误');
    expect(slope(length(s, 12, 0, 50))).toContain('无定义');
    const wrong = length(s, 12, 1, 50);
    expect(slope(wrong)).toContain('100.0 N/m');
    const corrected = length(wrong, 12, 2, 50);
    expect(slope(corrected)).toContain('50.0 N/m');
    expect(corrected.points).toHaveLength(2);
    const more = add(corrected, 100);
    expect(point(more)).toBeUndefined();
    const end = length(more, 14, 4, 50);
    expect(pointRows(end)[2]).toEqual([
      '200',
      '2.0',
      '14',
      '4',
      '50',
      '作答正确',
    ]);
    expect(valid(end)).toBe(true);
    expect(change(empty(end), 25).points).toHaveLength(0);
  });
  it('限制挂码数量和规格，拒绝无效作答及损坏的暂存', () => {
    let s = clean;
    for (let i = 0; i < 8; i++) {
      s = add(s, 50);
    }
    expect(mass(s)).toBe(400);
    expect(add(s, 50)).toBe(s);
    for (const n of [-1, 51, NaN, Infinity]) {
      expect(add(clean, n)).toBe(clean);
      expect(answer(clean, n)).toBe(clean);
      expect(change(upper, n)).toBe(upper);
    }
    expect(length(upper, 10, 0, 50)).toBe(upper);
    expect(answer(upper, 0)).toBe(upper);
    expect(valid({ ...clean, weights: [500, 100, 50] })).toBe(false);
    expect(valid({ ...upper, bias: 1 })).toBe(false);
    expect(valid({ ...clean, k: 25 })).toBe(false);
    const a = answer(clean, 0);
    expect(valid({ ...a, points: [...a.points, ...a.points] })).toBe(false);
    expect(
      valid({
        ...a,
        points: [
          { grams: 1000, input: { division: 0.1, reading: 5, usable: true } },
        ],
      }),
    ).toBe(false);
  });
  it('同一起点只保存器材和挂码，刷新、换组、退出后恢复原问题', async () => {
    const scope = effectScope();
    try {
      const question = ref('课前问题');
      const desk = scope.run(() => useSpring('elastic', question));
      if (!desk) {
        throw new Error('弹簧实操未加载');
      }
      desk.choose(0);
      desk.act({ kind: 'add', mass: 200 });
      expect(desk.moving.value).toBe(true);
      desk.check({ division: 0.1, reading: 2.5, usable: false });
      expect(desk.state.value?.points).toHaveLength(0);
      desk.settle();
      expect(desk.position.value).toBe(4);
      desk.check({ division: 0.1, reading: 2.5, usable: false });
      desk.remember();
      await nextTick();
      const copy = scope.run(() => useSpring('elastic', question));
      expect(copy?.state.value?.points).toHaveLength(1);
      copy?.reset();
      expect(copy?.state.value).toMatchObject({
        bias: 5,
        weights: [200],
        points: [],
      });
      copy?.choose(2);
      expect(copy?.start.value).toBeUndefined();
      copy?.restore();
      await nextTick();
      expect(question.value).toBe('课前问题');
      expect(sessionStorage.getItem('ganxue-spring-elastic')).toBeNull();
    } finally {
      scope.stop();
    }
  });
  it('混合课堂的分组报告保留每个测点，实操记录不混入原变量图', () => {
    const a = {
      group: '甲组',
      question: '能直接表示重力吗？',
      prediction: '能',
      thought: '检查空载示数',
      note: '卸下复测',
      inquiry: initialInquiry('elastic'),
      spring: answer(add(lower, 200), 2.5),
    } as Trial;
    const rows = [
      a,
      { ...a, spring: answer(add(clean, 200), 2) },
      { ...a, spring: add(add(clean, 500), 100) },
      { ...a, spring: undefined },
    ];
    expect(springSummary(rows)).toContain(
      '条件可用 1 / 3 次 · 零点偏移 1 次 · 超范围 1 次 · 当前作答正确 1 / 2 份',
    );
    expect(entryColumns(a, [])).toEqual(springColumns);
    expect(entryData(a)[2]).toBe('示数 2.5 N');
    expect(seriesFor(rows)[0]?.points).toHaveLength(1);
    const csv = experimentTable(rows, false);
    expect(
      new Set(csv.split('\r\n').map((r) => r.split('","').length)).size,
    ).toBe(1);
    const html = lessonReport('弹簧', springColumns, [], rows, []);
    for (const doc of [csv, html]) {
      expect(doc).toContain('每格 / N');
      expect(doc).toContain('漏查零点');
      expect(doc).toContain('卸下复测');
      expect(doc).toContain('超量程');
    }
  });
});
