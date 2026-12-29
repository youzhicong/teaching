import type { Goal } from '../wiring/board';

import { mount } from '@vue/test-utils';

import { describe, expect, it, vi } from 'vitest';

import { kit } from '../guide/kits';
import {
  distribution,
  parseWiring,
  wiringFromShelf,
  wiringItems,
  wiringLink,
} from '../guide/wiring';
import Wiring from '../guide/wiring.vue';
import WiringBench from '../wiring/bench.vue';
import { connect, faultBoard, goals, layout } from '../wiring/board';
import { solve } from '../wiring/solve';

describe('DIY 电路台', () => {
  it('预览重复接线并提示，闭合和断开后的灯丝过渡自动停止', async () => {
    const board = layout('lamp', 'diy');
    const frames = new Map<number, FrameRequestCallback>();
    let index = 0;
    vi.stubGlobal('requestAnimationFrame', (fn: FrameRequestCallback) => {
      frames.set(++index, fn);
      return index;
    });
    vi.stubGlobal('cancelAnimationFrame', (id: number) => frames.delete(id));
    const w = mount(WiringBench, {
      props: {
        active: true,
        board,
        reading: solve(board),
        cutting: false,
        highlight: -1,
        masked: false,
        showCurrent: false,
      },
    });
    try {
      await w.get('[aria-label="电源正极"]').trigger('click');
      await w.get('[aria-label="开关左端"]').trigger('focus');
      expect(w.text()).toContain('已有导线');
      expect(w.emitted('change')).toBeUndefined();
      const next = { ...board, closed: true };
      await w.setProps({ board: next, reading: solve(next) });
      expect(frames.size).toBe(1);
      const pending = [...frames.values()];
      frames.clear();
      for (const frame of pending) {
        frame(performance.now() + 400);
      }
      expect(frames.size).toBe(0);
      await w.setProps({ board, reading: solve(board) });
      expect(frames.size).toBe(1);
      await w.setProps({ active: false });
      expect(frames.size).toBe(0);
    } finally {
      w.unmount();
      vi.unstubAllGlobals();
    }
  });
  it('按器材种类匹配，补齐实际用到的器材', () => {
    expect(wiringFromShelf(['烧杯', '导线', '开关', '温度计'])).toBeUndefined();
    for (const [scene, goal] of Object.entries({
      rheostat: 'adjust',
      voltmeter: 'divider',
      series: 'series',
      power: 'adjust',
    })) {
      const link = wiringFromShelf(kit(scene));
      const parsed = parseWiring(link?.slice(1) ?? '');
      expect(parsed.board.goal).toBe(goal);
      expect(parsed.invalid).toBe(false);
      expect(solve({ ...parsed.board, closed: true }).pass).toBe(true);
    }
    const selected = ['电压表', '电流表'];
    const { board, picked } = parseWiring(
      wiringFromShelf(selected)?.slice(1) ?? '',
    );
    expect(board.goal).toBe('lamp');
    expect(wiringItems(board, picked)).toEqual({
      used: ['电流表', '电压表'],
      extra: ['直流电源', '小灯泡', '灯座', '开关', '导线 × 6'],
    });
  });
  it('保留旧入口，分享时保留每根线、故障、空台和电阻设置', () => {
    for (const goal of Object.keys(goals) as Goal[]) {
      const base = layout(goal, 'diy');
      expect(parseWiring('diy/wiring/' + goal).board).toEqual(base);
      for (const b of [
        base,
        { ...base, wires: [] },
        faultBoard(base, 2),
        connect(base, 'S2', 'P-'),
      ]) {
        const target = {
          ...b,
          closed: true,
          volts: 4.5,
          second: 5,
          rheostat: 37,
        };
        const restored = parseWiring(wiringLink(target).slice(1));
        expect(restored.board).toEqual(target);
        expect(restored.invalid).toBe(false);
        const flow = distribution(target, solve(target));
        expect(flow.loads.reduce((n, l) => n + l.watts, 0)).toBeCloseTo(
          flow.watts,
          8,
        );
        expect(flow.loads.reduce((n, l) => n + l.percent, 0)).toBeCloseTo(
          flow.watts > 0 ? 100 : 0,
        );
      }
    }
  });
  it('不接受非法端点、重复导线或非面板设置', () => {
    for (const path of [
      '../kit/00000000',
      'constructor',
      'series/kit/00000000',
      ...['zz', '01f', '00', '0101', '0110', 'fe', '02/', '-/-'].map(
        (code) => 'lamp/v1/6/20/10/1/' + code,
      ),
      'series/v1/6/20/Infinity/0/-',
      'series/v1/6/0/1/1/-',
    ]) {
      expect(parseWiring('diy/wiring/' + path)).toMatchObject({
        invalid: true,
        board: layout('series', 'diy'),
      });
    }
  });
  it('闭合后核对表盘，换任务和复现时刷新读数与问题', async () => {
    const w = mount(Wiring, {
      props: { route: 'diy/wiring/lamp' },
      global: { stubs: { WiringBench: true, DialView: true } },
    });
    try {
      await w.get('.knife').trigger('click');
      await w.get('.reading button').trigger('click');
      expect(w.find('.power').exists()).toBe(false);
      await w.get('[aria-label="电流表估读"]').setValue('0.60');
      await w.get('[aria-label="电压表估读"]').setValue('6');
      await w.get('.reading button:last-child').trigger('click');
      expect(w.get('.reading').text()).toContain('在半格以内');
      expect(w.get('.power').text()).toContain('3.6 W');
      await w.get('.measure button').trigger('click');
      await w.get('[aria-label="接线任务"]').setValue('parallel');
      expect(w.text()).toContain(goals.parallel[1]);
      expect(w.find('.power').exists()).toBe(false);
      await w.get('.row').trigger('click');
      expect(w.text()).toContain(goals.lamp[1]);
      expect(w.get('.row').text()).toContain('在半格以内');
      expect(
        (w.get('[aria-label="电流表估读"]').element as HTMLInputElement).value,
      ).toBe('');
    } finally {
      w.unmount();
    }
  });
});
