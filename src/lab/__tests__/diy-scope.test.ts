import { mount } from '@vue/test-utils';

import { describe, expect, it, vi } from 'vitest';

import { topics } from '../course/catalog';
import {
  checkScope,
  parseScope,
  scopeCondition,
  scopeFromLesson,
  scopeFromShelf,
  scopeLink,
  scopeParts,
  scopeReading,
  scopeSample,
  scopeSetup,
  validScopeLink,
} from '../guide/scope';
import Scope from '../guide/scope.vue';

describe('交流示波台', () => {
  const setup = scopeSetup();
  it('全部 810 组条件可以重复测量，过零、反向与周期和课例一致', () => {
    const lesson = topics.ac;
    if (!lesson) {
      throw new Error('缺少交变电流课例');
    }
    for (let i = 0; i <= 80; i++) {
      for (let peak = 1; peak <= 10; peak++) {
        const time = i / 2;
        const v = scopeReading(time, peak);
        const url = scopeFromLesson('ac', time, peak);
        const s = parseScope(url.slice(1));
        expect(scopeLink(s)).toBe(url);
        expect(validScopeLink(url)).toBe(true);
        expect(scopeCondition(url)).not.toContain('瞬时电流');
        expect(v).toBeCloseTo(lesson.read(time, peak), 12);
        if (time <= 20) {
          expect(scopeReading(time + 20, peak)).toBeCloseTo(v, 12);
          expect(scopeReading(time + 10, peak)).toBeCloseTo(-v, 12);
        }
        if (time % 10 === 0) {
          expect(v).toBe(0);
        }
        expect(scopeSample(url).outputs[0]?.value).toBe(v);
        expect(checkScope(s, v.toFixed(3)).note?.url).toBe(url);
      }
    }
  });
  it('保留缺件状态，拒绝不合规链接与无效参数', () => {
    const full = scopeLink(setup);
    expect(scopeFromShelf(scopeParts)).toBe(full);
    expect(scopeFromShelf(['导线', '定值电阻'])).toBeUndefined();
    for (const part of scopeParts) {
      const parts = scopeParts.filter((p) => p !== part);
      const link = scopeFromShelf(parts) ?? '';
      expect(parseScope(link.slice(1)).parts).toEqual(parts);
      expect(validScopeLink(link)).toBe(false);
      expect(checkScope({ ...setup, parts }, '4.755').note).toBeUndefined();
    }
    for (const bad of [
      scopeFromLesson('emf', 1, 1),
      scopeFromLesson('ac', 0.1, 1),
      scopeFromLesson('ac', 3, 11),
      scopeFromLesson('ac', -1, 1),
      scopeFromLesson('ac', Number.NaN, 1),
      full.slice(1),
      full + '/',
      full.replace('11111', '111111'),
      scopeLink({ ...setup, time: 40.5 }),
      scopeLink({ ...setup, peak: 0 }),
    ]) {
      expect(validScopeLink(bad)).toBe(false);
      expect(scopeSample(bad).outputs).toEqual([]);
    }
  });
  it('支持负号和小数，排除错误方向、过零误读和非数字', () => {
    const negative = { ...setup, time: 15 };
    for (const raw of ['-5', '−5.0', '－5']) {
      expect(checkScope(negative, raw).note?.result).toBe('瞬时电流 -5 A');
    }
    for (const raw of ['5', '-4.999', '-5e0', 'Infinity', 'NaN', '']) {
      expect(checkScope(negative, raw).note).toBeUndefined();
    }
    expect(checkScope(negative, '5').hint).toContain('正负号');
    expect(checkScope({ ...setup, time: 10 }, '1').hint).toContain('零线');
  });
  it('先采集再冻结，游标位置和刻度有效后才能交卷，换参及缺件均清除旧读数', async () => {
    const route = scopeFromLesson('ac', 15, 5).slice(1);
    const w = mount(Scope, { props: { route } });
    const click = (s: string) => w.get(s).trigger('click');
    const input = (label: string, v: string) =>
      w.get('[aria-label="' + label + '"]').setValue(v);
    try {
      expect(w.find('.wave').exists()).toBe(false);
      await click('.run');
      expect(w.find('.beam').exists()).toBe(true);
      await click('.freeze');
      expect(w.find('.beam').exists()).toBe(false);
      await input('瞬时电流', '-5');
      expect(w.get('.record').attributes('disabled')).toBeDefined();
      await input('读数游标', '15');
      expect(w.get('.readout').text()).toContain('-5.000 A');
      await input('电流刻度', '1');
      expect(w.get('.message').text()).toContain('超出屏幕');
      await input('电流刻度', '2');
      await input('瞬时电流', '5');
      await click('[aria-label="切换正负号"]');
      await w.get('[aria-label="瞬时电流"]').trigger('keyup', { key: 'Enter' });
      expect(w.emitted('note')?.[0]?.[0]).toEqual(
        checkScope(parseScope(route), '-5').note,
      );
      expect(w.get('.record').attributes('disabled')).toBeDefined();
      await input('峰值', '10');
      expect(w.find('.record').exists()).toBe(false);
      await click('.history button');
      expect(w.get<HTMLInputElement>('[aria-label="峰值"]').element.value).toBe(
        '5',
      );
      await click('.parts button');
      expect(w.find('.run').exists()).toBe(false);
      await click('.complete');
      await click('.run');
      await click('.freeze');
      expect(
        w.get<HTMLInputElement>('[aria-label="瞬时电流"]').element.value,
      ).toBe('');
      await w.setProps({ route: scopeFromLesson('ac', 10, 5).slice(1) });
      expect(w.find('.wave').exists()).toBe(false);
      expect(w.emitted('note')).toHaveLength(1);
    } finally {
      w.unmount();
    }
  });
  it('改变时基后触摸拖动仍能定位目标，松开后不再移动，边沿不超出 40 ms', async () => {
    const w = mount(Scope, {
      props: { route: scopeFromLesson('ac', 35, 5).slice(1) },
    });
    try {
      await w.get('.run').trigger('click');
      await w.get('.freeze').trigger('click');
      await w.get('[aria-label="时基"]').setValue('1');
      const probe = w.get('.probe');
      vi.spyOn(probe.element, 'getBoundingClientRect').mockReturnValue(
        new DOMRect(10, 0, 280, 140),
      );
      const touch = { button: 0, pointerId: 1, isPrimary: true };
      await probe.trigger('pointerdown', { ...touch, clientX: 0 });
      expect(w.get('.readout').text()).toContain('30.0 ms');
      await probe.trigger('pointermove', { ...touch, clientX: 340 });
      expect(w.get('.readout').text()).toContain('40.0 ms');
      await probe.trigger('pointermove', { ...touch, clientX: 150 });
      expect(w.get('.readout').text()).toContain('-5.000 A');
      await probe.trigger('pointerup', touch);
      await probe.trigger('pointermove', { ...touch, clientX: 10 });
      expect(w.get('.readout').text()).toContain('35.0 ms');
    } finally {
      w.unmount();
      vi.restoreAllMocks();
    }
  });
});
