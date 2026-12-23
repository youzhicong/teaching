import type { Impact } from '../impact/model';
import type { Trial } from '../workshop/lesson-log';

import { effectScope, nextTick, ref } from 'vue';

import { describe, expect, it } from 'vitest';

import { topics } from '../course/catalog';
import { seriesFor } from '../course/plot/data';
import { range, snap, target } from '../impact/draw';
import {
  analysis,
  coefficients,
  end,
  expected,
  firstTask,
  frame,
  grade,
  halfBody,
  impact,
  impulse,
  launches,
  masses,
  operate,
  peak,
  prepare,
  ready,
  release,
  returns,
  seconds,
  slopes,
  stage,
  tasks,
  touch,
  valid,
  verdict,
} from '../impact/model';
import {
  impactColumns,
  impactContrast,
  impactSummary,
  impactView,
  pointRows,
} from '../impact/record';
import { useImpact } from '../impact/use-impact';
import { initialInquiry } from '../workshop/inquiry';
import {
  entryColumns,
  entryData,
  experimentTable,
} from '../workshop/lesson-log';
import { lessonReport } from '../workshop/lesson-report';

const forces = prepare(0);
const ratio = prepare(1);
const sticky = prepare(2);
const rebound = prepare(3);
const at = (s: Impact, value: number) => operate(s, { kind: 'tick', value });
const check = (s: Impact, first: number, second: number, third: number) =>
  verdict(grade(s, { miss: false, first, second, third }));
const tilted = { ...sticky, tilt: 0.5 };
const reverse = { ...rebound, a: 0.5, b: 4, v: -1 };
const tare = (s: Impact) => operate(s, { kind: 'tare' });
const flip = (s: Impact) => operate(s, { kind: 'flip' });
const calibrated = tare(at(forces, peak));
describe('双车碰撞实操', () => {
  it('按课题设定条件，保留原课的等质量正碰、粘连及加速度公式', () => {
    expect(
      [
        'actionpair',
        'thirdlaw',
        'momentum',
        'collision',
        'pendulum',
        'energy',
      ].map(firstTask),
    ).toEqual([0, 1, 2, 3, undefined, undefined]);
    for (const [pad, e] of coefficients.entries()) {
      for (const u of launches.slice(1)) {
        const s = { ...rebound, pad, u };
        expect(frame(s, release).vb).toBeCloseTo(
          topics.collision?.read(e, u) ?? -1,
          10,
        );
      }
    }
    for (const a of masses) {
      const s = { ...sticky, a };
      expect(frame(s, end).va).toBeCloseTo(
        topics.momentum?.read(s.u, a) ?? -1,
        10,
      );
      expect(frame(s, end).vb).toBeCloseTo(frame(s, end).va, 10);
      for (const b of masses) {
        const f = frame({ ...ratio, a, b }, peak).fb;
        expect(f / a / (f / b)).toBeCloseTo(topics.thirdlaw?.read(a, b) ?? -1);
      }
    }
    expect(frame(forces, peak)).toMatchObject({ fa: -75, fb: 75 });
  });
  it('穷举质量、初速、垫片和倾斜组合，检验相对速度、外力冲量、动能损失及接触边界', () => {
    let count = 0;
    let worst = 0;
    let gap = Infinity;
    for (const a of masses) {
      for (const b of masses) {
        for (const u of launches) {
          for (const v of returns) {
            for (const [pad, e] of coefficients.entries()) {
              for (const tilt of slopes) {
                const s = { ...rebound, a, b, u, v, pad, tilt };
                const closing = Math.max(0, u - v);
                const energyLost =
                  (a * b * closing ** 2 * (1 - e * e)) / (2 * (a + b));
                const exit = frame(s, release);
                const va = exit.va - tilt * exit.t;
                const vb = exit.vb - tilt * exit.t;
                const drop =
                  (a * (u * u - va * va) + b * (v * v - vb * vb)) / 2;
                const speed = closing ? closing * e : v - u;
                worst = Math.max(
                  worst,
                  Math.abs(exit.vb - exit.va - speed),
                  Math.abs(drop - energyLost),
                );
                for (const tick of [
                  0, 23.7, 24, 25.2, 27.7, 28, 29.2, 31.5, 32, 60,
                ]) {
                  const f = frame(s, tick);
                  const separation = f.xb - f.xa - 2 * (halfBody + f.tip);
                  const total = a * u + b * v + (a + b) * tilt * seconds(tick);
                  gap = Math.min(gap, separation, f.tip);
                  worst = Math.max(
                    worst,
                    Math.abs(total - f.p),
                    Math.abs(f.fa + f.fb),
                  );
                  if (closing && tick >= touch && tick <= release) {
                    worst = Math.max(worst, Math.abs(separation));
                  }
                }
                count++;
              }
            }
          }
        }
      }
    }
    expect(count).toBe(29400);
    expect(gap).toBeGreaterThan(-1e-10);
    expect(worst).toBeLessThan(1e-10);
  });
  it('位置和速度在接触及分离处连续，测力曲线的面积等于冲量', () => {
    for (const s of [forces, sticky, tilted, reverse]) {
      let area = 0;
      for (let n = 1; n <= end; n++) {
        const before = frame(s, n - 1);
        const m = frame(s, n);
        area += (before.fb + m.fb) * 0.005;
        expect(m.push).toBeCloseTo(area, 9);
        const dt = 0.0001;
        const l = frame(s, n - dt);
        const r = frame(s, n + dt);
        if (n < end) {
          expect((r.xa - l.xa) / seconds(2 * dt)).toBeCloseTo(m.va, 6);
          expect((r.xb - l.xb) / seconds(2 * dt)).toBeCloseTo(m.vb, 6);
        }
      }
      expect(area).toBeCloseTo(impulse(s), 10);
    }
  });
  it('带载调零使乙表的峰值时刻读零，真实作用力和速度不变，空载重新调零可恢复', () => {
    expect(calibrated.zero).toBe(-75);
    expect(frame(calibrated)).toEqual({ ...frame(forces, peak), reading: 0 });
    expect(frame(calibrated, 0).reading).toBe(-75);
    expect(check(calibrated, -75, 0, 1)).toContain('空载');
    expect(check(calibrated, -75, 75, 0)).toBe('核对正确');
    const repaired = at(tare(at(calibrated, 0)), peak);
    expect(frame(repaired).reading).toBe(75);
    const changed = operate(calibrated, { kind: 'b', value: 1 });
    expect(changed).toMatchObject({ reached: 0, tick: 0, zero: -75 });
    expect(frame(changed, peak).reading).toBe(-25);
    expect(frame(operate(changed, { kind: 'fix' }), peak).reading).toBe(50);
  });
  it('模拟零漂、反装和组合故障，不让读数代替真实受力', () => {
    const displaced = operate(at(forces, peak), { kind: 'drift' });
    expect(frame(displaced).reading).toBe(80);
    expect(frame(flip(displaced)).reading).toBe(-80);
    const flipped = flip(tare(at(displaced, 0)));
    expect(frame(flipped, peak).reading).toBe(-75);
    expect(check(at(flipped, peak), -75, -75, 3)).toContain('翻转');
    expect(check(at(forces, peak), 75, 75, 0)).toContain('反向');
    expect(check(at(ratio, peak), 66.67, 33.33, 0.5)).toContain('质量比');
    expect(check(at(ratio, peak), 66.67, 33.33, 2)).toBe('核对正确');
  });
  it('粘连时动能损失，斜轨外力冲量与动量变化均有正负号', () => {
    expect(frame(sticky, 0)).toMatchObject({ p: 4, energy: 8 });
    expect(frame(sticky, end)).toMatchObject({ p: 4, energy: 4 });
    expect(check(at(tilted, end), 4, 4, 0)).toContain('轨道未调平');
    for (const tilt of [0.5, -0.5]) {
      const s = at({ ...sticky, tilt }, end);
      expect(check(s, 4, 4 + 1.2 * tilt, 1.2 * tilt)).toBe('核对正确');
    }
    expect(analysis(tilted)).toContain('5.29 J');
    expect(stage(sticky, release)).toBe('粘连同速');
  });
  it('按屏幕读数复算时保留舍入误差提示，不接受任意接近的值', () => {
    const s = at({ ...sticky, b: 2 }, end);
    expect(check(s, 4, 4, 0)).toBe('核对正确');
    expect(check(s, 4, 3.99, -0.01)).toContain('按表显计算');
    expect(check(s, 4, 3.98, -0.02)).not.toContain('核对正确');
    expect(
      impactSummary([
        {
          impact: grade(s, {
            miss: false,
            first: 4,
            second: 3.99,
            third: -0.01,
          }),
        },
      ]),
    ).toContain('核对正确 1 / 1');
  });
  it('区分反弹、粘连、同速和远离，未发生碰撞不计算恢复系数', () => {
    expect(check(at(reverse, release), 4, 0, 0.8)).toContain('负号');
    expect(check(at(reverse, release), -4, 0, 0.8)).toBe('核对正确');
    expect(check(at(rebound, release), 0.4, 3.6, 1)).toContain('相对速率');
    for (const u of [0, 0.5, 1]) {
      const missed = at({ ...rebound, u, v: 1 }, end);
      expect(impact(missed)).toBe(false);
      expect(expected(missed)).toEqual({ miss: true });
      expect(check(missed, u, 1, 0)).toContain('没有追上');
      expect(verdict(grade(missed, { miss: true }))).toBe('核对正确');
      expect(impulse(missed)).toBe(0);
      expect(frame(missed).vb).toBe(1);
      expect(stage(missed)).toBe('未相撞');
    }
    expect(verdict(grade(at(forces, peak), { miss: true }))).toContain(
      '接触力',
    );
    expect(check(at({ ...sticky, u: 1, v: 1 }, end), 2, 2, 0)).toBe('核对正确');
  });
  it('切换条件重新发车，时间回看保留已完成帧和作答，排除损坏的存档与非法输入', () => {
    const shot = at(sticky, end);
    const answered = grade(shot, expected(shot));
    const replay = at(answered, 0);
    expect(ready(replay)).toBe(true);
    expect(verdict(replay)).toBe('核对正确');
    expect(pointRows(replay)).toHaveLength(61);
    expect(grade(sticky, expected(sticky))).toBe(sticky);
    expect(valid(sticky)).toBe(true);
    expect(valid({ ...sticky, answer: expected(sticky) })).toBe(false);
    expect(
      valid({
        ...answered,
        answer: { miss: false, first: NaN, second: 1, third: 0 },
      }),
    ).toBe(false);
    expect(valid({ ...answered, zero: Infinity })).toBe(false);
    expect(valid({ ...shot, reached: 43 })).toBe(false);
    expect(valid({ ...forces, tilt: 0.5 })).toBe(false);
    expect(valid({ ...forces, pad: -1 })).toBe(false);
    expect(operate(forces, { kind: 'a', value: 0 })).toBe(forces);
    expect(at(sticky, 61)).toBe(sticky);
    expect(at(sticky, 0)).toBe(sticky);
    expect(flip(sticky)).toBe(sticky);
    expect(valid({ ...sticky, zero: 5 })).toBe(false);
    expect(operate(shot, { kind: 'step' })).toBe(shot);
    expect(operate(replay, { kind: 'pad', value: 2 })).toMatchObject({
      tick: 0,
      reached: 0,
      answer: undefined,
    });
  });
  it('双组共用空间与曲线刻度，滑动标记覆盖首尾帧，不提前揭示作答', () => {
    const s = grade(calibrated, expected(calibrated));
    const second = at(forces, end);
    const limits = range(s, second);
    expect(limits.force).toBe(75);
    expect(impactView(s, peak)?.state.answer).toBeUndefined();
    expect(impactView(s, peak)?.data.slice(1)).toEqual([
      '-75.00',
      '0.00',
      '+75.00',
    ]);
    expect(impactView(s, peak + 1)).toBeUndefined();
    expect(impactContrast(s, second, peak)).toContain('真实受力');
    expect(impactContrast(s, second, 0)).toContain('空载');
    expect(impactContrast(s, second, end)).toBe('');
    expect(impactContrast(at(tilted, end), at(sticky, end), end)).toContain(
      '调平',
    );
    expect(target(forces, limits, 282, 193)).toBe('a');
    expect(target(forces, limits, 635, 193)).toBe('b');
    expect(target(forces, limits, 365, 390)).toBe('tick');
    for (let n = 0; n <= end; n++) {
      expect(snap(72 + n * 10.3)).toBe(n);
    }
    expect(snap(-100)).toBe(0);
    expect(snap(999)).toBe(end);
  });
  it('刷新保留标定和学生作答，换组复原起点，关闭操作台还原原题', async () => {
    const scope = effectScope();
    try {
      const question = ref('怎样比较两辆小车？');
      const desk = scope.run(() => useImpact('actionpair', question));
      desk?.choose(0);
      desk?.act({ kind: 'drift' });
      desk?.remember();
      desk?.act({ kind: 'tick', value: peak });
      desk?.act({ kind: 'tare' });
      desk?.check({ miss: false, first: -75, second: 0, third: 1 });
      await nextTick();
      const copy = scope.run(() => useImpact('actionpair', question));
      expect(copy?.state.value?.answer).toMatchObject({ second: 0 });
      expect(copy?.state.value?.zero).toBe(-75);
      copy?.reset();
      expect(copy?.state.value).toMatchObject({
        zero: 5,
        tick: 0,
        answer: undefined,
      });
      copy?.choose(3);
      expect(copy?.start.value).toBeUndefined();
      copy?.restore();
      await nextTick();
      expect(question.value).toBe('怎样比较两辆小车？');
    } finally {
      scope.stop();
    }
  });
  it('课堂报告与混合导出保留学生判断、逐帧表和校准差异，原课图表不混入实操', () => {
    const a = {
      group: '甲组',
      question: tasks[0][1],
      prediction: '乙车更重',
      thought: '乙表没有读数',
      note: '空载校正',
      inquiry: initialInquiry('actionpair'),
      impact: grade(calibrated, {
        miss: false,
        first: -75,
        second: 0,
        third: 1,
      }),
    } as Trial;
    const rows = [
      a,
      { ...a, impact: grade(at(forces, end), expected(forces)) },
      { ...a, impact: undefined },
    ];
    expect(entryColumns(a, [])).toEqual(impactColumns);
    expect(entryData(a)[2]).toContain('甲受力更大');
    expect(impactSummary(rows)).toContain('核对正确 1 / 2 份');
    expect(seriesFor(rows)[0]?.points).toHaveLength(1);
    const csv = experimentTable(rows, false);
    const html = lessonReport('碰撞', impactColumns, [], rows, []);
    expect(
      new Set(csv.split('\r\n').map((line) => line.split('","').length)).size,
    ).toBe(1);
    for (const doc of [csv, html]) {
      expect(doc).toContain('空载校正');
      expect(doc).toContain('带载调零');
      expect(doc).toContain('-75.00 / 0.00');
      expect(doc).toContain('0.28');
    }
  });
});
