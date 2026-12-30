import { mount } from '@vue/test-utils';

import { describe, expect, it, vi } from 'vitest';

import { topics } from '../course/catalog';
import {
  checkFreeDrop,
  dropParts,
  freeDropCondition,
  freeDropFrames,
  freeDropFromLesson,
  freeDropFromShelf,
  freeDropLink,
  freeDropRange,
  freeDropSample,
  freeDropSetup,
  parseFreeDrop,
  validFreeDropLink,
} from '../guide/free-drop';
import FreeDrop from '../guide/free-drop.vue';

describe('自由落体台', () => {
  it('在 5185 组课例条件下完整保留下落时间、重力、位移和速度，球心始终在尺上', () => {
    const lesson = topics.fall;
    if (!lesson) {
      throw new Error('缺少课例');
    }
    for (let tick = 0; tick <= 60; tick++) {
      const t = tick / 20;
      for (let i = 16; i <= 100; i++) {
        const g = i / 10;
        const url = freeDropFromLesson('fall', t, g);
        const setup = parseFreeDrop(url.slice(1));
        const d = lesson.read(t, g);
        const sample = freeDropSample(url);
        expect(sample.inputs.map((item) => item.value)).toEqual([t, g]);
        expect(sample.outputs.map((item) => item.value)).toEqual([d, t * g]);
        expect(checkFreeDrop(setup, d.toFixed(3)).note?.url).toBe(url);
        expect(d).toBeLessThanOrEqual(freeDropRange(t));
      }
    }
  });

  it('只统计完整等时段，首三段位移之比为 1 比 3 比 5', () => {
    const setup = freeDropSetup();
    const { interval, frames } = freeDropFrames(setup, 0.98);
    expect(interval).toBe(0.25);
    expect(frames).toHaveLength(3);
    frames.forEach((frame, i) => {
      expect(frame.change).toBeCloseTo(4.9 * interval ** 2 * (2 * i + 1));
      expect(frame.position).toBeCloseTo(4.9 * frame.end ** 2);
    });
    for (let tick = 0; tick <= 60; tick++) {
      const t = tick / 20;
      const sequence = freeDropFrames({ ...setup, seconds: t }, t);
      expect(sequence.frames.length).toBeLessThan(10);
      expect(sequence.frames.at(-1)?.end ?? 0).toBeLessThanOrEqual(t);
    }
  });

  it('校验链接、量程和器材，不能从不完整的实验记录数据', () => {
    const url = freeDropLink(freeDropSetup());
    expect(freeDropFromShelf(['铁架台', '秒表'])).toBeUndefined();
    expect(freeDropFromShelf(dropParts)).toBe(url);
    expect(freeDropFromLesson('gravity', 1, 9.8)).toBe('');
    expect(validFreeDropLink(url)).toBe(true);
    const incomplete = freeDropFromShelf(['落球', '铁夹']) ?? '';
    const setup = parseFreeDrop(incomplete.slice(1));
    expect(setup.parts).toEqual(['铁夹', '落球']);
    expect(checkFreeDrop(setup, '4.900').note).toBeUndefined();
    expect(validFreeDropLink(incomplete)).toBe(false);
    expect(freeDropSample(incomplete).outputs).toEqual([]);
    for (const [a, b] of [
      [0.01, 9.8],
      [0, 1.59],
      [3.05, 10],
      [1, 1.65],
      [1, Number.NaN],
    ] as const) {
      expect(freeDropFromLesson('fall', a, b)).toBe('');
    }
    for (const forged of [
      url + '/',
      url.slice(1),
      url + '0',
      url.replace('1111111', '111111'),
      url.replace('/1/', '/1.01/'),
    ]) {
      expect(validFreeDropLink(forged)).toBe(false);
      expect(freeDropCondition(forged)).toBe('');
      expect(freeDropSample(forged).outputs).toEqual([]);
    }
    for (const input of [
      '',
      ' ',
      'NaN',
      '4.89',
      '-4.900',
      '9.8',
      '4.9 m',
      '49e-1',
    ]) {
      expect(checkFreeDrop(freeDropSetup(), input).note).toBeUndefined();
    }
  });

  it('逐帧、快进和读数核对可完成三组任务，记录能复现，器材补齐后重置', async () => {
    const w = mount(FreeDrop, { props: { route: 'diy/free-drop' } });
    const click = (selector: string) => w.get(selector).trigger('click');
    const input = (v: string) => w.get('[aria-label="下落距离"]').setValue(v);
    try {
      await click('.step');
      expect(w.get('.live').text()).toContain('0.05 / 1.00');
      await click('.back');
      expect(w.get('.live').text()).toContain('0.00 / 1.00');
      for (const [t, value] of [
        [0.5, '1.225'],
        [1, '4.900'],
        [1.5, '11.025'],
      ] as const) {
        const url = freeDropFromLesson('fall', t, 9.8);
        await w.setProps({ route: url.slice(1) });
        expect(w.find('.record').exists()).toBe(false);
        await click('.advance');
        expect(w.get('.board').attributes('aria-label')).toContain(
          value + ' m',
        );
        await input('0');
        expect(w.get('.record').attributes('disabled')).toBeDefined();
        await input(value);
        await click('.record');
        expect(w.emitted('note')?.at(-1)?.[0]).toMatchObject({
          url,
          condition: freeDropCondition(url),
          result: expect.stringContaining('下落距离 ' + value + ' m'),
        });
        expect(w.get('.record').attributes('disabled')).toBeDefined();
      }
      expect(w.emitted('note')).toHaveLength(3);
      await w.get('[aria-label="重力加速度"]').setValue('1.6');
      await click('.advance');
      expect(w.get('.live').text()).toContain('1.800 m');
      await click('.history button');
      await click('.advance');
      expect(w.get('.live').text()).toContain('11.025 m');
      expect(w.findAll('details button')).toHaveLength(6);
      expect(w.get('details button').text()).toContain('0.306250 m');
      await click('details button');
      expect(w.get('.live').text()).toContain('0.25 / 1.50');
      expect(w.find('.record').exists()).toBe(false);
      await click('.parts button');
      expect(w.find('.board').exists()).toBe(false);
      await click('.complete');
      expect(w.find('.board').exists()).toBe(true);
      await w.get('[aria-label="下落时间"]').setValue('0');
      expect(w.find('.play').exists()).toBe(false);
      await input('0');
      await w.get('[aria-label="下落距离"]').trigger('keyup.enter');
      expect(w.emitted('note')).toHaveLength(4);
    } finally {
      w.unmount();
    }
  });

  it('慢放后暂停可拖动，切换条件中止旧动画，释放会停在目标时刻', async () => {
    vi.useFakeTimers();
    const w = mount(FreeDrop, { props: { route: 'diy/free-drop' } });
    try {
      await w.get('.play').trigger('click');
      await vi.advanceTimersByTimeAsync(1000);
      await w.get('.play').trigger('click');
      expect(w.get('.live').text()).toContain('0.25 / 1.00');
      await w.get('[aria-label="逐帧查看"]').setValue('0.5');
      expect(w.get('.live').text()).toContain('1.225 m');
      await w.get('.play').trigger('click');
      await w.get('[aria-label="下落时间"]').setValue('3');
      await vi.advanceTimersByTimeAsync(1500);
      expect(w.get('.live').text()).toContain('0.00 / 3.00');
      await w.get('[aria-label="重力加速度"]').setValue('10');
      await w.get('[aria-label="播放速度"]').setValue('1');
      await w.get('.play').trigger('click');
      await vi.advanceTimersByTimeAsync(3100);
      expect(w.get('.live').text()).toContain('45.000 m');
      expect(w.find('.record').exists()).toBe(true);
      await w.get('.play').trigger('click');
    } finally {
      w.unmount();
      vi.useRealTimers();
    }
  });
});
