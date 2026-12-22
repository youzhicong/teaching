import type { Answer, Corrosion } from '../corrosion/model';
import type { Trial } from '../workshop/lesson-log';

import { effectScope, nextTick, ref } from 'vue';

import { describe, expect, it } from 'vitest';

import { cursor, mark } from '../corrosion/draw';
import {
  analysis,
  conclusion,
  delta,
  estimate,
  exposure,
  faults,
  firstTask,
  grade,
  mass,
  operate,
  prepare,
  rusty,
  tasks,
  transfer,
  used,
  valid,
  verdict,
  volume,
  volumes,
} from '../corrosion/model';
import {
  corrosionColumns,
  corrosionSummary,
  dailyRows,
  dailyView,
} from '../corrosion/record';
import { useCorrosion } from '../corrosion/use-corrosion';
import { seriesFor } from '../course/plot/data';
import { initialInquiry } from '../workshop/inquiry';
import {
  entryColumns,
  entryData,
  experimentTable,
} from '../workshop/lesson-log';
import { lessonReport } from '../workshop/lesson-report';

const rack = prepare(0);
const gas = prepare(1);
const scale = prepare(2);
function wait(s: Corrosion, n = 1) {
  let current = s;
  for (let i = 0; i < n; i++) {
    current = operate(current, { kind: 'step' });
  }
  return current;
}
function judge(s: Corrosion, a: Answer) {
  return verdict(grade(s, a));
}
const water = (s: Corrosion) => operate(s, { kind: 'water' });
const oxygen = (s: Corrosion) => operate(s, { kind: 'oxygen' });
const temp = (s: Corrosion, value: number) =>
  operate(s, { kind: 'temp', value });
const before = (s: Corrosion, value: number) =>
  operate(s, { kind: 'before', value });
const after = (s: Corrosion, value: number) =>
  operate(s, { kind: 'after', value });

describe('铁钉锈蚀和封闭装置', () => {
  it('三课共用实验台，按原主题选择任务', () => {
    expect(
      ['rust', 'oxygen', 'conservation', 'gas', 'acid'].map(firstTask),
    ).toEqual([0, 1, 2, undefined, undefined]);
    expect([rack, gas, scale].every(valid)).toBe(true);
  });
  it('四种环境中，只有水和氧气同时存在才累积锈迹', () => {
    const runs = [rack, water(rack), oxygen(rack), water(oxygen(rack))];
    expect(runs.map((s) => exposure(wait(s, 7), 1))).toEqual([0, 7, 0, 0]);
    const s = wait(rack, 2);
    expect(rusty(s)).toEqual(['甲']);
    expect([0, 1, 2].map((i) => conclusion(s, i))).toEqual([0, 1, 2]);
    expect(judge(s, { pair: 0, value: 1, choice: 0 })).toBe('核对正确');
    expect(judge(s, { pair: 1, value: 1, choice: 1 })).toBe('核对正确');
    expect(judge(s, { pair: 2, value: 1, choice: 1 })).toContain('全程');
    expect(conclusion(wait(oxygen(rack)), 0)).toBe(2);
  });
  it('逐日对照按当天实际条件重绘，两组观察范围之外不可回看，不泄露最终作答', () => {
    const s = grade(wait(water(wait(water(wait(rack))))), {
      pair: 0,
      value: 2,
      choice: 2,
    });
    const view = dailyView(s, 2);
    expect(view?.state.rack).toEqual([3, 3, 2]);
    expect(view?.data).toEqual(['有水有氧', '有水有氧', '有水无氧', '甲、乙']);
    expect(view?.state.answer).toBeUndefined();
    expect(view?.state.past).toHaveLength(2);
    expect(dailyView(s, 1)?.data.at(-1)).toBe('甲');
    expect(s.answer?.value).toBe(2);
    expect(dailyView(s, 4)).toBeUndefined();
    expect(dailyView(s, 0)).toBeUndefined();
    expect(dailyView(wait(gas, 7), 3)?.data).toEqual([
      '充足湿铁丝绒 · 20 ℃',
      '85.00',
      '85.00',
      '15.00%',
    ]);
    expect(dailyView(wait(scale, 7), 1)?.data).toEqual([
      '100.120',
      '2.008',
      '0.112',
      '6.00',
    ]);
  });
  it('进水一天再干燥，旧锈保留，退回和重新取样有不同效果', () => {
    const s = wait(rack);
    const changed = wait(water(s));
    const dry = wait(water(changed));
    expect(dry.rack).toEqual(rack.rack);
    expect(exposure(dry, 1)).toBe(1);
    expect(rusty(dry)).toEqual(['甲', '乙']);
    expect(conclusion(dry, 0)).toBe(2);
    expect(conclusion(dry, 1)).toBe(1);
    expect(judge(dry, { pair: 0, value: 1, choice: 2 })).toContain('旧锈');
    expect(judge(dry, { pair: 0, value: 2, choice: 2 })).toBe('核对正确');
    expect(dailyRows(dry)[2]).toEqual([
      '第 2 天',
      '有水有氧',
      '有水有氧',
      '有水无氧',
      '甲、乙',
    ]);
    const back = operate(dry, { kind: 'back' });
    expect(operate(back, { kind: 'back' }).rack).toEqual(changed.rack);
    expect(operate(dry, { kind: 'fresh' })).toEqual(rack);
    expect(s.past).toEqual([[3, 1, 2]]);
    expect(operate(rack, { kind: 'back' })).toBe(rack);
  });
  it('逐日记录只按经历过的环境判断，第三管的变化不干扰甲乙', () => {
    const s = wait(rack, 3);
    const dry = water(s);
    expect(dry.rack[1]).toBe(3);
    expect(conclusion(dry, 0)).toBe(0);
    const switched = wait(oxygen(operate(s, { kind: 'selected', value: 2 })));
    expect(conclusion(switched, 0)).toBe(0);
    expect(conclusion(switched, 1)).toBe(2);
    expect(conclusion(switched, 2)).toBe(2);
  });
  it('七天内耗氧单调，读数始终在刻度内，充分反应并同温后得到 21%', () => {
    for (const initial of volumes) {
      for (const sample of [0, 1, 2]) {
        let s = operate(operate(gas, { kind: 'initial', value: initial }), {
          kind: 'sample',
          value: sample,
        });
        for (let i = 0; i <= 7; i++) {
          expect(s.day).toBe(i);
          expect(used(s)).toBeGreaterThanOrEqual(used(s, Math.max(0, i - 1)));
          for (const c of [10, 20, 40]) {
            const v = volume(temp(s, c));
            expect(cursor(mark(v))).toBe(Math.round(v));
          }
          s = wait(s);
        }
        expect(wait(s)).toBe(s);
        expect(used(s)).toBe([initial * 0.21, 9, 0][sample]);
        if (!sample) {
          expect(estimate(s)).toBeCloseTo(21, 8);
          expect(faults(s)).toEqual([]);
        }
      }
    }
  });
  it('早读、铁不足、干样、非同温分别给出纠正，也可叠加', () => {
    const day3 = wait(gas, 3);
    expect(volume(day3)).toBeCloseTo(85);
    expect(faults(day3).join()).toContain('耗氧未结束');
    expect(faults(wait(gas, 6)).join()).toContain('再观察一天');
    const few = wait(operate(day3, { kind: 'sample', value: 1 }), 7);
    expect(volume(few)).toBeCloseTo(91);
    expect(faults(few).join()).toContain('铁丝绒不足');
    const dry = wait(operate(few, { kind: 'sample', value: 2 }), 7);
    expect(used(dry)).toBe(0);
    expect(faults(temp(dry, 40))).toHaveLength(2);
    expect(estimate(temp(dry, 40))).toBeLessThan(0);
    expect(estimate(temp(dry, 10))).toBeGreaterThan(0);
    const hot = temp(wait(gas, 7), 40);
    expect(volume(hot)).toBeCloseTo((79 * 313.15) / 293.15, 7);
    expect(estimate(hot)).toBeCloseTo(15.61, 2);
    expect(faults(temp(hot, 20))).toEqual([]);
    expect(operate(hot, { kind: 'initial', value: 120 })).toMatchObject({
      day: 0,
      cursor: 120,
      initial: 120,
    });
  });
  it('读数、按实读数计算及是否能用分开核对，错误操作也能答对', () => {
    const s = wait(gas, 3);
    expect(judge(s, { value: 84, percent: 16, choice: 1 })).toContain('活塞');
    expect(judge(s, { value: 85, percent: 85, choice: 1 })).toContain('初体积');
    expect(judge(s, { value: 85, percent: 15, choice: 0 })).toContain('湿度');
    expect(judge(s, { value: 85, percent: 15, choice: 1 })).toBe('核对正确');
    const small = wait(operate(gas, { kind: 'initial', value: 80 }), 7);
    expect(judge(small, { value: 63, percent: 21.25, choice: 0 })).toBe(
      '核对正确',
    );
    const good = grade(s, { value: 85, percent: 15, choice: 1 });
    expect(operate(good, { kind: 'cursor', value: 83 }).answer).toEqual(
      good.answer,
    );
    expect(temp(good, 21).answer).toBeUndefined();
    expect(wait(good).answer).toBeUndefined();
  });
  it('同一份氧质量从气体转入反应包，整套各时刻守恒到毫克', () => {
    const s = wait(scale, 7);
    expect(mass(s, 0, 0)).toBe(100120);
    expect(transfer(s)).toBe(28);
    for (let i = 0; i <= 70; i++) {
      const day = i / 10;
      expect(mass(s, 1, day) + mass(s, 2, day) + 98000).toBe(mass(s, 0, day));
    }
    expect(delta(s)).toBe(0);
    expect(judge(s, { value: 0, choice: 0 })).toBe('核对正确');
    expect(delta(before(after(s, 1), 1))).toBe(28);
    const left = before(after(s, 2), 2);
    expect(delta(left)).toBe(-28);
    expect(judge(left, { value: 28, choice: 1 })).toContain('正负');
    expect(judge(left, { value: -28, choice: 1 })).toBe('核对正确');
    const mismatch = after(s, 1);
    expect(delta(mismatch)).toBe(-98092);
    expect(judge(mismatch, { value: -98092, choice: 2 })).toBe('核对正确');
    expect(analysis(mismatch)).toContain('前后同称整套');
  });
  it('拒绝损坏的存档和超出任务范围的操作', () => {
    expect(operate(rack, { kind: 'selected', value: -1 })).toBe(rack);
    expect(operate(scale, { kind: 'sample', value: 1 })).toBe(scale);
    expect(temp(gas, 41)).toBe(gas);
    expect(oxygen(gas)).toBe(gas);
    expect(valid({ ...gas, past: [rack.rack] })).toBe(false);
    expect(valid({ ...rack, day: 1 })).toBe(false);
    expect(
      valid({ ...gas, answer: { value: 79, percent: 21, choice: 0 } }),
    ).toBe(false);
    expect(valid({ ...scale, initial: 80 })).toBe(false);
    expect(valid({ ...gas, cursor: NaN })).toBe(false);
    expect(valid({ ...rack, rack: [3, 1, 4] })).toBe(false);
    const first = wait(gas);
    expect(grade(first, { value: 94, percent: Infinity, choice: 1 })).toBe(
      first,
    );
  });
  it('共同起点保留既往经历，换组清除答案，刷新恢复进度，退出恢复问题', async () => {
    const scope = effectScope();
    try {
      const question = ref('本班的问题');
      const desk = scope.run(() => useCorrosion('rust', question));
      if (!desk) {
        throw new Error('未载入锈蚀实操');
      }
      desk.choose(0);
      desk.act({ kind: 'step' });
      desk.check({ value: 1, pair: 0, choice: 0 });
      desk.remember();
      desk.act({ kind: 'water' });
      desk.act({ kind: 'step' });
      await nextTick();
      const copy = scope.run(() => useCorrosion('rust', question));
      expect(copy?.state.value?.day).toBe(2);
      copy?.reset();
      expect(copy?.state.value).toEqual(wait(rack));
      expect(copy?.state.value?.answer).toBeUndefined();
      copy?.choose(2);
      expect(copy?.start.value).toBeUndefined();
      copy?.restore();
      await nextTick();
      expect(question.value).toBe('本班的问题');
    } finally {
      scope.stop();
    }
  });
  it('混合记录对齐导出，保留测氧复测意见和称量范围，原课图表排除扩展任务', () => {
    const a = {
      group: '一组',
      question: tasks[1][1],
      prediction: '能用吗',
      thought: '没等到稳定',
      note: '再读一次',
      inquiry: initialInquiry('oxygen'),
      corrosion: grade(wait(gas, 3), { value: 85, percent: 15, choice: 1 }),
    } as Trial;
    const rows = [
      a,
      { ...a, corrosion: before(after(wait(scale, 7), 1), 1) },
      { ...a, corrosion: undefined },
    ];
    expect(entryColumns(a, [])).toEqual(corrosionColumns);
    expect(entryData(a)[2]).toContain('85 mL · 15% · 需复测');
    expect(corrosionSummary(rows)).toContain(
      '核对正确 1 / 1 份 · 测氧需复测 1 次',
    );
    expect(seriesFor(rows)[0]?.points).toHaveLength(1);
    const csv = experimentTable(rows, false);
    const html = lessonReport('锈蚀', corrosionColumns, [], rows, []);
    expect(
      new Set(csv.split('\r\n').map((r) => r.split('","').length)).size,
    ).toBe(1);
    for (const doc of [csv, html]) {
      expect(doc).toContain('耗氧未结束');
      expect(doc).toContain('没等到稳定');
      expect(doc).toContain('反应包 → 反应包');
      expect(doc).toContain('2.028');
    }
  });
});
