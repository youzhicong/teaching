import { mount } from '@vue/test-utils';

import { describe, expect, it, vi } from 'vitest';

import { kit } from '../guide/kits';
import {
  compareTorque,
  holes,
  parseTorque,
  setLoad,
  shiftLoad,
  torqueFromLesson,
  torqueFromShelf,
  torqueLink,
  torqueModel,
  torqueSetup,
  validTorqueLink,
} from '../guide/torque';
import Bench from '../guide/torque.vue';
import { balance } from '../workshop/balance';

describe('杠杆自由搭建', () => {
  it('复用每枚 1 N、每格 1 cm 的条件，按课例带入右侧挂点', () => {
    for (let distance = 1; distance <= 6; distance++) {
      const url = torqueFromLesson(distance);
      expect(validTorqueLink(url)).toBe(true);
      const model = torqueModel(parseTorque(url.slice(1)));
      expect(model.left.sum).toBe(4);
      expect(model.right.sum).toBe(distance);
      expect(model.angle).toBeCloseTo(
        balance({ count: 2, distance: 2 }, { count: 1, distance }).angle,
      );
    }
  });
  it('器材库需专用器材，缺件时不提供记录，刻度尺只控制刻度', () => {
    expect(torqueFromShelf(['铁架台', '钩码组'])).toBeUndefined();
    const url = torqueFromShelf(kit('lever')) ?? '';
    expect(torqueModel(parseTorque(url.slice(1)))).toMatchObject({
      state: '空杆调平',
      recordable: false,
    });
    expect(validTorqueLink(url)).toBe(false);
    const partial = torqueFromShelf(['杠杆']) ?? '';
    expect(torqueModel(parseTorque(partial.slice(1))).ready).toBe(false);
    const s = torqueSetup();
    for (const p of s.parts) {
      const next = { ...s, parts: s.parts.filter((item) => item !== p) };
      expect(validTorqueLink(torqueLink(next))).toBe(p === '刻度尺');
    }
  });
  it('多挂点按力矩相加，换孔可合并，超过挂点上限保留原状', () => {
    let s = torqueSetup();
    s = setLoad(s, holes.indexOf(-2), 1);
    s = setLoad(s, holes.indexOf(-4), 1);
    s = setLoad(s, holes.indexOf(2), 1);
    expect(torqueModel(s)).toMatchObject({
      state: '水平平衡',
      left: { sum: 6 },
      right: { sum: 6 },
    });
    const t = shiftLoad(s, holes.indexOf(-4), holes.indexOf(-2));
    expect(torqueModel(t).difference).toBe(-2);
    expect(compareTorque(s, t)).toContain('总重没变');
    const full = setLoad(t, holes.indexOf(4), 4);
    expect(shiftLoad(full, holes.indexOf(-2), holes.indexOf(4))).toBe(full);
    expect(setLoad(full, 0, 5)).toBe(full);
    expect(parseTorque(torqueLink(full).slice(1))).toEqual(full);
  });
  it('拒绝错误台名、畸形参数和超量的分享记录', () => {
    const link = torqueFromLesson(5);
    for (const bad of [
      link + '/1',
      link.replace('torque', 'lever'),
      link.replace('1111111', '1111'),
      link.replace('02', '05'),
      link + '0',
      link.slice(1),
      '#diy/torque/__proto__',
    ]) {
      expect(validTorqueLink(bad), bad).toBe(false);
    }
  });
  it('可点选、按键增减、换孔、遮挡和记录，记录链接精确复现', async () => {
    const w = mount(Bench, { props: { route: 'diy/torque' } });
    try {
      expect(w.findAll('.pin')).toHaveLength(12);
      await w.get('.record').trigger('click');
      const row =
        w.emitted<[{ condition: string; result: string; url: string }]>(
          'note',
        )?.[0]?.[0];
      expect(row?.url).toBe(torqueFromLesson(4));
      expect(row?.result).toContain('水平平衡');
      const pin = w.get('.pin');
      await pin.trigger('click');
      expect(w.get('.status').text()).toContain('左端下沉');
      await pin.trigger('keydown', { key: 'ArrowDown' });
      expect(w.get('.status').text()).toContain('水平平衡');
      await w.get('[aria-label="当前挂点"]').setValue('9');
      await w.get('[aria-label="移至挂点"]').setValue('11');
      await w.get('.tools:last-child button').trigger('click');
      expect(w.get('.status').text()).toContain('右端下沉');
      await w.get('input[type="checkbox"]').setValue(true);
      expect(w.get('.record').attributes('disabled')).toBeDefined();
      expect(w.find('.history').exists()).toBe(false);
      await w.get('input[type="checkbox"]').setValue(false);
      await w.get('.history button').trigger('click');
      expect(w.get('.status').text()).toContain('水平平衡');
      await w.get('.parts button').trigger('click');
      expect(w.get('.record').attributes('disabled')).toBeDefined();
      expect(w.find('.values').exists()).toBe(false);
    } finally {
      w.unmount();
    }
  });
  it('拖动一整组到对侧并保持总重', async () => {
    const w = mount(Bench, { props: { route: 'diy/torque' } });
    try {
      const svg = w.get('svg.lever');
      vi.spyOn(svg.element, 'getBoundingClientRect').mockReturnValue(
        new DOMRect(0, 0, 880, 454),
      );
      const pin = w.findAll('.pin')[4];
      if (!pin) {
        throw new Error('缺少左侧挂点');
      }
      await pin.trigger('pointerdown', {
        button: 0,
        pointerId: 4,
        clientX: 326,
        clientY: 224,
      });
      await svg.trigger('pointermove', {
        pointerId: 4,
        clientX: 497,
        clientY: 228,
      });
      await svg.trigger('pointerup', {
        pointerId: 4,
        clientX: 497,
        clientY: 228,
      });
      expect(w.get('.status').text()).toContain('右端下沉');
      expect(w.get('.values').text()).toContain('右侧 · 3 N');
    } finally {
      w.unmount();
      vi.restoreAllMocks();
    }
  });
});
