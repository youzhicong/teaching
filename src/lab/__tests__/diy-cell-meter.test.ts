import { mount } from '@vue/test-utils';

import { describe, expect, it, vi } from 'vitest';

import { topics } from '../course/catalog';
import {
  cellMeterCondition,
  cellMeterFromLesson,
  cellMeterFromShelf,
  cellMeterLink,
  cellMeterReading,
  cellMeterSample,
  cellMeterSetup,
  cellParts,
  checkCellMeter,
  parseCellMeter,
  validCellMeterLink,
} from '../guide/cell-meter';
import CellMeter from '../guide/cell-meter.vue';

const task = (i: number, r = 0.5) => cellMeterFromLesson('emf', i, r).slice(1);

describe('电源内阻台', () => {
  it('210 组均遵循闭合电路欧姆定律，开路时不显示有限的外阻', () => {
    for (let step = 0; step <= 20; step++) {
      for (let n = 1; n <= 10; n++) {
        const i = step / 20;
        const r = n / 10;
        const route = task(i, r);
        const s = parseCellMeter(route);
        const url = '#' + route;
        expect(cellMeterLink(s)).toBe(url);
        expect(validCellMeterLink(url)).toBe(true);
        const m = cellMeterReading(s);
        expect(m.voltage).toBe(topics.emf?.read(i, r));
        expect(m.voltage + m.drop).toBeCloseTo(1.5, 10);
        if (i) {
          expect(m.load).toBeCloseTo(1.5 / i - r, 10);
        } else {
          expect(m.load).toBeUndefined();
        }
        expect(cellMeterReading(s, false)).toMatchObject({
          current: 0,
          voltage: 1.5,
          drop: 0,
          load: undefined,
        });
        expect(cellMeterCondition(url)).not.toContain('路端电压');
        const sample = cellMeterSample(url);
        expect(sample.inputs.map((q) => q.value)).toEqual([i, r]);
        expect(sample.outputs[0]).toMatchObject({
          name: '路端电压',
          value: m.voltage,
          digits: 3,
        });
        expect(
          checkCellMeter(s, i.toFixed(3), m.voltage.toFixed(3)).note?.url,
        ).toBe(url);
      }
    }
  });
  it('只接受完整器材与规则刻度，拒绝空值或混填开路电压', () => {
    const s = cellMeterSetup();
    const url = cellMeterLink(s);
    expect(cellMeterFromShelf(['导线', '电压表'])).toBeUndefined();
    expect(cellMeterFromShelf(cellParts)).toBe(url);
    for (const name of cellParts) {
      const parts = cellParts.filter((p) => p !== name);
      const partial = cellMeterFromShelf(parts) ?? '';
      expect(parseCellMeter(partial.slice(1)).parts).toEqual(parts);
      expect(validCellMeterLink(partial)).toBe(false);
      expect(cellMeterSample(partial).outputs).toEqual([]);
      expect(
        checkCellMeter({ ...s, parts }, '0.5', '1.25').note,
      ).toBeUndefined();
    }
    for (const bad of [
      cellMeterFromLesson('ac', 0.5, 0.5),
      cellMeterFromLesson('emf', 0.651, 0.5),
      cellMeterFromLesson('emf', 1, 0),
      cellMeterFromLesson('emf', 0.2, Number.NaN),
      url + '/',
      url + '0',
      url.slice(1),
      url.replace('111', '112'),
    ]) {
      expect(validCellMeterLink(bad)).toBe(false);
      expect(cellMeterCondition(bad)).toBe('');
    }
    expect(checkCellMeter(s, '.5', '1.5').hint).toContain('开路电压');
    expect(checkCellMeter(s, '.5', '1.251').note).toBeUndefined();
    expect(checkCellMeter(s, '5e-1', '1.25').note).toBeUndefined();
    expect(
      checkCellMeter({ ...s, current: 0 }, '', '1.5').note,
    ).toBeUndefined();
  });
  it('依次闭合、测量、调负载、更换电池，复现记录时恢复初次条件', async () => {
    const w = mount(CellMeter, { props: { route: task(0.2) } });
    const click = (selector: string) => w.get(selector).trigger('click');
    const enter = (name: string, value: string) =>
      w.get('[aria-label="' + name + '"]').setValue(value);
    const amps = '电流表示数';
    const volts = '路端电压';
    try {
      expect(w.get('.readings').text()).toContain('1.500 V');
      expect(w.get('.record').attributes('disabled')).toBeDefined();
      await click('.power');
      expect(w.get('.readings').text()).toContain('1.400 V');
      await enter(amps, '0.2');
      await enter(volts, '1.5');
      expect(w.get('.record').attributes('disabled')).toBeDefined();
      await enter(volts, '1.4');
      await click('.record');
      await click('.record');
      expect(w.emitted('note')).toHaveLength(1);
      await enter('外电流', '0.8');
      expect(w.get('.readings').text()).toContain('1.100 V');
      expect(w.get('.record').attributes('disabled')).toBeDefined();
      await enter('内阻', '0.7');
      expect(w.get('.power').attributes('aria-pressed')).toBe('false');
      await click('.power');
      expect(w.get('.readings').text()).toContain('0.940 V');
      await click('.history button');
      expect(w.get('.power').attributes('aria-pressed')).toBe('false');
      await click('.power');
      expect(w.get('.readings').text()).toContain('1.400 V');
      await w.setProps({ route: task(0) });
      await enter(amps, '0');
      await enter(volts, '1.5');
      await click('.record');
      expect(w.emitted('note')?.[1]?.[0]).toMatchObject({ url: '#' + task(0) });
      await click('.parts button');
      expect(w.find('.board').exists()).toBe(false);
      await click('.complete');
      expect(w.find('.board').exists()).toBe(true);
    } finally {
      w.unmount();
    }
  });
  it('键盘合闸，缩放后拖动滑片，松开后不再响应', async () => {
    const w = mount(CellMeter, { props: { route: task(0.5) } });
    try {
      await w.get('.lever').trigger('keydown', { key: 'Enter' });
      const target = w.get('.slider');
      vi.spyOn(target.element, 'getBoundingClientRect').mockReturnValue(
        new DOMRect(20, 30, 150, 52),
      );
      const point = { pointerId: 3, button: 0, isPrimary: true };
      await target.trigger('pointerdown', { ...point, clientX: 22 });
      expect(w.get('.readings').text()).toContain('1.000 A');
      await target.trigger('pointermove', { ...point, clientX: 166 });
      expect(w.get('.readings').text()).toContain('0.050 A');
      await target.trigger('pointerup', point);
      await target.trigger('pointermove', { ...point, clientX: 22 });
      expect(w.get('.readings').text()).toContain('0.050 A');
      await w.get('.lever').trigger('keydown', { key: ' ' });
      expect(w.get('.readings').text()).toContain('0.000 A');
    } finally {
      w.unmount();
      vi.restoreAllMocks();
    }
  });
});
