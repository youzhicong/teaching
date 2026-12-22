import type { FixedAxis, Source } from '../course/plot/data';
import type { Trial } from '../workshop/lesson-log';

import { describe, expect, it } from 'vitest';

import { topics } from '../course/catalog';
import {
  axes,
  difference,
  repeats,
  seriesFor,
  submit,
  summary,
} from '../course/plot/data';
import { graph, scale } from '../course/plot/graph';
import { layout } from '../wiring/board';
import { initialInquiry } from '../workshop/inquiry';
import {
  entryColumns,
  entryData,
  experimentTable,
} from '../workshop/lesson-log';
import { lessonReport } from '../workshop/lesson-report';

function topic(scene: string) {
  const t = topics[scene];
  if (!t) {
    throw new Error('缺少课题 ' + scene);
  }
  return t;
}
function trial(
  value = 6,
  second = 10,
  input = 0.65,
  lock: FixedAxis = 'second',
  source: Source = 'forecast',
) {
  const t = topic('ohm');
  const inquiry = { ...initialInquiry(t.scene), value, second };
  return {
    group: '第一组',
    question: t.question,
    prediction: '电流增大',
    thought: '比较电压',
    note: '再试一次',
    inquiry,
    plot: submit(t, inquiry, lock, source, input),
  } as Trial;
}
function first(records: Trial[]) {
  const s = seriesFor(records)[0];
  if (!s) {
    throw new Error('缺少可作图记录');
  }
  return s;
}

describe('同屏分组作图', () => {
  it('逐课核对默认值和两条坐标轴，观察辨析课不套用数值模型', () => {
    const courses = Object.values(topics).filter((t) => !t.evidence);
    expect(courses.length).toBe(188);
    for (const t of courses) {
      const q = initialInquiry(t.scene);
      const expected = t.read(t.x[4], t.y[4]);
      const p = submit(t, q, 'second', 'forecast', 0);
      expect(p?.model, t.scene).toBe(expected);
      expect(axes(t, 'value')).toEqual({ fixed: t.x, changing: t.y });
      expect(axes(t, 'second')).toEqual({ fixed: t.y, changing: t.x });
    }
    const q = initialInquiry('indicator');
    expect(
      submit(topic('indicator'), q, 'value', 'forecast', 0),
    ).toBeUndefined();
    expect(submit(topic('ohm'), q, 'value', 'forecast', 0)).toBeUndefined();
    expect(seriesFor([{ ...trial(), inquiry: q }])).toEqual([]);
  });
  it('保留零值与负值，拒绝无效数值，百分数差用百分点', () => {
    expect(trial(0, 10, 0).plot).toMatchObject({ input: 0, model: 0 });
    expect(trial(2, 10, -1).plot?.input).toBe(-1);
    expect(trial(6, 10, Number.NaN).plot).toBeUndefined();
    expect(trial(6, 10, Infinity).plot).toBeUndefined();
    expect(trial(6, 0).plot).toBeUndefined();
    expect(difference(0.65, 0.6, 'A')).toBe('+0.05 A');
    expect(difference(0.1 + 0.2, 0.3, 'V')).toBe('0 V');
    expect(difference(1e-14, 0, 'm')).toBe('+1e-14 m');
    const t = topic('solution');
    const p = submit(t, initialInquiry(t.scene), 'second', 'measurement', 9);
    expect(p?.model).toBe(10);
    expect(difference(9, 10, t.unit)).toBe('-1 个百分点');
  });
  it('同课不同问题、固定项、定值和来源各自作图，保留原实验序号', () => {
    const a = trial();
    const rows = [
      a,
      { ...a, wiring: layout('series', 'ohm') },
      { ...trial(3), group: '第三组' },
      trial(6, 20),
      trial(6, 10, 0.6, 'value'),
      trial(6, 10, 0.61, 'second', 'measurement'),
      { ...a, question: '换一个问题' },
      { ...a, plot: undefined },
    ];
    const sets = seriesFor(rows);
    expect(sets).toHaveLength(6);
    expect(first(rows).points.map((p) => [p.index, p.group, p.x])).toEqual([
      [0, '第一组', 6],
      [2, '第三组', 3],
    ]);
    expect(summary(first(rows))).toContain('从 3 V 到 6 V');
    expect(sets[2]?.points[0]?.x).toBe(10);
    expect(sets[3]?.source).toBe('measurement');
    expect(sets[5]?.source).toBe('model');
    expect(summary(first([a, a]))).toContain('只有一个');
  });
  it('按同一横坐标统计重复输入，只有实测读数求平均', () => {
    const a = trial(6, 10, 0.56, 'second', 'measurement');
    const b = trial(6, 10, 0.59, 'second', 'measurement');
    const other = trial(2, 10, 0.2, 'second', 'measurement');
    const text = repeats(first([a, b, other, trial()]));
    expect(text.size).toBe(1);
    expect(text.get(6)).toContain('2 次实测，0.56 A 至 0.59 A，平均 0.575 A');
    expect(repeats(first([trial(), trial()])).get(6)).toContain('均为 0.65 A');
    expect(repeats(first([trial(), trial(6, 10, 0.8)])).get(6)).not.toContain(
      '平均',
    );
  });
  it('同值、超大范围和极小读数都可投影，浮点尾差不会被放大', () => {
    for (const values of [
      [3, 3],
      [0, 0],
      [-1e308, 1e308],
      [1e-12, 4e-12],
      [Number.MIN_VALUE, Number.MIN_VALUE * 2],
    ]) {
      const grid = scale(values, 12, 230);
      expect(grid.ticks.length).toBeGreaterThan(0);
      for (const v of [...values, ...grid.ticks]) {
        expect(Number.isFinite(grid.at(v))).toBe(true);
      }
    }
    expect(scale([3, 3], 0, 200).at(3)).toBe(100);
    const near = scale([0.3, 0.1 + 0.2], 0, 200);
    expect(near.at(0.3)).toBeCloseTo(near.at(0.1 + 0.2));
    expect(
      scale([0.2, 0.85], 0, 200).ticks.map((n) => Number(n.toFixed(2))),
    ).toEqual([0.2, 0.4, 0.6, 0.8]);
  });
  it('隐藏模型时不绘制圆点、差值线或模型提示，重复点都能单独选择', () => {
    const s = first([trial(), trial()]);
    const hidden = graph(document, s, 0, true);
    expect(hidden.querySelectorAll('[data-point]')).toHaveLength(2);
    expect(hidden.querySelectorAll('circle,[data-point] line')).toHaveLength(0);
    expect(hidden.textContent).not.toContain('模型');
    expect(hidden.outerHTML).not.toMatch(/NaN|Infinity/);
    expect(
      graph(document, s).querySelectorAll('[data-point] circle'),
    ).toHaveLength(2);
  });
  it('表格、双组同屏和离线报告能混排接线与作图记录，组名按原文显示', () => {
    const a = { ...trial(), group: '</title><script>1</script>' };
    const rows = [
      a,
      { ...a, plot: undefined, wiring: layout('series', 'ohm') },
      { ...trial(2), plot: undefined },
      trial(4, 10, 0.42, 'second', 'measurement'),
    ];
    expect(entryColumns(a, [])[3]).toBe('小组输入 / 差值');
    expect(entryData(a)).toEqual([
      '6 V',
      '10 Ω',
      '0.6 A',
      '预测 0.65 A · 差 +0.05 A',
    ]);
    const csv = experimentTable(rows, false);
    expect(csv).toContain('电阻 = 10 Ω');
    expect(csv).toContain('实测');
    expect(csv).toContain('+0.05 A');
    expect(
      new Set(csv.split('\r\n').map((row) => row.split('","').length)).size,
    ).toBe(1);
    expect(experimentTable([{ ...a, plot: undefined }], false)).not.toContain(
      '数值来源',
    );
    const html = lessonReport(
      '小组实验',
      ['甲', '乙', '丙', '丁'],
      [],
      rows,
      [],
    );
    expect(html.match(/<figure>/g)).toHaveLength(2);
    expect(html).toContain('输入减模型');
    expect(html).toContain('+0.05 A');
    expect(html).not.toContain('<script>');
    expect(html).not.toMatch(/NaN|Infinity/);
  });
});
