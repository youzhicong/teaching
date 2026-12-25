// @vitest-environment happy-dom
import type { Lesson } from '@/api/teaching/model';

import type { Entry, Setup } from '../beam/model';

import { Group } from 'three';
import { describe, expect, it, vi } from 'vitest';

import {
  adjustment,
  compare,
  edge,
  evaluate,
  evidence,
  flight,
  plate,
  presets,
  sample,
  screen,
  setup,
} from '../beam/model';
import { report, restore } from '../beam/record';
import { topics } from '../course/catalog';
import { fields } from '../course/fields';
import { steel, tools } from '../course/graphics';

const normal = presets.居中入射;
const slow = presets.入射减速;
const crash = presets.靠近上板;
const overshoot = presets.提高电压;
const good: Entry = {
  ...normal,
  group: '第一组',
  slot: 0,
  reason: '出板后沿切线运动',
  outcome: 'screen',
  mark: 3.52,
};
const wrong: Entry = { ...good, group: '第二组', slot: 1, mark: 0.88 };

describe('匀强电场和无场区的连续运动', () => {
  it('所有电压和初速档位下的出板偏移与原课一致，出板后沿切线运动', () => {
    for (let volts = 0; volts <= 200; volts += 5) {
      for (let speed = 10; speed <= 30; speed++) {
        const s = { ...normal, volts, speed };
        const f = flight(s);
        expect(f.exit).toBe(topics.electron?.read(volts, speed));
        expect(f.shift).toBeCloseTo((3.52 * volts) / speed ** 2, 10);
        expect(f.y).toBeCloseTo(4 * f.shift, 10);
        const at = sample(s, plate / speed);
        expect(at.y).toBeCloseTo(f.shift, 10);
        expect(f.y - at.y).toBeCloseTo(at.slope * (screen - plate), 10);
        expect(sample(s, f.duration / 5).y).toBeCloseTo(f.shift / 4, 10);
      }
    }
  });
  it('速度减半时两段位移均变为四倍，按相同时刻回放时先到者停在终点', () => {
    expect(evidence(normal)).toContain('+3.52 mm');
    expect(flight(slow).y).toBeCloseTo(14.08);
    expect(sample(normal, 7)).toMatchObject({ t: 5, x: 100, done: true });
    expect(sample(slow, 7)).toMatchObject({ t: 7, x: 70, done: false });
    expect(sample(slow, -3).x).toBe(0);
    expect(sample(slow, 2).y).toBeCloseTo(sample(normal, 2).y);
  });
  it('交换极性与入射位置同时镜像，撞板后不出现屏上光点', () => {
    const mirror = { ...crash, reversed: true, height: -16 };
    expect(flight(crash)).toMatchObject({ outcome: 'top', exit: null, y: 20 });
    expect(flight(mirror)).toMatchObject({
      outcome: 'bottom',
      exit: null,
      y: -20,
    });
    expect(flight(crash).x).toBeCloseTo(40 * Math.sqrt(4 / 7.04));
    expect(flight(crash).duration).toBe(flight(mirror).duration);
    expect(sample(mirror, 12)).toMatchObject({ y: -20, done: true });
    expect(flight({ ...crash, height: 20 - 7.04 }).outcome).toBe('top');
    expect(flight({ ...crash, height: 20 - 7.04 }).x).toBeCloseTo(40);
  });
  it('越过屏边与撞板分别处理，屏边算命中', () => {
    expect(flight(overshoot)).toMatchObject({ outcome: 'high', x: 100 });
    expect(flight({ ...overshoot, reversed: true }).outcome).toBe('low');
    expect(flight({ ...normal, height: 20 - 3.52 }).outcome).toBe('screen');
    expect(adjustment(overshoot)).toBe(140);
    for (const height of [-18, -16, -5, 0, 7, 15, 18]) {
      for (const reversed of [false, true]) {
        const s: Setup = { ...overshoot, height, reversed };
        const volts = adjustment(s);
        const f = flight({ ...s, volts });
        expect(f.outcome).toBe('screen');
        expect(Math.abs(f.y)).toBeLessThanOrEqual(edge + 1e-10);
        if (volts < 200) {
          expect(flight({ ...s, volts: volts + 5 }).outcome).not.toBe('screen');
        }
      }
    }
  });
  it('零电压沿原高度直飞，原三维场景同时关闭电场箭头和极板颜色', () => {
    const s = { ...normal, height: 7, volts: 0, reversed: true };
    expect(flight(s)).toMatchObject({ exit: 7, y: 7 });
    const topic = topics.electron;
    if (!topic) {
      throw new Error('缺少电子束课');
    }
    const pen = tools(new Group());
    const arrow = vi.spyOn(pen, 'arrow');
    const rect = vi.spyOn(pen, 'rect');
    fields(topic, pen, 0, 20);
    expect(arrow).not.toHaveBeenCalled();
    expect(rect.mock.calls.map((r) => r[4])).toEqual([steel, steel]);
    fields(topic, pen, 100, 20);
    expect(arrow).toHaveBeenCalledTimes(5);
  });
});
describe('学生预测、纠错与记录', () => {
  it('保留有符号高度，区分出板位置、偏转方向与入射基准', () => {
    expect(evaluate(good).correct).toBe(true);
    expect(evaluate({ ...good, mark: 3.32 }).correct).toBe(true);
    expect(evaluate({ ...good, mark: 3.31 }).correct).toBe(false);
    expect(evaluate(wrong).feedback).toContain('出板位置');
    expect(evaluate({ ...good, mark: -3.52 }).feedback).toContain('负电');
    expect(evaluate({ ...good, height: 5 }).feedback).toContain('枪口高度');
    expect(
      evaluate({ ...good, ...crash, outcome: 'top', mark: null }).correct,
    ).toBe(true);
    expect(
      evaluate({ ...good, ...crash, outcome: 'high', mark: null }).correct,
    ).toBe(false);
    expect(
      evaluate({ ...good, ...overshoot, outcome: 'high', mark: null }).correct,
    ).toBe(true);
  });
  it('双组讲评仅在单一变量变化时归因', () => {
    expect(compare(normal, slow)).toContain('四分之一');
    expect(compare(normal, crash)).toContain('多个条件');
    expect(compare(normal, { ...normal, reversed: true })).toContain('反转');
    expect(compare(normal, { ...normal, height: 2 })).toContain('间隙');
    expect(setup(good)).toEqual(normal);
  });
  it('校验量程和预测，不信任缓存中的派生结果', () => {
    const bad = [
      { volts: 201 },
      { volts: 91 },
      { speed: 9 },
      { height: 19 },
      { mark: null },
      { mark: 21 },
      { outcome: 'high' },
      { outcome: 'other' },
      { reversed: 1 },
      { slot: -1 },
      { reason: 1 },
    ];
    expect(restore(null)).toEqual([]);
    expect(restore('损坏')).toEqual([]);
    expect(
      restore(
        JSON.stringify([
          null,
          ...bad.map((b) => ({ ...good, ...b })),
          { ...good, result: 7 },
        ]),
      ),
    ).toEqual([good]);
  });
  it('报告按原条件计算并保留教材版本与预测，转义输入', () => {
    const lesson: Lesson = {
      lessonId: 1,
      stage: '高中',
      subject: '物理',
      title: '电子束在匀强电场中的偏转',
      scene: 'electron',
      published: true,
      book: '学校<必修>',
      summary: '',
    };
    const html = report(
      lesson,
      [good, { ...wrong, reason: '<script>测试</script>' }],
      [good, wrong],
    );
    for (const word of [
      '双组轨迹对照',
      '学校&lt;必修&gt;',
      '&lt;script&gt;测试',
      '误差 2.64 mm',
      '预测相符',
      '出板 +0.88 mm',
      '击中荧光屏 +3.52 mm',
    ]) {
      expect(html).toContain(word);
    }
    expect(html).not.toContain('<script>');
  });
});
