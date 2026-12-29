import { mount } from '@vue/test-utils';

import { describe, expect, it } from 'vitest';

import { topics } from '../course/catalog';
import { kit } from '../guide/kits';
import {
  compareManometers,
  faces,
  manometerFromLesson,
  manometerFromShelf,
  manometerLink,
  parseManometer,
  pressureSetup,
  readManometer,
  validManometerLink,
} from '../guide/manometer';
import Manometer from '../guide/manometer.vue';

describe('DIY 液体压强台', () => {
  it('逐项核对课例量程、等截面液面升降和方向无关性', () => {
    for (let depth = 0; depth <= 60; depth++) {
      for (let density = 800; density <= 1300; density += 50) {
        const link = manometerFromLesson(depth, density);
        expect(validManometerLink(link)).toBe(true);
        const setup = parseManometer(link.slice(1));
        for (const face of faces.keys()) {
          const m = readManometer({ ...setup, face });
          expect(m.pressure).toBe(topics.hydro?.read(depth, density));
          expect(m.difference).toBeCloseTo((depth * density) / 1000);
          expect(m.half * 2).toBe(m.difference);
        }
      }
    }
    const setup = pressureSetup();
    expect(compareManometers(setup, { ...setup, face: 1 })).toContain('不变');
    expect(
      compareManometers(setup, { ...setup, depth: 10, density: 850 }),
    ).toContain('多项');
  });
  it('漏气、缺件和损坏链接不能产生有效测量', () => {
    const setup = pressureSetup();
    expect(manometerFromShelf(kit('hydro'))).toBe(manometerLink(setup));
    expect(manometerFromShelf(['刻度尺', '烧杯'])).toBeUndefined();
    for (const omitted of setup.parts) {
      const partial = {
        ...setup,
        parts: setup.parts.filter((p) => p !== omitted),
      };
      expect(readManometer(partial).ready).toBe(false);
      expect(validManometerLink(manometerLink(partial))).toBe(false);
      expect(readManometer(partial).pressure).toBeUndefined();
    }
    expect(readManometer({ ...setup, leak: true }).difference).toBe(0);
    for (const url of [
      '#diy/manometer/111111/60/1300/2/1',
      '#diy/manometer/111111/60/1301/2/0',
      '#diy/manometer/111111/61/1000/2/0',
      '#diy/manometer/111111/60/1000/4/0',
      manometerLink(setup) + '/x',
    ]) {
      expect(validManometerLink(url)).toBe(false);
    }
  });
  it('探头键盘微调、遮挡估读、漏气和复原互相联动', async () => {
    const w = mount(Manometer, { props: { route: 'diy/manometer' } });
    try {
      const probe = w.get('.handle');
      await probe.trigger('keydown', { key: 'End' });
      expect(probe.attributes('aria-valuenow')).toBe('60');
      await probe.trigger('keydown', { key: 'ArrowUp' });
      expect(probe.attributes('aria-valuenow')).toBe('59');
      const button = w.get('.actions button');
      await w.get('.actions input').setValue(true);
      expect(button.attributes('disabled')).toBeDefined();
      await w.get('.guess input').setValue('59');
      expect(w.get('.guess').text()).toContain('正确');
      await w.get('.guess button').trigger('click');
      await w.get('.leak').trigger('click');
      expect(button.attributes('disabled')).toBeDefined();
      await w.get('.leak').trigger('click');
      await button.trigger('click');
      expect(w.emitted('note')?.[0]?.[0]).toMatchObject({
        url: manometerFromLesson(59, 1000),
        result: expect.stringContaining('5900 Pa'),
      });
      expect(button.attributes('disabled')).toBeDefined();
    } finally {
      w.unmount();
    }
  });
});
