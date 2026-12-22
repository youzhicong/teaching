import type { Desk, Index, Target } from '../colorimetry/model';
import type { Trial } from '../workshop/lesson-log';

import { effectScope, nextTick, ref } from 'vue';

import { describe, expect, it } from 'vitest';

import { litmus, palette, paperColor, phenol } from '../colorimetry/colors';
import { hit, scaleX, spot, xAt } from '../colorimetry/draw';
import {
  analysis,
  assessment,
  bandOf,
  canAnswer,
  firstTask,
  grade,
  mix,
  nextOrder,
  operate,
  prepare,
  sampleAt,
  status,
  tasks,
  usable,
  valid,
} from '../colorimetry/model';
import { colorColumns, colorSummary, sampleRows } from '../colorimetry/record';
import { useColorimetry } from '../colorimetry/use-colorimetry';
import { seriesFor } from '../course/plot/data';
import { initialInquiry } from '../workshop/inquiry';
import {
  entryColumns,
  entryData,
  experimentTable,
} from '../workshop/lesson-log';
import { lessonReport } from '../workshop/lesson-report';

const ids = [0, 1, 2] as const;
const test = (s: Desk, index: Index = s.selected, target: Target = 'paper') =>
  operate(s, { kind: 'test', target, index });
const take = (s: Desk, index: Index) => operate(s, { kind: 'take', index });
const blind = prepare(0);
const acid = prepare(1);
const salts = prepare(2);
const wet = (s: Desk) => operate(s, { kind: 'wet' });
const clean = (s: Desk) => operate(s, { kind: 'clean' });
const retry = (s: Desk) => operate(s, { kind: 'retry' });
const renew = (s: Desk) => operate(s, { kind: 'renew' });
const change = (s: Desk) => operate(s, { kind: 'share' });
const crossed = test(test(blind), 1);
const answer = { band: 3, property: 0, usable: false } as const;

describe('三杯比色与操作误差', () => {
  it('对应三课，共用稀释课的十倍规则，改变原液清空旧颜色', () => {
    expect(
      ['indicator', 'acidscale', 'saltph', 'other'].map(firstTask),
    ).toEqual([0, 1, 2, undefined]);
    for (const initial of [1, 2, 3]) {
      const s = operate(acid, { kind: 'acid', initial });
      expect(ids.map((i) => sampleAt(s, i).ph)).toEqual([
        initial,
        initial + 1,
        initial + 2,
      ]);
    }
    const old = test(acid, 2);
    expect(operate(old, { kind: 'acid', initial: 1 }).rows).toEqual(acid.rows);
    expect(operate(old, { kind: 'acid', initial: 4 })).toBe(old);
    expect(operate(old, { kind: 'acid', initial: 2 })).toBe(old);
  });
  it('混合按净酸当量，酸、碱对称，酸碱恰好中和时不丢失水的贡献', () => {
    expect(mix(7, 2)).toBeCloseTo(3, 7);
    expect(mix(7, 12)).toBeCloseTo(11, 7);
    expect(mix(7, 7)).toBeCloseTo(7, 12);
    expect(mix(12, 2)).toBeCloseTo(14 + Math.log10(0.008), 7);
    expect(mix(2, 12)).toBeCloseTo(-Math.log10(0.008), 7);
    expect(mix(2, 12 + Math.log10(9))).toBeCloseTo(7, 3);
    for (const p of [1, 2, 5, 7, 9, 12, 14]) {
      expect(mix(p, p)).toBeCloseTo(p, 8);
      expect(mix(p, 12) + mix(14 - p, 2)).toBeCloseTo(14, 8);
    }
  });
  it('酸样和中性样酚酞都无色，石蕊可区分，指示剂在独立孔检验', () => {
    expect([2, 7, 9, 12].map((p) => phenol(p).name)).toEqual([
      '无色',
      '无色',
      '浅粉',
      '粉红',
    ]);
    expect([2, 5, 7, 9].map((p) => litmus(p).name)).toEqual([
      '红色',
      '红紫',
      '紫色',
      '蓝色',
    ]);
    const s = test(test(blind, 0, 'litmus'), 0, 'phenol');
    expect(s.rows[0].paper).toBeUndefined();
    expect(test(s, 0, 'litmus')).toBe(s);
    expect(sampleRows(s)[0]?.[2]).toBe('红色 / 无色');
    expect(new Set(palette).size).toBe(15);
    expect(paperColor(4.98)).toBe(palette[5]);
  });
  it('换杯次数决定残液，连续使用同一滴管不反复稀释同杯', () => {
    expect(crossed.rows[1].paper?.ph).toBeCloseTo(3);
    expect(status(crossed.rows[1])).toBe('滴管带液');
    expect(take(crossed, 1)).toBe(crossed);
    const after = test(crossed, 1, 'litmus');
    expect(after.rows[1].litmus).toEqual(crossed.tip);
    expect(take(after, 2).tip?.ph).toBeCloseTo(mix(12, 3), 7);
    expect(test(test(change(blind)), 1).rows[1].paper).toMatchObject({
      ph: 7,
      tainted: false,
    });
    expect(sampleAt(crossed, 1).ph).toBe(7);
    expect(blind.tip).toBeUndefined();
  });
  it('换净滴管不修改原试纸，换纸只清纸面，重做只清本杯', () => {
    const old = test(grade(crossed, answer), 1, 'litmus');
    expect(clean(old).rows[1]).toBe(old.rows[1]);
    expect(test(renew(old)).rows[1].paper?.tainted).toBe(true);
    const corrected = test(renew(clean(old)));
    expect(usable(corrected.rows[1])).toBe(true);
    expect(corrected.rows[1].paper?.ph).toBe(7);
    expect(corrected.rows[1].answer).toBeUndefined();
    expect(corrected.rows[1].litmus?.tainted).toBe(true);
    expect(retry(old).rows[1]).toEqual({ wet: false });
    expect(retry(old).rows[0]).toBe(old.rows[0]);
    expect(retry(old).tip).toEqual({ ph: 7, tainted: false });
  });
  it('水膜让酸碱样品靠近中性，中性读数不变也要识别湿纸', () => {
    for (const i of ids) {
      const s = test(wet(take(blind, i)));
      const c = s.rows[i];
      expect(c.paper?.ph).toBeCloseTo(([3, 7, 11] as const)[i]);
      expect(usable(c)).toBe(false);
      expect(wet(s)).toBe(s);
      expect(status(c)).toBe('试纸预湿');
    }
    const both = test(wet(take(test(blind), 1)));
    expect(both.rows[1].paper?.ph).toBeCloseTo(4);
    expect(status(both.rows[1])).toBe('试纸预湿、滴管带液');
  });
  it('重滴只标记斑点重叠，不给出虚假色阶或保留上一次答案', () => {
    const s = test(clean(grade(crossed, answer)));
    const c = s.rows[1];
    expect(c.paper?.previous).toBeCloseTo(3);
    expect(c.answer).toBeUndefined();
    expect(canAnswer(c)).toBe(false);
    expect(grade(s, answer)).toBe(s);
    expect(sampleRows(s)[1]?.[1]).toBe('重复滴样');
    expect(analysis(s)).not.toContain('纸面');
    expect(canAnswer(test(renew(s)).rows[1])).toBe(true);
  });
  it('分开判断色阶、纸面酸碱性和操作可信度，识别错操作也能答对', () => {
    expect(assessment(grade(crossed, { ...answer, band: 7 }))).toBe('色阶有误');
    expect(assessment(grade(crossed, { ...answer, property: 1 }))).toBe(
      '酸碱性误判',
    );
    expect(assessment(grade(crossed, { ...answer, usable: true }))).toBe(
      '操作判断有误',
    );
    expect(assessment(grade(crossed, answer))).toBe('作答正确');
    for (const band of [-1, 1.2, 15, Infinity, NaN]) {
      expect(grade(crossed, { ...answer, band })).toBe(crossed);
    }
  });
  it('预设盐溶液独立取样，不使用强酸强碱的残液和水膜公式', () => {
    expect(wet(salts)).toBe(salts);
    expect(change(salts)).toBe(salts);
    expect(analysis(salts, 1)).toContain('氯化铵 pH 5.00 · 铵根离子水解');
    expect(sampleRows(test(salts, 2))[0]?.[0]).toContain('乙酸根离子水解');
    for (const i of ids) {
      const s = test(salts, i);
      const a = {
        band: bandOf(sampleAt(s, i).ph),
        property: ([1, 0, 2] as const)[i],
        usable: true,
      };
      expect(grade(s, a)).toBe(s);
      expect(assessment(grade(s, { ...a, ion: i }))).toBe(
        i === 2 ? '作答正确' : '水解判断有误',
      );
      expect(assessment(grade(s, { ...a, ion: a.property }))).toBe('作答正确');
    }
  });
  it('打乱后仍是一酸一中一碱，拒绝重复杯序与损坏的暂存', () => {
    const order = nextOrder(crossed);
    const s = operate(crossed, { kind: 'shuffle', order });
    expect(order).not.toEqual(blind.order);
    expect(new Set(ids.map((i) => sampleAt(s, i).ph))).toEqual(
      new Set([2, 7, 12]),
    );
    expect(s.rows).toEqual(blind.rows);
    expect(valid(grade(crossed, answer))).toBe(true);
    expect(valid({ ...salts, shared: true })).toBe(false);
    expect(valid({ ...s, order: [0, 0, 1] })).toBe(false);
    expect(valid({ ...s, tip: { ph: NaN, tainted: true } })).toBe(false);
    expect(
      valid({ ...s, rows: [{ wet: false, answer }, s.rows[1], s.rows[2]] }),
    ).toBe(false);
  });
  it('杯身、三种滴样位置、十五个色阶与画面坐标一致', () => {
    for (const i of ids) {
      expect(hit(xAt(i), 109)).toEqual({ kind: 'cup', index: i });
      for (const target of ['paper', 'litmus', 'phenol'] as const) {
        const { x, y } = spot(i, target);
        expect(hit(x, y)).toEqual({ kind: 'test', index: i, target });
      }
    }
    for (const [value] of palette.entries()) {
      expect(hit(scaleX(value), 420)).toEqual({ kind: 'band', value });
      expect(hit(scaleX(value) - 26, 420)).toEqual({ kind: 'band', value });
    }
    expect(hit(860, 100)).toBeUndefined();
  });
  it('保留组间起点、清空作答，复位取消未落下的液滴，退出恢复原问题', async () => {
    const scope = effectScope();
    try {
      const question = ref('老师的问题');
      const desk = scope.run(() => useColorimetry('indicator', question));
      if (!desk) {
        throw new Error('比色未加载');
      }
      desk.choose(0);
      expect(question.value).toBe(tasks[0][1]);
      desk.restore(grade(crossed, answer));
      desk.remember();
      await nextTick();
      const copy = scope.run(() => useColorimetry('indicator', question));
      expect(copy?.state.value?.rows[1].answer).toEqual(answer);
      copy?.reset();
      expect(copy?.state.value?.rows[1].answer).toBeUndefined();
      expect(copy?.state.value?.tip).toEqual(crossed.tip);
      copy?.act({ kind: 'test', target: 'phenol', index: 2 });
      expect(copy?.flight.value?.index).toBe(2);
      copy?.act({ kind: 'clean' });
      copy?.reset();
      expect(copy?.flight.value).toBeUndefined();
      expect(copy?.state.value?.selected).toBe(1);
      copy?.choose(1);
      expect(copy?.start.value).toBeUndefined();
      copy?.restore();
      await nextTick();
      expect(question.value).toBe('老师的问题');
      expect(sessionStorage.getItem('ganxue-colorimetry-indicator')).toBeNull();
    } finally {
      scope.stop();
    }
  });
  it('分组报告保留各杯证据和答案，混合记录不将比色数据带入原实验的图', () => {
    const a = {
      group: '甲组',
      question: tasks[0][1],
      prediction: '无色就是中性吗',
      thought: '调换顺序',
      note: '单独检验',
      inquiry: initialInquiry('acidscale'),
      colorTest: grade(crossed, answer),
    } as Trial;
    const rows = [
      a,
      { ...a, colorTest: test(retry(crossed)) },
      { ...a, colorTest: undefined },
    ];
    expect(entryColumns(a, [])).toEqual(colorColumns);
    expect(entryData(a)[1]).toContain('7.00 / 橙 · 3.00');
    expect(seriesFor(rows)[0]?.points).toHaveLength(1);
    expect(colorSummary(rows)).toBe(
      '比色 · 试纸可用 3 / 4 张 · 滴管带液 1 杯 · 作答正确 1 / 1 份',
    );
    const csv = experimentTable(rows, false);
    const html = lessonReport('比色', colorColumns, [], rows, []);
    expect(
      new Set(csv.split('\r\n').map((r) => r.split('","').length)).size,
    ).toBe(1);
    for (const doc of [csv, html]) {
      expect(doc).toContain('甲杯 酸性样品 2.00');
      expect(doc).toContain('色阶 3 · 酸性 · 需复测');
      expect(doc).toContain('滴管带液');
      expect(doc).toContain('单独检验');
    }
  });
});
