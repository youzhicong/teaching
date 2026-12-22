import type { Burette } from '../burette/model';
import type { Trial } from '../workshop/lesson-log';

import { effectScope, nextTick, ref } from 'vue';

import { describe, expect, it, vi } from 'vitest';

import { tipY, zoomScale } from '../burette/draw';
import {
  advice,
  assessment,
  available,
  canCheck,
  feedback,
  grade,
  limit,
  operate,
  prepare,
  read,
  valid,
} from '../burette/model';
import { buretteColumns, buretteSummary, estimate } from '../burette/record';
import { useBurette } from '../burette/use-burette';
import { seriesFor } from '../course/plot/data';
import { initialInquiry } from '../workshop/inquiry';
import {
  entryColumns,
  entryData,
  experimentTable,
} from '../workshop/lesson-log';
import { lessonReport } from '../workshop/lesson-report';

const dose = (s: Burette, amount: number) =>
  operate(s, { kind: 'dose', amount });
const check = (
  s: Burette,
  reading: number,
  volume: number,
  concentration = 0.1,
) => grade(s, { reading, volume, concentration });
const fresh = prepare();
const air = prepare(2);

describe('滴定管实操与学生核对', () => {
  it('初中按颜色和性质判断，高中增加尖端气泡与浓度反算', () => {
    expect(available('neutral')).toEqual([0, 1]);
    expect(available('titration')).toEqual([0, 1, 2]);
    expect(available('flask')).toEqual([]);
    const s = dose(prepare(0, true), 1999);
    const a = { reading: 21.19, volume: 19.99 };
    expect(grade(s, { ...a, property: 3 })).toBe(s);
    expect(assessment(grade(s, { ...a, property: 1 }))).toBe('酸碱性误判');
    expect(assessment(grade(s, { ...a, property: 0 }))).toBe('作答正确');
    expect(check(s, a.reading, a.volume)).toBe(s);
    expect(read(s)).toMatchObject({ status: '酸性', color: '无色' });
    expect(read(dose(s, 1))).toMatchObject({
      status: '中性',
      color: '无色',
      ph: 7,
    });
    expect(read(dose(s, 2))).toMatchObject({ status: '碱性', color: '粉红色' });
  });
  it('放大尺在两端也能读数，主尺自上向下增大', () => {
    for (let end = 0; end <= limit; end++) {
      const { middle, y } = zoomScale(end);
      expect(middle % 10).toBe(0);
      expect(middle - 20).toBeGreaterThanOrEqual(0);
      expect(middle + 20).toBeLessThanOrEqual(limit);
      expect(y(end)).toBeGreaterThanOrEqual(90);
      expect(y(end)).toBeLessThanOrEqual(346);
      expect(y(end + 1) - y(end)).toBeCloseTo(6.4);
      expect(tipY(end + 1)).toBeGreaterThan(tipY(end));
    }
  });
  it('所有酸样设置都按整数计算等量点，初读只平移末读，不影响酸碱性', () => {
    for (let ml = 10; ml <= 30; ml += 0.5) {
      for (const initial of [0, 0.57, 5]) {
        const s = operate(operate(fresh, { kind: 'acid', ml }), {
          kind: 'initial',
          ml: initial,
        });
        const near = operate(s, { kind: 'near' });
        expect(near.passed).toBe(ml * 100 - 50);
        expect(operate(near, { kind: 'near' })).toBe(near);
        const eq = dose(near, 50);
        expect(read(eq)).toMatchObject({
          end: s.initial + s.acid,
          actual: ml * 100,
          ph: 7,
          reliable: true,
          concentration: 0.1,
        });
        expect(read(dose(near, 49)).ph).toBeLessThan(5);
        expect(read(dose(eq, 1)).ph).toBeGreaterThan(9);
        expect(valid(eq, false)).toBe(true);
        expect(operate(eq, { kind: 'acid', ml: 15 })).toBe(eq);
      }
    }
  });
  it('尖端逐渐补满，体积守恒，排气后必须换样再测', () => {
    for (let i = 1; i <= 60; i++) {
      const t = read(dose(air, i));
      expect(t.actual + t.used).toBe(i);
      expect(t.actual).toBe(Math.max(0, i - 30));
    }
    expect(advice(dose(air, 5))).toContain('还有 0.25 mL');
    const short = dose(air, 2000);
    expect(read(short)).toMatchObject({
      end: 2120,
      actual: 1970,
      reliable: false,
      equal: false,
    });
    expect(read(short).ph).toBeCloseTo(3.12, 2);
    expect(estimate(short)).toContain('尚未等量');
    const eq = dose(short, 30);
    expect(read(eq)).toMatchObject({
      end: 2150,
      actual: 2000,
      equal: true,
      reliable: false,
    });
    expect(estimate(eq)).toContain('0.1015 mol/L · 偏高');
    expect(operate(eq, { kind: 'retry' })).toEqual(air);
    const clean = operate(eq, { kind: 'purge' });
    expect(clean).toMatchObject({ passed: 0, mixed: 0, air: 0, task: 2 });
    expect(read(dose(clean, 2000))).toMatchObject({ ph: 7, reliable: true });
    expect(estimate(dose(clean, 2000))).toContain('0.1000 mol/L · 与参考一致');
    expect(eq.air).toBe(30);
  });
  it('局部显色时不作整瓶判断，摇匀后可能褪色或维持显色', () => {
    const spot = dose(prepare(1), 5);
    expect(read(spot)).toMatchObject({
      ph: undefined,
      pending: 5,
      color: '局部粉红',
    });
    expect(advice(spot)).toContain('振荡混匀');
    expect(canCheck(spot)).toBe(false);
    expect(check(spot, 20.75, 19.55)).toBe(spot);
    const acid = operate(spot, { kind: 'shake' });
    expect(read(acid)).toMatchObject({
      color: '无色',
      status: '酸性',
      pending: 0,
    });
    const neutral = dose(acid, 45);
    expect(read(neutral).equal).toBe(false);
    expect(read(operate(neutral, { kind: 'shake' })).equal).toBe(true);
    const excess = operate(dose(neutral, 1), { kind: 'auto' });
    expect(read(excess)).toMatchObject({
      color: '粉红色',
      status: '碱性',
      pending: 0,
    });
    expect(excess.auto).toBe(true);
    expect(read(excess).ph).toBeCloseTo(9.4, 2);
  });
  it('分辨终读、读数差、实际入瓶量和假设浓度，按四位小数检查半数点', () => {
    const eq = dose(air, 2030);
    expect(assessment(check(eq, 21.51, 20.3))).toBe('终读有误');
    expect(assessment(check(eq, 21.5, 21.5))).toBe('漏减初读');
    expect(assessment(check(eq, 21.5, 20))).toBe('混淆入瓶量');
    expect(assessment(check(eq, 21.5, 19))).toBe('读数差有误');
    expect(assessment(check(eq, 21.5, 20.3))).toBe('浓度有误');
    const right = check(eq, 21.5, 20.3, 0.1015);
    expect(feedback(right)).toContain('再判断');
    expect(dose(right, 1).answer).toBeUndefined();
    const over = dose(fresh, 2005);
    expect(assessment(check(over, 21.25, 20.05, 0.1002))).toBe('浓度有误');
    expect(assessment(check(over, 21.25, 20.05, 0.1003))).toBe('作答正确');
    expect(assessment(check(over, 21.25, 20.05, 0.10025))).toBe('作答正确');
  });
  it('拒绝超量程、非整数格、错学段、非法数和不一致的缓存', () => {
    const end = dose(fresh, limit - fresh.initial);
    expect(dose(end, 1)).toBe(end);
    for (const n of [0.1, -1, 5001, NaN, Infinity]) {
      expect(dose(fresh, n)).toBe(fresh);
      expect(operate(fresh, { kind: 'acid', ml: n })).toBe(fresh);
    }
    expect(operate(fresh, { kind: 'initial', ml: 0.001 })).toBe(fresh);
    expect(check(end, NaN, 2)).toBe(end);
    expect(check(end, 50, 2, -1)).toBe(end);
    expect(valid({ ...air, basic: true }, true)).toBe(false);
    expect(valid({ ...end, mixed: 2 }, false)).toBe(false);
    expect(valid({ ...fresh, air: 30 }, false)).toBe(false);
    expect(valid({ ...fresh, passed: 5000 }, false)).toBe(false);
    expect(
      valid(
        { ...fresh, answer: { reading: 0, volume: 0, concentration: 0 } },
        false,
      ),
    ).toBe(false);
  });
  it('关旋塞、换组、刷新、到量程自动停滴，起点不会夹带作答', async () => {
    const scope = effectScope();
    vi.useFakeTimers();
    try {
      const question = ref('原题');
      const desk = scope.run(() => useBurette('titration', question));
      if (!desk) {
        throw new Error('未加载滴定台');
      }
      desk.choose(2);
      desk.act({ kind: 'near' });
      desk.check({ reading: 20.7, volume: 19.5, concentration: 0.0975 });
      desk.remember();
      desk.open();
      desk.open();
      vi.advanceTimersByTime(145);
      desk.pause();
      vi.advanceTimersByTime(500);
      expect(desk.state.value?.passed).toBe(2000);
      desk.open();
      vi.advanceTimersByTime(20_000);
      expect(desk.running.value).toBe(false);
      expect(desk.state.value?.passed).toBe(4880);
      desk.open();
      expect(desk.running.value).toBe(false);
      await nextTick();
      const copy = scope.run(() => useBurette('titration', question));
      expect(copy?.state.value?.passed).toBe(4880);
      copy?.reset();
      expect(copy?.state.value).toMatchObject({ passed: 1950, air: 30 });
      expect(copy?.state.value?.answer).toBeUndefined();
      copy?.restore();
      await nextTick();
      expect(question.value).toBe('原题');
      expect(sessionStorage.getItem('ganxue-burette-titration')).toBeNull();
    } finally {
      scope.stop();
      vi.useRealTimers();
    }
  });
  it('不同任务共用记录时，报告分开统计操作与作答，原实验曲线不混入实操', () => {
    const a = {
      group: '甲组',
      question: '有气泡会怎样？',
      prediction: '消耗更多',
      thought: '补满管尖',
      note: '保持酸样不变复测',
      inquiry: initialInquiry('titration'),
      burette: check(dose(air, 2030), 21.5, 20),
    } as Trial;
    const clean = check(dose(fresh, 2000), 21.2, 20);
    const rows = [
      a,
      { ...a, burette: clean },
      { ...a, burette: dose(prepare(1), 5) },
      { ...a, burette: undefined },
    ];
    expect(entryColumns(a, [])).toEqual(buretteColumns);
    expect(entryData(a)[2]).toBe('20.30 mL / 20.00 mL');
    expect(buretteSummary(rows)).toContain(
      '排气且等量 1 / 3 次 · 管尖补液 1 次 · 未混匀 1 次 · 作答正确 1 / 2 份',
    );
    expect(seriesFor(rows)[0]?.points).toHaveLength(1);
    const csv = experimentTable(rows, false);
    expect(
      new Set(csv.split('\r\n').map((r) => r.split('","').length)).size,
    ).toBe(1);
    const html = lessonReport('中和滴定', buretteColumns, [], rows, []);
    for (const doc of [csv, html]) {
      expect(doc).toContain('学生终读 21.50 mL · 学生读数差 20.00 mL');
      expect(doc).toContain('填写浓度 0.1000 mol/L');
      expect(doc).toContain('混淆入瓶量');
      expect(doc).toContain('0.1015 mol/L · 偏高');
      expect(doc).toContain('保持酸样不变复测');
    }
  });
});
