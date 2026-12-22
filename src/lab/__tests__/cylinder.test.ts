import type { Cylinder } from '../cylinder/model';
import type { Trial } from '../workshop/lesson-log';

import { nextTick, ref } from 'vue';

import { describe, expect, it } from 'vitest';

import { eyeAt, eyeFromY } from '../cylinder/draw';
import {
  advice,
  analysis,
  bias,
  canCheck,
  feedback,
  grade,
  halfDepth,
  lifted,
  operate,
  prepare,
  read,
  rim,
  topMark,
  valid,
} from '../cylinder/model';
import {
  cylinderColumns,
  cylinderDetails,
  cylinderSummary,
} from '../cylinder/record';
import { prepare as balance, response } from '../weigh/model';
import { measurementColumns, scaleDetails } from '../weigh/record';
import { useWeigh } from '../weigh/use-weigh';
import { initialInquiry } from '../workshop/inquiry';
import {
  entryColumns,
  entryData,
  experimentTable,
} from '../workshop/lesson-log';
import { lessonReport } from '../workshop/lesson-report';

const lower = (c: Cylinder, value = 2) => operate(c, { kind: 'lower', value });
const eye = (c: Cylinder, v: -1 | 0 | 1) => operate(c, { kind: 'eye', eye: v });
const first = (c: Cylinder) => operate(c, { kind: 'first' });
const bubbles = (c: Cylinder) => operate(c, { kind: 'bubbles' });
const water = (c: Cylinder, value: number) =>
  operate(c, { kind: 'water', value });
const start = prepare('density');
const full = lower(first(start));
const liquid = prepare('liquid');

describe('量筒排水与读数', () => {
  it('不补造初读，未浸没与附着气泡使两次示数差朝相反方向偏离', () => {
    const missed = lower(start);
    expect(first(missed)).toBe(missed);
    expect(canCheck(missed)).toBe(false);
    expect(advice(missed)).toContain('缺初读');
    const half = lower(first(start), halfDepth(start));
    expect(read(half)).toMatchObject({
      level: 35,
      fraction: 0.5,
      density: 15.6,
      complete: false,
    });
    expect(bias(half)).toBe('密度偏大');
    expect(read(full)).toMatchObject({
      level: 40,
      fraction: 1,
      delta: 10,
      density: 7.8,
      complete: true,
    });
    expect(read(bubbles(full))).toMatchObject({
      level: 42,
      delta: 12,
      density: 6.5,
      complete: false,
    });
    expect(bias(bubbles(full))).toBe('密度偏小');
    expect(read(bubbles(bubbles(full)))).toEqual(read(full));
    expect(read(lower(bubbles(full), halfDepth(bubbles(full)))).fraction).toBe(
      0.5,
    );
    expect(water(full, 21)).toBe(full);
    expect(water(lower(full, lifted), 21).first).toBeUndefined();
  });
  it('初读、终读分别保留视角，等量视差抵消也不判规范', () => {
    const bad = lower(first(eye(start, 1)));
    expect(read(bad)).toMatchObject({ density: 7.8, complete: false });
    expect(bias(bad)).toContain('碰巧');
    const tilted = eye(bad, 0);
    expect(read(tilted).delta).toBe(9);
    expect(advice(tilted)).toContain('重记初读');
    expect(bias(tilted)).toBe('密度偏大');
    expect(bias(eye(full, 1))).toBe('密度偏小');
    const zero = lower(eye(first(eye(start, 1)), 0), 29);
    expect(canCheck(zero)).toBe(false);
    expect(advice(zero)).toContain('不为正');
    for (const v of [-1, 0, 1] as const) {
      const c = eye(full, v);
      const e = eyeAt(c);
      expect(eyeFromY(c, e.y)).toBe(v);
      expect(e.projection).toBeCloseTo(e.center + (e.y - e.center) / 3);
    }
  });
  it('超过最高刻度和越过筒口是两种情况，提起矿样不会恢复溢出的水', () => {
    const high = lower(first(water(start, 41)));
    expect(read(high)).toMatchObject({ level: 51, inRange: false });
    expect(advice(high)).toContain('超过');
    expect(high.lost).toBe(0);
    const spill = lower(first(water(start, 48)));
    expect(spill.lost).toBe(3);
    const more = bubbles(spill);
    expect(more.lost).toBe(5);
    const up = lower(bubbles(more), lifted);
    expect(read(up).level).toBe(43);
    expect(first(up)).toBe(up);
    expect(advice(up)).toContain('已溢出');
    expect(canCheck(lower(up))).toBe(false);
    const fill = operate(up, { kind: 'refill' });
    expect(read(fill).level).toBe(48);
    expect(fill.first).toBeUndefined();
    expect(read(lower(first(water(fill, 40)))).complete).toBe(true);
  });
  it('遍历所有水量和深度，带气泡与不带气泡的下放、上提全程满足体积守恒', () => {
    for (let w = 15; w <= 48; w++) {
      for (const initial of [start, bubbles(start)]) {
        let c = first(water(initial, w));
        let prev = 0;
        for (let i = 0; i <= 2 * (lifted - 2); i++) {
          c = lower(c, 2 + Math.abs(lifted - 2 - i));
          const t = read(c);
          expect(t.level).toBeCloseTo(w - c.lost + t.displaced);
          expect(c.lost).toBeGreaterThanOrEqual(prev);
          expect(t.level).toBeLessThanOrEqual(rim);
          expect(t.inRange).toBe(t.level <= topMark);
          expect(valid(c)).toBe(true);
          prev = c.lost;
        }
        expect(c.lost).toBe(Math.max(0, w + (initial.bubbles ? 12 : 10) - rim));
      }
    }
  });
  it('逐项反馈读数、体积、密度、操作，改操作后清除原作答', () => {
    const check = (reading: number, volume: number, density: number) =>
      grade(full, { reading, volume, density });
    expect(feedback(check(39, 10, 7.8))).toContain('交点');
    expect(feedback(check(40, 40, 1.95))).toContain('当成了体积');
    expect(feedback(check(40, 10, 1.95))).toContain('质量除以');
    const ok = check(40, 10, 7.8);
    expect(feedback(ok)).toContain('操作规范');
    expect(bubbles(ok).answer).toBeUndefined();
    const gas = grade(bubbles(ok), { reading: 42, volume: 12, density: 6.5 });
    expect(feedback(gas)).toContain('仍需复核');
    expect(analysis(gas)).toContain('78 ÷ (42 − 30)');
    const misread = check(40.01, 10, 7.8);
    expect(cylinderDetails(misread)).toContain('学生读数 40.01 mL');
    expect(cylinderSummary([gas, ok, misread, start])).toContain(
      '数值正确 2 / 3 份 · 其中操作需复测 1 份',
    );
    expect(
      feedback(grade(eye(full, -1), { reading: 39, volume: 9, density: 8.67 })),
    ).toContain('计算正确');
    for (const n of [-1, Number.NaN, Infinity]) {
      expect(check(n, 10, 7.8)).toBe(full);
      expect(check(40, n, 7.8)).toBe(full);
      expect(check(40, 10, n)).toBe(full);
    }
  });
  it('俯视同一液面读大，按目标量取却少取，仰视相反', () => {
    for (let target = 20; target <= 45; target++) {
      const c = operate(liquid, { kind: 'target', value: target });
      for (const v of [-1, 0, 1] as const) {
        const fixed = eye(c, v);
        expect(read(fixed).visible).toBe(30 + v);
        const measured = operate(fixed, { kind: 'align' });
        expect(read(measured)).toMatchObject({
          visible: target,
          level: target - v,
          complete: !v,
        });
        expect(valid(measured)).toBe(true);
        const back = eye(measured, 0);
        expect(read(back).visible).toBe(target - v);
        expect(read(operate(back, { kind: 'align' })).complete).toBe(true);
      }
    }
    const less = operate(eye(liquid, 1), { kind: 'align' });
    const more = operate(eye(liquid, -1), { kind: 'align' });
    expect(bias(less)).toContain('少取 1 mL');
    expect(bias(more)).toContain('多取 1 mL');
    expect(feedback(grade(less, { reading: 30, volume: 30 }))).toContain(
      '平视',
    );
    expect(feedback(grade(less, { reading: 30, volume: 29 }))).toContain(
      '判断正确',
    );
    expect(cylinderDetails(eye(less, 0))).toContain('俯视量取 · 平视读数');
  });
  it('拒绝无效操作和损坏的暂存', () => {
    expect(lower(liquid)).toBe(liquid);
    expect(bubbles(liquid)).toBe(liquid);
    expect(first(liquid)).toBe(liquid);
    expect(operate(start, { kind: 'align' })).toBe(start);
    for (const n of [0, 49, 20.2, Number.NaN]) {
      expect(water(start, n)).toBe(start);
      expect(operate(liquid, { kind: 'target', value: n })).toBe(liquid);
    }
    expect(valid({ ...full, first: { value: 38, eye: 1 } })).toBe(false);
    expect(valid({ ...full, proof: { mass: 0, weights: 0, rider: 0 } })).toBe(
      false,
    );
    expect(valid({ ...liquid, lost: 1 })).toBe(false);
    expect(valid({ ...liquid, aligned: 1 })).toBe(false);
  });
  it('天平规范读数带入量筒，回看保留测量，下一组沿用起点但不沿用作答', async () => {
    const question = ref('物理原题');
    const desk = useWeigh('density', question);
    desk.choose(3);
    desk.transfer();
    expect(desk.scale.value?.task).toBe(3);
    desk.act({ kind: 'move', index: -1, to: 1 });
    for (const index of [0, 1, 4]) {
      desk.act({ kind: 'move', index, to: 2 });
    }
    desk.act({ kind: 'rider', ticks: 15 });
    desk.check({ mass: 78 });
    const weighed = desk.scale.value;
    if (!weighed) {
      throw new Error('称量状态丢失');
    }
    expect(response(weighed)).toContain('转入量筒');
    expect(scaleDetails(weighed)).not.toContain('7.8 g/cm³');
    desk.transfer();
    desk.editCylinder({ kind: 'first' });
    desk.remember();
    desk.editCylinder({ kind: 'lower', value: 2 });
    desk.checkCylinder({ reading: 40, volume: 10, density: 7.8 });
    const done = desk.scale.value;
    if (!done) {
      throw new Error('量筒状态丢失');
    }
    expect(done.cylinder?.proof).toEqual({ mass: 78, weights: 75, rider: 3 });
    expect(scaleDetails(done)).toContain('天平实操 75 g + 3 g = 78 g');
    desk.transfer();
    expect(desk.scale.value?.task).toBe(3);
    desk.transfer();
    expect(desk.scale.value?.cylinder).toEqual(done.cylinder);
    await nextTick();
    const restored = useWeigh('density', question);
    expect(restored.scale.value?.cylinder).toEqual(done.cylinder);
    restored.reset();
    expect(restored.scale.value?.cylinder?.first?.value).toBe(30);
    expect(restored.scale.value?.answer).toBeUndefined();
    expect(restored.scale.value?.cylinder?.answer).toBeUndefined();
    restored.remember();
    restored.reset();
    expect(restored.scale.value?.cylinder?.proof?.mass).toBe(78);
    expect(restored.scale.value?.cylinder?.first).toBeUndefined();
    restored.restore();
    await nextTick();
    expect(question.value).toBe('物理原题');
  });
  it('表格和离线报告保留各组的真实作答与错因，混用原题和天平时也不串列', () => {
    const gas = grade(bubbles(full), {
      reading: 42,
      volume: 42,
      density: 1.86,
    });
    const a = {
      scale: { ...balance(5), cylinder: gas },
      group: '甲组',
      question: '有气泡会怎样？',
      prediction: '水面升高',
      thought: '多排开水',
      note: '排气再读',
      inquiry: initialInquiry('density'),
    } as Trial;
    const rows = [
      a,
      { ...a, scale: { ...balance(5), cylinder: full } },
      { ...a, scale: balance(3) },
      { ...a, scale: undefined },
    ];
    expect(cylinderSummary([gas, full])).toContain(
      '操作达标 1 / 2 次 · 带气泡 1 次',
    );
    expect(entryColumns(a, [])).toEqual(cylinderColumns);
    expect(measurementColumns(rows)[0]).toBe('器材与条件');
    expect(entryData(a)[3]).toContain('密度偏小');
    const csv = experimentTable(rows, false);
    expect(
      new Set(csv.split('\r\n').map((r) => r.split('","').length)).size,
    ).toBe(1);
    for (const doc of [
      csv,
      lessonReport('量筒', cylinderColumns, [], rows, []),
    ]) {
      expect(doc).toContain('学生体积 42 mL');
      expect(doc).toContain('当成了体积');
      expect(doc).toContain('学生密度 1.86 g/cm³');
      expect(doc).toContain('排气再读');
    }
  });
});
