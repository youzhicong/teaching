import { mount } from '@vue/test-utils';

import { afterEach, describe, expect, it, vi } from 'vitest';

import { topics } from '../course/catalog';
import {
  compareGas,
  gasCondition,
  gasFromLesson,
  gasFromShelf,
  gasLink,
  gasNote,
  gasSetup,
  parseGas,
  readGas,
  validGasLink,
} from '../guide/gas';
import Gas from '../guide/gas.vue';
import { kit } from '../guide/kits';

afterEach(() => {
  vi.useRealTimers();
});

describe('DIY 气体实验台', () => {
  it('三节课例各刻度带入后保持数值与气路；条件不透出答案', () => {
    for (const scene of ['boyle', 'charles', 'idealvolume'] as const) {
      const topic = topics[scene];
      if (!topic?.y) {
        throw new Error('缺少气体课例');
      }
      for (let a = topic.x[2]; a <= topic.x[3]; a += topic.x[5] ?? 1) {
        for (let b = topic.y[2]; b <= topic.y[3]; b += topic.y[5] ?? 1) {
          const link = gasFromLesson(scene, a, b);
          expect(validGasLink(link)).toBe(true);
          const s = parseGas(link.slice(1));
          expect(readGas(s).value).toBeCloseTo(topic.read(a, b), 10);
          expect(gasLink(s)).toBe(link);
        }
      }
      expect(gasFromShelf(kit(scene))).toBe(gasLink(gasSetup(scene)));
      const s = gasSetup(scene);
      expect(gasCondition(gasLink(s))).toBe(gasNote(s)?.condition);
      expect(gasCondition(gasLink(s))).not.toContain(readGas(s).result);
      for (const item of s.parts) {
        const partial = { ...s, parts: s.parts.filter((p) => p !== item) };
        expect(validGasLink(gasLink(partial))).toBe(false);
        expect(gasNote(partial)).toBeUndefined();
      }
    }
  });
  it('损坏链接、超量程和无效取样不能写入实验本', () => {
    const s = gasSetup();
    expect(gasFromShelf(['支架', '温度计'])).toBeUndefined();
    expect(gasFromLesson('gas', 50, 100)).toBe('');
    for (const key of [
      gasLink({ ...s, volume: 101 }),
      gasLink({ ...s, time: 0.01 }),
      gasLink({ ...s, time: 11 }),
      gasLink({ ...s, locked: false }),
      gasLink(s) + '/x',
      gasLink(s).replace('boyle', 'constructor'),
      gasLink(s).replace('11111', '111110'),
    ]) {
      expect(validGasLink(key)).toBe(false);
      expect(gasCondition(key)).toBe('');
    }
  });
  it('快压取样和充分换热不同，定容与松开活塞有不同的控制量', () => {
    const rapid = { ...gasSetup(), fast: true, time: 0 };
    expect(readGas(rapid).p).toBeGreaterThan(200);
    const stable = { ...rapid, time: null };
    expect(readGas(stable).p).toBe(200);
    expect(compareGas(rapid, stable)).toContain('时刻');
    expect(gasNote(rapid)?.url).not.toBe(gasNote(stable)?.url);
    const hot = gasSetup('charles');
    expect(readGas(hot)).toMatchObject({ v: 50, p: 150 });
    expect(readGas({ ...hot, locked: false })).toMatchObject({ v: 75, p: 100 });
  });
  it('键盘移动活塞、估读、拆装、复现和换热动画能相互联动', async () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
    const w = mount(Gas, { props: { route: 'diy/gas-law' } });
    try {
      await w.get('.gas-piston').trigger('keydown', { key: 'Home' });
      expect(w.get('.gas-piston').attributes('aria-valuenow')).toBe('20');
      await w.get('.actions input').setValue(true);
      expect(w.get('.record').attributes('disabled')).toBeDefined();
      await w.get('.guess input').setValue('250');
      expect(w.get('.guess').text()).toContain('允许误差');
      await w.get('.guess button').trigger('click');
      await w.get('.record').trigger('click');
      expect(w.emitted('note')?.[0]?.[0]).toMatchObject({
        url: gasFromLesson('boyle', 20, 100),
      });
      await w.get('.parts button').trigger('click');
      expect(w.find('.gas-vessel').exists()).toBe(false);
      expect(w.find('.record').exists()).toBe(false);
      await w.get('.complete').trigger('click');
      await w.get('.modes button:nth-child(2)').trigger('click');
      await w.get('.gas-lock').trigger('click');
      expect(w.get('.gas-volume').text()).toContain('75.00 mL');
      await w.get('.play').trigger('click');
      vi.advanceTimersByTime(1000);
      await w.vm.$nextTick();
      await w.get('.record').trigger('click');
      expect(w.get('.history').text()).toContain('1.0 s');
      await w.get('.steady').trigger('click');
      await w.get('.history button').trigger('click');
      expect(w.get('.gas-volume').text()).not.toContain('75.00 mL');
      expect(w.get('.record').attributes('disabled')).toBeDefined();
    } finally {
      w.unmount();
    }
  });
});
