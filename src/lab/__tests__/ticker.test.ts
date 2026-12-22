import type { Mark, Tape } from '../ticker/model';
import type { Trial } from '../workshop/lesson-log';

import { effectScope, nextTick, ref } from 'vue';

import { describe, expect, it } from 'vitest';

import { topics } from '../course/catalog';
import { seriesFor } from '../course/plot/data';
import { paperX, pins, scale, snap, target, trackX } from '../ticker/draw';
import {
  acceleration,
  analysis,
  choices,
  cm,
  end,
  firstTask,
  gapAt,
  grade,
  mass,
  measure,
  net,
  operate,
  prepare,
  ready,
  seconds,
  speed,
  stop,
  tasks,
  valid,
  verdict,
} from '../ticker/model';
import {
  contrast,
  pointRows,
  tapeColumns,
  tapeSummary,
  tickView,
} from '../ticker/record';
import { useTicker } from '../ticker/use-ticker';
import { initialInquiry } from '../workshop/inquiry';
import {
  entryColumns,
  entryData,
  experimentTable,
} from '../workshop/lesson-log';
import { lessonReport } from '../workshop/lesson-report';

const average = prepare(0);
const instant = prepare(1);
const tape = prepare(2);
const force = prepare(3);
const seek = (s: Tape, value = end) => operate(s, { kind: 'seek', value });
const mark = (s: Tape, kind: Mark, value: number) =>
  operate(s, { kind, value });
const delay = (s: Tape, value: number) => operate(s, { kind: 'delay', value });
const miss = (s: Tape) => operate(s, { kind: 'gap' });
const load = (s: Tape, value: number) => operate(s, { kind: 'load', value });
const pull = (s: Tape, value: number) => operate(s, { kind: 'pull', value });
const resistance = (s: Tape) => operate(s, { kind: 'drag', value: 1 });
const symmetric = (s: Tape) => operate(s, { kind: 'standard' });
const manual = (s: Tape) => operate(s, { kind: 'manual' });
const halt = (s: Tape) => operate(s, { kind: 'stopwatch' });
function check(s: Tape, first: number, second: number, result: number) {
  return verdict(grade(s, { first, second, result }));
}

describe('小车纸带与计时', () => {
  it('四节物理课按课题进入，其余不启用。首拍发生在零时刻', () => {
    expect(
      ['speed', 'velocity', 'acceleration', 'newton', 'ruler', 'pendulum'].map(
        firstTask,
      ),
    ).toEqual([0, 1, 2, 3, undefined, undefined]);
    expect([average, instant, tape, force].every(valid)).toBe(true);
    expect(seconds(1)).toBe(0.02);
    expect(seconds(end)).toBe(0.6);
    expect(pointRows(tape)).toHaveLength(1);
    expect(pointRows(seek(tape))).toHaveLength(31);
    expect(operate(seek(tape), { kind: 'step' }).tick).toBe(end);
  });
  it('所有拉力、配重与阻力组合都在轨道内单向行驶，连续位置满足运动方程', () => {
    for (const p of [0, 1, 2, 3, 4]) {
      for (const l of [0, 1, 2, 3]) {
        for (const drag of [0, 1]) {
          const s = { ...tape, pull: p, load: l, drag };
          const a = (p - drag) / (1 + l);
          expect(acceleration(s)).toBeCloseTo(a, 11);
          for (let n = 0; n <= end; n += 0.5) {
            const t = n / 50;
            expect(cm(s, n)).toBeCloseTo(100 * (t + (a * t * t) / 2), 9);
            expect(speed(s, n)).toBeGreaterThan(0);
            if (n) {
              expect(cm(s, n)).toBeGreaterThan(cm(s, n - 0.5));
            }
          }
          expect(cm(s, end)).toBeLessThan(140);
        }
      }
    }
  });
  it('AB 五拍，起点和终点合计六个印点，默认纸带相邻两段长 11 和 13 cm', () => {
    const s = seek(tape);
    const m = measure(s);
    expect(m.ab.ticks).toBe(5);
    expect(m.ab.length).toBeCloseTo(11);
    expect(m.bc.length).toBeCloseTo(13);
    expect(m.ab.v).toBeCloseTo(1.1);
    expect(m.bc.v).toBeCloseTo(1.3);
    expect(m.dt).toBeCloseTo(0.1);
    expect(m.a).toBeCloseTo(2);
    expect(check(s, 6, 6, 1.67)).toContain('点数');
    expect(check(s, 5, 5, 1)).toContain('中间时刻');
    expect(check(s, 5, 5, 2)).toBe('核对正确');
  });
  it('漏印使相邻可见点间距变大，打点时钟、速度与路程不变，不能把标记放在缺点处', () => {
    const s = seek(miss(tape));
    expect(gapAt(s)).toBe(3);
    expect(pointRows(s)[3]).toContain('漏印');
    expect(pointRows(s).filter((r) => r.includes('有点'))).toHaveLength(30);
    expect(choices(s, 'B')).not.toContain(3);
    expect(mark(s, 'B', 3)).toBe(s);
    expect(measure(s)).toEqual(measure(tape));
    expect(check(s, 4, 5, 3)).toContain('未印出');
    expect(check(s, 5, 5, 2)).toBe('核对正确');
    expect(analysis(s)).toContain('漏点');
    expect(miss(mark(tape, 'B', 3)).B).toBe(5);
  });
  it('不等时取点用两段中点间的时间差，正负加速度和匀速都适用', () => {
    for (const s of [
      average,
      tape,
      resistance(pull(force, 0)),
      load(force, 2),
    ]) {
      for (const [A, B, C] of [
        [0, 1, 2],
        [1, 4, 10],
        [4, 5, 16],
        [20, 29, 30],
      ] as const) {
        const x = { ...s, task: 2, A, B, C };
        const { ab, bc, a, dt } = measure(x);
        expect(dt).toBeCloseTo((C - A) / 100, 12);
        expect(a).toBeCloseTo(acceleration(x), 8);
        expect(ab.v).toBeCloseTo(speed(x, (A + B) / 2), 10);
        expect(bc.v).toBeCloseTo(speed(x, (B + C) / 2), 10);
      }
    }
  });
  it('瞬时速度对准 B 的时刻，等时取点保留 B 并避开漏印', () => {
    const s = seek(mark(instant, 'B', 7));
    expect(check(s, 7, 3, 1.2)).toContain('B 不是');
    const equal = symmetric(s);
    expect(equal).toMatchObject({ A: 2, B: 7, C: 12 });
    expect(measure(equal).ac.v).toBeCloseTo(1.28);
    expect(check(equal, 5, 5, 1.28)).toBe('核对正确');
    for (let i = 1; i < end; i++) {
      if (i === 3) {
        continue;
      }
      const restored = symmetric({ ...miss(instant), A: 0, B: i, C: end });
      expect(restored.B).toBe(i);
      expect(restored.B - restored.A).toBe(restored.C - restored.B);
      expect([restored.A, restored.C]).not.toContain(3);
      expect(valid(restored)).toBe(true);
    }
  });
  it('四种停表时机都以车头过 A 为起点，误差方向和秒表读数一致', () => {
    const s = seek(average);
    expect(measure(s).ab.length).toBeCloseTo(20);
    expect(check(s, 20, 1, 1)).toBe('核对正确');
    expect(check(delay(s, -2), 20, 1.25, 2)).toBe('核对正确');
    expect(check(delay(s, 2), 20, 0.83, 0)).toBe('核对正确');
    expect(check(delay(s, 5), 20, 1, 0)).toContain('秒表');
    expect(check(delay(s, 5), 20, 0.67, 0)).toBe('核对正确');
    expect(check(delay(s, 5), 20, 0.67, 2)).toContain('比较实际过线和停表时刻');
    expect(delay(mark(s, 'B', 30), 5).delay).toBe(0);
    expect(mark(s, 'B', 30).B).toBe(30);
  });
  it('手动停表锁定实际用时，提前停表仍须等车头过 B，回拖到更早时刻才能重计', () => {
    const s = manual(average);
    expect(ready(seek(s))).toBe(false);
    const initial = seek(s, s.A);
    expect(halt(initial)).toBe(initial);
    const early = halt(seek(s, 13));
    expect(ready(early)).toBe(false);
    expect(ready(seek(early, 15))).toBe(true);
    const late = halt(seek(s, 21));
    expect(stop(late)).toBe(21);
    expect(ready(late)).toBe(true);
    expect(measure(seek(late)).elapsed).toBeCloseTo(0.32);
    expect(pointRows(late)[21]).toContain('停表');
    expect(halt(late)).toBe(late);
    expect(seek(late, 19).delay).toBeNull();
    expect(mark(late, 'B', 16).delay).toBeNull();
    expect(load(late, 1)).toMatchObject({ tick: 0, delay: null });
    expect(delay(late, 0)).toMatchObject({ manual: false, delay: 0 });
  });
  it('动力学把空车、配重及阻力都计入，允许负加速度', () => {
    const s = seek(load(resistance(force), 2));
    expect(net(s)).toBe(3);
    expect(mass(s)).toBe(3);
    expect(acceleration(s)).toBe(topics.newton?.read(3, 3));
    expect(check(s, 4, 3, 1.33)).toContain('减去阻力');
    expect(check(s, 3, 1, 3)).toContain('漏掉空车');
    expect(check(s, 3, 3, 1)).toBe('核对正确');
    expect(check(seek(pull(s, 0)), -1, 3, -0.33)).toBe('核对正确');
  });
  it('回放时刻和纸带取点互不干扰，放大和整条纸带都能吸附到对应的点', () => {
    for (const s of [
      tape,
      miss(tape),
      resistance(average),
      { ...force, A: 28, B: 29, C: 30 },
    ]) {
      for (const zoom of [true, false]) {
        const lens = scale(s, zoom);
        for (const pin of pins(s, lens)) {
          expect(target(s, lens, pin.handle, 242)).toBe(pin.m);
          expect(snap(s, lens, pin.m, pin.x)).toBe(s[pin.m]);
          for (const i of choices(s, pin.m)) {
            expect(snap(s, lens, pin.m, paperX(s, i, lens))).toBe(i);
          }
        }
        for (let i = 0; i <= end; i++) {
          expect(snap(s, lens, 'seek', trackX(s, i))).toBe(i);
        }
        expect(target(s, lens, 800, 25)).toBeUndefined();
      }
    }
  });
  it('不接受不完整的纸带、无效存档和越界数据，改变取点清除答题但保留已打纸带', () => {
    const answer = { first: 5, second: 5, result: 2 };
    expect(grade(tape, answer)).toBe(tape);
    const s = grade(seek(tape), answer);
    expect(valid(s)).toBe(true);
    expect(valid({ ...s, answer: { ...answer, result: NaN } })).toBe(false);
    expect(valid({ ...s, tick: 2 })).toBe(false);
    expect(valid({ ...s, gap: true, B: 3 })).toBe(false);
    expect(valid({ ...s, load: 4 })).toBe(false);
    expect(valid({ ...s, manual: true })).toBe(false);
    expect(valid({ ...s, B: 0 })).toBe(false);
    expect(valid({ ...s, delay: null })).toBe(false);
    expect(grade(s, { first: 2.5, second: 5, result: 2 })).toBe(s);
    expect(seek(s, 31)).toBe(s);
    expect(mark(s, 'C', 8)).toMatchObject({ answer: undefined, tick: end });
    expect(seek(s, 14).answer).toEqual(answer);
    expect(seek(s, 8).answer).toBeUndefined();
  });
  it('双组回看以相同的时间比较，辨别同合力不同拉力和同时改变两项条件', () => {
    const a = grade(seek(tape), { first: 5, second: 5, result: 2 });
    const b = seek(pull(tape, 3), 16);
    expect(contrast(a, b, 5)).toContain('车头相距 0.50 cm');
    expect(contrast(a, load(a, 1), 5)).toContain('合力相同');
    expect(contrast(a, load(b, 1), 5)).toContain('只改一项');
    expect(contrast(a, resistance(b), 5)).toContain('并排');
    expect(contrast(a, miss(a), 5)).toContain('漏印');
    expect(tickView(a, 5)?.state.answer).toBeUndefined();
    expect(tickView(a, 5)?.data).toEqual([
      '2 N',
      '1 kg',
      '11.00 cm',
      '1.200 m/s',
    ]);
    expect(tickView(b, 5)?.data[2]).toBe('11.50 cm');
    expect(tickView(b, 17)).toBeUndefined();
    expect(a.answer?.result).toBe(2);
  });
  it('刷新保留作答，下一组沿用同一纸带，切题重置起点，退出还原课堂问题', async () => {
    const scope = effectScope();
    try {
      const question = ref('改变哪个因素？');
      const desk = scope.run(() => useTicker('acceleration', question));
      if (!desk) {
        throw new Error('未载入纸带台');
      }
      desk.choose(2);
      desk.act({ kind: 'gap' });
      desk.act({ kind: 'seek', value: 16 });
      desk.remember();
      desk.check({ first: 5, second: 5, result: 2 });
      await nextTick();
      const copy = scope.run(() => useTicker('acceleration', question));
      expect(copy?.state.value?.answer?.result).toBe(2);
      copy?.reset();
      expect(copy?.state.value).toMatchObject({
        tick: 16,
        gap: true,
        answer: undefined,
      });
      copy?.choose(3);
      expect(copy?.start.value).toBeUndefined();
      copy?.restore();
      await nextTick();
      expect(question.value).toBe('改变哪个因素？');
    } finally {
      scope.stop();
    }
  });
  it('混合记录对齐导出，报告保留每个打点和漏印，原课图表排除扩展任务', () => {
    const a = {
      group: '乙组',
      question: tasks[2][1],
      prediction: '间隔有几个',
      thought: '空隙大了一倍',
      note: '再数一遍',
      inquiry: initialInquiry('acceleration'),
      tape: grade(seek(miss(tape)), { first: 4, second: 5, result: 2 }),
    } as Trial;
    const rows = [
      a,
      { ...a, tape: grade(seek(tape), { first: 5, second: 5, result: 2 }) },
      { ...a, tape: undefined },
    ];
    expect(entryColumns(a, [])).toEqual(tapeColumns);
    expect(entryData(a)[2]).toContain('4 / 5 拍');
    expect(tapeSummary(rows)).toContain('核对正确 1 / 2 份');
    expect(seriesFor(rows)[0]?.points).toHaveLength(1);
    const csv = experimentTable(rows, false);
    const html = lessonReport('纸带', tapeColumns, [], rows, []);
    expect(
      new Set(csv.split('\r\n').map((r) => r.split('","').length)).size,
    ).toBe(1);
    for (const doc of [csv, html]) {
      expect(doc).toContain('漏印');
      expect(doc).toContain('0.06');
      expect(doc).toContain('11.000');
      expect(doc).toContain('再数一遍');
    }
  });
});
