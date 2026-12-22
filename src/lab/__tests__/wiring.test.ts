import type { Board, Wire } from '../wiring/board';
import type { Trial } from '../workshop/lesson-log';

import { describe, expect, it } from 'vitest';

import { topics } from '../course/catalog';
import {
  connect,
  faultBoard,
  layout,
  lessons,
  pins,
  removeWire,
} from '../wiring/board';
import { dials } from '../wiring/reading';
import { solve } from '../wiring/solve';
import { entryData, experimentTable } from '../workshop/lesson-log';
import { lessonReport } from '../workshop/lesson-report';

function run(b: Board) {
  return solve({ ...b, closed: true });
}
const series = layout('series', 'series');
const single = layout('lamp', 'power');
const parallel = layout('parallel', 'parallel');
const adjust = layout('adjust', 'rheostat');
describe('电路自由接线', () => {
  it('放大表盘以半个最小分度核对，量程外、空值和反偏不可通过', () => {
    const answer = (b: Board, A: string, V: string) =>
      dials(run(b), { A, V, checked: true });
    expect(answer(adjust, '0.325', '2.9').map((d) => d.valid)).toEqual([
      true,
      true,
    ]);
    expect(answer(adjust, '0.326', '2.89').map((d) => d.valid)).toEqual([
      false,
      false,
    ]);
    expect(answer(single, '', '6.01').map((d) => d.valid)).toEqual([
      false,
      false,
    ]);
    expect(answer(faultBoard(single, 2), '0.6', '6')[0]?.unavailable).toContain(
      '反偏',
    );
    expect(
      answer({ ...parallel, second: 5 }, '1.5', '0')[0]?.unavailable,
    ).toContain('量程');
    expect(answer(series, '0.2', '0')[1]?.unavailable).toContain('无有效');
  });
  it('九节课的参考电路都能闭合，四种布置故障均无法蒙混过关', () => {
    expect(Object.keys(lessons)).toHaveLength(9);
    for (const [scene, goal] of Object.entries(lessons)) {
      if (!goal) {
        throw new Error(scene);
      }
      expect(topics[scene]?.subject).toBe('物理');
      const b = layout(goal, scene);
      expect(solve(b).total).toBe(0);
      expect(run(b).pass, scene).toBe(true);
      for (const i of [0, 1, 2, 3]) {
        const m = run(faultBoard(b, i));
        expect(m.pass, scene + ' ' + i).toBe(false);
        expect(m.status).toMatch(/回路未通|反偏|短接|短路|无负载电流/);
      }
    }
  });
  it('串联、并联和分压与课例公式相符', () => {
    const first = run(series);
    expect(first.total).toBeCloseTo(0.2);
    expect(first.first).toBeCloseTo(first.second);
    expect(first.ammeter).toBeCloseTo(first.first);
    expect(first.otherPower).toBeCloseTo(first.power * 2);
    const second = run(parallel);
    expect(second.first).toBeCloseTo(0.6);
    expect(second.second).toBeCloseTo(0.3);
    expect(second.first + second.second).toBeCloseTo(second.total);
    const third = run(layout('divider', 'voltmeter'));
    expect(third.voltmeter).toBeCloseTo(4);
    expect(third.ammeter).toBeCloseTo(0.4);
    expect(run({ ...parallel, second: 5 }).status).toContain('超量程');
    expect(run({ ...parallel, second: 5, volts: 3 }).pass).toBe(true);
  });
  it('接线顺序与拖动方向不改变结果，表头反接则读数反号', () => {
    const rewired: Wire[] = single.wires.map(([a, b]) => [b, a]);
    const m = run({ ...single, wires: rewired.reverse() });
    expect(m.ammeter).toBeCloseTo(0.6);
    expect(m.voltmeter).toBeCloseTo(6);
    expect(m.pass).toBe(true);
    const reverse = run(faultBoard(single, 2));
    expect(reverse.ammeter).toBeCloseTo(-0.6);
    expect(reverse.status).toBe('仪表反偏');
    const swapped = run({
      ...single,
      wires: [...single.wires.slice(0, -2), ['L1', 'V-'], ['L2', 'V+']],
    });
    expect(swapped.voltmeter).toBeCloseTo(-6);
    expect(swapped.status).toBe('仪表反偏');
  });
  it('变阻器连续调节后甲灯变暗，伏安法测得的电阻保持不变', () => {
    for (const volts of [1.5, 3, 4.5, 6]) {
      for (let r = 1; r <= 40; r++) {
        const result = run({ ...adjust, rheostat: r, volts });
        const expected = volts / (10 + r);
        expect(result.pass).toBe(true);
        expect(result.ammeter).toBeCloseTo(expected);
        expect(result.voltmeter).toBeCloseTo(expected * 10);
        expect(result.power).toBeCloseTo(10 * expected ** 2);
      }
    }
  });
  it('换一种拓扑仍能工作，电流表也可以放在干路的回流端', () => {
    const b: Board = {
      ...parallel,
      wires: [
        ['P+', 'S1'],
        ['S2', 'L2'],
        ['L2', 'K2'],
        ['K1', 'L1'],
        ['L1', 'A+'],
        ['A-', 'P-'],
      ],
    };
    expect(run(b).pass).toBe(true);
    expect(run(b).ammeter).toBeCloseTo(0.9);
    const branch = connect(removeWire(b, 2), 'S2', 'K2');
    expect(run(branch).pass).toBe(true);
    const onlyOne = connect(removeWire(b, 3), 'K1', 'P-');
    expect(run(onlyOne).status).toContain('检查电流表');
    expect(run(onlyOne).ammeter).toBeCloseTo(0.6);
  });
  it('支持混联，浮空支路不产生电流或虚假读数', () => {
    const wires: Wire[] = [
      ['P+', 'S1'],
      ['S2', 'R1'],
      ['R2', 'K1'],
      ['K1', 'L1'],
      ['L2', 'K2'],
      ['K2', 'P-'],
      ['L1', 'V+'],
      ['L2', 'V-'],
    ];
    const m = run({ ...series, wires });
    expect(m.voltmeter).toBeCloseTo(2.4);
    expect(m.first).toBeCloseTo(0.24);
    expect(m.second).toBeCloseTo(0.12);
    expect(m.rheostat).toBeCloseTo(0.36);
    expect(m.total).toBeCloseTo(0.36);
    expect(m.ammeter).toBeNull();
    expect(
      run({
        ...series,
        wires: [
          ['V+', 'K1'],
          ['V-', 'L2'],
        ],
      }).voltmeter,
    ).toBeNull();
    const three = run({
      ...series,
      wires: [
        ...series.wires.slice(0, 2),
        ['A-', 'R1'],
        ['R2', 'K1'],
        ['K2', 'L1'],
        ['L2', 'P-'],
      ],
    });
    expect(three.total).toBeCloseTo(0.15);
    expect(three.first).toBeCloseTo(three.rheostat);
  });
  it('短路、旁路、绕过开关和理想电流表并线能区分，重接后不残留异常', () => {
    const trip = connect({ ...single, closed: true }, 'P+', 'P-');
    expect(trip.closed).toBe(false);
    expect(solve(trip).short).toBe(true);
    expect(solve(trip).total).toBe(0);
    expect(run(removeWire(trip, trip.wires.length - 1)).pass).toBe(true);
    const bypass = solve(connect(single, 'S1', 'S2'));
    expect(bypass.total).toBeCloseTo(0.6);
    expect(bypass.status).toContain('开关失去控制');
    const shunt = run(connect(series, 'L1', 'L2'));
    expect(shunt.first).toBe(0);
    expect(shunt.second).toBeCloseTo(0.3);
    const ambiguous = run(connect(single, 'A+', 'A-'));
    expect(ambiguous.ammeter).toBeNull();
    expect(ambiguous.status).toContain('旁路');
    expect(connect(single, 'P+', 'P+')).toBe(single);
    expect(connect(single, 'S1', 'P+')).toBe(single);
  });
  it('任意新增一根线均满足能量守恒，不产生无效示数', () => {
    const contacts = Object.keys(pins) as (keyof typeof pins)[];
    for (const b of [adjust, series, single, parallel]) {
      for (const a of contacts) {
        for (const end of contacts) {
          const m = run(connect(b, a, end));
          expect(m.total * b.volts).toBeCloseTo(
            m.power + m.otherPower + m.rheostat ** 2 * b.rheostat,
            8,
          );
          expect(
            m.flow.every((amps) => amps === null || Number.isFinite(amps)),
          ).toBe(true);
        }
      }
    }
  });
  it('接线与常规记录混排时保留每条线、状态和小组意见', () => {
    const t = {
      group: '第二组',
      question: '排查故障',
      prediction: '灯亮',
      thought: '只亮一盏',
      note: '复查',
      inquiry: { scene: 'series', value: 10, second: 20 },
      wiring: { ...faultBoard(series, 1), closed: true },
    } as Trial;
    const rows = [
      { ...t, wiring: undefined },
      {
        ...t,
        demo: { scene: 'series', index: 0, phase: 'error' } as const,
        wiring: undefined,
      },
      t,
    ];
    expect(entryData(t)[2]).toContain('短接');
    for (const text of [
      experimentTable(rows, false),
      lessonReport('电路', ['一', '二', '三', '四'], [], rows, []),
    ]) {
      expect(text).toContain('甲灯右端—甲灯左端');
      expect(text).toContain('电路状态');
      expect(text).toContain('短接');
      expect(text).toContain('只亮一盏');
      expect(text).toContain('改正方法');
    }
  });
});
