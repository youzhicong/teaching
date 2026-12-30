import { mount } from '@vue/test-utils';

import { describe, expect, it, vi } from 'vitest';

import { sample } from '../capacitor/model';
import { topics } from '../course/catalog';
import {
  checkRc,
  parseRcCircuit,
  rcCircuitCondition,
  rcCircuitFromLesson,
  rcCircuitFromShelf,
  rcCircuitLink,
  rcCircuitSample,
  rcParts,
  rcSetup,
  switchAt,
  validRcCircuitLink,
} from '../guide/rc-circuit';
import RcCircuit from '../guide/rc-circuit.vue';

describe('自由搭建电容充放电台', () => {
  it('还原全部 1010 组理想电源课例，图表与读数按相同精度处理', () => {
    const lesson = topics.capacitor;
    if (!lesson) {
      throw new Error('缺少课例');
    }
    for (let i = 0; i <= 100; i++) {
      for (let tau = 0.5; tau <= 5; tau += 0.5) {
        const url = rcCircuitFromLesson('capacitor', i / 10, tau);
        expect(validRcCircuitLink(url)).toBe(true);
        const setup = parseRcCircuit(url.slice(1));
        expect(rcCircuitLink(setup)).toBe(url);
        expect(rcCircuitCondition(url)).not.toContain('端电压');
        const voltage = lesson.read(i / 10, tau);
        const output = rcCircuitSample(url).outputs[0];
        expect(output?.value).toBeCloseTo(voltage, 11);
        expect(output?.digits).toBe(2);
        expect(checkRc(setup, voltage.toFixed(2)).note?.url).toBe(url);
      }
    }
  });
  it('拨挡瞬间电压连续，断开保持电荷，放电时电流反向，重放同一组条件', () => {
    const s = { ...rcSetup(), seconds: 8 };
    const a = switchAt(s, 3, 'open');
    const b = switchAt(a, 5, 'drain');
    expect(sample(s, 3).voltage).toBe(sample(a, 3).voltage);
    expect(sample(a, 3).current).toBe(0);
    expect(sample(a, 5).charge).toBe(sample(a, 3).charge);
    expect(sample(b, 5).voltage).toBe(sample(a, 3).voltage);
    expect(sample(b, 5).current).toBeLessThan(0);
    expect(sample(b, 8).voltage).toBeCloseTo(
      sample(s, 3).voltage * Math.exp(-1.5),
      12,
    );
    expect(parseRcCircuit(rcCircuitLink(b).slice(1))).toEqual(b);
    expect(switchAt(b, 5, 'open')).toEqual(a);
    expect(switchAt(b, 9, 'open')).toEqual(b);
    let dense = { ...s, seconds: 10 };
    for (let i = 1; i <= 100; i++) {
      dense = switchAt(dense, i / 10, i % 2 ? 'drain' : 'charge');
    }
    expect(rcCircuitLink(dense).length).toBeLessThanOrEqual(640);
    expect(parseRcCircuit(rcCircuitLink(dense).slice(1))).toEqual(dense);
  });
  it('排除未完成电路、异常参数、倒序和重复拨挡，不误记默认装置', () => {
    const original = rcSetup();
    const url = rcCircuitLink(original);
    expect(rcCircuitFromShelf(rcParts)).toBe(url);
    expect(rcCircuitFromShelf(['电压表'])).toBeUndefined();
    for (const p of rcParts) {
      const parts = rcParts.filter((name) => name !== p);
      const partial = rcCircuitFromShelf(parts) ?? '';
      expect(parseRcCircuit(partial.slice(1)).parts).toEqual(parts);
      expect(validRcCircuitLink(partial)).toBe(false);
      expect(checkRc({ ...original, parts }, '3.79').note).toBeUndefined();
    }
    for (const bad of [
      rcCircuitFromLesson('emf', 2, 2),
      rcCircuitFromLesson('capacitor', 2.01, 2),
      rcCircuitFromLesson('capacitor', 11, 2),
      rcCircuitFromLesson('capacitor', 1, 1.25),
      url + '/x',
      url + '10c',
      url + '21d',
      url + '10d9c',
      url + '10d10c',
      url + '1X',
      url.replace('0c', '1d'),
      url.replace('0c', '00c'),
      rcCircuitLink({ ...original, initial: 7 }),
      rcCircuitLink({ ...original, capacitance: 0 }),
    ]) {
      expect(validRcCircuitLink(bad)).toBe(false);
      expect(rcCircuitSample(bad).outputs).toEqual([]);
    }
  });
  it('快进、读数纠错、记录和叠加曲线，支持零秒处读初压', async () => {
    const w = mount(RcCircuit, { props: { route: 'diy/rc-circuit' } });
    const click = (selector: string) => w.get(selector).trigger('click');
    const input = (v: string) =>
      w.get('[aria-label="电容器端电压"]').setValue(v);
    try {
      await click('.advance');
      expect(w.get('.digital').text()).toBe('3.79 V');
      await input('6');
      expect(w.get('.record').attributes('disabled')).toBeDefined();
      await input('3.79');
      await click('.record');
      expect(w.emitted('note')?.[0]?.[0]).toMatchObject({
        url: rcCircuitFromLesson('capacitor', 2, 2),
        result: expect.stringContaining('端电压 3.79 V'),
      });
      expect(w.get('.record').attributes('disabled')).toBeDefined();
      await click('.full');
      expect(w.find('.record').exists()).toBe(false);
      await w.get('input[type="checkbox"]').setValue(true);
      expect(w.findAll('polyline')).toHaveLength(2);
      await click('.advance');
      expect(w.get('.digital').text()).toBe('2.21 V');
      await click('.history button');
      await w.get('[aria-label="取样时刻"]').setValue('0');
      expect(w.get('.digital').text()).toBe('0.00 V');
      expect(w.get('.record').attributes('disabled')).toBeDefined();
      await input('0');
      await click('.record');
      expect(w.emitted('note')).toHaveLength(2);
      await click('.parts button');
      expect(w.find('.board').exists()).toBe(false);
      await click('.complete');
      expect(w.find('.board').exists()).toBe(true);
    } finally {
      w.unmount();
    }
  });
  it('动态采样允许按键拨挡、暂停、单步和重放，改变参数时中止旧计时', async () => {
    vi.useFakeTimers();
    const w = mount(RcCircuit, { props: { route: 'diy/rc-circuit' } });
    const click = (selector: string) => w.get(selector).trigger('click');
    try {
      await click('.play');
      await vi.advanceTimersByTimeAsync(1000);
      expect(w.get('.digital').text()).toBe('2.36 V');
      await w
        .get('[aria-label="切到断开"]')
        .trigger('keydown', { key: 'Enter' });
      await vi.advanceTimersByTimeAsync(500);
      await click('.pause');
      expect(w.get('.digital').text()).toBe('2.36 V');
      await click('.drain');
      await click('.step');
      expect(w.get('.digital').text()).toBe('2.25 V');
      await click('.reset');
      await click('.play');
      await vi.advanceTimersByTimeAsync(2050);
      expect(w.get('.digital').text()).toBe('1.84 V');
      await click('.cycle');
      await click('.play');
      await w.get('[aria-label="电阻"]').setValue('3.5');
      await vi.advanceTimersByTimeAsync(500);
      expect(w.get('.digital').text()).toBe('0.00 V');
      await click('.play');
    } finally {
      w.unmount();
      vi.useRealTimers();
    }
  });
});
