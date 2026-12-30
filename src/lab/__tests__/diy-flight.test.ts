import { mount } from '@vue/test-utils';

import { describe, expect, it, vi } from 'vitest';

import { topics } from '../course/catalog';
import {
  checkFlight,
  flightCondition,
  flightFromLesson,
  flightFromShelf,
  flightLink,
  flightParts,
  flightPoint,
  flightSample,
  flightSetup,
  parseFlight,
  validFlightLink,
} from '../guide/flight';
import Flight from '../guide/flight.vue';

describe('自由搭建平抛运动台', () => {
  it('全部 492 组课例都能按数字尺精度作答并记录两个方向的位移', () => {
    const lesson = topics.projectile;
    if (!lesson) {
      throw new Error('缺少平抛课例');
    }
    for (let frame = 0; frame <= 40; frame++) {
      const t = frame / 20;
      for (let speed = 1; speed <= 12; speed++) {
        const url = flightFromLesson('projectile', t, speed);
        const s = parseFlight(url.slice(1));
        expect(flightLink(s)).toBe(url);
        expect(validFlightLink(url)).toBe(true);
        expect(flightCondition(url)).not.toContain('位移');
        const { inputs, outputs } = flightSample(url);
        expect(inputs.map((q) => q.value)).toEqual([t, speed]);
        expect(outputs.map((q) => q.name)).toEqual(['水平位移', '竖直位移']);
        const dx = lesson.read(t, speed);
        const dy = 4.9 * t * t;
        expect(outputs[0]?.value).toBeCloseTo(dx, 12);
        expect(outputs[1]?.value).toBeCloseTo(dy, 12);
        expect(checkFlight(s, dx.toFixed(3), dy.toFixed(3)).note?.url).toBe(
          url,
        );
      }
    }
  });
  it('等时曝光点水平等距，竖直二阶差分等于 gΔt²，超范围回放停在终点', () => {
    const s = { ...flightSetup(), seconds: 2, speed: 12 };
    for (let n = 0; n <= 36; n += 2) {
      const a = flightPoint(s, n);
      const b = flightPoint(s, n + 2);
      const c = flightPoint(s, n + 4);
      expect(b.x - a.x).toBeCloseTo(1.2, 12);
      expect(c.y - 2 * b.y + a.y).toBeCloseTo(0.098, 12);
    }
    expect(flightPoint(s, -1)).toEqual({ t: 0, x: 0, y: 0 });
    expect(flightPoint(s, 44)).toEqual({ t: 2, x: 24, y: 19.6 });
  });
  it('拒收缺件、错误步长、无效链接和未填写或混淆方向的数字', () => {
    const s = flightSetup();
    const url = flightLink(s);
    expect(flightFromShelf(['铁夹', '刻度尺'])).toBeUndefined();
    expect(flightFromShelf(flightParts)).toBe(url);
    for (const name of flightParts) {
      const parts = flightParts.filter((p) => p !== name);
      const partial = flightFromShelf(parts) ?? '';
      expect(parseFlight(partial.slice(1)).parts).toEqual(parts);
      expect(validFlightLink(partial)).toBe(false);
      expect(checkFlight({ ...s, parts }, '6', '4.9').note).toBeUndefined();
    }
    for (const bad of [
      flightFromLesson('fall', 1, 6),
      flightFromLesson('projectile', 0.01, 6),
      flightFromLesson('projectile', -0.05, 6),
      flightFromLesson('projectile', 1, 0),
      flightFromLesson('projectile', 2.05, 6),
      flightFromLesson('projectile', 1, 4.5),
      flightFromLesson('projectile', 1, 13),
      url + '/more',
      url.slice(1),
      url.replace('/1/', '/1.0/'),
      url.replace('/1/', '/NaN/'),
      url.replace('111', '10x'),
    ]) {
      expect(validFlightLink(bad)).toBe(false);
      expect(flightSample(bad).outputs).toEqual([]);
    }
    expect(checkFlight(s, '4.9', '6').hint).toContain('水平位移有误');
    for (const bad of [' ', '-4.9', '4.9m', '4.901', 'Infinity', '0x6']) {
      expect(checkFlight(s, '6', bad).note).toBeUndefined();
    }
    expect(checkFlight({ ...s, seconds: 0 }, '', '').note).toBeUndefined();
  });
  it('拖动、单帧、读数纠错、换任务、补齐器材与零秒初始帧', async () => {
    const w = mount(Flight, { props: { route: 'diy/flight' } });
    const click = (selector: string) => w.get(selector).trigger('click');
    const set = (name: string, v: string) =>
      w.get('[aria-label="' + name + '"]').setValue(v);
    try {
      expect(w.find('.record').exists()).toBe(false);
      await set('逐帧回放', '10');
      expect(w.get('.live').text()).toContain('1.225 m');
      expect(w.findAll('.exposure')).toHaveLength(6);
      await set('曝光间隔', '1');
      expect(w.findAll('.exposure')).toHaveLength(11);
      await click('.back');
      expect(w.get('.live').text()).toContain('0.45 /');
      await click('.step');
      expect(w.get('.live').text()).toContain('0.50 /');
      await click('.advance');
      await set('水平位移', '6');
      await set('竖直位移', '4.8');
      expect(w.get('.message').text()).toContain('竖直位移有误');
      expect(w.get('.record').attributes('disabled')).toBeDefined();
      await set('竖直位移', '4.9');
      await click('.record');
      expect(w.emitted('note')?.[0]?.[0]).toMatchObject({
        url: flightFromLesson('projectile', 1, 6),
        result: '水平位移 6 m · 竖直位移 4.9 m',
      });
      expect(w.get('.record').attributes('disabled')).toBeDefined();
      await w.setProps({
        route: flightFromLesson('projectile', 1.5, 6).slice(1),
      });
      expect(w.find('.record').exists()).toBe(false);
      await click('.advance');
      expect(w.get('.live').text()).toContain('11.025 m');
      expect(w.get('.record').attributes('disabled')).toBeDefined();
      await click('.history button');
      expect(w.get('.live').text()).toContain('0.00 / 1.00 s');
      await click('.parts button');
      expect(w.find('.board').exists()).toBe(false);
      await click('.complete');
      await set('飞行时间', '0');
      await click('.advance');
      expect(w.get('.record').attributes('disabled')).toBeDefined();
      await set('水平位移', '0');
      await set('竖直位移', '0');
      await click('.record');
      expect(w.emitted('note')).toHaveLength(2);
      expect(w.html()).not.toMatch(/NaN|Infinity/);
    } finally {
      w.unmount();
    }
  });
  it('四分之一速回放暂停时吸附到最近帧，变更速度中止旧回放', async () => {
    let tick: FrameRequestCallback = () => {};
    vi.stubGlobal('requestAnimationFrame', (fn: FrameRequestCallback) => {
      tick = fn;
      return 1;
    });
    const cancel = vi.fn();
    vi.stubGlobal('cancelAnimationFrame', cancel);
    const w = mount(Flight, { props: { route: 'diy/flight' } });
    try {
      await w.get('.play').trigger('click');
      tick(performance.now() + 2000);
      await w.get('.pause').trigger('click');
      expect(w.get('.live').text()).toContain('0.50 / 1.00 s');
      await w.get('.play').trigger('click');
      await w.get('[aria-label="初速度"]').setValue('12');
      expect(cancel).toHaveBeenCalledTimes(2);
      expect(w.get('.live').text()).toContain('0.00 / 1.00 s');
      await w.get('.play').trigger('click');
      tick(performance.now() + 5000);
      await w.vm.$nextTick();
      expect(w.get('.live').text()).toContain('12.000 m');
      expect(w.find('.record').exists()).toBe(true);
    } finally {
      w.unmount();
      vi.unstubAllGlobals();
    }
  });
});
