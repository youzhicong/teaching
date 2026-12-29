import { mount } from '@vue/test-utils';
import { nextTick } from 'vue';

import { describe, expect, it, vi } from 'vitest';

import Mixing from '../guide/mixing.vue';
import {
  advanceDissolution,
  fromShelf,
  mixtureLink,
  observe,
  parseMixture,
  setup,
} from '../guide/mixture';

describe('搅拌与静置对照', () => {
  it('保留配制盐水课的半克用量，拒绝超量和其他非整步参数', () => {
    const route = mixtureLink({ ...setup('salt'), salt: 10.5 }).slice(1);
    const w = mount(Mixing, { props: { route } });
    try {
      const slider = w.get<HTMLInputElement>('[aria-label="食盐质量"]');
      expect(slider.attributes('step')).toBe('0.5');
      expect(slider.element.value).toBe('10.5');
      for (const salt of ['0', '0.5', '10.5', '79.5', '80']) {
        expect(parseMixture(route.replace('10.5', salt)).salt).toBe(
          Number(salt),
        );
      }
      for (const salt of ['-0.5', '80.5', '10.25', '1e1']) {
        expect(parseMixture(route.replace('10.5', salt))).toEqual(setup());
      }
      expect(parseMixture(route.replace('/100/', '/100.5/'))).toEqual(setup());
    } finally {
      w.unmount();
    }
  });

  it('杯口滴管与剂量面板同步，按键加液，达到量程后停止', async () => {
    const w = mount(Mixing, { props: { route: 'diy/mix/neutral' } });
    try {
      const base = w.get('[aria-label="挤压滴管，滴加一滴碱液"]');
      await base.trigger('click');
      expect(w.get('.observations').text()).toContain('pH 7.00');
      expect(w.find('.fall').exists()).toBe(true);
      await base.trigger('keydown', { key: 'Enter' });
      expect(w.get('.observations').text()).toContain('pH 10.10');
      const volume = w.get<HTMLInputElement>('[aria-label="碱液体积"]');
      await volume.setValue(800);
      expect(base.attributes('aria-disabled')).toBe('true');
      await base.trigger('click');
      expect(volume.element.value).toBe('800');
      await w
        .findAll('.tools button')
        .find((b) => b.text().includes('胶头滴管'))
        ?.trigger('click');
      expect(w.find('.pipette').exists()).toBe(false);
    } finally {
      w.unmount();
    }
  });

  it('方柱随手势升降，拖动距离换算考虑水面上升和画面缩放', async () => {
    const w = mount(Mixing, { props: { route: 'diy/mix/force' } });
    try {
      const grip = w.get('.grip');
      Object.assign(grip.element, {
        getScreenCTM: () => ({ d: 2 }),
        setPointerCapture: vi.fn(),
      });
      await grip.trigger('pointerdown', {
        pointerId: 1,
        clientY: 100,
        button: 0,
      });
      await grip.trigger('pointermove', { pointerId: 1, clientY: 126 });
      expect(grip.attributes('aria-valuenow')).toBe('75');
      expect(w.get('.beaker').text()).toContain('0.300 N');
      await grip.trigger('pointerup', { pointerId: 1 });
      await grip.trigger('pointermove', { pointerId: 1, clientY: 152 });
      expect(grip.attributes('aria-valuenow')).toBe('75');
      await grip.trigger('keydown', { key: 'Home' });
      expect(w.get('.beaker').text()).toContain('0.600 N');
    } finally {
      w.unmount();
    }
  });

  it('相同用量搅拌较快，静置后达到同一上限，天平示值不变', () => {
    const fast = setup('stir');
    const slow = { ...setup('stir'), rod: false };
    expect(observe(fast).motion).toBe('沉底');
    for (let i = 1; i <= 240; i++) {
      advanceDissolution(fast);
      advanceDissolution(slow);
      const a = observe(fast);
      const b = observe(slow);
      if (i < 240) {
        expect(a.dissolved).toBeGreaterThan(b.dissolved);
      }
      for (const r of [a, b]) {
        expect(r.load).toBeCloseTo(189);
        expect(r.residue + r.dissolved).toBeCloseTo(45);
        expect(r.residue).toBeGreaterThanOrEqual(9);
        expect(r.buoyancy).toBeLessThanOrEqual(r.weight + 1e-8);
      }
    }
    expect(fast.clock?.elapsed).toBe(80);
    expect(slow.clock?.elapsed).toBe(240);
    expect(observe(fast)).toEqual(observe(slow));
    expect(observe(slow).motion).toBe('漂浮');
  });

  it('器材库带入玻璃棒，途中取出后连续变化，链接还原这一刻', () => {
    expect(fromShelf(['玻璃棒'])).toMatchObject({ rod: true, tools: [] });
    const mix = fromShelf(['蒸馏水', '食盐', '搅拌棒']);
    if (!mix) {
      throw new Error('没有带入器材');
    }
    expect(mix.rod).toBe(true);
    advanceDissolution(mix, 21);
    const before = observe(mix);
    mix.rod = false;
    expect(observe(mix)).toEqual(before);
    advanceDissolution(mix, 60);
    expect(mix.clock).toEqual({ elapsed: 81, stirred: 21 });
    const url = mixtureLink(mix).slice(1);
    const restored = parseMixture(url);
    expect(observe(restored)).toEqual(observe(mix));
    expect(restored.clock).toEqual(mix.clock);
    for (const invalid of ['81/82', '240/240', '1.2/1', 'NaN/0']) {
      expect(parseMixture(url.replace('81/21', invalid))).toEqual(setup());
    }
    advanceDissolution(restored, 500);
    expect(observe(restored).residue).toBe(0);
  });

  it('观察、暂停、记录与恢复，改变用量重新开始，移除材料后停止计时', async () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
    const w = mount(Mixing, { props: { route: 'diy/mix/stir' } });
    try {
      await w.get('.play').trigger('click');
      vi.advanceTimersByTime(1500);
      await nextTick();
      expect(w.get('.clock').text()).toContain('1.5 s');
      expect(w.find('.rod').exists()).toBe(true);
      expect(w.find('.grains').exists()).toBe(true);
      await w.get('button.main').trigger('click');
      const original = w.get('.observations').text();
      await w.get('[aria-label="水的质量"]').setValue(120);
      expect(w.get('.clock').text()).toContain('0.0 s');
      await w.get('.record').trigger('click');
      vi.advanceTimersByTime(500);
      await nextTick();
      expect(w.get('.clock').text()).toContain('1.5 s');
      expect(w.get('.observations').text()).toBe(original);
      await w.get('.play').trigger('click');
      await w.get('[aria-label="食盐质量"]').setValue(0);
      expect(w.find('.clock').exists()).toBe(false);
      expect(vi.getTimerCount()).toBe(0);
    } finally {
      w.unmount();
      vi.useRealTimers();
    }
  });
});
