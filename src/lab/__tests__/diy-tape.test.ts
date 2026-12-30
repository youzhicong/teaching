import { mount } from '@vue/test-utils';

import { describe, expect, it, vi } from 'vitest';

import { topics } from '../course/catalog';
import {
  checkTape,
  parseTape,
  tapeCondition,
  tapeFromLesson,
  tapeFromShelf,
  tapeLink,
  tapeParts,
  tapeReading,
  tapeSample,
  tapeSetup,
  validTapeLink,
} from '../guide/tape';
import Tape from '../guide/tape.vue';
import { measure } from '../ticker/model';

describe('纸带测速台', () => {
  const setup = tapeSetup();
  const right = { gaps: '25', ab: '75', bc: '125', acceleration: '2' };
  it('课例 300 组参数均可逐点读数，和用段中点速度求出的加速度一致', () => {
    const lesson = topics.acceleration;
    if (!lesson) {
      throw new Error('缺少纸带课例');
    }
    for (let i = 1; i <= 30; i++) {
      for (let j = 1; j <= 10; j++) {
        const delta = i / 10;
        const duration = j / 10;
        const url = tapeFromLesson('acceleration', delta, duration);
        const s = parseTape(url.slice(1));
        const r = tapeReading(s);
        const a = lesson.read(delta, duration);
        expect(validTapeLink(url)).toBe(true);
        expect(tapeLink(s)).toBe(url);
        expect(tapeCondition(url)).not.toContain('加速度');
        expect(tapeSample(url).outputs[0]?.value).toBeCloseTo(a, 12);
        expect(measure(r.model).a).toBeCloseTo(a, 11);
        expect(r.dots).toHaveLength(10 * j + 1);
        expect(r.dots[r.ticks]).toBeCloseTo(r.ab, 10);
        expect(r.dots.at(-1)).toBeCloseTo(r.ab + r.bc, 10);
        expect(r.v2 - r.v1).toBeCloseTo(delta, 10);
        expect((r.bc - r.ab) / 100 / duration ** 2).toBeCloseTo(a, 10);
        expect(
          checkTape(s, {
            gaps: String(5 * j),
            ab: String(r.ab),
            bc: String(r.bc),
            acceleration: a.toFixed(2),
          }).note?.url,
        ).toBe(url);
      }
    }
  });
  it('保留货架缺件，拒绝不合规的量程、格式、掩码和课例', () => {
    const url = tapeLink(setup);
    expect(tapeFromShelf(tapeParts)).toBe(url);
    expect(tapeFromShelf(['刻度尺', '导轨'])).toBeUndefined();
    for (const part of tapeParts) {
      const parts = tapeParts.filter((p) => p !== part);
      const link = tapeFromShelf(parts) ?? '';
      expect(parseTape(link.slice(1)).parts).toEqual(parts);
      expect(validTapeLink(link)).toBe(false);
      expect(checkTape({ ...setup, parts }, right).note).toBeUndefined();
    }
    for (const bad of [
      tapeFromLesson('velocity', 1, 0.5),
      tapeFromLesson('acceleration', 1, 1.1),
      tapeFromLesson('acceleration', 1.01, 0.5),
      tapeFromLesson('acceleration', Number.NaN, 0.5),
      tapeFromLesson('acceleration', 1, Number.POSITIVE_INFINITY),
      url + '0',
      url + '/',
      url.replace('/tape/', '/tape/1'),
      url.slice(1),
      tapeLink({ ...setup, delta: 0 }),
      tapeLink({ ...setup, duration: 0 }),
      tapeLink({ ...setup, delta: 3.1 }),
    ]) {
      expect(validTapeLink(bad)).toBe(false);
      expect(tapeSample(bad).outputs).toEqual([]);
    }
  });
  it('分别纠正点数、总间隔、尺读数和单位错误', () => {
    expect(checkTape(setup, { ...right, gaps: '26' }).hint).toContain('点数');
    expect(checkTape(setup, { ...right, gaps: '50' }).hint).toContain('全程');
    expect(checkTape(setup, { ...right, ab: '0.75' }).hint).toContain('cm');
    expect(checkTape(setup, { ...right, bc: '200' }).hint).toContain('减去');
    expect(checkTape(setup, { ...right, acceleration: '200' }).hint).toContain(
      '除以 100',
    );
    for (const acceleration of ['', '0x2', 'NaN', 'Infinity', '1.99', '-2']) {
      expect(checkTape(setup, { ...right, acceleration }).note).toBeUndefined();
    }
    expect(checkTape(setup, right).note).toEqual({
      url: tapeLink(setup),
      condition: tapeCondition(tapeLink(setup)),
      result: expect.stringContaining('加速度 2 m/s²'),
    });
  });
  it('通电、快进、选点、填读数、提交和复现，中途拆件清空读数', async () => {
    const w = mount(Tape, { props: { route: 'diy/tape' } });
    const click = (selector: string) => w.get(selector).trigger('click');
    const input = (label: string, value: string) =>
      w.get('[aria-label="' + label + '"]').setValue(value);
    try {
      expect(w.get('.advance').attributes('disabled')).toBeDefined();
      await click('.power');
      await click('.advance');
      expect(w.findAll('.dot')).toHaveLength(51);
      await input('读数游标', '25');
      expect(w.get('.ruler').text()).toContain('第 26 点 · 75 cm');
      await input('每段间隔数', '26');
      expect(w.get('.message').text()).toContain('点数');
      await input('每段间隔数', '25');
      await input('AB 距离', '75');
      await input('BC 距离', '125');
      await input('加速度', '200');
      expect(w.get('.record').attributes('disabled')).toBeDefined();
      await input('加速度', '2');
      await w.get('[aria-label="加速度"]').trigger('keyup', { key: 'Enter' });
      expect(w.emitted('note')?.[0]?.[0]).toEqual(checkTape(setup, right).note);
      expect(w.get('.record').attributes('disabled')).toBeDefined();
      await input('速度增量', '3');
      expect(w.find('.record').exists()).toBe(false);
      await click('.history button');
      expect(
        w.get<HTMLInputElement>('[aria-label="速度增量"]').element.value,
      ).toBe('1');
      await click('.parts button');
      expect(w.find('.power').exists()).toBe(false);
      await click('.complete');
      await click('.power');
      await click('.advance');
      expect(
        w.get<HTMLInputElement>('[aria-label="加速度"]').element.value,
      ).toBe('');
      expect(w.emitted('note')).toHaveLength(1);
    } finally {
      w.unmount();
    }
  });
  it('缩放纸带后，触摸游标仍按位移选取最近的点，松开后停止跟随', async () => {
    const w = mount(Tape, { props: { route: 'diy/tape' } });
    try {
      await w.get('.power').trigger('click');
      await w.get('.advance').trigger('click');
      const target = w.get('.probe');
      vi.spyOn(target.element, 'getBoundingClientRect').mockReturnValue(
        new DOMRect(8, 0, 344, 77.5),
      );
      const point = { pointerId: 4, button: 0, isPrimary: true };
      await target.trigger('pointerdown', { ...point, clientX: 24 });
      expect(w.get('.ruler').text()).toContain('第 1 点 · 0 cm');
      await target.trigger('pointermove', { ...point, clientX: 141 });
      expect(w.get('.ruler').text()).toContain('第 26 点 · 75 cm');
      await target.trigger('pointerup', point);
      await target.trigger('pointermove', { ...point, clientX: 336 });
      expect(w.get('.ruler').text()).toContain('第 26 点 · 75 cm');
    } finally {
      w.unmount();
      vi.restoreAllMocks();
    }
  });
  it('逐点慢放、暂停、单步、切换任务停止上一次计时，到达 C 点自动停表', async () => {
    vi.useFakeTimers();
    const w = mount(Tape, { props: { route: 'diy/tape' } });
    const click = (selector: string) => w.get(selector).trigger('click');
    try {
      await click('.power');
      await click('.play');
      await vi.advanceTimersByTimeAsync(150);
      await click('.pause');
      expect(w.findAll('.dot')).toHaveLength(4);
      await click('.step');
      await vi.advanceTimersByTimeAsync(500);
      expect(w.findAll('.dot')).toHaveLength(5);
      await click('.play');
      await w.setProps({
        route: tapeFromLesson('acceleration', 3, 0.1).slice(1),
      });
      await vi.advanceTimersByTimeAsync(500);
      expect(w.findAll('.dot')).toHaveLength(0);
      await click('.power');
      await click('.play');
      await vi.advanceTimersByTimeAsync(550);
      expect(w.findAll('.dot')).toHaveLength(11);
      expect(w.get('.ruler').text()).toContain('80 cm');
      expect(w.find('.pause').exists()).toBe(false);
    } finally {
      w.unmount();
      vi.useRealTimers();
    }
  });
});
