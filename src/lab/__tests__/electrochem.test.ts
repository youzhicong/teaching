import type { Cell, Toggle } from '../electrochem/model';
import type { Trial } from '../workshop/lesson-log';

import { effectScope, nextTick, ref } from 'vue';

import { describe, expect, it } from 'vitest';

import { topics } from '../course/catalog';
import { seriesFor } from '../course/plot/data';
import { target } from '../electrochem/draw';
import {
  amps,
  analysis,
  blocked,
  circuit,
  end,
  expected,
  firstTask,
  grade,
  masses,
  operate,
  pairs,
  prepare,
  reaction,
  ready,
  tasks,
  valid,
  verdict,
} from '../electrochem/model';
import {
  cellColumns,
  cellContrast,
  cellSummary,
  cellView,
  intervalRows,
} from '../electrochem/record';
import { useCell } from '../electrochem/use-cell';
import { initialInquiry } from '../workshop/inquiry';
import {
  entryColumns,
  entryData,
  experimentTable,
} from '../workshop/lesson-log';
import { lessonReport } from '../workshop/lesson-report';

const metals = prepare(0);
const redox = prepare(1);
const battery = prepare(2);
const power = prepare(3);
function set(s: Cell, kind: 'back' | 'clear' | 'five' | 'step' | Toggle) {
  return operate(s, { kind });
}
const step = (s: Cell) => set(s, 'step');
const five = (s: Cell) => set(s, 'five');
const pair = (s: Cell, value: number) => operate(s, { kind: 'pair', value });
const current = (s: Cell, value: number) => operate(s, { kind: 'amp', value });
function check(s: Cell, first: number, second: number, third = 0) {
  return verdict(grade(s, { first, second, third }));
}
describe('金属置换和电化学', () => {
  it('四课共用操作台，其他课不启用，互斥的设置不会混入', () => {
    expect(
      ['metals', 'redox', 'battery', 'electrolysis', 'rust', 'other'].map(
        firstTask,
      ),
    ).toEqual([0, 1, 2, 3, undefined, undefined]);
    expect([metals, redox, battery, power].every(valid)).toBe(true);
    expect(pair(power, 1)).toBe(power);
    expect(set(battery, 'mask')).toBe(battery);
    expect(set(power, 'bridge')).toBe(power);
    expect(current(battery, 2)).toBe(battery);
    expect(set(metals, 'reverse')).toBe(metals);
    expect(set(redox, 'closed')).toBe(redox);
    expect(pair(redox, 100)).toBe(redox);
    expect(current(power, 0.3)).toBe(power);
  });
  it('八种片与盐组合，核对产物、接触证据、电子守恒、质量差与反应限度', () => {
    const outcomes = [
      [2, 1],
      [3, 1],
      [0, 2],
      [2, 1],
      [0, 2],
      [0, 3],
      [1, 1],
      [0, 2],
    ];
    for (const [i, [a, b]] of pairs.entries()) {
      const sample = five(pair(metals, i));
      const reactionState = five(pair(redox, i));
      const r = reaction(reactionState);
      const [deposit, proof] = outcomes[i] ?? [];
      expect(expected(sample)).toEqual({
        first: deposit,
        second: proof,
        third: 0,
      });
      expect(r.used).toBe(deposit ? 10 : 0);
      expect(r.transfer).toBe(r.used * (b === 3 ? 1 : 2));
      expect(r.net).toBeCloseTo(
        r.used * masses[b] - (r.transfer * masses[a]) / 2,
        9,
      );
      expect(reaction(five(reactionState)).net).toBe(r.net);
      expect(verdict(grade(reactionState, expected(reactionState)))).toBe(
        '核对正确',
      );
      expect(end(five(sample))).toBe(true);
    }
  });
  it('隔离与活动性不足是两个原因，去膜后才有变化，取出仍保留原有沉积', () => {
    const isolated = step(set(metals, 'mask'));
    expect(check(isolated, 0, 2)).toContain('接触证据');
    expect(check(isolated, 0, 0)).toBe('核对正确');
    const active = step(set(isolated, 'mask'));
    const removed = five(set(active, 'left'));
    expect(reaction(removed)).toMatchObject({ contact: 1, used: 2 });
    expect(check(removed, 2, 1)).toBe('核对正确');
    expect(check(step(pair(metals, 2)), 0, 2)).toBe('核对正确');
    expect(reaction(set(removed, 'clear')).used).toBe(0);
    expect(reaction(pair(removed, 1)).used).toBe(0);
    expect(intervalRows(removed)[0]?.[2]).toContain('隔离膜');
    expect(intervalRows(removed)[2]?.[4]).toBe('+15.40');
    expect(reaction(active, 0.5).used).toBe(3);
    expect(reaction(removed, 0.9).used).toBe(2);
  });
  it('铜换银按一价处理，锌换铜有析出但减重', () => {
    const silver = five(pair(redox, 1));
    expect(check(silver, 20, 760.95, 3)).toContain('银离子');
    expect(check(silver, 10, 1078.7, 3)).toContain('净变化');
    expect(check(silver, 10, 760.95, 3)).toBe('核对正确');
    expect(analysis(silver)).toContain('Cu + 2Ag⁺ → Cu²⁺ + 2Ag');
    expect(check(step(redox), 4, -3.66, 1)).toBe('核对正确');
    expect(check(step(redox), 4, -3.66, 3)).toContain('金属原子');
  });
  it('锌铜原电池的表针可以反偏，反接表笔不会改变反应或盐桥迁移', () => {
    const normal = five(battery);
    const reversed = five(set(battery, 'reverse'));
    expect(circuit(normal)).toMatchObject({
      elapsed: 150,
      total: 75,
      net: 75,
      current: 0.5,
    });
    expect(circuit(reversed)).toEqual({ ...circuit(normal), current: -0.5 });
    expect(circuit(normal).left).toBeCloseTo(-25.41, 2);
    expect(check(reversed, 2, 2, -0.5)).toContain('表笔');
    expect(check(reversed, 1, 2, -0.5)).toContain('阳离子');
    expect(check(reversed, 1, 1, -0.5)).toBe('核对正确');
    for (const key of ['left', 'right', 'bridge', 'closed'] as const) {
      const off = step(set(reversed, key));
      expect(blocked(off.task, off.now)).toBeTruthy();
      expect(circuit(off, 0.7)).toMatchObject({
        current: 0,
        elapsed: 150,
        net: 75,
      });
      expect(check(off, 0, 0, 0)).toBe('核对正确');
      expect(circuit(step(set(off, key))).net).toBe(90);
    }
  });
  it('电解分段计量只算闭路，反接电源后两片得失相反，退一步不改更早时段', () => {
    const first = five(power);
    const gap = step(set(first, 'closed'));
    const reversed = five(set(set(gap, 'closed'), 'reverse'));
    expect(circuit(gap)).toMatchObject({
      elapsed: 150,
      current: 0,
      total: 150,
    });
    expect(circuit(reversed)).toMatchObject({
      elapsed: 300,
      current: -1,
      total: 300,
      net: 0,
      right: 0,
    });
    expect(check(reversed, 330, 0, 0)).toContain('通电时间');
    expect(check(reversed, 300, 98.8, 300)).toContain('逐段');
    expect(check(reversed, 300, 0, 0)).toBe('核对正确');
    const last = step(current(reversed, 2));
    expect(check(last, 330, -19.76, -60)).toBe('核对正确');
    expect(circuit(set(last, 'back'))).toMatchObject({
      net: 0,
      elapsed: 300,
      current: -2,
    });
    expect(circuit(first).right).toBeCloseTo(49.4, 2);
    expect(circuit(five(first)).right).toBeCloseTo(98.8, 2);
    expect(circuit(last, 0.5).net).toBe(-90);
    expect(circuit(last).net).toBe(-60);
  });
  it('电流与时间全部档位同原课公式一致，断路与调换不会追改先前段', () => {
    for (const a of amps) {
      let s = current(power, a);
      for (let i = 1; i <= 20; i++) {
        s = step(s);
        const q = circuit(s);
        expect(q.right).toBeCloseTo(
          topics.electrolysis?.read(30 * i, a) ?? -1,
          9,
        );
        expect(q.left).toBe(-q.right);
        expect(circuit(set(s, 'reverse')).net).toBe(q.net);
        expect(circuit(five(set(s, 'right'))).net).toBe(q.net);
      }
      expect(end(s)).toBe(true);
      expect(step(s)).toBe(s);
    }
  });
  it('限制存档数据、作答与进度，避免无效输入变为正确答案', () => {
    const ok = grade(step(metals), { first: 2, second: 1, third: 0 });
    expect(valid(ok)).toBe(true);
    expect(grade(metals, expected(metals))).toBe(metals);
    expect(grade(ok, { first: 1.5, second: 1, third: 0 })).toBe(ok);
    expect(valid({ ...ok, history: [] })).toBe(false);
    expect(
      valid({ ...ok, history: Array.from({ length: 11 }, () => metals.now) }),
    ).toBe(false);
    expect(valid({ ...ok, answer: { first: NaN, second: 1, third: 0 } })).toBe(
      false,
    );
    expect(valid({ ...power, now: { ...power.now, amp: Infinity } })).toBe(
      false,
    );
    expect(valid({ ...battery, history: [power.now] })).toBe(false);
    expect(ready(step(metals))).toBe(true);
    expect(step(ok).answer).toBeUndefined();
  });
  it('首处差异只检查已经回放的操作，分清反接表笔与反接电源', () => {
    const base = step(battery);
    const a = step(set(base, 'reverse'));
    const b = step(base);
    expect(cellContrast(a, b, 1)).toContain('操作相同');
    expect(cellContrast(a, b, 2)).toContain('30～60 s · 调换表笔');
    expect(cellContrast(a, b, 3)).toBe('');
    expect(cellContrast(step(power), step(set(power, 'reverse')), 1)).toContain(
      '调换电源',
    );
    expect(cellContrast(step(set(battery, 'bridge')), b, 1)).toContain(
      '传递电荷',
    );
    expect(
      cellContrast(step(set(set(battery, 'closed'), 'bridge')), b, 1),
    ).toContain('多项条件');
  });
  it('同步回看逐段取当时装置，未展示的作答与后续操作不外泄', () => {
    const sample = step(set(step(set(metals, 'mask')), 'mask'));
    const saved = grade(sample, expected(sample));
    expect(cellView(saved, -1)).toBeUndefined();
    expect(cellView(saved, 3)).toBeUndefined();
    expect(cellView(saved, 0)?.state.now.mask).toBe(true);
    expect(cellView(saved, 1)?.state.answer).toBeUndefined();
    expect(cellView(saved, 1)?.data).toContain('0.00 mg');
    expect(cellView(saved, 2)?.data).toContain('+15.40 mg');
    expect(saved.answer).toBeTruthy();
    expect(target(metals, 335, 197)).toBe('left');
    expect(target(battery, 352, 193)).toBe('bridge');
    expect(target(power, 352, 193)).toBeUndefined();
    expect(target(power, 503, 51)).toBe('closed');
    expect(target(power, 352, 51)).toBe('reverse');
  });
  it('设置全班起点，换组清空答案、保留已做时段，刷新和退出不覆盖原问题', async () => {
    const scope = effectScope();
    try {
      const question = ref('哪个电极增重？');
      const desk = scope.run(() => useCell('electrolysis', question));
      desk?.choose(3);
      desk?.act({ kind: 'step' });
      desk?.remember();
      desk?.act({ kind: 'five' });
      desk?.check({ first: 180, second: 59.28, third: 180 });
      await nextTick();
      const copy = scope.run(() => useCell('electrolysis', question));
      expect(copy?.state.value?.answer?.first).toBe(180);
      copy?.reset();
      expect(copy?.state.value?.history).toHaveLength(1);
      expect(copy?.state.value?.answer).toBeUndefined();
      copy?.choose(2);
      expect(copy?.start.value).toBeUndefined();
      copy?.restore();
      await nextTick();
      expect(question.value).toBe('哪个电极增重？');
    } finally {
      scope.stop();
    }
  });
  it('原课与分段数据混合导出，保留各段接法并排除错误拟合', () => {
    const a = {
      group: '乙组',
      question: tasks[3][1],
      prediction: '会恢复原重',
      thought: '表走了但断路',
      note: '按段求和',
      inquiry: initialInquiry('electrolysis'),
      cell: grade(five(power), { first: 150, second: 49.4, third: 150 }),
    } as Trial;
    const rows = [
      a,
      { ...a, cell: step(set(five(power), 'left')) },
      { ...a, cell: undefined },
    ];
    expect(entryColumns(a, [])).toEqual(cellColumns);
    expect(entryData(a)[2]).toContain('49.4 mg');
    expect(cellSummary(rows)).toContain('核对正确 1 / 1 份');
    expect(seriesFor(rows)[0]?.points).toHaveLength(1);
    const csv = experimentTable(rows, false);
    expect(
      new Set(csv.split('\r\n').map((line) => line.split('","').length)).size,
    ).toBe(1);
    for (const doc of [csv, lessonReport('电解', cellColumns, [], rows, [])]) {
      expect(doc).toContain('左片未浸入');
      expect(doc).toContain('B 接负');
      expect(doc).toContain('49.40');
      expect(doc).toContain('按段求和');
    }
  });
});
