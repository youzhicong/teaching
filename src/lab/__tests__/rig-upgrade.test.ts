import { mount } from '@vue/test-utils';

import { describe, expect, it } from 'vitest';

import { kit } from '../guide/kits';
import {
  assemble,
  cameraRate,
  captureRig,
  compareRigs,
  dragRelease,
  parseRig,
  rigFromShelf,
  rigLink,
  rigModel,
  togglePart,
} from '../guide/rig';
import RigBench from '../guide/rig.vue';

describe('力学自由搭建', () => {
  it('拖动球心按量程和分度吸附，弹簧与缺件不响应，链接保留参数', () => {
    const p = assemble();
    const shifted = dragRelease(p, 5, 50);
    expect(shifted).toMatchObject({ angle: 6, length: 50 });
    expect(parseRig(rigLink(shifted).slice(1))).toEqual(shifted);
    expect(dragRelease(p, 999, 200)).toMatchObject({ angle: 10, length: 150 });
    expect(dragRelease(p, -12, -5)).toMatchObject({ angle: 1, length: 25 });
    const drop = togglePart(p, '摆线');
    expect(dragRelease(drop, 56, 30).length).toBe(70);
    for (const locked of [togglePart(p, '弹簧'), togglePart(p, '小球')]) {
      expect(dragRelease(locked, 5, 60)).toBe(locked);
    }
  });
  it('缩放后拖动摆球同步角度与摆长，指针松开后停止更新', async () => {
    const w = mount(RigBench, { props: { route: 'diy/rig' } });
    try {
      const svg = w.get('.stage svg');
      Object.defineProperties(svg.element, {
        getBoundingClientRect: {
          value: () => ({ left: 10, top: 10, width: 345, height: 233 }),
        },
        setPointerCapture: { value: () => {} },
      });
      await w
        .get('.movable')
        .trigger('pointerdown', { button: 0, pointerId: 1 });
      await svg.trigger('pointermove', {
        pointerId: 1,
        clientX: 188,
        clientY: 97,
      });
      expect(w.get('.sliders').text()).toContain('摆长 50 cm');
      expect(w.get('.sliders').text()).toContain('释放角 6°');
      await svg.trigger('pointerup', { pointerId: 1 });
      await svg.trigger('pointermove', {
        pointerId: 1,
        clientX: 20,
        clientY: 20,
      });
      expect(w.get('.sliders').text()).toContain('摆长 50 cm');
    } finally {
      w.unmount();
    }
  });
  it('单摆最大摆长和质量完整复现，改装落体与弹簧后缩回量程', () => {
    const p = { ...assemble(), grams: 300, length: 150 };
    expect(parseRig(rigLink(p).slice(1))).toEqual(p);
    const varied = { ...p, length: 68 };
    expect(parseRig(rigLink(varied).slice(1))).toEqual(varied);
    expect(togglePart(varied, '摆线').length).toBe(70);
    for (const state of [p, togglePart(p, '摆线'), togglePart(p, '弹簧')]) {
      const span = state.parts.includes('摆线') ? 1.5 : 1;
      expect(state.length).toBe(span * 100);
      expect(
        captureRig(rigModel(state)).every(({ y }) => y >= 0 && y <= span),
      ).toBe(true);
      expect(rigLink(parseRig(rigLink(state).slice(1)))).toBe(rigLink(state));
    }
    expect(parseRig('diy/rig/1110110/300/151/25/10')).toEqual(assemble());
    expect(parseRig('diy/rig/1100110/300/150/25/10')).toEqual(assemble());
  });
  it('器材库按真实器材名称装配，保留缺件和最后选择的悬挂件', () => {
    expect(rigFromShelf(['铁架台', '刻度尺', '数字计时器'])).toBeUndefined();
    expect(rigFromShelf(kit('pendulum'))).toEqual(assemble());
    expect(rigFromShelf(['摆线', '弹簧', '钩码组'])?.parts).toEqual([
      '小球',
      '弹簧',
    ]);
    expect(rigFromShelf(['弹簧', '摆线'])?.parts).toEqual(['摆线']);
    expect(rigFromShelf(kit('gravity'))?.parts).toEqual([
      '铁架台',
      '小球',
      '刻度尺',
      '秒表',
    ]);
    const spring = rigFromShelf(kit('shm'));
    expect(spring?.parts).toEqual([
      '铁架台',
      '小球',
      '弹簧',
      '刻度尺',
      '轨迹相机',
    ]);
    if (spring) {
      expect(parseRig(rigLink(spring).slice(1))).toEqual(spring);
    }
    expect(parseRig('diy/light/1000000/50/25/25/1')).toEqual(assemble());
  });

  it('逐帧采样保留落体加速、单摆切向速度和弹簧的平衡位置', () => {
    const pendulum = assemble();
    const swing = rigModel(pendulum);
    const point = swing.motion(swing.duration / 8);
    expect(point.x * point.vx + point.y * point.vy).toBeCloseTo(0);
    const spring = togglePart(pendulum, '弹簧');
    const loaded = rigModel(spring);
    expect(loaded.motion(loaded.duration / 4).y).toBeCloseTo(
      0.5 + loaded.stretch,
    );
    const empty = rigModel(togglePart(spring, '小球'));
    expect(empty.motion(0).y).toBe(0.5);
    expect(captureRig(empty)).toEqual([]);
    const drop = rigModel(togglePart(pendulum, '摆线'));
    const frames = captureRig(drop);
    expect(frames[10]?.displacement).toBeCloseTo(4.9 * (10 / cameraRate) ** 2);
    expect(frames[20]?.displacement).toBeCloseTo(4.9 * (20 / cameraRate) ** 2);
    expect(drop.motion(drop.end).vy).toBeCloseTo(Math.sqrt(2 * 9.8 * 0.75));
  });

  it('对照只解释单变量，并尊重两次都配备的量具', () => {
    const p = assemble();
    expect(compareRigs(p, { ...p, grams: 200 })).toContain('周期不变');
    expect(compareRigs(p, { ...p, grams: 200, length: 25 })).toContain(
      '同时变化',
    );
    const a = togglePart(p, '弹簧');
    const b = togglePart({ ...a, grams: 200 }, '秒表');
    expect(compareRigs(a, b)).toContain('平衡伸长增加');
    expect(compareRigs(a, b)).not.toContain('周期');
  });

  it('一键配齐、逐帧回看、记录和更换装置', async () => {
    const w = mount(RigBench, { props: { route: 'diy/rig' } });
    try {
      await w.get('.presets button:last-child').trigger('click');
      const seek = w.get<HTMLInputElement>('.scrubber input');
      await seek.setValue('10');
      expect(w.findAll('.trail circle')).toHaveLength(11);
      expect(w.get('.camera-info').text()).toContain('4.9 cm');
      await w.get('.scrubber button').trigger('click');
      expect(w.findAll('.trail circle')).toHaveLength(10);
      await seek.setValue(seek.element.max);
      await w.get('.buttons button:last-child').trigger('click');
      expect(w.get('.log').text()).toContain('下落时间');
      await w.get('.presets button:nth-of-type(2)').trigger('click');
      expect(w.get('.camera-info').text()).toContain('平衡点');
      expect(w.findAll('.trail circle')).toHaveLength(1);
      await w.get('.log').trigger('click');
      expect(w.get('.camera-info').text()).toContain('下落距离');
    } finally {
      w.unmount();
    }
  });
});
