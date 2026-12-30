import { mount } from '@vue/test-utils';

import { describe, expect, it, vi } from 'vitest';

import { topics } from '../course/catalog';
import {
  checkHeat,
  heatCupCondition,
  heatCupFromLesson,
  heatCupFromShelf,
  heatCupLink,
  heatCupSample,
  heatParts,
  heatReading,
  heatSetup,
  heatTrace,
  parseHeatCup,
  validHeatCupLink,
} from '../guide/heat-cup';
import HeatCup from '../guide/heat-cup.vue';

describe('量热实验台', () => {
  it('复现实验课例全部 1189 组条件和溶液吸热，题面不包含答案', () => {
    for (let mass = 50; mass <= 250; mass += 5) {
      for (let rise = 1; rise <= 15; rise += 0.5) {
        const url = heatCupFromLesson('enthalpy', rise, mass);
        expect(validHeatCupLink(url)).toBe(true);
        expect(heatCupLink(parseHeatCup(url.slice(1)))).toBe(url);
        expect(heatCupCondition(url)).not.toContain('kJ');
        expect(heatCupSample(url).outputs[0]?.value).toBe(
          topics.enthalpy?.read(rise, mass),
        );
      }
    }
  });
  it('用同一热平衡模型检查敞口热损失、杯体热容和各时刻能量收支', () => {
    const ideal = heatSetup();
    expect(heatReading(ideal).final).toBe(25);
    const cup = { ...ideal, capacity: 105 };
    expect(heatReading(cup).final).toBe(24);
    const open = { ...cup, open: true, seconds: 120 };
    const series = heatTrace(open);
    const top = series[10]?.temp ?? 0;
    expect(top).toBeLessThan(24);
    expect(top).toBeGreaterThan(heatReading(open).final);
    for (const point of series) {
      expect(point.input).toBeCloseTo(
        point.stored + point.cup + point.loss,
        10,
      );
    }
    const read = heatReading(open);
    expect(
      checkHeat(open, '20', String(read.final), String(read.estimate)).note
        ?.url,
    ).toBe(heatCupLink(open));
    expect(checkHeat(open, '20', '25', '2.1').note).toBeUndefined();
  });
  it('排除量程外设置、破损链接和缺件', () => {
    expect(heatCupFromShelf(['量筒'])).toBeUndefined();
    expect(heatCupFromShelf(heatParts)).toBe(heatCupLink(heatSetup()));
    for (const part of heatParts) {
      const parts = heatParts.filter((p) => p !== part);
      const url = heatCupFromShelf(parts) ?? '';
      expect(parseHeatCup(url.slice(1)).parts).toEqual(parts);
      expect(validHeatCupLink(url)).toBe(false);
      expect(heatCupSample(url).outputs).toEqual([]);
    }
    for (const url of [
      heatCupFromLesson('other', 5, 100),
      heatCupFromLesson('enthalpy', 1.2, 75),
      heatCupFromLesson('enthalpy', 5, 151),
      heatCupLink(heatSetup()) + '/0',
      heatCupLink({ ...heatSetup(), seconds: 2 }),
      heatCupLink({ ...heatSetup(), seconds: 21 }),
      heatCupLink({ ...heatSetup(), capacity: 106 }),
      heatCupLink({ ...heatSetup(), mass: 251 }),
    ]) {
      expect(validHeatCupLink(url)).toBe(false);
    }
  });
  it('读取初温，混合，读终温并估算溶液吸热后才可记录，换组清空输入', async () => {
    const w = mount(HeatCup, { props: { route: 'diy/heat-cup' } });
    const input = (name: string, value: string) =>
      w.get('[aria-label="' + name + '"]').setValue(value);
    try {
      await input('初温', '21');
      expect(w.get('.mix').attributes('disabled')).toBeDefined();
      await input('初温', '20');
      await w.get('.mix').trigger('click');
      await w.get('.advance').trigger('click');
      await input('终温', '25');
      await input('溶液吸热', '2100');
      expect(w.get('.record').attributes('disabled')).toBeDefined();
      await input('溶液吸热', '2.1');
      expect(w.get('.record').attributes('disabled')).toBeUndefined();
      await w.get('.record').trigger('click');
      expect(w.emitted('note')?.[0]?.[0]).toMatchObject({
        url: heatCupFromLesson('enthalpy', 5, 100),
        result: expect.stringContaining('2.1 kJ'),
      });
      expect(w.get('.record').attributes('disabled')).toBeDefined();
      await w.get('.cool').trigger('click');
      await input('初温', '20');
      await w.get('.mix').trigger('click');
      await w.get('.advance').trigger('click');
      const setup = { ...heatSetup(), open: true, seconds: 120 };
      const reading = heatReading(setup);
      await input('终温', String(reading.final));
      await input('溶液吸热', reading.estimate.toFixed(2));
      await w.get('.record').trigger('click');
      expect(w.emitted('note')?.[1]?.[0]).toMatchObject({
        url: heatCupLink(setup),
      });
      expect(w.get('.review').text()).toContain('读数降低');
      await w.get('.cover').trigger('click');
      expect(w.get('.summary').text()).toContain('加盖');
      await input('溶液质量', '200');
      expect(w.find('.record').exists()).toBe(false);
      expect(w.get<HTMLInputElement>('[aria-label="初温"]').element.value).toBe(
        '',
      );
      await w.get('.parts button').trigger('click');
      expect(w.find('.mix').exists()).toBe(false);
      await w.get('.complete').trigger('click');
      expect(w.find('.mix').exists()).toBe(true);
    } finally {
      w.unmount();
    }
  });
  it('自动停表，重置和卸载时取消计时器', async () => {
    vi.useFakeTimers();
    const w = mount(HeatCup, { props: { route: 'diy/heat-cup' } });
    try {
      const start = async () => {
        await w.get('[aria-label="初温"]').setValue('20');
        await w.get('.mix').trigger('click');
      };
      await start();
      await vi.advanceTimersByTimeAsync(1550);
      expect(w.find('.record').exists()).toBe(true);
      await w.get('.reset').trigger('click');
      await start();
      await w.get('.reset').trigger('click');
      await vi.advanceTimersByTimeAsync(1550);
      expect(w.find('.record').exists()).toBe(false);
      await start();
    } finally {
      w.unmount();
      vi.useRealTimers();
    }
  });
});
