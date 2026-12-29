import { mount } from '@vue/test-utils';

import { describe, expect, it } from 'vitest';

import { topics } from '../course/catalog';
import { kit } from '../guide/kits';
import {
  discSetup,
  parseRefraction,
  readRefraction,
  refractionCondition,
  refractionFromLesson,
  refractionFromShelf,
  refractionLink,
  selectDiscPart,
  validRefractionLink,
} from '../guide/refraction';
import Bench from '../guide/refraction.vue';
import { media, prepare, trace } from '../ray/model';

function restore(url: string) {
  expect(validRefractionLink(url), url).toBe(true);
  const s = parseRefraction(url.slice(1));
  expect(refractionLink(s)).toBe(url);
  return readRefraction(s);
}
describe('DIY 光学转盘', () => {
  it('光源相对初始法线，平面镜转动后两角仍相等', () => {
    for (const a of [0, 1, 5, 10, 35, 80]) {
      for (const b of [0, 5, 10]) {
        const r = restore(refractionFromLesson('reflection', a, b));
        expect(r.kind).toBe('mirror');
        expect(r.incident).toBe(topics.reflection?.read(a, b));
        expect(r.reflected).toBe(r.incident);
      }
    }
  });
  it('折射与临界状态从课例带入，临界位置不受显示舍入影响', () => {
    for (const a of [0, 15, 45, 85]) {
      for (const b of [1, 1.1, 1.33, 1.8]) {
        const r = restore(refractionFromLesson('refraction', a, b));
        expect(r.refracted).toBe(topics.refraction?.read(a, b));
      }
    }
    for (let i = 111; i <= 200; i++) {
      for (let j = 100; j <= 110; j++) {
        const a = i / 100;
        const b = j / 100;
        const url = refractionFromLesson('totalreflection', a, b);
        const r = restore(url);
        expect(r.incident).toBe(topics.totalreflection?.read(a, b));
        expect(r.kind).toBe('edge');
        expect(r.refracted).toBe(90);
        expect(refractionCondition(url)).not.toContain('临界角');
      }
    }
  });
  it('可选介质与原光路追迹模型的数值和方向一致', () => {
    for (const [pair, [, , n1, n2]] of media.entries()) {
      for (let angle = 0; angle <= 85; angle++) {
        const expected = trace({ ...prepare(1), pair, source: angle });
        const r = readRefraction({ ...discSetup(), n1, n2, angle });
        expect(r.kind).toBe(expected.kind);
        if (expected.output === undefined) {
          expect(r.refracted).toBeUndefined();
        } else {
          expect(r.refracted).toBeCloseTo(expected.output, 9);
        }
      }
    }
  });
  it('器材选配会影响观察，两个中心器材互斥，受损链接不进入实验本', () => {
    expect(refractionFromShelf(['光源', '光屏'])).toBeUndefined();
    const r = restore(refractionFromShelf(kit('totalreflection')) ?? '');
    expect(r.kind).toBe('total');
    expect(
      restore(refractionFromShelf(kit('refraction')) ?? '').refracted,
    ).toBeCloseTo(topics.refraction?.read(45, 1.33) ?? 0);
    const mirror = selectDiscPart(discSetup(), '平面镜');
    expect(mirror.parts).not.toContain('半圆光学块');
    expect(readRefraction(selectDiscPart(mirror, '量角器'))).toMatchObject({
      visible: true,
      ready: false,
      result: '',
    });
    expect(readRefraction(selectDiscPart(mirror, '光屏')).ready).toBe(true);
    expect(readRefraction(selectDiscPart(mirror, '光源')).visible).toBe(false);
    for (const suffix of [
      '111101/C/1/1.33/0',
      '111111/45/1/1/0',
      '111101/86/1/1.5/0',
      '111101/40/1/1.5/1',
      '110101/40/1/1.5/0',
      '111101/45/1/1.5/0/x',
      '111101/45/1/1.5/0.0',
      '111101/45/2.1/1.5/0',
    ]) {
      expect(validRefractionLink('#diy/optical-disc/' + suffix)).toBe(false);
    }
  });
  it('光源键盘微调、估读、隐藏光路、临界位置复现和记录联动', async () => {
    const w = mount(Bench, { props: { route: 'diy/optical-disc' } });
    try {
      await w
        .get('.source')
        .trigger('keydown', { key: 'ArrowUp', shiftKey: true });
      expect(w.get('.source').attributes('aria-valuenow')).toBe('45.1');
      await w.get('.swap').trigger('click');
      expect(w.find('.refracted').exists()).toBe(false);
      await w.get('.actions input').setValue(true);
      expect(w.get('.record').attributes('disabled')).toBeDefined();
      await w.get('.guess button').trigger('click');
      expect(w.get('.guess').text()).toContain('判断正确');
      await w.get('.stops button:nth-child(2)').trigger('click');
      expect(w.find('.refracted.edge').exists()).toBe(true);
      await w.get('.guess input').setValue('90');
      expect(w.get('.guess').text()).toContain('估读正确');
      await w.get('.guess button:last-of-type').trigger('click');
      await w.get('.record').trigger('click');
      expect(w.emitted('note')?.[0]?.[0]).toMatchObject({
        url: refractionFromLesson('totalreflection', 1.5, 1),
        result: expect.stringContaining('折射角 90°'),
      });
      await w.get('.stops button:first-child').trigger('click');
      expect(w.find('.refracted.edge').exists()).toBe(false);
      await w.get('.history button').trigger('click');
      expect(w.find('.refracted.edge').exists()).toBe(true);
      await w.get('.parts button').trigger('click');
      expect(w.find('.ray').exists()).toBe(false);
      expect(w.get('.record').attributes('disabled')).toBeDefined();
      expect(w.html()).not.toMatch(/NaN|Infinity/);
    } finally {
      w.unmount();
    }
  });
});
