import type { Place, Weighing } from '../weigh/model';
import type { Trial } from '../workshop/lesson-log';

import { nextTick, ref } from 'vue';

import { describe, expect, it } from 'vitest';

import { seriesFor } from '../course/plot/data';
import { items, riderX, target } from '../weigh/draw';
import {
  advice,
  analysis,
  angle,
  available,
  direction,
  judge,
  operate,
  prepare,
  read,
  response,
  specimen,
} from '../weigh/model';
import { scaleColumns, scaleDetails, scaleSummary } from '../weigh/record';
import { useWeigh } from '../weigh/use-weigh';
import { initialInquiry } from '../workshop/inquiry';
import {
  entryColumns,
  entryData,
  experimentTable,
} from '../workshop/lesson-log';
import { lessonReport } from '../workshop/lesson-report';
function place(s: Weighing, index: number, to: Place) {
  return operate(s, { kind: 'move', index, to });
}
function rider(s: Weighing, ticks: number) {
  return operate(s, { kind: 'rider', ticks });
}
function weigh(s: Weighing, weights: number[], ticks: number) {
  let state = place(s, -1, 1);
  for (const i of weights) {
    state = place(state, i, 2);
  }
  return rider(state, ticks);
}
describe('托盘天平称量', () => {
  it('按学科和课例开放对应任务', () => {
    expect(available('balance')).toEqual([0, 1, 2]);
    expect(available('density')).toEqual([3, 5, 0, 1, 2]);
    expect(available('liquiddensity')).toEqual([4, 0, 1, 2]);
    expect(available('labtools')).toEqual([0, 1, 2, 6]);
    expect(available('meniscus')).toEqual([6]);
    expect(available('chemicalbalance')).toEqual([]);
  });
  it('游码按整数格移动，同一枚砝码只能在一个地方', () => {
    const a = prepare();
    for (const v of [-1, 26, 1.2, Number.NaN, Infinity]) {
      expect(rider(a, v)).toBe(a);
    }
    expect(place(a, 5, 1)).toBe(a);
    const b = place(a, 1, 2);
    const c = place(b, 1, 1);
    expect(read(c)).toMatchObject({ left: 100, right: 0 });
    expect(read(b)).toMatchObject({ left: 0, right: 100 });
    expect(read(place(c, 1, 0)).empty).toBe(true);
    expect(riderX(rider(a, 25)) - riderX(a)).toBeCloseTo(440);
    expect(items(c, angle(c))).toHaveLength(6);
    expect([target(200, 100), target(800, 100), target(300, 400)]).toEqual([
      1, 2, 0,
    ]);
  });
  it('左重向左倾，右重向右倾，相邻游码格只有居中时能读数', () => {
    const mid = weigh(prepare(), [0], 12);
    expect(analysis(mid)).toBe('50.0 g + 2.4 g = 52.4 g');
    expect(read(mid).complete).toBe(true);
    expect(angle(mid)).toBe(0);
    expect(angle(rider(mid, 11))).toBeLessThan(0);
    expect(angle(rider(mid, 13))).toBeGreaterThan(0);
    expect(direction(rider(mid, 11))).toBe('左盘下沉');
    expect(direction(rider(mid, 13))).toBe('右盘下沉');
    expect(read(rider(mid, 13)).reading).toBeUndefined();
    expect(response(judge(mid, { mass: 50 }))).toContain('漏读游码');
    const correct = judge(mid, { mass: 52.4 });
    expect(response(correct)).toContain('称量正确');
    expect(rider(correct, 11).answer).toBeUndefined();
    expect(operate(mid, { kind: 'swap' })).toBe(mid);
  });
  it('三份未知样品均可用现有砝码和最小刻度称出', () => {
    let s = prepare();
    for (const [name, weights, ticks, mass] of [
      ['A', [0], 12, 52.4],
      ['B', [1, 3, 4], 18, 38.6],
      ['C', [0, 2], 16, 73.2],
    ] as const) {
      expect(specimen(s)).toBe('样品 ' + name);
      const t = weigh(s, [...weights], ticks);
      expect(read(t).reading).toBe(mass * 5);
      expect(read(t).complete).toBe(true);
      s = operate(s, { kind: 'swap' });
    }
    expect(specimen(s)).toBe('样品 A');
  });
  it('样品在右盘时要减游码，交换位置后可按常规称量', () => {
    const reversed = prepare(1);
    expect(analysis(reversed)).toBe('50.0 g − 2.4 g = 47.6 g');
    expect(read(reversed)).toMatchObject({ level: true, standard: false });
    expect(response(judge(reversed, { mass: 52.4 }))).toContain('游码加反');
    expect(response(judge(reversed, { mass: 47.6 }))).toContain('摆放不规范');
    const fixed = weigh(operate(reversed, { kind: 'empty' }), [1, 2, 4], 13);
    expect(analysis(fixed)).toBe('45.0 g + 2.6 g = 47.6 g');
    expect(read(fixed).complete).toBe(true);
  });
  it('带着 1 g 游码调平会多读 1 g，调零后恢复正确示数', () => {
    const a = prepare(2);
    expect(read(a)).toMatchObject({ level: true, empty: true });
    expect(advice(a)).toContain('1.0 g');
    expect(operate(a, { kind: 'zero' })).toBe(a);
    const b = weigh(a, [0], 17);
    expect(analysis(b)).toContain('偏大 1.0 g');
    expect(response(judge(b, { mass: 53.4 }))).toContain('零点异常');
    expect(operate(b, { kind: 'zero' })).toBe(b);
    const empty = rider(operate(b, { kind: 'empty' }), 0);
    expect(direction(empty)).toBe('左盘下沉');
    let adjusted = empty;
    for (let i = 0; i < 5; i++) {
      adjusted = operate(adjusted, { kind: 'nut', direction: 1 });
    }
    expect(adjusted).toEqual(operate(empty, { kind: 'zero' }));
    expect(read(weigh(adjusted, [0], 12)).complete).toBe(true);
  });
  it('放大时冻结天平，分别检查游码、质量和密度', () => {
    const s = weigh(prepare(3), [0, 1, 4], 15);
    const t = operate(s, { kind: 'blind' });
    expect(t.blind).toBe(true);
    expect(rider(t, 0)).toBe(t);
    expect(read(t)).toMatchObject({ net: 390, volume: 10, density: 7.8 });
    expect(judge(t, { mass: 78, density: 7.8 })).toBe(t);
    expect(judge(t, { mass: Infinity, rider: 3, density: 7.8 })).toBe(t);
    expect(
      response(judge(t, { mass: 78, rider: 3.2, density: 7.8 })),
    ).toContain('游码读数偏大');
    expect(response(judge(t, { mass: 78, rider: 3, density: 1.95 }))).toContain(
      '质量正确',
    );
    expect(response(judge(t, { mass: 78, rider: 3, density: 7.8 }))).toContain(
      '质量和密度均正确',
    );
  });
  it('只有第一次规范称量才可倒出，倒出 50 mL 后不能再倒', () => {
    const a = prepare(4);
    expect(operate(a, { kind: 'pour' })).toBe(a);
    const b = weigh(a, [0, 1, 3], 0);
    expect(judge(b, { mass: 80 })).toBe(b);
    expect(read(b)).toMatchObject({ complete: false, standard: true });
    const poured = operate(b, { kind: 'pour' });
    expect(direction(poured)).toBe('右盘下沉');
    expect(operate(poured, { kind: 'pour' })).toBe(poured);
    const after = place(place(poured, 0, 0), 3, 0);
    expect(read(after)).toMatchObject({
      actual: 100,
      net: 300,
      density: 1.2,
      complete: true,
    });
    expect(response(judge(after, { mass: 80, density: 1.6 }))).toContain(
      '扣除烧杯',
    );
    expect(response(judge(after, { mass: 60, density: 1.2 }))).toContain(
      '均正确',
    );
    expect(scaleDetails(after)).toContain('倒出前 80.0 g');
  });
  it('倒出量从 10 到 50 mL 时质量守恒，所有体积都能用现有砝码复测', () => {
    const s = weigh(prepare(4), [0, 1, 3], 0);
    for (const volume of [0, 9, 10.5, 51, Infinity, Number.NaN]) {
      expect(operate(s, { kind: 'pour', volume })).toBe(s);
    }
    for (let volume = 10; volume <= 50; volume++) {
      const poured = operate(s, { kind: 'pour', volume });
      const t = read(poured);
      expect(t.net + t.actual).toBe(400);
      expect(t.net / 5).toBeCloseTo(volume * 1.2);
      expect(t.density).toBe(1.2);
      const total = Math.floor(t.actual / 25) * 5;
      let left = total;
      const indices = [50, 20, 20, 10, 5].flatMap((w, i) => {
        if (left < w) {
          return [];
        }
        left -= w;
        return [i];
      });
      const final = weigh(
        operate(poured, { kind: 'empty' }),
        indices,
        t.actual - total * 5,
      );
      expect(read(final).complete).toBe(true);
      expect(scaleDetails(final)).toContain('倒出 ' + volume + ' mL');
    }
  });
  it('下一组从相同摆放开始且不沿用上一组作答，刷新后仍可回原题', async () => {
    const question = ref('原课堂');
    const desk = useWeigh('balance', question);
    desk.choose(1);
    desk.act({ kind: 'blind' });
    desk.check({ mass: 52.4, rider: 2.4 });
    desk.remember();
    desk.restore(prepare(0));
    expect(desk.start.value).toBeUndefined();
    desk.restore(prepare(1));
    expect(desk.start.value?.blind).toBe(true);
    desk.reset();
    expect(desk.scale.value?.answer).toBeUndefined();
    await nextTick();
    const copy = useWeigh('balance', question);
    expect(copy.scale.value).toEqual(desk.scale.value);
    expect(copy.start.value?.blind).toBe(true);
    copy.restore();
    await nextTick();
    expect(question.value).toBe('原课堂');
    expect(sessionStorage.getItem('ganxue-weigh-balance')).toBeNull();
  });
  it('表格和离线报告区分指针居中与规范操作，专项记录不混入变量曲线', () => {
    const scale = judge(operate(prepare(1), { kind: 'blind' }), {
      mass: 52.4,
      rider: 2.4,
    });
    const a = {
      scale,
      group: '甲组',
      question: '怎么读？',
      prediction: '加',
      thought: '放反了',
      note: '换盘复测',
      inquiry: initialInquiry('balance'),
    } as Trial;
    const rows = [
      a,
      { ...a, scale: weigh(prepare(), [0], 12) },
      { ...a, scale: undefined },
    ];
    expect(scaleSummary(rows)).toContain('指针居中 2 / 2 次 · 规范完成 1 次');
    expect(entryColumns(a, [])).toEqual(scaleColumns);
    expect(entryData(a)[3]).toContain('47.6 g');
    expect(seriesFor(rows)[0]?.points).toHaveLength(1);
    const csv = experimentTable(rows, false);
    expect(
      new Set(csv.split('\r\n').map((row) => row.split('","').length)).size,
    ).toBe(1);
    const html = lessonReport('天平', ['甲', '乙', '丙', '丁'], [], rows, []);
    for (const doc of [csv, html]) {
      expect(doc).toContain('游码加反');
      expect(doc).toContain('学生读游码 2.4 g');
      expect(doc).toContain('换盘复测');
    }
  });
});
