// @vitest-environment happy-dom
import type { Lesson } from '@/api/teaching/model';

import type { Entry, State } from '../tyndall/model';

import { describe, expect, it } from 'vitest';

import {
  capture,
  evaluate,
  evidence,
  fresh,
  infer,
  observation,
  samples,
  scene,
  state,
  title,
} from '../tyndall/model';
import { report, restore } from '../tyndall/record';

function both(s: State) {
  return capture({ ...capture(s), progress: 100 });
}
const wrong: Entry = {
  ...both({ ...fresh('sol', 2), level: 90 }),
  answer: 'salt',
  reason: '没有光路',
  group: '第一组',
};
const corrected: Entry = {
  ...both(fresh('sol', 2)),
  answer: 'sol',
  reason: '光路一直存在',
  group: '第二组',
};

describe('散射观察与沉降', () => {
  it('三种样品在液层内的同高度有效取样可区分，盲样编号不能作为证据', () => {
    for (const sample of samples) {
      for (let level = 20; level < 75; level += 5) {
        const s = { ...fresh(sample, 8), level };
        expect(title(s)).toBe('盲样 08');
        expect(infer(capture(s)).answer).toBe('more');
        expect(infer(capture({ ...s, progress: 100 })).answer).toBe('more');
        expect(infer(both(s)).answer).toBe(sample);
      }
    }
  });
  it('光束高于液面或擦过液面时不得把反光和亮斑当成丁达尔效应', () => {
    for (const sample of samples) {
      for (const level of [75, 80, 85, 90, 95, 100]) {
        const s = { ...fresh(sample), level };
        expect(scene(s)).toMatchObject({
          path: false,
          diffuse: false,
          edge: level === 75,
        });
        expect(scene(s).spot).toBeGreaterThan(0);
        expect(infer(both(s)).answer).toBe('more');
        expect(infer(both(s)).patch?.level).toBe(50);
      }
    }
  });
  it('只有屏上亮点或未开光源时不确认样品，纠正设置仍需重新记录', () => {
    for (const sample of samples) {
      const screen = both({ ...fresh(sample), screen: true });
      expect(observation(screen, 0)).toBe('只见光斑');
      expect(infer(screen).label).toContain('侧视');
      const dark = both({ ...fresh(sample), lit: false });
      expect(scene(dark)).toMatchObject({
        path: false,
        diffuse: false,
        spot: 0,
      });
      expect(infer(dark).label).toContain('开启光源');
      expect(infer({ ...dark, lit: true }).answer).toBe('more');
    }
  });
  it('上层先变清，光路强度随取样高度改变。沉降不改变溶液和胶体的示意', () => {
    const mud = fresh('mud');
    for (let progress = 0; progress <= 100; progress++) {
      const s = scene({ ...mud, progress });
      expect(s.sediment).toBe(progress / 100);
      expect(s.surface).toBeCloseTo(75 - 0.64 * progress, 9);
      expect(scene({ ...fresh('sol'), progress }).path).toBe(true);
      expect(scene({ ...fresh('salt'), progress }).path).toBe(false);
    }
    expect(scene({ ...mud, level: 55, progress: 50 }).diffuse).toBe(false);
    expect(scene({ ...mud, level: 25, progress: 50 }).diffuse).toBe(true);
    expect(observation(both(mud), 100)).toContain('沉积');
    expect(capture({ ...mud, progress: 53 }).after).toBeNull();
  });
  it('高度变化需统一条件，回放与订正不会更改第一次学生原答', () => {
    const a = capture({ ...fresh('sol'), level: 35 });
    const b = capture({ ...a, level: 50, progress: 100 });
    const result = infer(b);
    expect(result.label).toBe('统一高度复测');
    expect(result.patch?.level).toBe(35);
    expect(infer(capture({ ...b, ...result.patch })).answer).toBe('sol');
    const replay = state(wrong);
    if (replay.before) {
      replay.before.level = 50;
    }
    expect(wrong.before?.level).toBe(90);
    expect(evaluate(wrong).correct).toBe(false);
    expect(evaluate({ ...wrong, answer: 'more' }).correct).toBe(true);
    expect(evaluate(corrected).correct).toBe(true);
    expect(evidence({ ...corrected, screen: true, level: 85 })).toBe(
      evidence(corrected),
    );
  });
  it('恢复时过滤损坏记录，丢弃旧判定和虚构字段', () => {
    const invalid = [
      null,
      {},
      { ...wrong, progress: 101 },
      { ...wrong, blind: -1 },
      { ...wrong, level: 23 },
      { ...wrong, screen: 'true' },
      { ...wrong, answer: 'constructor' },
      { ...wrong, after: { lit: true, level: 123, screen: false } },
      { ...wrong, sample: 'unknown' },
      { ...wrong, reason: '字'.repeat(301) },
    ];
    expect(
      restore(
        JSON.stringify([...invalid, { ...wrong, correct: true }, corrected]),
      ),
    ).toEqual([wrong, corrected]);
    expect(restore('未完成')).toEqual([]);
  });
  it('导出含教材、条件、原答与反馈，证据不足时不披露盲样标签', () => {
    const lesson: Lesson = {
      lessonId: 1,
      subject: '化学',
      stage: '高中',
      book: '学校<必修一>',
      title: '丁达尔效应',
      scene: 'tyndall',
      summary: '',
      published: true,
    };
    const html = report(
      lesson,
      [{ ...wrong, reason: '<script>原答</script>' }, corrected],
      [wrong, corrected],
    );
    expect(html).toContain('学校&lt;必修一&gt;');
    expect(html).toContain('&lt;script&gt;原答&lt;/script&gt;');
    expect(html).toContain('高度 90');
    expect(html).toContain('光束高于液面');
    expect(html).toContain('清晰光路');
    expect(report(lesson, [wrong], [])).toBe(
      report(lesson, [{ ...wrong, sample: 'salt' }], []),
    );
  });
});
