import { mount } from '@vue/test-utils';

import { describe, expect, it } from 'vitest';

import Lab from '../guide/lab.vue';
import {
  lightFromShelf,
  lightLink,
  lightModel,
  lightParts,
  lightSetup,
  parseLight,
  toggleLight,
} from '../guide/light';
import Light from '../guide/light.vue';
import { place, ray } from '../optics/model';

describe('光路自由搭建', () => {
  it('从器材库带入已选器材，避免普通光源和尺子误触发；镜座只装最后一片', () => {
    expect(lightFromShelf(['光源', '刻度尺'])).toBeUndefined();
    for (const key of lightParts) {
      expect(lightFromShelf([key])?.parts).toEqual([key]);
    }
    expect(
      lightFromShelf(['光具座', '光源', '凸透镜', '凹透镜', '光屏'])?.parts,
    ).toEqual(lightSetup('diverge').parts);
    expect(toggleLight(lightSetup(), '凹透镜').parts).toEqual(
      lightSetup('diverge').parts,
    );
  });
  it('换凹透镜后，三条光线反向延长交在同一个正立缩小的虚像点', () => {
    const m = lightModel(lightSetup('diverge'));
    expect(m.title).toBe('正立缩小虚像');
    expect(m.hint).not.toContain('放大');
    expect(m.hint).toContain('左侧');
    expect(m.image).toMatchObject({
      virtual: true,
      v: -7.5,
      m: 0.25,
      focused: false,
    });
    for (const h of [-3, 0, 2]) {
      expect(ray(2, h, 30, -10, -7.5)).toBeCloseTo(0.5);
    }
    const convex = lightModel(toggleLight(lightSetup('diverge'), '凸透镜'));
    expect(convex.image).toMatchObject({
      virtual: false,
      v: 15,
      m: -0.5,
      focused: true,
    });
  });
  it('大倍率下区分已调焦和整幅像都能落在光屏上', () => {
    const r = lightSetup();
    r.rail.source = 37;
    r.rail.screen = 93.5;
    const cropped = lightModel(r);
    expect(cropped.image?.focused).toBe(true);
    expect(cropped.state).toContain('像不完整');
    expect(cropped.hint).toContain('像比光屏还大');
    r.rail.source = 30.5;
    r.rail.f = 20;
    expect(lightModel(r).image).toMatchObject({
      m: 40,
      virtual: true,
      v: -780,
    });
  });
  it('凸透镜区分焦点、虚像、实像和超出导轨，取下屏仍能成实像', () => {
    const setup = lightSetup('virtual');
    expect(lightModel(setup).image).toMatchObject({
      v: -40,
      m: 5,
      virtual: true,
    });
    setup.rail.source = 40;
    expect(lightModel(setup).image).toMatchObject({
      v: null,
      m: null,
      focused: false,
    });
    setup.rail.source = 39.5;
    expect(lightModel(setup).hint).toContain('超出');
    const equal = lightSetup('equal');
    expect(lightModel(equal).image).toMatchObject({
      v: 20,
      m: -1,
      focused: true,
    });
    const open = lightModel(toggleLight(equal, '光屏'));
    expect(open.image).toMatchObject({ v: 20, m: -1, focused: false });
    expect(open.state).toContain('未安装');
    for (const key of ['光具座', '发光字母', '凸透镜'] as const) {
      expect(lightModel(toggleLight(equal, key)).image).toBeNull();
    }
  });
  it('可复现半厘米、缺件与不同焦距，拒绝重叠、双镜、非法精度与越界参数', () => {
    const setup = toggleLight(lightSetup('diverge'), '光屏');
    setup.rail = place(setup.rail, 'source', 21.5);
    setup.rail.f = 18;
    expect(parseLight(lightLink(setup).slice(1))).toEqual(setup);
    expect(parseLight('diy/light/virtual')).toEqual(lightSetup('virtual'));
    for (const invalid of [
      '11111/15/40/67/11',
      '11101/20/24/88/11',
      '11101/0/50/101/11',
      '11101/0.11/50/82/12',
      '11101/NaN/50/82/12',
      '11101/0/50/82/0',
      '11101/0/50/82/12/1',
      '__proto__',
    ]) {
      expect(parseLight('diy/light/' + invalid)).toEqual(lightSetup());
    }
  });
  it('进入光学实验台后调焦、换镜、记录、还原，取下屏后不再绘制投影', async () => {
    const w = mount(Lab, { props: { lessons: [], route: 'diy/light' } });
    try {
      const bench = w.getComponent(Light);
      const result = () => bench.get('[role=status]').text();
      expect(result()).toContain('离焦');
      await bench.get('input[aria-label="光屏刻度"]').setValue('65');
      expect(result()).toContain('清晰完整');
      await bench.get('.record').trigger('click');
      expect(bench.get('.record').attributes('disabled')).toBeDefined();
      const buttons = bench.findAll('.rack button');
      await buttons.find((b) => b.text() === '凹透镜')?.trigger('click');
      expect(result()).toContain('正立缩小');
      expect(bench.findAll('path[stroke-dasharray="6 5"]')).toHaveLength(3);
      await bench.get('.restore').trigger('click');
      expect(result()).toContain('清晰完整');
      expect(bench.find('canvas').exists()).toBe(true);
      await buttons.find((b) => b.text() === '光屏')?.trigger('click');
      expect(bench.find('canvas').exists()).toBe(false);
      expect(result()).toContain('未安装光屏');
    } finally {
      w.unmount();
    }
  });
});
