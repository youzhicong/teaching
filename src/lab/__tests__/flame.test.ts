import type { Setup } from '../flame/model';

import { describe, expect, it } from 'vitest';

import {
  act,
  canNote,
  challenge,
  evaluate,
  evidence,
  infer,
  initial,
  isSetup,
  observations,
  samples,
  title,
  view,
} from '../flame/model';

function take(s: Setup) {
  return act(act(s, 'load'), 'note');
}
function filter(s: Setup) {
  return act({ ...s, glass: 100 }, 'note');
}

describe('焰色实操的观察证据', () => {
  it('两瓶盲样有独立编号，同为黄色，仅直视无法区分，滤光后才能判断', () => {
    const bottles = challenge(8);
    expect(bottles.map(title)).toEqual(['盲样 08', '盲样 09']);
    expect(bottles.map((s) => s.sample).sort()).toEqual(['mix', 'na']);
    for (const s of bottles) {
      expect(view(s).direct).toBe('blue');
      const logged = take(act(s, 'blank'));
      expect(observations(logged)).toEqual({
        blank: '无特征色',
        direct: '亮黄色',
        filter: '未记录',
      });
      expect(infer(logged).answer).toBe('unsure');
      expect(infer(filter(logged)).answer).toBe(s.sample);
      expect(observations(filter(logged)).filter).toBe(
        s.sample === 'mix' ? '可见紫色' : '未见紫色',
      );
    }
  });
  it('空白未检验、带残钠的铂丝与清洁复测相互独立', () => {
    const s = initial('k', 3);
    expect(infer(take(s)).answer).toBe('unsure');
    const stain = act(act(s, 'dirty'), 'blank');
    expect(view(stain).direct).toBe('yellow');
    expect(observations(stain).blank).toContain('异常');
    const contaminated = filter(take(stain));
    expect(observations(contaminated).direct).toBe('亮黄色');
    expect(observations(contaminated).filter).toBe('可见紫色');
    expect(infer(contaminated).answer).toBe('unsure');
    const clean = act(contaminated, 'clean');
    expect(clean).toEqual(s);
    const retest = take(act(clean, 'blank'));
    expect(infer(retest).answer).toBe('k');
    expect(observations(retest).direct).toBe('浅紫色');
    expect(infer(contaminated).feedback).toContain('残留');
  });
  it('半遮、未蘸样和移出火焰时都不能添加观察', () => {
    const s = initial('mix');
    for (const pending of [
      act(s, 'toggle'),
      act(s, 'blank'),
      { ...s, glass: 50 },
      { ...s, glass: 99 },
    ]) {
      expect(canNote(pending)).toBe(false);
      expect(act(pending, 'note')).toEqual(pending);
    }
    expect(view(act(s, 'toggle'))).toEqual({ direct: 'blue', filtered: 'dim' });
  });
  it('只记滤光现象不能判断原样，移走铂丝及复查视角不改已有记录', () => {
    for (const sample of samples) {
      const filtered = filter(initial(sample));
      expect(infer(filtered).answer).toBe('unsure');
      const both = act({ ...filtered, glass: 0 }, 'note');
      const removed = act(both, 'toggle');
      expect(evidence(removed)).toBe(evidence(both));
      expect(infer(removed).answer).toBe(sample);
      expect(infer(act(removed, 'load')).answer).toBe('unsure');
    }
    expect(infer(take(initial('cu'))).answer).toBe('cu');
  });
  it('回答与实物碰巧相同也要有足够证据', () => {
    const row = { ...take(initial('na')), group: '甲组', reason: '只有黄色' };
    expect(evaluate({ ...row, answer: 'na' }).correct).toBe(false);
    expect(evaluate({ ...row, answer: 'unsure' }).correct).toBe(true);
    expect(
      evaluate({
        ...filter(row),
        group: '乙组',
        reason: '滤光未见紫色',
        answer: 'na',
      }).correct,
    ).toBe(true);
  });
  it('从四种盲样和明样出发，各动作均保留合法状态且不修改旧值', () => {
    for (const sample of samples) {
      for (const blind of [0, 1]) {
        const s = initial(sample, blind);
        for (const action of [
          'clean',
          'toggle',
          'dirty',
          'blank',
          'load',
          'note',
        ] as const) {
          const copy = { ...s };
          expect(isSetup(act(s, action))).toBe(true);
          expect(s).toEqual(copy);
        }
      }
    }
  });
});
