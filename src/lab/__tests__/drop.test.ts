import type { Drop } from '../drop/model';
import type { Trial } from '../workshop/lesson-log';

import { effectScope, nextTick, ref } from 'vue';

import { describe, expect, it } from 'vitest';

import { topics } from '../course/catalog';
import { seriesFor } from '../course/plot/data';
import { snap, target } from '../drop/draw';
import {
  aimResult,
  analysis,
  brakes,
  clock,
  duration,
  end,
  energy,
  expected,
  fields,
  firstTask,
  gateDistance,
  gates,
  grade,
  height,
  lags,
  masses,
  operate,
  position,
  prepare,
  pushes,
  ready,
  seconds,
  speeds,
  stamp,
  tasks,
  valid,
  verdict,
} from '../drop/model';
import {
  dropColumns,
  dropContrast,
  dropSummary,
  dropView,
  pointColumns,
  pointRows,
} from '../drop/record';
import { useDrop } from '../drop/use-drop';
import { initialInquiry } from '../workshop/inquiry';
import {
  entryColumns,
  entryData,
  experimentTable,
} from '../workshop/lesson-log';
import { lessonReport } from '../workshop/lesson-report';

const fall = prepare(0);
const gate = prepare(1);
const shot = prepare(2);
const junior = prepare(3);
const senior = prepare(4);
const at = (s: Drop, value: number) => operate(s, { kind: 'tick', value });
const check = (s: Drop, first: number, second: number, third: number) =>
  verdict(grade(s, { first, second, third }));
const endAt = (s: Drop) => at(s, end(s));
const correct = (s: Drop) => operate(s, { kind: 'repair' });
const stop = (s: Drop) => operate(s, { kind: 'stop' });
const late = at({ ...gate, mode: 1 }, 12);
const manual = { ...gate, mode: 3 };
const early = at(stop(at(manual, 8)), 10);
describe('落体与平抛实操', () => {
  it('按课程入口选择模型，原课的位移、反算和能量读数一致', () => {
    expect(
      ['fall', 'gravity', 'projectile', 'energy', 'conserve', 'pendulum'].map(
        firstTask,
      ),
    ).toEqual([0, 1, 2, 3, 4, undefined]);
    expect(position(fall, true, 10).y).toBe(topics.fall?.read(0.5, 9.8));
    expect(clock(late).measured).toBeCloseTo(
      topics.gravity?.read(1.225, 0.6) ?? 0,
      9,
    );
    expect(position(shot, true, 14).x).toBe(topics.projectile?.read(0.7, 6));
    const y = position(junior, true, 10).y;
    expect(energy(junior, 10).kinetic).toBeCloseTo(
      topics.energy?.read(y, 0.5) ?? 0,
      9,
    );
    expect(energy(senior, 10).potential).toBeCloseTo(
      topics.conserve?.read(1.225, 0.2) ?? 0,
      9,
    );
  });
  it('向下推改变初速度和落地时刻，空中加速度仍相同，触地后不继续积分', () => {
    for (const g of fields) {
      for (const push of pushes) {
        const s = { ...fall, g, push };
        const a = position(s, false, 8);
        const b = position(s, true, 8);
        expect(b.y - a.y).toBeCloseTo(push * 0.4, 9);
        expect(b.vy - a.vy).toBeCloseTo(push, 9);
        expect(position(s, true, 9).vy - b.vy).toBeCloseTo(g / 20, 9);
        const stop = duration(s);
        expect(0.5 * g * stop ** 2 + push * stop).toBeCloseTo(height(s), 10);
        expect(position(s, true, end(s))).toEqual(
          position(s, true, end(s) + 1),
        );
        expect(position(s, true, end(s)).y).toBe(height(s));
        expect(valid(endAt(s))).toBe(true);
      }
    }
    expect(check(at({ ...fall, push: 2 }, 10), 1.225, 2.225, 2)).toContain(
      '速度增量',
    );
    expect(check(at({ ...fall, push: 2 }, 10), 1.225, 2.225, 0)).toBe(
      '核对正确',
    );
  });
  it('同一光电门可分别模拟晚启动和晚停止，纯计时偏差不改变小球位置', () => {
    for (const n of gates) {
      const s = { ...gate, gate: n };
      expect(gateDistance(n)).toBeCloseTo(4.9 * (n / 20) ** 2, 10);
      expect(position(s, true, n).y).toBeCloseTo(gateDistance(n), 10);
      expect(clock(s, n).measured).toBeCloseTo(9.8, 10);
      expect(clock({ ...s, mode: 1 }, n + 2).measured).toBeLessThan(9.8);
      expect(clock({ ...s, mode: 2 }, n).measured).toBeGreaterThan(9.8);
      expect(clock({ ...s, mode: 2 }, 1).running).toBe(false);
      expect(position({ ...s, mode: 1 }, true, n)).toEqual(
        position(s, true, n),
      );
    }
    expect(ready(at(late, 10))).toBe(false);
    expect(clock(late)).toMatchObject({
      time: 0.6,
      stopped: true,
      crossed: true,
      stop: 12,
    });
    expect(check(late, 0.6, 6.81, 1)).toBe('核对正确');
    expect(check(late, 0.6, 6.81, 2)).toContain('分母');
    expect(check(at({ ...gate, mode: 2 }, 10), 0.4, 15.31, 2)).toBe('核对正确');
    expect(analysis(late)).toContain('1.225');
  });
  it('手动按停在光电门前要继续观察，停表时刻可追溯，回放不能泄露未来事件', () => {
    expect(stop(manual)).toBe(manual);
    expect(stop(gate)).toBe(gate);
    expect(ready(at(manual, 10))).toBe(false);
    expect(ready(stop(at(manual, 8)))).toBe(false);
    expect(clock(early).stop).toBe(8);
    expect(check(early, 0.4, 15.31, 2)).toBe('核对正确');
    const replay = dropView(grade(early, expected(early)), 7);
    expect(replay?.state).toMatchObject({
      seen: 7,
      stop: undefined,
      answer: undefined,
    });
    expect(replay?.data[2]).toContain('计时中');
    expect(dropView(early, 8)?.data[3]).toBe('—');
    expect(dropView(early, 10)?.data[3]).toContain('15.31');
    expect(dropView(early, 11)).toBeUndefined();
    expect(dropContrast(early, late, 10)).toContain('计时器');
    expect(stop(at(early, 5))).toMatchObject({ stop: 5, seen: 5 });
    expect(operate(early, { kind: 'repeat' })).toEqual(manual);
    expect(correct(early)).toEqual(gate);
  });
  it('延时只移动发射时刻，不改变飞行时长和射程，落点环在释放后锁定', () => {
    for (const speed of speeds) {
      for (const lag of lags) {
        const s = { ...shot, speed, lag, aim: 10 * speed };
        expect(end(s)).toBe(20 + lag);
        expect(aimResult(s)).toBe('预测命中');
        expect(position(s, true, 0).waiting).toBe(lag > 0);
        for (let i = 0; i <= 20; i++) {
          const ball = position(s, true, i + lag);
          expect(ball.y).toBeCloseTo(position(s, false, i).y, 10);
          expect(ball.x).toBeCloseTo(speed * seconds(i), 10);
        }
        const done = endAt(s);
        expect(ready(at(s, end(s) - 1))).toBe(false);
        expect(check(done, speed, 1, lag ? 1 : 0)).toBe('核对正确');
        expect(operate(done, { kind: 'aim', value: 17 })).toBe(done);
        expect(correct(done)).toMatchObject({
          lag: 0,
          speed,
          aim: 10 * speed,
          seen: 0,
        });
      }
    }
    expect(aimResult(shot)).toBe('落点比预测远 3.0 m');
    expect(check(endAt({ ...shot, lag: 4 }), 6, 1.2, 1)).toContain('扣掉等待');
  });
  it('制动恒力的负功恰等于机械能损失，不同质量、重力和高度均成立', () => {
    for (const base of [junior, senior]) {
      for (const mass of masses) {
        for (const brake of brakes) {
          const s = { ...base, mass, brake };
          for (let n = 0; n <= end(s); n++) {
            const e = energy(s, n);
            expect(e.total + e.lost).toBeCloseTo(e.initial, 9);
            expect(e.lost).toBeCloseTo(
              (brake * mass * s.g * position(s, true, n).y) / 100,
              9,
            );
            expect(e.potential).toBeGreaterThanOrEqual(0);
          }
          const final = energy(endAt(s));
          expect(final.potential).toBe(0);
          expect(final.kinetic).toBeCloseTo(
            final.initial * (1 - brake / 100),
            9,
          );
        }
      }
    }
    const result = at({ ...junior, brake: 20 }, 10);
    expect(check(result, 4, 45, 1)).toBe('核对正确');
    expect(check(result, 4, 5, 1)).toContain('剩余高度');
    expect(check(result, 4, 45, 0)).toContain('制动做功');
    expect(check(endAt({ ...senior, brake: 40, mass: 1 }), 29.4, 0, 1)).toBe(
      '核对正确',
    );
  });
  it('学生用三位小数的速度和高度手算，接受末位舍入差异', () => {
    for (const s of [junior, senior].map((x) => ({
      ...x,
      mass: 1,
      brake: 20,
    }))) {
      for (let n = 1; n <= end(s); n++) {
        const m = position(s, true, n);
        const potential = s.g * Number((height(s) - m.y).toFixed(3));
        const kinetic = Number(m.vy.toFixed(3)) ** 2 / 2;
        expect(
          check(
            at(s, n),
            Number(kinetic.toFixed(2)),
            Number(potential.toFixed(2)),
            1,
          ),
        ).toBe('核对正确');
      }
    }
  });
  it('吸附到光电门、预测环和每帧刻度，防止误点重置装置', () => {
    expect(target(gate, 590, 155.5)).toBe('gate');
    expect(target(gate, 590, 290)).toBeUndefined();
    for (const n of gates) {
      expect(snap(gate, 'gate', 355, 82 + 60 * gateDistance(n))).toBe(n);
    }
    expect(target(shot, 331, 390)).toBe('aim');
    expect(target(at(shot, 1), 331, 390)).toBeUndefined();
    expect(snap(shot, 'aim', 511, 380)).toBe(60);
    expect(snap(shot, 'aim', 730, 380)).toBe(80);
    expect(target(gate, 662, 460)).toBe('tick');
    for (let n = 0; n <= 24; n++) {
      expect(snap(gate, 'tick', 100 + (904 * n) / 24, 460)).toBe(n);
    }
    expect(stamp(gate, 12)).toBe('0.60 s');
  });
  it('拒绝跨任务参数、越界时刻、无效手动时间和作答，修改条件后清空结果', () => {
    expect(valid({ ...early, stop: 11 })).toBe(false);
    expect(valid({ ...gate, stop: 1 })).toBe(false);
    expect(valid({ ...fall, lag: 1 })).toBe(false);
    expect(valid({ ...fall, g: 0 })).toBe(false);
    expect(valid({ ...shot, aim: -5 })).toBe(false);
    expect(valid({ ...senior, brake: 100 })).toBe(false);
    expect(valid({ ...gate, seen: 25 })).toBe(false);
    expect(
      valid({ ...late, answer: { first: NaN, second: 9.8, third: 1 } }),
    ).toBe(false);
    expect(grade(gate, expected(gate))).toBe(gate);
    expect(at(gate, 25)).toBe(gate);
    expect(operate(gate, { kind: 'brake', value: 20 })).toBe(gate);
    expect(
      operate(grade(late, expected(late)), { kind: 'gate', value: 14 }),
    ).toMatchObject({ tick: 0, seen: 0, answer: undefined });
  });
  it('刷新保留本组的手动停表和输入，下一组回到教师设定的光电门位置', async () => {
    const scope = effectScope();
    try {
      const question = ref('原课问题');
      const desk = scope.run(() => useDrop('gravity', question));
      desk?.choose(1);
      desk?.act({ kind: 'gate', value: 14 });
      desk?.remember();
      desk?.act({ kind: 'mode', value: 3 });
      desk?.act({ kind: 'tick', value: 14 });
      desk?.act({ kind: 'stop' });
      desk?.check({ first: 0.7, second: 9.8, third: 0 });
      await nextTick();
      const copy = scope.run(() => useDrop('gravity', question));
      expect(copy?.state.value).toMatchObject({
        gate: 14,
        mode: 3,
        stop: 14,
        answer: { first: 0.7 },
      });
      copy?.reset();
      expect(copy?.state.value).toEqual({ ...gate, gate: 14 });
      copy?.choose(2);
      expect(copy?.start.value).toBeUndefined();
      copy?.restore();
      await nextTick();
      expect(question.value).toBe('原课问题');
    } finally {
      scope.stop();
    }
  });
  it('导出单球光电门与双球平抛分开标记，保留学生的错误判断和逐帧记录', () => {
    const a = {
      group: '第一组',
      question: tasks[1][1],
      prediction: 'g 会偏大',
      thought: '停表时间偏长',
      note: '看过门位置',
      inquiry: initialInquiry('gravity'),
      drop: grade(late, { first: 0.6, second: 6.81, third: 2 }),
    } as Trial;
    const b = endAt(shot);
    const rows = [
      a,
      { ...a, drop: grade(b, expected(b)) },
      { ...a, drop: undefined },
    ];
    expect(entryColumns(a, [])).toEqual(dropColumns);
    expect(entryData(a)[2]).toContain('偏大');
    expect(dropSummary(rows)).toContain('核对正确 1 / 2 份');
    expect(pointColumns(late)[1]).toBe('光电门距离 / m');
    expect(pointRows(late)[12]?.slice(1, 3)).toEqual(['1.225', '1.764']);
    expect(seriesFor(rows)[0]?.points).toHaveLength(1);
    const csv = experimentTable(rows, false);
    const html = lessonReport('落体', dropColumns, [], rows, []);
    expect(
      new Set(csv.split('\r\n').map((row) => row.split('","').length)).size,
    ).toBe(1);
    for (const doc of [csv, html]) {
      expect(doc).toContain('光电门距离 / m');
      expect(doc).toContain('乙下降 / m');
      expect(doc).toContain('停表时间偏长');
      expect(doc).toContain('6.81');
      expect(doc).toContain('落点比预测远');
    }
  });
});
