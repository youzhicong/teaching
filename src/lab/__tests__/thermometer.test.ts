import type { Probe } from '../thermometer/model';
import type { Trial } from '../workshop/lesson-log';

import { effectScope, nextTick, ref } from 'vue';

import { describe, expect, it, vi } from 'vitest';

import { seriesFor } from '../course/plot/data';
import {
  advice,
  assessment,
  bath,
  boilingAt,
  duration,
  feedback,
  firstTask,
  grade,
  interval,
  operate,
  prepare,
  read,
  valid,
} from '../thermometer/model';
import { pointRows, probeColumns, probeSummary } from '../thermometer/record';
import { useThermometer } from '../thermometer/use-thermometer';
import { initialInquiry } from '../workshop/inquiry';
import {
  entryColumns,
  entryData,
  experimentTable,
} from '../workshop/lesson-log';
import { lessonReport } from '../workshop/lesson-report';

const time = (s: Probe, seconds = 30) => operate(s, { kind: 'time', seconds });
const move = (s: Probe, depth = 65, x = 0) =>
  operate(s, { kind: 'move', depth, x });
const sample = (s: Probe, value: number) =>
  operate(s, { kind: 'initial', value });
const check = (
  s: Probe,
  reading: number,
  usable: boolean,
  division = s.division,
) => grade(s, { reading, usable, division });
const hot = prepare(0);
const cold = prepare(1);
const heating = prepare(2);
describe('温度计位置与连续读数', () => {
  it('按课例选择任务，其他实验不显示入口', () => {
    expect(firstTask('temperature')).toBe(0);
    expect(firstTask('labtools')).toBe(0);
    expect(firstTask('boil')).toBe(2);
    expect(firstTask('density')).toBeUndefined();
  });
  it('移动玻璃泡不会瞬间改变示数，热水中靠近液温，离开后向室温回落', () => {
    const start = move(hot);
    expect(read(start)).toMatchObject({
      reading: 20,
      liquid: 60,
      ready: false,
    });
    const early = time(start, 5);
    expect(early.sensor).toBeCloseTo(60 - 40 * Math.exp(-1));
    expect(read(early)).toMatchObject({ reading: 45, ready: false });
    expect(advice(early)).toContain('还没跟上');
    const settled = time(start);
    expect(read(settled)).toMatchObject({ reading: 60, ready: true });
    const up = move(settled, 0);
    expect(up.sensor).toBe(settled.sensor);
    expect(read(up).ready).toBe(false);
    expect(time(up, 24).sensor).toBeCloseTo(
      20 + (settled.sensor - 20) * Math.exp(-1),
    );
    expect(read(time(up)).reading).toBe(31);
    expect(read(time(move(time(up))))).toMatchObject({
      reading: 60,
      ready: true,
    });
  });
  it('贴壁、碰底、部分浸入改变局部温度，移回中央可复测', () => {
    const bottom = time(move(hot, 100));
    expect(read(bottom)).toMatchObject({
      reading: 75,
      ready: false,
      error: 15,
      settled: true,
    });
    expect(advice(bottom)).toContain('杯底');
    const side = time(move(hot, 65, -100));
    expect(read(side)).toMatchObject({ reading: 55, ready: false, error: -5 });
    expect(read(time(move(side)))).toMatchObject({ reading: 60, ready: true });
    const partial = time(move(hot, 31), 60);
    expect(read(partial)).toMatchObject({
      reading: 40,
      location: { fraction: 0.5, name: '浸入不足' },
      ready: false,
    });
    expect(read(time(move(cold, 65, 100)))).toMatchObject({
      reading: -2,
      error: 4,
      ready: false,
    });
    expect(read(time(move(cold, 100))).reading).toBe(0);
    expect(read(time(move(hot, 37))).ready).toBe(true);
    expect(read(time(move(hot, 25))).reading).toBe(20);
  });
  it('负温、分度值、示数与操作判断逐项诊断，允许保留错误作答', () => {
    const s = time(move(cold));
    expect(read(s)).toMatchObject({ reading: -6, ready: true });
    expect(assessment(check(s, -6, true, 1))).toBe('分度值有误');
    expect(feedback(check(s, 6, true))).toContain('负号');
    expect(assessment(check(s, -8, true))).toBe('示数有误');
    expect(assessment(check(s, -6, false))).toBe('测量条件误判');
    expect(assessment(check(s, -6, true))).toBe('判断正确');
    const bad = time(move(hot, 100));
    expect(assessment(check(bad, 75, false))).toBe('判断正确');
    expect(assessment(check(bad, 75, true))).toBe('测量条件误判');
    expect(read(check(bad, 75, false)).ready).toBe(false);
  });
  it('从 20 到 80 ℃ 起步，加热与逐秒推进相符，达沸点后保持平台', () => {
    for (let t = 20; t <= 80; t++) {
      const s = sample(heating, t);
      const end = boilingAt(s);
      expect(end).toBe((100 - t) * 12);
      const before = time(s, end - 12);
      expect(bath(before)).toBe(99);
      expect(read(before).state).toBe('出现小气泡');
      const boil = time(before, 12);
      expect(boil).toEqual(time(s, end));
      expect(read(boil)).toMatchObject({
        state: '持续沸腾',
        liquid: 100,
        reading: 100,
        ready: true,
      });
      const after = time(boil, 6000);
      expect(valid(after)).toBe(true);
      expect(after.elapsed).toBe(duration(s));
      expect(read(after)).toMatchObject({ liquid: 100, reading: 100 });
      expect(after.trace).toHaveLength(duration(s) / interval(s) + 1);
      expect(time(after)).toBe(after);
    }
    let slow = heating;
    for (let i = 0; i < 240; i++) {
      slow = time(slow, 1);
    }
    expect(slow).toEqual(time(heating, 240));
    expect(read(slow)).toMatchObject({
      reading: 70,
      changing: true,
      state: '出现小气泡',
    });
  });
  it('连续记录保留原来时刻，原地订正更新单个点，改样品会清空曲线', () => {
    const early = check(time(move(hot), 5), 40, false);
    const corrected = check(early, 45, false);
    expect(early.points[0]?.reading).toBe(40);
    expect(corrected.points).toHaveLength(1);
    const after = time(corrected, 25);
    expect(after.answer).toBeUndefined();
    const second = check(after, 60, true);
    expect(pointRows(second)).toEqual([
      ['0 分 05 秒', '液体中央', '1', '45', '45', '60', '需复测', '判断正确'],
      ['0 分 30 秒', '液体中央', '1', '60', '60', '60', '可用', '判断正确'],
    ]);
    expect(valid(second)).toBe(true);
    expect(
      valid({ ...second, points: [...second.points, ...second.points] }),
    ).toBe(false);
    expect(sample(second, 45)).toMatchObject({
      initial: 45,
      trace: [20],
      points: [],
      elapsed: 0,
    });
    const changed = operate(second, { kind: 'division', value: 2 });
    expect(changed.answer).toBeUndefined();
    expect(changed.points).toEqual(second.points);
    expect(changed.sensor).toBe(second.sensor);
  });
  it('拒绝无效时长、位置、输入和损坏的暂存', () => {
    for (const n of [Number.NaN, Infinity, -1, 0, 0.5]) {
      expect(time(hot, n)).toBe(hot);
      expect(sample(hot, n)).toBe(hot);
      expect(grade(hot, { reading: 20, division: -1, usable: false })).toBe(
        hot,
      );
    }
    expect(move(hot, 100.01)).toBe(hot);
    expect(move(hot, 63, 101)).toBe(hot);
    expect(check(hot, Number.NaN, false)).toBe(hot);
    expect(check(hot, 20.3, false)).toBe(hot);
    expect(valid({ ...hot, trace: [200] })).toBe(false);
    expect(valid({ ...hot, elapsed: 21 })).toBe(false);
    expect(valid({ ...hot, depth: -1 })).toBe(false);
    expect(valid({ ...hot, initial: 29 })).toBe(false);
    expect(valid({ ...hot, points: undefined } as unknown as Probe)).toBe(
      false,
    );
  });
  it('自动观察暂停、换组和刷新不会把小组作答当成统一起点', async () => {
    const scope = effectScope();
    vi.useFakeTimers();
    try {
      const question = ref('原题');
      const desk = scope.run(() => useThermometer('temperature', question));
      if (!desk) {
        throw new Error('测温台未加载');
      }
      desk.choose(0);
      desk.act({ kind: 'cover' });
      desk.act({ kind: 'move', depth: 65, x: 0 });
      desk.toggle();
      vi.advanceTimersByTime(750);
      expect(desk.probe.value?.elapsed).toBe(5);
      desk.pause();
      vi.advanceTimersByTime(750);
      expect(desk.probe.value?.elapsed).toBe(5);
      desk.check({ reading: 45, division: 1, usable: false });
      desk.remember();
      desk.toggle();
      vi.advanceTimersByTime(4500);
      expect(desk.running.value).toBe(false);
      expect(desk.probe.value?.elapsed).toBe(35);
      await nextTick();
      const copy = scope.run(() => useThermometer('temperature', question));
      expect(copy?.probe.value).toEqual(desk.probe.value);
      copy?.reset();
      expect(copy?.probe.value).toMatchObject({
        covered: true,
        elapsed: 5,
        depth: 65,
        points: [],
      });
      expect(copy?.probe.value?.answer).toBeUndefined();
      copy?.restore();
      await nextTick();
      expect(question.value).toBe('原题');
      expect(
        sessionStorage.getItem('ganxue-thermometer-temperature'),
      ).toBeNull();
    } finally {
      scope.stop();
      vi.useRealTimers();
    }
  });
  it('跨任务记录分开统计操作和作答，保留测温点与点评，专项记录不混入常规分组图', () => {
    const first = check(time(move(hot, 100)), 75, true);
    const probe = check(time(move(first)), 60, true);
    const a = {
      group: '乙组',
      question: '怎样测水温？',
      prediction: '会更热',
      thought: '触底',
      note: '移回液体复测',
      inquiry: initialInquiry('temperature'),
      probe,
    } as Trial;
    const rows = [a, { ...a, probe: first }, { ...a, probe: undefined }];
    expect(entryColumns(a, [])).toEqual(probeColumns);
    expect(entryData(a)[2]).toBe('60 ℃ / 60 ℃');
    expect(probeSummary(rows)).toContain(
      '测量可用 1 / 2 次 · 碰到杯底 1 次 · 作答正确 1 / 2 份',
    );
    expect(seriesFor(rows)[0]?.points).toHaveLength(1);
    const csv = experimentTable(rows, false);
    expect(
      new Set(csv.split('\r\n').map((r) => r.split('","').length)).size,
    ).toBe(1);
    const html = lessonReport('测温', probeColumns, [], rows, []);
    for (const doc of [csv, html]) {
      expect(doc).toContain('测量条件误判');
      expect(doc).toContain('学生填写每格 1 ℃，示数 75 ℃');
      expect(doc).toContain('移回液体复测');
      expect(doc).toContain('填报 / ℃');
    }
  });
});
