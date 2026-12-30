import type { DosingAction } from '../guide/volumetric';

import { mount } from '@vue/test-utils';

import { describe, expect, it } from 'vitest';

import { topics } from '../course/catalog';
import { prepare } from '../flask/model';
import {
  checkVolumetric,
  dose,
  parseVolumetric,
  readVolumetric,
  validVolumetricLink,
  volumetricCondition,
  volumetricFromLesson,
  volumetricFromShelf,
  volumetricLink,
  volumetricParts,
  volumetricSample,
  volumetricSetup,
} from '../guide/volumetric';
import Bench from '../guide/volumetric.vue';

const setup = volumetricSetup();
const start: DosingAction[] = [
  { kind: 'transfer' },
  { kind: 'wash' },
  { kind: 'fill' },
];
function run(...actions: DosingAction[]) {
  return actions.reduce(dose, prepare());
}

describe('容量瓶定容台', () => {
  it('课例全部 4600 组条件可往返，正确配制的浓度和关系图沿用同一读数', () => {
    const f = run(...start, { kind: 'align' }, { kind: 'mix' });
    for (let amount = 1; amount <= 100; amount++) {
      for (let volume = 50; volume <= 500; volume += 10) {
        const url = volumetricFromLesson('molar', amount, volume);
        const s = parseVolumetric(url.slice(1));
        const c = topics.molar?.read(amount, volume);
        expect(validVolumetricLink(url)).toBe(true);
        expect(s.amount).toBe(amount);
        expect(s.volume).toBe(volume);
        expect(volumetricSample(url).outputs[0]?.value).toBe(c);
        expect(checkVolumetric(s, f, Number(c).toFixed(5)).note?.url).toBe(url);
      }
    }
  });
  it('拒绝错误课例、越界与非标准编码，缺件可搭建但禁止记入实验本', () => {
    const url = volumetricLink(setup);
    expect(volumetricFromShelf(volumetricParts)).toBe(url);
    expect(volumetricFromShelf(['刻度尺'])).toBeUndefined();
    expect(volumetricFromLesson('density', 25, 250)).toBe('');
    expect(volumetricCondition(url)).not.toContain('mol/L');
    for (const bad of [
      url + '/1',
      url.replace('/25/', '/025/'),
      url.replace('/250', '/255'),
      url.replace('/250', '/510'),
      url.replace('/25/', '/0/'),
      url.replace('/25/', '/101/'),
      url.replace('/25/', '/1.1/'),
    ]) {
      expect(validVolumetricLink(bad)).toBe(false);
    }
    const f = run(...start, { kind: 'align' }, { kind: 'mix' });
    for (const p of volumetricParts) {
      const parts = volumetricParts.filter((i) => i !== p);
      const incomplete = volumetricFromShelf(parts) ?? '';
      expect(validVolumetricLink(incomplete)).toBe(false);
      expect(checkVolumetric({ ...setup, parts }, f, 0.1).note).toBeUndefined();
    }
  });
  it('漏洗、俯视和仰视误差方向正确，吸走混合液不能恢复原浓度', () => {
    const film = run(
      { kind: 'transfer' },
      { kind: 'fill' },
      { kind: 'align' },
      { kind: 'mix' },
    );
    expect(readVolumetric(setup, film)).toMatchObject({
      residue: 0.5,
      bias: '偏低',
      ready: false,
    });
    expect(checkVolumetric(setup, film, 0.098).hint).toContain('漏洗');
    for (const eye of [-1, 1] as const) {
      const aligned = run(...start, { kind: 'eye', eye }, { kind: 'align' });
      expect(readVolumetric(setup, aligned).apparent).toBe('恰在刻线');
      const f = dose(dose(aligned, { kind: 'eye', eye: 0 }), { kind: 'mix' });
      for (const volume of [50, 250, 500]) {
        const s = { ...setup, volume };
        const r = readVolumetric(s, f);
        expect(r.volume).toBe(volume - 0.5 * eye);
        expect(r.bias).toBe(eye === 1 ? '偏高' : '偏低');
        expect(checkVolumetric(s, f, r.concentration).note).toBeUndefined();
        if (eye < 0) {
          const removed = dose(f, { kind: 'remove' });
          const after = readVolumetric(s, removed);
          expect(after.volume).toBe(volume);
          expect(after.concentration).toBeCloseTo(r.concentration, 10);
          expect(after.loss).toBeCloseTo(0.5 * r.concentration, 10);
          expect(after.ready).toBe(false);
          expect(checkVolumetric(s, removed, 25 / volume).hint).toContain(
            '重新配制',
          );
        }
      }
    }
  });
  it('逐滴补至刻线，限定混匀与输入校验，过一滴会取消记录资格', () => {
    let f = run(...start);
    for (let i = 0; i < 20; i++) {
      expect(readVolumetric(setup, f).drops).toBe(i - 20);
      f = dose(f, { kind: 'drop' });
    }
    expect(checkVolumetric(setup, f, 0.1).note).toBeUndefined();
    const mixed = dose(f, { kind: 'mix' });
    for (const n of ['', NaN, Infinity, 0.001, 100]) {
      expect(checkVolumetric(setup, mixed, n).note).toBeUndefined();
    }
    expect(checkVolumetric(setup, mixed, 0.1).note?.result).toContain(
      '0.1 mol/L',
    );
    expect(readVolumetric(setup, dose(mixed, { kind: 'drop' })).ready).toBe(
      false,
    );
  });
  it('补齐器材、引流洗涤、拖动视线、摇匀、核算并复现，重新选瓶会清空旧答案', async () => {
    const w = mount(Bench, {
      props: { route: volumetricFromShelf(['容量瓶'])?.slice(1) ?? '' },
    });
    try {
      const click = (name: string) => w.get('.' + name).trigger('click');
      expect(w.find('.vessels').exists()).toBe(false);
      for (const name of ['complete', 'transfer', 'wash', 'fill']) {
        await click(name);
      }
      const eye = w.get('.eye');
      await eye.trigger('keydown', { key: 'ArrowUp' });
      expect(eye.attributes('aria-valuenow')).toBe('1');
      await eye.trigger('keydown', { key: 'Home' });
      await click('align');
      await click('mix');
      const input = w.get('[aria-label="物质的量浓度"]');
      await input.setValue('0.2');
      expect(w.get('.record').attributes('disabled')).toBeDefined();
      await input.setValue('0.1');
      await click('record');
      expect(w.emitted('note')?.[0]?.[0]).toMatchObject({
        url: volumetricLink(setup),
        result: expect.stringContaining('0.1 mol/L'),
      });
      expect(w.get('.record').attributes('disabled')).toBeDefined();
      await w.get('[aria-label="定容体积"]').setValue('100');
      expect(w.find('.record').exists()).toBe(false);
      await w.get('.history button').trigger('click');
      expect(
        w.get<HTMLInputElement>('[aria-label="定容体积"]').element.value,
      ).toBe('250');
      expect(w.find('.transfer').exists()).toBe(true);
    } finally {
      w.unmount();
    }
  });
});
