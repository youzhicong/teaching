import { Group, Mesh } from 'three';
import { describe, expect, it } from 'vitest';

import { release } from '../geometry';
import { activities, period } from '../lessons';
import { science } from '../science';
import {
  baseAt,
  bases,
  canRecord,
  choicesFor,
  initialInquiry,
  inquiryData,
  matchingBase,
  plans,
  setValue,
  voteResult,
} from '../workshop/inquiry';

describe('七科电脑讲台', () => {
  it('每节扩展课都有三道提问和四项对照数据', () => {
    expect(Object.keys(plans).sort()).toEqual(
      Object.keys(activities)
        .filter((id) => id !== 'lever')
        .sort(),
    );
    for (const [id, plan] of Object.entries(plans)) {
      const activity = activities[id];
      if (!activity) {
        throw new Error('课例未配置');
      }
      expect(plan.prompts).toHaveLength(3);
      expect(plan.columns).toHaveLength(4);
      const state = initialInquiry(id);
      for (const value of [activity.min, activity.initial, activity.max]) {
        setValue(state, value);
        const data = inquiryData(state);
        expect(data).toHaveLength(4);
        expect(
          data.every((x) => x.length > 0 && !/NaN|undefined/.test(x)),
        ).toBe(true);
      }
    }
  });
  it('单摆计满五次可记录，改变摆长会使上轮计时失效', () => {
    const s = initialInquiry('pendulum');
    s.elapsed = period(1) * 4.999;
    expect(canRecord(s)).toBe(false);
    s.elapsed = period(1) * 5;
    expect(canRecord(s)).toBe(true);
    expect(inquiryData(s)[3]).toBe('2.007 s');
    setValue(s, 0.25);
    expect(s.elapsed).toBe(0);
    expect(canRecord(s)).toBe(false);
  });
  it('圆柱内两杯水达到三分之二高度，颜色能与透明器壁区分', () => {
    const state = initialInquiry('cone');
    state.pick = 2;
    const group = new Group();
    science('cone', group, state.value, state);
    const water = group.children.find(
      (item) => item instanceof Mesh && item.material.opacity === 0.9,
    );
    if (!(water instanceof Mesh)) {
      throw new Error('未画出圆柱内的水');
    }
    expect(water.geometry.parameters.height).toBeCloseTo(8 / 3);
    expect(water.material.color.b).toBeGreaterThan(water.material.color.r);
    release(group);
  });
  it('三杯等底等高的圆锥水量等于圆柱，改变高度必须重新量取', () => {
    const s = initialInquiry('cone');
    s.pick = 3;
    expect(inquiryData(s).slice(2)).toEqual([
      (Math.PI * 16).toFixed(2) + ' cm³',
      '刚好装满',
    ]);
    setValue(s, 2);
    expect(s.pick).toBe(0);
  });
  it('勾股拼图改变两条边后按实际尺寸求斜边', () => {
    const s = initialInquiry('square');
    s.second = 3;
    s.value = 4;
    expect(inquiryData(s)[3]).toBe('5 格');
    s.second = 2;
    expect(inquiryData(s)[3]).toBe('4.47 格');
  });
  it('显示长度缩短后选中位置仍然有效，必须再选碱基', () => {
    const s = initialInquiry('dna');
    s.pick = 10;
    s.answer = 2;
    setValue(s, 3);
    expect(s.pick).toBe(2);
    expect(canRecord(s)).toBe(false);
    for (let i = 0; i < 20; i++) {
      expect(['AT', 'TA', 'GC', 'CG']).toContain(
        String(bases[baseAt(i)]) + bases[matchingBase(i)],
      );
    }
  });
  it('观察选句和分类按当前场景核对，换场景清空选择', () => {
    for (const name of ['peach', 'cliff', 'green']) {
      const s = initialInquiry(name);
      const activity = activities[name];
      if (!activity) {
        throw new Error('课例未配置');
      }
      for (let i = 0; i <= activity.max; i++) {
        setValue(s, i);
        expect(canRecord(s)).toBe(false);
        const correct = activity.result(i);
        s.answer = choicesFor(s).findIndex((x) => correct.includes(x));
        expect(inquiryData(s)[3]).toBe('匹配');
      }
    }
  });
  it('单选方案、并列和零票分开统计', () => {
    expect(voteResult([0, 0, 0])).toEqual({ result: '待表决', total: 0 });
    expect(voteResult([10, 10, 4])).toEqual({
      result: '最高票并列',
      total: 24,
    });
    expect(voteResult([2, 4, 7])).toEqual({
      result: '分区共享领先',
      total: 13,
    });
  });
  it('实肩在相同水位下没有小拱，示意图水位线跨过拱底后逐对接水', () => {
    const s = initialInquiry('bridge');
    for (const [value, open] of [
      [52, 0],
      [53, 2],
      [70, 2],
      [71, 4],
    ] as const) {
      setValue(s, value);
      expect(inquiryData(s)[2]).toBe(open + ' 个');
    }
    s.second = 1;
    expect(inquiryData(s)[2]).toBe('0 个');
  });
  it('只在揭纸后呈现完整的印文', () => {
    const s = initialInquiry('print');
    s.text = '庐山';
    expect(canRecord(s)).toBe(false);
    s.text = '庐山云海日出';
    expect(inquiryData(s)[3]).toBe('还未揭纸');
    setValue(s, 3);
    expect(inquiryData(s)[3]).toBe(s.text);
  });
});
