import type { Answer, Ray, Setup } from '../ray/model';
import type { Trial } from '../workshop/lesson-log';

import { effectScope, nextTick, ref } from 'vue';

import { describe, expect, it } from 'vitest';

import { topics } from '../course/catalog';
import { seriesFor } from '../course/plot/data';
import { cx, cy, direction, marker, polar, target } from '../ray/draw';
import {
  assessment,
  critical,
  degToRad,
  firstTask,
  grade,
  indicated,
  limit,
  operate,
  pairOf,
  point,
  prediction,
  prepare,
  ratio,
  tasks,
  trace,
  valid,
} from '../ray/model';
import { measurementRows, rayColumns, raySummary } from '../ray/record';
import { useRay } from '../ray/use-ray';
import { initialInquiry } from '../workshop/inquiry';
import {
  entryColumns,
  entryData,
  experimentTable,
} from '../workshop/lesson-log';
import { lessonReport } from '../workshop/lesson-report';

const mirror = prepare(0);
const water = prepare(1);
const high = prepare(2);
const glass = prepare(3);

const source = (s: Ray, value: number) => operate(s, { kind: 'source', value });
const turn = (s: Ray, value: number) => operate(s, { kind: 'turn', value });
const cursor = (s: Ray, value: number) => operate(s, { kind: 'cursor', value });
const pair = (s: Ray, value: number) => operate(s, { kind: 'pair', value });
const stop = (s: Ray, value: -1 | 0 | 1) => operate(s, { kind: 'stop', value });
const cover = (s: Ray) => operate(s, { kind: 'cover' });
const base = (s: Ray) => operate(s, { kind: 'base' });
const answer = (
  incident: number,
  output: number,
  rotation?: number,
): Answer => ({
  kind: 'mirror',
  incident,
  output,
  rotation,
});
function check(s: Ray, a: Answer) {
  const p = point(grade(s, a));
  if (!p) {
    throw new Error('测角未提交');
  }
  return assessment(p);
}
function sine(s: Setup) {
  const t = trace(s);
  const [, , n1, n2] = pairOf(s);
  if (t.output === undefined) {
    throw new Error('缺少出射角');
  }
  expect(n1 * Math.sin(degToRad(t.incident))).toBeCloseTo(
    n2 * Math.sin(degToRad(t.output)),
    11,
  );
}
describe('光路实操与测角', () => {
  it('四课入口对应原题，其他课不加载测角台', () => {
    expect(
      [
        'reflection',
        'refraction',
        'totalreflection',
        'glass',
        'lens',
        'mirror',
      ].map(firstTask),
    ).toEqual([0, 1, 2, 3, undefined, undefined]);
    expect(tasks).toHaveLength(4);
    expect([mirror, water, high, glass].every(valid)).toBe(true);
  });
  it('光源固定，法线随镜面转，越过法线时反射光换侧', () => {
    for (const a of [0, 2, 15, 35, 60, 80]) {
      for (const b of [0, 5, 10]) {
        const s = turn(source(mirror, a), b);
        const t = trace(s);
        expect(t.output).toBe(topics.reflection?.read(a, b));
        expect(t.output).toBe(t.incident);
        expect(marker(cursor(s, t.incident)) - b).toBe(a - 2 * b);
        expect(t.reflected).toBe(1);
      }
    }
    expect(turn(water, 10)).toBe(water);
    expect(critical(mirror)).toBeUndefined();
  });
  it('从空气到水的角度与原课一致，光路可逆', () => {
    for (const i of [0, 15, 45, 79, 85]) {
      const s = source(water, i);
      const t = trace(s);
      expect(t.kind).toBe('pass');
      expect(t.output).toBeCloseTo(topics.refraction?.read(i, 1.33) ?? NaN, 10);
      sine(s);
      const back = trace({ ...pair(s, 1), source: t.output ?? 0 });
      expect(back.output).toBeCloseTo(i, 9);
      expect(back.reflected).toBeCloseTo(t.reflected, 9);
    }
    expect(trace(pair(water, 6))).toEqual({
      kind: 'pass',
      incident: 45,
      output: 45,
      reflected: 0,
    });
    expect(stop(water, 0)).toBe(water);
  });
  it('玻璃进入空气，在临界角之前、临界点、之后区分三种现象', () => {
    expect(critical(high)).toBeCloseTo(41.810315, 5);
    expect(critical(high)).toBeCloseTo(
      topics.totalreflection?.read(1.5, 1) ?? NaN,
      10,
    );
    const a = trace(stop(high, -1));
    const b = trace(stop(high, 0));
    const c = trace(stop(high, 1));
    expect(a.output).toBeCloseTo(78.62, 2);
    expect(b).toMatchObject({ output: 90, kind: 'edge', reflected: 1 });
    expect(c).toMatchObject({ kind: 'total', reflected: 1 });
    expect(c.output).toBeUndefined();
    expect(critical(pair(high, 4))).toBeGreaterThan(critical(high) ?? 90);
    expect(critical(pair(high, 2))).toBeUndefined();
  });
  it('各介质组合遵守折射定律，反射功率始终在零与入射功率之间', () => {
    for (let i = 0; i < 7; i++) {
      const s = pair(water, i);
      for (let angle = 0; angle <= 85; angle++) {
        const a = source(s, angle);
        const r = trace(a);
        expect(r.reflected).toBeGreaterThanOrEqual(0);
        expect(r.reflected).toBeLessThanOrEqual(1);
        if (r.kind === 'total') {
          expect(r.incident).toBeGreaterThan(critical(s) ?? 90);
          expect(r.reflected).toBe(1);
        } else {
          sine(a);
        }
      }
    }
    expect(trace(source(glass, 0)).reflected).toBeCloseTo(0.04, 12);
    expect(trace(source(high, 0)).reflected).toBeCloseTo(0.04, 12);
    expect(trace(water).reflected).toBeCloseTo(0.02752, 4);
  });
  it('镜面转角、反射角和光束转角分别核对，订正后测角表只保留新答案', () => {
    const s = turn(mirror, 10);
    expect(grade(s, answer(25, 25))).toBe(s);
    const wrong = grade(s, answer(25, 25, 10));
    expect(measurementRows(wrong)[0]?.[4]).toBe('光束转角有误');
    const good = grade(wrong, answer(25, 25, 20));
    expect(measurementRows(good)).toHaveLength(1);
    expect(measurementRows(good)[0]?.[3]).toBe('25° / 25° / 转 20°');
    expect(measurementRows(good)[0]?.[4]).toBe('作答正确');
    expect(check(turn(source(mirror, 5), 15), answer(10, 10, 30))).toBe(
      '作答正确',
    );
  });
  it('调错量角起点不会改动光束，核对时叠加学生方向，改对或遮挡后移除', () => {
    const s = base(cursor(mirror, 35));
    expect(indicated(s, s.cursor)).toBe(55);
    expect(trace(s)).toEqual(trace(mirror));
    const wrong = grade(cover(s), answer(55, 55));
    expect(wrong.covered).toBe(false);
    expect(prediction(wrong)).toBe(55);
    expect(prediction(cover(wrong))).toBeUndefined();
    expect(check(s, answer(55, 55))).toBe('从界面量角');
    expect(prediction(grade(base(wrong), answer(35, 35)))).toBeUndefined();
    expect(check(turn(s, 10), answer(35, 25, 20))).toBe('仍用原法线');
    expect(check(mirror, answer(35, 39))).toBe('反射角有误');
    expect(check(mirror, answer(34, 36))).toBe('作答正确');
  });
  it('区分无折射光和出射方向为 0°，不可拿 90° 代替全反射', () => {
    expect(
      check(source(water, 0), { kind: 'pass', incident: 0, output: 0 }),
    ).toBe('作答正确');
    expect(check(high, { kind: 'pass', incident: 45, output: 90 })).toBe(
      '光路判断有误',
    );
    expect(check(high, { kind: 'total', incident: 45 })).toBe('作答正确');
    expect(check(stop(high, 0), { kind: 'edge', incident: 42 })).toBe(
      '作答正确',
    );
    expect(check(stop(high, 0), { kind: 'total', incident: 42 })).toBe(
      '光路判断有误',
    );
    expect(grade(high, { kind: 'total', incident: 45, output: 90 })).toBe(high);
    expect(prediction(grade(high, { kind: 'edge', incident: 45 }))).toBe(90);
  });
  it('折射率按学生填写的两个角计算，区分读错、计算错与正入射', () => {
    const a: Answer = { kind: 'pass', incident: 49, output: 30, index: 1.51 };
    expect(ratio(a)).toBeCloseTo(1.509419, 5);
    expect(check(glass, a)).toBe('作答正确');
    expect(check(glass, { ...a, output: 33 })).toBe('折射角有误');
    expect(check(glass, { ...a, index: 1.63 })).toBe('正弦比有误');
    expect(
      check(source(glass, 0), { kind: 'pass', incident: 0, output: 0 }),
    ).toBe('正入射不可测');
    expect(ratio({ ...a, output: 0 })).toBeUndefined();
    expect(grade(glass, { ...a, index: undefined })).toBe(glass);
    expect(trace(pair(glass, 8)).output).toBeLessThan(trace(glass).output ?? 0);
  });
  it('拖动使用量角盘局部坐标，镜面转动不改变光源的绝对方位', () => {
    for (const s of [
      mirror,
      turn(mirror, 10),
      turn(source(mirror, 5), 15),
      high,
    ]) {
      const lamp = polar(-s.source, 149);
      expect(target(s, cx + lamp.x, cy + lamp.y)).toBe('source');
      expect(direction(s, 'source', cx + lamp.x, cy + lamp.y)).toBeCloseTo(
        s.source,
        10,
      );
      const knob = polar(marker(s) - s.turn, 173);
      expect(target(s, cx + knob.x, cy + knob.y)).toBe('cursor');
      expect(direction(s, 'cursor', cx + knob.x, cy + knob.y)).toBeCloseTo(
        s.cursor,
        10,
      );
    }
    expect(target(mirror, cx, cy)).toBeUndefined();
    expect(target(high, 810, 74)).toBeUndefined();
  });
  it('同一条件订正只更新一个点，改基准单独记录，可复测，最多保留最近 24 点', () => {
    const bad = grade(base(mirror), answer(55, 55));
    const good = grade(base(bad), answer(35, 35));
    const revised = grade(good, answer(35, 34));
    expect(measurementRows(revised)).toHaveLength(2);
    expect(point(good)?.answer.output).toBe(35);
    const redo = operate(revised, { kind: 'review', value: 0 });
    expect(redo.cursor).toBe(35);
    expect(redo.surface).toBe(true);
    expect(point(redo)?.answer.incident).toBe(55);
    let s = mirror;
    for (let i = 1; i <= limit + 1; i++) {
      s = grade(source(s, i), answer(i, i));
    }
    expect(s.points).toHaveLength(limit);
    expect(s.points[0]?.source).toBe(2);
    expect(valid(s)).toBe(true);
  });
  it('拒绝跨任务的介质和损坏的暂存，限制转角和读数', () => {
    expect(pair(mirror, 2)).toBe(mirror);
    expect(pair(glass, 5)).toBe(glass);
    expect(source(water, NaN)).toBe(water);
    expect(source(water, 90).source).toBe(85);
    expect(turn(mirror, 42).turn).toBe(15);
    expect(cursor(glass, -1).cursor).toBe(0);
    expect(valid({ ...glass, pair: 0 })).toBe(false);
    expect(valid({ ...water, turn: 1 })).toBe(false);
    expect(valid({ ...mirror, cursor: Infinity })).toBe(false);
    expect(
      valid({ ...water, points: grade(mirror, answer(35, 35)).points }),
    ).toBe(false);
    for (const v of [NaN, Infinity, -1, 91]) {
      expect(grade(mirror, answer(v, 35))).toBe(mirror);
    }
  });
  it('刷新保留作答，换组沿用同一盲测起点并清空测点，退出恢复原问题', async () => {
    const scope = effectScope();
    try {
      const question = ref('原来的课堂问题');
      const reveal = ref(true);
      const desk = scope.run(() => useRay('reflection', question, reveal));
      if (!desk) {
        throw new Error('未加载测角台');
      }
      desk.choose(0);
      desk.act({ kind: 'turn', value: 10 });
      desk.act({ kind: 'cover' });
      expect(reveal.value).toBe(false);
      desk.remember();
      desk.check(answer(25, 25, 20));
      await nextTick();
      const copy = scope.run(() => useRay('reflection', question, reveal));
      expect(copy?.state.value?.points).toHaveLength(1);
      copy?.reset();
      expect(copy?.state.value).toMatchObject({
        turn: 10,
        covered: true,
        points: [],
      });
      copy?.analyze();
      expect(copy?.state.value?.covered).toBe(false);
      expect(reveal.value).toBe(true);
      copy?.choose(1);
      expect(copy?.start.value).toBeUndefined();
      copy?.restore();
      await nextTick();
      expect(question.value).toBe('原来的课堂问题');
      expect(sessionStorage.getItem('ganxue-ray-reflection')).toBeNull();
    } finally {
      scope.stop();
    }
  });
  it('混合课记录只为原实验作图，离线报告、表格含所有测点的原始作答', () => {
    const wrong = grade(base(mirror), answer(55, 55));
    const corrected = grade(base(wrong), answer(35, 35));
    const a = {
      group: '甲组',
      question: tasks[0][1],
      prediction: '两条光线对称',
      thought: '量角的零点变了',
      note: '再转动镜面',
      inquiry: initialInquiry('reflection'),
      ray: corrected,
    } as Trial;
    const rows = [a, { ...a, ray: undefined }];
    expect(entryColumns(a, [])).toEqual(rayColumns);
    expect(entryData(a)[2]).toBe('35° / 35°');
    expect(raySummary(rows)).toContain('测点正确 1 / 2 份 · 误读余角 1 份');
    expect(seriesFor(rows)[0]?.points).toHaveLength(1);
    const csv = experimentTable(rows, false);
    const html = lessonReport('测角', rayColumns, [], rows, []);
    expect(
      new Set(csv.split('\r\n').map((r) => r.split('","').length)).size,
    ).toBe(1);
    for (const doc of [csv, html]) {
      expect(doc).toContain('55° / 55°');
      expect(doc).toContain('从界面量角');
      expect(doc).toContain('量角的零点变了');
      expect(doc).toContain('再转动镜面');
    }
  });
});
