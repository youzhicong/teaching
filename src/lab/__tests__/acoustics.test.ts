import type { Acoustics } from '../acoustics/model';
import type { Trial } from '../workshop/lesson-log';

import { effectScope, nextTick, ref } from 'vue';

import { describe, expect, it } from 'vitest';

import { canHearAnswer, soundPlan } from '../acoustics/audio';
import { snap, target } from '../acoustics/draw';
import {
  amplitudes,
  arrival,
  cycles,
  end,
  estimate,
  expected,
  firstTask,
  frequencies,
  fresh,
  grade,
  heard,
  measured,
  operate,
  prepare,
  pulse,
  ready,
  seconds,
  speed,
  tasks,
  valid,
  verdict,
  waveStep,
} from '../acoustics/model';
import {
  acousticsColumns,
  acousticsContrast,
  acousticsSummary,
  acousticsView,
  pointRows,
} from '../acoustics/record';
import { recording } from '../acoustics/recording';
import { useAcoustics } from '../acoustics/use-acoustics';
import { topics } from '../course/catalog';
import { seriesFor } from '../course/plot/data';
import { initialInquiry } from '../workshop/inquiry';
import {
  entryColumns,
  entryData,
  experimentTable,
} from '../workshop/lesson-log';
import { lessonReport } from '../workshop/lesson-report';

const echo = prepare(0);
const tone = prepare(1);
const moving = prepare(2);
const at = (s: Acoustics, value: number) => operate(s, { kind: 'tick', value });
const capture = (s: Acoustics) => operate(s, { kind: 'capture' });
const mark = (s: Acoustics, value: number) =>
  operate(s, { kind: 'mark', value });
const repair = (s: Acoustics) => operate(s, { kind: 'repair' });
const mistake = (s: Acoustics) => operate(s, { kind: 'mode', value: 1 });
const check = (s: Acoustics, first: number, second: number, third: number) =>
  verdict(grade(s, { first, second, third }));
const good = capture(at(echo, end));
const bad = mistake(good);
const octave = at(mistake(tone), end);

describe('声波实操与声音对照', () => {
  it('三课入口和原课的测距、计数和移动声源公式一致', () => {
    expect(['echo', 'sound', 'doppler', 'wave'].map(firstTask)).toEqual([
      0,
      1,
      2,
      undefined,
    ]);
    expect(estimate(good)).toBe(topics.echo?.read(0.5, 340));
    expect(estimate(at(tone, end))).toBe(topics.sound?.read(880, 2));
    expect(heard(moving)).toBeCloseTo(topics.doppler?.read(60, 440) ?? 0, 9);
  });
  it('十五个墙距的去程与回程对称，听觉脉冲和仪器游标使用同一个时刻', () => {
    for (let distance = 34; distance <= 272; distance += 17) {
      const s = capture({ ...echo, distance });
      const n = arrival(s);
      expect(valid(s)).toBe(true);
      expect(pulse(s, 0)).toEqual({ phase: '发声', x: 0 });
      expect(pulse(s, n / 2)).toEqual({ phase: '反射', x: distance });
      expect(pulse(s, n)).toEqual({ phase: '已接收', x: 0 });
      for (let i = 0; i <= n; i++) {
        expect(pulse(s, i).x).toBe(pulse(s, n - i).x);
      }
      expect(pulse(s, end).x).toBe(0);
      expect(estimate(s)).toBeCloseTo(distance, 9);
      const plan = soundPlan(s, 'actual');
      expect(plan[1]?.delay).toBeCloseTo(seconds(n), 9);
      expect(plan[1]?.level).toBeLessThan(plan[0]?.level ?? 0);
      expect(soundPlan(s, 'estimate')).toEqual(plan);
      expect(check(s, seconds(n), distance, 0)).toBe('核对正确');
    }
  });
  it('漏除以二时只改变推算的声音和距离，实际回声与波形时刻不变', () => {
    expect(expected(bad)).toEqual({ first: 0.5, second: 170, third: 1 });
    expect(soundPlan(bad, 'estimate')[1]?.delay).toBe(1);
    expect(soundPlan(bad, 'actual')).toEqual(soundPlan(good, 'actual'));
    expect(check(bad, 0.5, 85, 0)).toContain('单程记录');
    expect(check(bad, 0.5, 170, 0)).toContain('单程数');
    expect(check(bad, 0.5, 170, 1)).toBe('核对正确');
    expect(pointRows(bad)[10]).toEqual([
      '0.50 s',
      '已接收',
      '取点',
      '0.00',
      '170.00',
    ]);
    expect(repair(bad)).toEqual(good);
  });
  it('停早、停晚和两个错误意外抵消分开判断，校正保留装置和观察时长', () => {
    expect(ready(mark(at(echo, 5), 5))).toBe(false);
    expect(expected(mark(good, 5))).toEqual({
      first: 0.25,
      second: 42.5,
      third: 2,
    });
    expect(expected(mark(good, 14)).third).toBe(1);
    const cancel = mark(bad, 5);
    expect(check(cancel, 0.25, 85, 0)).toContain('抵消');
    expect(check(cancel, 0.25, 85, 3)).toBe('核对正确');
    expect(repair(cancel)).toEqual(good);
    expect(capture(cancel).mode).toBe(1);
  });
  it('所有可选频率逐帧为完整振动，振幅改变试听的强弱，音调与计数不变', () => {
    for (const frequency of frequencies) {
      for (const amplitude of amplitudes) {
        const s = { ...tone, frequency, amplitude };
        for (let n = 1; n <= end; n++) {
          expect(Number.isInteger(cycles(s, n))).toBe(true);
          expect(cycles(s, n) / seconds(n)).toBeCloseTo(frequency, 9);
        }
        expect(measured(s)).toBe(frequency);
        expect(soundPlan(s, 'actual')[0]).toMatchObject({
          hz: frequency,
          level: amplitude * 0.001,
        });
      }
    }
  });
  it('把两秒计为一秒时估计音高翻倍，一秒时记录恰好正确，半秒时偏低', () => {
    expect(ready(at(tone, 9))).toBe(false);
    expect(check(at(octave, 10), 220, 220, 2)).toBe('核对正确');
    expect(check(at(octave, 20), 440, 440, 0)).toBe('核对正确');
    expect(check(octave, 880, 880, 1)).toBe('核对正确');
    expect(check(octave, 440, 880, 1)).toContain('完整振动');
    expect(soundPlan(octave, 'actual')[0]?.hz).toBe(440);
    expect(soundPlan(octave, 'estimate')[0]?.hz).toBe(880);
    expect(repair(at(octave, 30)).tick).toBe(30);
    expect(estimate(repair(octave))).toBe(440);
  });
  it('固定听者一秒后收到首个波面，正负速度分别压缩和拉开前方波面', () => {
    expect(ready(at(moving, 19))).toBe(false);
    for (let velocity = -120; velocity <= 120; velocity += 5) {
      const s = at({ ...moving, velocity }, 20);
      expect(ready(s)).toBe(true);
      const space = (speed - velocity) * waveStep(s);
      expect((44 * speed) / space).toBeCloseTo(heard(s), 9);
      expect(Math.sign(heard(s) - s.frequency)).toBe(Math.sign(velocity));
      expect(soundPlan(s, 'actual')[0]?.hz).toBe(heard(s));
      expect(soundPlan(mistake(s), 'estimate')[0]?.hz).toBe(
        heard(s, -velocity),
      );
    }
    const lost = mistake(at(moving, end));
    expect(check(lost, 534.29, 374, 2)).toBe('核对正确');
    expect(check(lost, 374, 534.29, 1)).toContain('现场速度');
    expect(check(at({ ...lost, velocity: -60 }, 20), 374, 534.29, 1)).toBe(
      '核对正确',
    );
  });
  it('能听学生实际提交的数值，超范围、未提交或未观察的数据不生成试听', () => {
    const a = grade(bad, { first: 0.5, second: 119, third: 1 });
    expect(soundPlan(a, 'student')[1]?.delay).toBeCloseTo(0.7, 10);
    const b = grade(octave, { first: 880, second: 660, third: 1 });
    expect(soundPlan(b, 'student')[0]?.hz).toBe(660);
    expect(canHearAnswer(b)).toBe(true);
    for (const s of [
      octave,
      bad,
      grade(bad, { first: 0.5, second: 700, third: 1 }),
      grade(octave, { first: 880, second: 0, third: 0 }),
      grade(octave, { first: 880, second: 1850, third: 0 }),
    ]) {
      expect(soundPlan(s, 'student')).toEqual([]);
    }
    expect(soundPlan(echo, 'estimate')).toEqual([]);
  });
  it('拖墙、时间、波形游标、振幅与车速各自吸附到有效范围', () => {
    expect(target(good, 367, 111)).toBe('distance');
    expect(snap(good, 'distance', 640, 111)).toBe(170);
    expect(target(good, 365, 314)).toBe('mark');
    expect(snap(good, 'mark', 365, 314)).toBe(10);
    expect(target(at(echo, 4), 365, 314)).toBeUndefined();
    expect(target(echo, 760, 459)).toBe('tick');
    expect(snap(echo, 'tick', 578, 459)).toBe(20);
    expect(target(tone, 979, 70)).toBe('amplitude');
    expect(snap(tone, 'amplitude', 979, 70)).toBe(100);
    expect(target(moving, 326, 201)).toBe('velocity');
    expect(snap(moving, 'velocity', 326, 201)).toBe(-60);
  });
  it('校正或切换参数清空旧作答，拒绝非法游标、挡位及无效的暂存状态', () => {
    const a = grade(bad, expected(bad));
    expect(valid(a)).toBe(true);
    expect(fresh(a).mark).toBeUndefined();
    expect(operate(a, { kind: 'distance', value: 170 })).toMatchObject({
      seen: 0,
      tick: 0,
      mark: undefined,
      answer: undefined,
    });
    expect(at(a, 9).answer).toBeUndefined();
    expect(mark(a, 12).answer).toBeUndefined();
    expect(mark(echo, 1)).toBe(echo);
    expect(operate(a, { kind: 'velocity', value: 70 })).toBe(a);
    expect(grade(echo, expected(echo))).toBe(echo);
    for (const s of [
      { ...a, task: 4 },
      { ...a, distance: 83 },
      { ...tone, frequency: 221 },
      { ...moving, velocity: 121 },
      { ...tone, amplitude: 99 },
      { ...a, tick: 41 },
      { ...a, seen: 4 },
      { ...a, mark: 0 },
      { ...a, mode: 2 },
      { ...a, answer: { first: NaN, second: 3, third: 0 } },
      { ...octave, answer: { first: 880, second: 880, third: 3 } },
    ]) {
      expect(valid(s)).toBe(false);
    }
  });
  it('两组同步回看只显示当时的状态，隐藏后续游标、答案及估值', () => {
    const a = grade(bad, expected(bad));
    expect(acousticsView(a, 5)?.state).toEqual(at(mistake(echo), 5));
    expect(acousticsView(a, 5)?.data[3]).toBe('待测');
    expect(acousticsView(a, 10)?.data[3]).toBe('170.00 m');
    expect(acousticsView(a, 10)?.state.answer).toBeUndefined();
    expect(acousticsView(a, 41)).toBeUndefined();
    expect(acousticsContrast(a, good, 10)).toContain('几个单程');
    expect(acousticsContrast(a, octave, 10)).toBe('');
    expect(acousticsContrast(a, at(echo, 1), 10)).toBe('');
  });
  it('刷新能恢复当前作答，换组保留教师起点，退出恢复原问题', async () => {
    const scope = effectScope();
    try {
      const question = ref('原问题');
      const desk = scope.run(() => useAcoustics('echo', question));
      desk?.choose(0);
      desk?.act({ kind: 'distance', value: 170 });
      desk?.remember();
      desk?.act({ kind: 'capture' });
      desk?.check({ first: 1, second: 170, third: 0 });
      await nextTick();
      const copy = scope.run(() => useAcoustics('echo', question));
      expect(copy?.state.value?.answer?.second).toBe(170);
      copy?.reset();
      expect(copy?.state.value).toEqual({ ...echo, distance: 170 });
      copy?.restore();
      await nextTick();
      expect(question.value).toBe('原问题');
    } finally {
      scope.stop();
    }
  });
  it('一秒观测和零速时，记录与现场一致，不标成记录有误', () => {
    const rows = [
      { acoustics: at(octave, 20) },
      { acoustics: at(mistake({ ...moving, velocity: 0 }), 20) },
    ];
    expect(acousticsSummary(rows)).not.toContain('记录有误');
    expect(acousticsSummary([...rows, { acoustics: mark(bad, 5) }])).toContain(
      '记录有误 1 次',
    );
  });
  it('离线报告的音频保留间隔与学生原始频率，异常状态不生成声音', () => {
    const decode = (state: Acoustics) => {
      const data = recording(state, 'student');
      const raw = atob(data?.split(',')[1] ?? '');
      const buffer = Uint8Array.from(raw, (c) => c.charCodeAt(0));
      const view = new DataView(buffer.buffer);
      expect(raw.slice(0, 4)).toBe('RIFF');
      expect(view.getUint32(4, true)).toBe(raw.length - 8);
      expect(view.getUint32(24, true)).toBe(12000);
      return (sample: number) => view.getInt16(44 + sample * 2, true);
    };
    const toneAt = decode(grade(octave, { first: 880, second: 660, third: 1 }));
    let periods = 0;
    for (let i = 0; i < 6000; i++) {
      if (toneAt(i) <= 0 && toneAt(i + 1) > 0) {
        periods++;
      }
    }
    expect(periods).toBe(330);
    const ping = decode(grade(bad, { first: 0.5, second: 119, third: 1 }));
    expect(ping(6001)).toBe(0);
    expect(ping(8401)).not.toBe(0);
    expect(recording(bad, 'student')).toBeUndefined();
    expect(
      recording({ ...echo, distance: Infinity }, 'actual'),
    ).toBeUndefined();
  });
  it('导出呈现学生错误原值和逐点声程，普通记录的作图排除声波实操', () => {
    const a = {
      group: '第一组',
      question: tasks[0][1],
      prediction: '只算一次',
      thought: '忽略了回程',
      note: '复测',
      inquiry: initialInquiry('echo'),
      acoustics: grade(bad, { first: 0.5, second: 119, third: 1 }),
    } as Trial;
    const rows = [
      a,
      { ...a, acoustics: grade(good, expected(good)) },
      { ...a, acoustics: undefined },
    ];
    expect(entryColumns(a, [])).toEqual(acousticsColumns);
    expect(entryData(a)[2]).toContain('119 m');
    expect(acousticsSummary(rows)).toContain('核对正确 1 / 2 份');
    expect(seriesFor(rows)[0]?.points).toHaveLength(1);
    const csv = experimentTable(rows, false);
    const html = lessonReport('声波', acousticsColumns, [], rows, []);
    expect(
      new Set(csv.split('\r\n').map((row) => row.split('","').length)).size,
    ).toBe(1);
    for (const doc of [csv, html]) {
      expect(doc).toContain('累计声程 / m');
      expect(doc).toContain('忽略了回程');
      expect(doc).toContain('119 m');
      expect(doc).toContain('按记录估得 170.00 m');
    }
  });
});
