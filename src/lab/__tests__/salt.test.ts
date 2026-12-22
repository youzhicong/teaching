import type { Action, Batch } from '../salt/model';
import type { Trial } from '../workshop/lesson-log';

import { describe, expect, it } from 'vitest';

import { topics } from '../course/catalog';
import {
  newBatch,
  perform,
  readBatch,
  salt,
  saltLessons,
  sand,
  seek,
} from '../salt/model';
import { analysis, checkAnswer, rateHint, saltData } from '../salt/record';
import { experimentTable } from '../workshop/lesson-log';
import { lessonReport } from '../workshop/lesson-report';

function start(grams: number) {
  return perform(newBatch(), { kind: 'add', grams });
}
function run(unit: Batch, ...list: Action[]) {
  return list.reduce(perform, unit);
}
const rest = { kind: 'rest' } as const;
const stir = { kind: 'stir' } as const;
const filter = { kind: 'filter' } as const;
const tear = { kind: 'tear' } as const;
const dish = { kind: 'dish' } as const;
const rinse = { kind: 'rinse' } as const;
const full = run(start(25), rest);
const dry = { kind: 'evaporate', grams: 25 } as const;
describe('粗盐提纯', () => {
  it('区分两个分母用反和计算错误，未选填的百分数不评分', () => {
    const b = { ...run(full, tear, dish, dry), answer: 9 };
    const t = readBatch(b);
    expect(rateHint(b, t)).toBe('');
    expect(rateHint({ ...b, recovery: 94.7, purity: 100 }, t)).toContain(
      '两个分母用反',
    );
    expect(rateHint({ ...b, recovery: 80 }, t)).toContain('原有的 9 g');
    expect(rateHint({ ...b, purity: 90 }, t)).toContain('干样总质量');
    expect(checkAnswer({ ...b, recovery: 100, purity: 94.7 })).not.toContain(
      '需复核',
    );
  });
  it('只在相应课例开启，容量与现有溶解度模型一致', () => {
    for (const scene of saltLessons) {
      expect(topics[scene]?.subject).toBe('化学');
    }
    for (let i = 1; i <= 60; i++) {
      const t = readBatch(run(start(i), rest));
      expect(t.solid / 100).toBeCloseTo(
        topics.solubility?.read(9, i) ?? Number.NaN,
      );
    }
  });
  it('可以先搅拌再补加水，平衡时多搅拌无效，静置和充分搅拌结果相同', () => {
    const a = run(start(15), stir, stir, stir);
    expect(readBatch(a)).toEqual(readBatch(run(start(15), rest)));
    expect(perform(a, stir)).toBe(a);
    expect(readBatch(a).solid).toBe(360);
    expect(analysis(readBatch(a))).toContain('饱和');
    expect(readBatch(run(a, { kind: 'add', grams: 10 }, rest))).toEqual(
      readBatch(full),
    );
    expect(readBatch(run(start(25), filter)).lost).toBe(675);
  });
  it('完整滤纸阻挡泥沙，洗涤能回收滤渣里的盐，洗涤水也进入蒸发皿', () => {
    const a = run(start(15), rest, filter);
    expect(readBatch(a)).toMatchObject({ lost: 360, dirt: 0, load: 540 });
    expect(readBatch(run(a, rinse))).toMatchObject({
      water: 2000,
      lost: 180,
      load: 720,
    });
    const t = readBatch(run(a, rinse, rinse, dish, dry));
    expect(t).toMatchObject({
      wet: 900,
      purity: '100.0%',
      recovery: '100.0%',
      vapor: 2500,
    });
  });
  it('破纸、跳过和正常过滤得到不同质量和纯度，重滤可以修复', () => {
    const torn = run(full, tear);
    const done = run(torn, dish, dry);
    expect(readBatch(done)).toMatchObject({
      wet: 950,
      purity: '94.7%',
      recovery: '100.0%',
    });
    expect(readBatch(run(full, dish, dry))).toMatchObject({
      wet: 1000,
      purity: '90.0%',
    });
    expect(readBatch(run(torn, filter))).toEqual(readBatch(run(full, filter)));
    expect(checkAnswer({ ...done, answer: 9.5 })).toContain('偏高 0.50 g');
    expect(checkAnswer({ ...done, answer: 9 })).toContain('正确');
    expect(checkAnswer({ ...done, answer: 8.99 })).toContain('偏低 0.01 g');
  });
  it('除去一部分水后可以没有晶体，湿样总质量包含水，析晶不改变盐总量', () => {
    const a = run(start(35), rest, filter, dish, {
      kind: 'evaporate',
      grams: 10,
    });
    expect(readBatch(a)).toMatchObject({
      solid: 0,
      wet: 3400,
      concentration: '26.5%',
      done: false,
    });
    const b = run(a, { kind: 'evaporate', grams: 5 });
    expect(readBatch(b)).toMatchObject({
      solid: 180,
      load: 900,
      wet: 2900,
      done: false,
    });
  });
  it('操作顺序、用水上限和无效数值受限；回退再修改不会污染原始记录', () => {
    const first = newBatch();
    for (const action of [filter, dish, stir, rinse, dry]) {
      expect(perform(first, action)).toBe(first);
    }
    for (const grams of [Number.NaN, Infinity, -1, 0, 0.3, 61]) {
      expect(start(grams)).toEqual(first);
    }
    const a = run(full, tear, dish, dry);
    expect(perform(a, rinse)).toBe(a);
    expect(perform(a, dry)).toBe(a);
    const b = seek(a, 2);
    expect(saltData(seek(b, 5))).toEqual(saltData(a));
    expect(perform(b, filter).steps).toHaveLength(3);
    expect(readBatch(a).torn).toBe(true);
  });
  it('各类水量、过滤方式与蒸发阶段逐一满足盐、泥沙和水的质量守恒', () => {
    for (let grams = 1; grams <= 60; grams++) {
      for (const path of [
        [rest, filter],
        [stir, tear],
        [tear, filter, rinse],
        [stir],
        [],
      ]) {
        const batch = run(start(grams), ...path, dish);
        const init = readBatch(batch);
        for (let g = 0; g <= init.water / 100; g++) {
          const t = readBatch(perform(batch, { kind: 'evaporate', grams: g }));
          if (
            t.dissolved + t.lost + t.solid !== salt ||
            t.trapped + t.dirt !== sand ||
            t.wet + t.lost + t.trapped + t.vapor !== init.water + salt + sand ||
            t.solid < 0 ||
            t.dissolved > t.capacity
          ) {
            throw new Error(JSON.stringify({ batch, g, t }));
          }
        }
      }
    }
  });
  it('混排报告和表格包含组名、步骤、纠错记录、学生作答与纯度', () => {
    const t = {
      group: '第六组',
      question: '食盐去了哪里',
      prediction: '有泥沙',
      thought: '干样偏重',
      note: '复查',
      inquiry: { scene: 'filter', value: 0, second: 0 },
      batch: { ...run(full, tear, dish, dry), answer: 9.5 },
    } as Trial;
    const rows = [{ ...t, batch: undefined }, t];
    for (const text of [
      experimentTable(rows, false),
      lessonReport('提纯', ['一', '二', '三', '四'], [], rows, []),
    ]) {
      for (const value of [
        '第六组',
        '干样偏重',
        '偏高 0.50 g',
        '破损滤纸过滤',
        '94.7%',
        '蒸发 25 g 水',
      ]) {
        expect(text).toContain(value);
      }
    }
  });
});
