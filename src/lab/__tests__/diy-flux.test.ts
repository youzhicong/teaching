import { mount } from '@vue/test-utils';

import { describe, expect, it, vi } from 'vitest';

import { topics } from '../course/catalog';
import {
  checkFlux,
  fluxCondition,
  fluxFromLesson,
  fluxFromShelf,
  fluxLink,
  fluxParts,
  fluxRun,
  fluxSample,
  fluxSetup,
  parseFlux,
  span,
  validFluxLink,
} from '../guide/flux';
import Flux from '../guide/flux.vue';

describe('电磁感应台', () => {
  it('覆盖课例的 420 组磁通变化与线圈参数，采集波形积分等于平均电动势乘以时长', () => {
    const lesson = topics.faraday;
    if (!lesson) {
      throw new Error('缺少法拉第课例');
    }
    for (let change = -10; change <= 10; change++) {
      for (let turns = 10; turns <= 200; turns += 10) {
        const url = fluxFromLesson('faraday', change, turns);
        const s = parseFlux(url.slice(1));
        const run = fluxRun(s);
        expect(run.change).toBe(change);
        expect(validFluxLink(url)).toBe(true);
        expect(fluxLink(s)).toBe(url);
        expect(fluxCondition(url)).not.toContain('电动势');
        expect(fluxSample(url).inputs.map((p) => p.value)).toEqual([
          change,
          turns,
        ]);
        const expected = lesson.read(change, turns);
        expect(fluxSample(url).outputs[0]?.value).toBeCloseTo(expected, 9);
        expect(checkFlux(s, String(expected)).note?.url).toBe(url);
        let mean = 0;
        for (let i = 0; i < span; i++) {
          mean += run.at(i + 0.5).emf / span;
        }
        expect(mean).toBeCloseTo(expected, 2);
      }
    }
  });
  it('抽出和翻转磁极均反号，穿过时瞬时非零但平均为零', () => {
    const s = fluxSetup();
    const a = fluxRun(s);
    const b = fluxRun({ ...s, path: 2 });
    const c = fluxRun({ ...s, polarity: -1 });
    const pass = fluxRun({ ...s, path: 3 });
    expect(a.at(50).emf).toBeCloseTo(-a.peak);
    expect(a.at(50).emf).toBeCloseTo(-b.at(50).emf);
    expect(c.at(50).emf).toBeCloseTo(b.at(50).emf);
    expect(a.mean).toBe(-5);
    expect(pass.mean).toBe(0);
    expect(pass.at(25).emf).toBeLessThan(0);
    expect(pass.at(75).emf).toBeGreaterThan(0);
    expect(pass.at(50).flux).toBe(5);
    expect(fluxRun({ ...s, path: 1 }).peak).toBe(0);
    expect(checkFlux({ ...s, path: 3 }, '1').hint).toContain('相消');
    expect(checkFlux(s, '-7.85').hint).toContain('峰值');
    expect(checkFlux(s, '−5').note?.result).toContain('平均电动势 -5 V');
  });
  it('缺件可复现但不可记录，错误步长、格式及缺失答案无效', () => {
    const s = fluxSetup();
    const url = fluxLink(s);
    expect(fluxFromShelf(['秒表', '导线'])).toBeUndefined();
    expect(fluxFromShelf(fluxParts)).toBe(url);
    for (const p of fluxParts) {
      const parts = fluxParts.filter((name) => name !== p);
      const partial = fluxFromShelf(parts) ?? '';
      expect(parseFlux(partial.slice(1)).parts).toEqual(parts);
      expect(validFluxLink(partial)).toBe(false);
      expect(checkFlux({ ...s, parts }, '-5').note).toBeUndefined();
    }
    for (const bad of [
      fluxFromLesson('ac', 5, 100),
      fluxFromLesson('faraday', -11, 10),
      fluxFromLesson('faraday', 1.5, 10),
      fluxFromLesson('faraday', 1, 101),
      fluxFromLesson('faraday', NaN, 100),
      url.slice(1),
      url + '/extra',
      url.replace('111', '10x'),
      url.replace('/0/', '/4/'),
      url.replace('/5/', '/05/'),
      url.replace('/1/', '/0/'),
    ]) {
      expect(validFluxLink(bad)).toBe(false);
      expect(fluxSample(bad).outputs).toEqual([]);
    }
    for (const bad of ['', '  ', '0x5', '-5V', '5', '-5e0', 'NaN']) {
      expect(checkFlux(s, bad).note).toBeUndefined();
    }
  });
  it('快进、读数纠错、换参、分享、复现、拆装和跨任务记录', async () => {
    const w = mount(Flux, { props: { route: 'diy/flux' } });
    const click = (name: string) => w.get(name).trigger('click');
    const set = (name: string, v: string) =>
      w.get('[aria-label="' + name + '"]').setValue(v);
    try {
      expect(w.find('.record').exists()).toBe(false);
      await set('回放时刻', '50');
      expect(w.get('.live').text()).toContain('-7.85 V');
      await click('.advance');
      await set('平均电动势', '0');
      expect(w.get('.message').text()).toContain('归零');
      await set('平均电动势', '5');
      expect(w.get('.message').text()).toContain('方向相反');
      expect(w.get('.record').attributes('disabled')).toBeDefined();
      await click('[aria-label="切换答案正负号"]');
      await click('.record');
      expect(w.find('.mean').exists()).toBe(true);
      expect(w.emitted('note')?.[0]?.[0]).toMatchObject({
        url: fluxFromLesson('faraday', 5, 100),
      });
      expect(w.get('.record').attributes('disabled')).toBeDefined();
      await click('header button');
      expect(
        w.get<HTMLInputElement>('input[readonly][aria-label="电磁感应台链接"]')
          .element.value,
      ).toContain(fluxLink(fluxSetup()));
      await click('.flip');
      expect(w.find('.record').exists()).toBe(false);
      expect(w.find('.mean').exists()).toBe(false);
      await set('线圈匝数', '200');
      await click('.advance');
      await set('平均电动势', '10');
      await click('.record');
      expect(w.emitted('note')).toHaveLength(2);
      await click('.history button:last-child');
      expect(w.get('.flip').text()).toContain('N');
      await click('.parts button');
      expect(w.find('.board').exists()).toBe(false);
      await click('.complete');
      await w.setProps({ route: fluxFromLesson('faraday', 0, 100).slice(1) });
      await click('.advance');
      expect(w.get('.record').attributes('disabled')).toBeDefined();
      await set('平均电动势', '0');
      await click('.record');
      expect(w.emitted('note')).toHaveLength(3);
      expect(w.html()).not.toMatch(/NaN|Infinity/);
    } finally {
      w.unmount();
    }
  });
  it('拖动磁铁按位置回放，松开后停止，切换路径取消旧动画', async () => {
    let frame: FrameRequestCallback = () => {};
    vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => {
      frame = cb;
      return 1;
    });
    const cancel = vi.fn();
    vi.stubGlobal('cancelAnimationFrame', cancel);
    const w = mount(Flux, { props: { route: 'diy/flux' } });
    try {
      await w.get('.play').trigger('click');
      frame(performance.now() + 1000);
      await w.vm.$nextTick();
      expect(w.get('.live').text()).toContain('25 ms');
      const board = w.get('.board');
      vi.spyOn(board.element, 'getBoundingClientRect').mockReturnValue(
        new DOMRect(0, 0, 320, 209),
      );
      const pointer = { button: 0, pointerId: 3 };
      await w
        .get('.board .handle')
        .trigger('pointerdown', { ...pointer, clientX: 77.5 });
      await board.trigger('pointermove', { ...pointer, clientX: 105 });
      await board.trigger('pointerup', pointer);
      await board.trigger('pointermove', { ...pointer, clientX: 140 });
      expect(w.get('.live').text()).toContain('50 ms');
      expect(cancel).toHaveBeenCalledOnce();
      await w.get('.play').trigger('click');
      await w.setProps({ route: fluxFromLesson('faraday', -5, 100).slice(1) });
      expect(cancel).toHaveBeenCalledTimes(2);
      expect(w.get('.live').text()).toContain('0 ms');
    } finally {
      w.unmount();
      vi.restoreAllMocks();
      vi.unstubAllGlobals();
    }
  });
});
