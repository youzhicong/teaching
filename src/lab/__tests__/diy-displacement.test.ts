import { mount } from '@vue/test-utils';

import { describe, expect, it } from 'vitest';

import { topics } from '../course/catalog';
import {
  checkDisplacement,
  cylinderReading,
  displacementCondition,
  displacementFromLesson,
  displacementFromShelf,
  displacementLink,
  displacementSample,
  displacementSetup,
  emptyScale,
  initialAttempt,
  masses,
  parseDisplacement,
  readScale,
  specimenOf,
  validDisplacementLink,
} from '../guide/displacement';
import Bench from '../guide/displacement.vue';
import { kit } from '../guide/kits';

describe('排水法测密度', () => {
  it('全量程课例均能称量、浸没并复现，改初始水量不改变密度', () => {
    const topic = topics.density;
    if (!topic) {
      throw new Error('缺少密度课例');
    }
    for (let a = topic.x[2]; a <= topic.x[3]; a++) {
      const scale = { ...emptyScale(), loaded: true, trim: 0 };
      let remainder = a;
      masses.forEach((n, i) => {
        if (remainder >= n) {
          scale.placed.push(i);
          remainder -= n;
        }
      });
      scale.rider = remainder * 5;
      expect(scale.rider).toBeLessThanOrEqual(25);
      for (let b = topic.y[2]; b <= topic.y[3]; b++) {
        const url = displacementFromLesson('density', a, b);
        const s = parseDisplacement(url.slice(1));
        expect(validDisplacementLink(url)).toBe(true);
        expect(displacementLink(s)).toBe(url);
        expect(specimenOf(s)).toEqual({
          mass: a,
          volume: b,
          density: topic.read(a, b),
        });
        expect(readScale(s, scale).balanced).toBe(true);
        for (const water of [15, 30]) {
          expect(cylinderReading({ ...s, water }, 1, false)).toMatchObject({
            immersed: true,
            within: true,
            level: water + b,
          });
        }
      }
    }
  });
  it('损坏和缺件配置均不能写入实验本', () => {
    const s = displacementSetup();
    const url = displacementLink(s);
    expect(displacementFromShelf(kit('density'))).toBe(url);
    expect(displacementFromShelf(['刻度尺', '水'])).toBeUndefined();
    expect(displacementFromLesson('liquiddensity', 78, 10)).toBe('');
    expect(displacementFromLesson('density', 78.5, 10)).toBe('');
    for (const part of s.parts) {
      const partial = displacementLink({
        ...s,
        parts: s.parts.filter((p) => p !== part),
      });
      expect(validDisplacementLink(partial)).toBe(false);
    }
    for (const invalid of [
      url + '/x',
      url.replace('/25', '/14'),
      url.replace('/25', '/31'),
      url.replace('/934/', '/0/'),
      url.replace('/934/', '/2097/'),
      url.replace('/934/', '/9.1/'),
      url.replace('/934/', '/0003/'),
      url.replace('/934/', '/NaN/'),
      url.replace('displacement', 'density'),
    ]) {
      expect(validDisplacementLink(invalid)).toBe(false);
    }
    expect(displacementCondition(url)).not.toMatch(/g|7\.8|78/);
    expect(displacementSample(url).outputs[0]?.value).toBe(7.8);
  });
  it('修正未浸没、气泡、超量程、读数与计算错误后才允许收录', () => {
    const s = displacementSetup();
    const scale = { loaded: true, rider: 15, trim: 0, placed: [1, 2, 5] };
    const a = {
      ...initialAttempt(),
      mass: 78,
      first: 25,
      final: 35,
      volume: 10,
      density: 7.8,
      bottom: 1,
    };
    const check = (patch: Partial<typeof a>) =>
      checkDisplacement(s, scale, { ...a, ...patch });
    expect(check({}).note?.url).toBe(displacementLink(s));
    expect(check({ bottom: 23 }).hint).toContain('密度偏大');
    expect(check({ bubbles: true }).hint).toContain('密度偏小');
    expect(check({ final: 34 }).hint).toContain('终读有误');
    expect(check({ volume: 11 }).note).toBeUndefined();
    expect(check({ density: 7.81 }).note).toBeUndefined();
    expect(check({ density: Number.NaN }).note).toBeUndefined();
    expect(checkDisplacement(s, { ...scale, trim: 1 }, a).note).toBeUndefined();
    const large = parseDisplacement(
      displacementFromLesson('density', 78, 20).slice(1),
    );
    expect(cylinderReading({ ...large, water: 30 }, 1, true).within).toBe(
      false,
    );
  });
  it('学生从调平称量到读取前后水位，提交后保留同一干样的称量结果再换水', async () => {
    const w = mount(Bench, { props: { route: 'diy/displacement' } });
    try {
      const input = (name: string, n: number) =>
        w.get('[aria-label="' + name + '"]').setValue(String(n));
      const click = (name: string) => w.get('.' + name).trigger('click');
      expect(w.get('.load').attributes('disabled')).toBeDefined();
      await click('zero');
      await click('load');
      for (const i of [1, 2, 5]) {
        await w.findAll('.weight')[i]?.trigger('click');
      }
      await input('游码', 15);
      await input('称量结果', 78);
      await click('transfer');
      await input('量筒初读', 25);
      await click('start');
      await click('immerse');
      await click('bubbles');
      expect(w.get('.message').text()).toContain('气泡');
      await click('bubbles');
      await input('量筒终读', 35);
      await input('排水体积', 10);
      await input('样品密度', 7.8);
      await click('record');
      expect(w.emitted('note')?.[0]?.[0]).toMatchObject({
        url: displacementFromLesson('density', 78, 10),
        result: expect.stringContaining('7.8 g/cm³'),
      });
      expect(w.get('.record').attributes('disabled')).toBeDefined();
      await input('初始水量', 15);
      expect(w.find('.record').exists()).toBe(false);
      expect(w.get('.actions').text()).toContain('78 g');
      await input('量筒初读', 15);
      await click('start');
      await click('immerse');
      await input('量筒终读', 25);
      await input('排水体积', 10);
      await input('样品密度', 7.8);
      await click('record');
      expect(w.emitted('note')).toHaveLength(2);
      await w.get('.parts button').trigger('click');
      expect(w.find('.board').exists()).toBe(false);
      await click('complete');
      expect(w.find('.zero').exists()).toBe(true);
    } finally {
      w.unmount();
    }
  });
});
