import { mount } from '@vue/test-utils';

import { describe, expect, it, vi } from 'vitest';

import { topics } from '../course/catalog';
import {
  checkExtension,
  extensionCondition,
  extensionFromLesson,
  extensionFromShelf,
  extensionLink,
  extensionNote,
  extensionSample,
  extensionSetup,
  parseExtension,
  readExtension,
  springMotion,
  validExtensionLink,
} from '../guide/extension';
import Bench from '../guide/extension.vue';
import { kit } from '../guide/kits';

describe('DIY 弹簧测量台', () => {
  it('高中弹力与初中每厘米拉力逐刻度换算，量程端点保持有效', () => {
    for (const scene of ['hooke', 'elastic']) {
      const topic = topics[scene];
      if (!topic) {
        throw new Error('缺少原课例');
      }
      for (let a = 0; a <= topic.x[3]; a += 0.5) {
        for (
          let k = topic.y[2];
          k <= topic.y[3];
          k = Number((k + (topic.y[5] ?? 1)).toFixed(2))
        ) {
          const url = extensionFromLesson(scene, a, k);
          expect(validExtensionLink(url), url).toBe(true);
          const s = parseExtension(url.slice(1));
          const r = readExtension(s);
          expect(r.stretch).toBe(a);
          expect(r.length).toBe(10 + a);
          expect(s.grams / 100).toBeCloseTo(topic.read(a, k));
          expect(extensionNote(s)?.condition).toBe(extensionCondition(url));
          expect(extensionLink(s)).toBe(url);
        }
      }
    }
    expect(extensionFromLesson('hooke', 4, 50)).toBe(
      '#diy/extension/111111/50/200',
    );
    expect(extensionFromLesson('hooke', 12.5, 50)).toBe('');
    expect(extensionFromLesson('elastic', 3, 1.1)).toBe('');
    expect(extensionFromLesson('swing', 4, 50)).toBe('');
  });
  it('缺件、超载和损坏的地址不能生成有效记录或测点', () => {
    const s = extensionSetup();
    expect(extensionFromShelf(kit('hooke'))).toBe(
      extensionLink({ ...s, grams: 0 }),
    );
    expect(extensionFromShelf(['铁架台', '刻度尺'])).toBeUndefined();
    for (const part of s.parts) {
      const partial = { ...s, parts: s.parts.filter((p) => p !== part) };
      expect(extensionNote(partial)).toBeUndefined();
      expect(validExtensionLink(extensionLink(partial))).toBe(false);
    }
    const over = { ...s, grams: 602.5 };
    expect(readExtension(over)).toMatchObject({
      overloaded: true,
      stretch: undefined,
      length: undefined,
      result: '',
    });
    expect(extensionNote(over)).toBeUndefined();
    for (const link of [
      extensionLink(over),
      extensionLink({ ...s, k: 43 }),
      extensionLink({ ...s, grams: 21 }),
      extensionLink(s) + '/3',
      '#diy/extension/111111/050/200',
      '#diy/extension/111111/50/NaN',
      '#diy/extension',
    ]) {
      expect(validExtensionLink(link)).toBe(false);
      expect(extensionSample(link).outputs).toEqual([]);
    }
  });
  it('欠阻尼从原位置出发，限位约束，空载归零；绘图只读取平衡值', () => {
    const s = extensionSetup();
    const move = springMotion(s, 0);
    expect(move(0)).toBeCloseTo(0);
    expect(move(0.25)).toBeGreaterThan(4);
    expect(move(4)).toBeCloseTo(4);
    expect(springMotion({ ...s, grams: 0 }, 4)(4)).toBeCloseTo(0);
    expect(springMotion({ ...s, grams: 1200 }, 4)(10)).toBeCloseTo(12);
    const series = [2, 4, 6].map((a) =>
      extensionSample(extensionFromLesson('hooke', a, 50)),
    );
    expect(series.map((v) => v.inputs[0]?.value)).toEqual([100, 200, 300]);
    expect(series.map((v) => v.outputs[0]?.value)).toEqual([2, 4, 6]);
    expect(series.map((v) => v.outputs[2]?.value)).toEqual([1, 2, 3]);
  });
  it('偏移量同时影响空载和挂码示数，先校读数后核对差值', () => {
    const s = extensionSetup();
    expect(checkExtension(s, 7, ['10', '14', '4'])).toContain('空载');
    expect(checkExtension(s, 7, ['10.7', '14', '4'])).toContain('红色');
    expect(checkExtension(s, 7, ['10.7', '14.7', '14.7'])).toContain('减去');
    expect(checkExtension(s, 7, ['10.7', '14.7', '4'])).toContain('正确');
  });
  it('移动尺位、暂卸、挂回、估读和复现没有改变任务链接', async () => {
    const frame = vi.spyOn(window, 'requestAnimationFrame').mockReturnValue(1);
    const w = mount(Bench, { props: { route: 'diy/extension/111111/50/200' } });
    try {
      const record = w.get('.record');
      const rule = w.get('.rule');
      await rule.trigger('keydown', { key: 'ArrowUp' });
      expect(rule.attributes('aria-valuenow')).toBe('1');
      await w.get('[aria-label="尺零点上移"]').setValue('7');
      await w.get('[type="checkbox"]').setValue(true);
      expect(w.find('.results').exists()).toBe(false);
      await w.get('.empty').trigger('click');
      expect(record.attributes('disabled')).toBeDefined();
      await w.get('[aria-label="空载示数"]').setValue('10.7');
      await w.get('.empty').trigger('click');
      await w.get('[aria-label="挂码示数"]').setValue('14.7');
      await w.get('[aria-label="伸长量"]').setValue('4');
      expect(w.get('.exercise').text()).toContain('正确');
      await w.get('.reveal').trigger('click');
      await record.trigger('click');
      expect(w.emitted('note')?.[0]?.[0]).toMatchObject({
        url: extensionLink(extensionSetup()),
        result: expect.stringContaining('4.00 cm'),
      });
      expect(record.attributes('disabled')).toBeDefined();
      await w.get('.history button').trigger('click');
      expect(rule.attributes('aria-valuenow')).toBe('0');
      await w.get('[aria-label="钩码总质量"]').setValue('900');
      expect(record.attributes('disabled')).toBeDefined();
      expect(w.find('.results').exists()).toBe(false);
    } finally {
      w.unmount();
      frame.mockRestore();
    }
  });
});
