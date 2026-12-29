import { mount } from '@vue/test-utils';

import { Box3, Group } from 'three';
import { describe, expect, it } from 'vitest';

import { tools } from '../course/graphics';
import { inclineScene } from '../course/incline';
import { release as releaseModel } from '../geometry';
import { kit } from '../guide/kits';
import {
  describeSlope,
  parseSlope,
  slopeFromShelf,
  slopeLink,
  slopeModel,
  slopeSetup,
  surfaces,
  trackCm,
} from '../guide/slope';
import SlopeBench from '../guide/slope.vue';

describe('斜面实验台', () => {
  it('三维导轨与倾角同步，滑块底面贴合，各量程端点没有超出相机范围', () => {
    for (const [sliding, a, b] of [
      [false, 0, 1],
      [false, 30, 4],
      [false, 85, 10],
      [true, 1, 0],
      [true, 5, 0.6],
    ] as const) {
      const g = new Group();
      try {
        inclineScene(tools(g), sliding, a, b);
        g.rotation.x = 0.19;
        const rail = g.getObjectByName('倾斜导轨');
        const load = g.getObjectByName('贴合导轨的滑块');
        expect(rail?.rotation.z).toBeCloseTo(
          sliding ? Math.asin(0.8 / a) : (a * Math.PI) / 180,
        );
        expect(load?.parent).toBe(rail);
        expect(load?.position.y).toBeCloseTo(0.105 + 0.63 / 2);
        const bounds = new Box3().setFromObject(g, true);
        expect(Math.max(Math.abs(bounds.min.y), bounds.max.y)).toBeLessThan(
          3.72,
        );
        expect(Math.max(Math.abs(bounds.min.x), bounds.max.x)).toBeLessThan(
          4.66,
        );
      } finally {
        releaseModel(g);
      }
    }
  });
  it('复用课例的木块和弹簧测力计，接触面取最后选择的一件', () => {
    expect(slopeFromShelf(['刻度尺', '细绳', '秒表'])).toBeUndefined();
    expect(slopeFromShelf(kit('ramp'))?.parts).toEqual([
      '斜面',
      '滑块',
      '刻度尺',
      '细绳',
      '测力计',
    ]);
    expect(slopeFromShelf(['斜面', '棉布', '毛巾'])?.surface).toBe(3);
    expect(slopeFromShelf(['滑块'])?.parts).toEqual(['滑块']);
    expect(slopeFromShelf(kit('friction'))?.parts).toContain('滑块');
  });

  it('默认入口兼容原有链接，保留掩码和半格数值，拒绝错台、越界和非法数值', () => {
    const original = {
      ...slopeSetup(85, 1.5),
      surface: 3,
      pull: 18.5,
      start: 10,
    };
    original.parts = original.parts.filter((p) => p !== '秒表');
    const route = slopeLink(original).slice(1);
    expect(parseSlope(route)).toEqual(original);
    for (const bad of [
      'diy/slope',
      'diy/rig/1000000/25/50/25/1',
      'diy/slope/101/30/2/1/10/15',
      route + '/1',
      route.replace('/85/', '/86/'),
      route.replace('/85/', '/0.5/'),
      route.replace('/1.5/', '/0/'),
      route.replace('/1.5/', '/10.5/'),
      route.replace('/3/', '/4/'),
      route.replace('/18.5/', '/21/'),
      route.replace('/18.5/', '/NaN/'),
      route.replace('/18.5/', '/1e1/'),
      route.replace('/10', '/11'),
    ]) {
      expect(parseSlope(bad), bad).toEqual(slopeSetup());
    }
  });

  it('缺滑块不能释放，拆下细绳或测力计会撤去拉力', () => {
    const s = { ...slopeSetup(20), surface: 1, pull: 16 };
    expect(slopeModel(s).acceleration).toBeGreaterThan(0);
    for (const missing of ['细绳', '测力计']) {
      const model = slopeModel({
        ...s,
        parts: s.parts.filter((p) => p !== missing),
      });
      expect(model.tension).toBe(0);
      expect(model.held).toBe(true);
    }
    const incomplete = {
      ...s,
      angle: 45,
      parts: s.parts.filter((p) => p !== '滑块'),
    };
    const waiting = slopeModel(incomplete);
    expect(waiting.ready).toBe(false);
    expect(waiting.duration).toBe(0);
    expect(waiting.endSpeed).toBe(0);
    expect(waiting.at(12).position).toBe(s.start);
    expect(describeSlope(incomplete)).not.toContain('用时');
  });

  it('静摩擦可双向调节，达到极限仍静止，越过极限改为滑动摩擦', () => {
    const flat = { ...slopeSetup(0, 1), surface: 1 };
    const limit = slopeModel(flat).limit;
    const held = slopeModel({ ...flat, pull: limit });
    expect(held.held).toBe(true);
    expect(held.friction).toBeCloseTo(-limit);
    expect(held.at(1).heat).toBe(0);
    const sliding = slopeModel({ ...flat, pull: limit + 0.01 });
    expect(sliding.acceleration).toBeGreaterThan(0);
    expect(sliding.friction).toBeCloseTo(-9.8 * sliding.face.slide);
    const wood = slopeModel({ ...slopeSetup(20), surface: 1 });
    expect(wood.friction).toBeCloseTo(wood.downhill);
    expect(wood.duration).toBe(0);
    expect(
      slopeModel({ ...slopeSetup(22), surface: 1 }).acceleration,
    ).toBeLessThan(0);
  });

  it('上下滑的路程受挡块限制，动能与摩擦生热之和等于重力和牵引力的总功', () => {
    for (const [surface] of surfaces.entries()) {
      for (const angle of [0, 20, 30, 85]) {
        for (const pull of [0, 20]) {
          const s = { ...slopeSetup(angle, 1.5), surface, pull, start: 35 };
          const m = slopeModel(s);
          const end = m.at(Infinity);
          expect(m.at(-1)).toEqual(m.at(0));
          expect(m.at(Number.NaN)).toEqual(m.at(0));
          expect(end.time).toBe(m.duration);
          expect(end.speed).toBeCloseTo(m.endSpeed);
          expect(m.at(m.duration / 2).delta).toBeCloseTo(end.delta / 4);
          expect(0.5 * s.mass * end.speed ** 2 + end.heat).toBeCloseTo(
            (pull - 9.8 * s.mass * Math.sin((angle * Math.PI) / 180)) *
              end.delta,
          );
          if (m.held) {
            expect(end.position).toBe(s.start);
          } else {
            expect(end.position).toBeCloseTo(m.acceleration > 0 ? trackCm : 0);
          }
        }
      }
    }
  });

  it('水平和最大角度不产生无效坐标，拆下量具撤去相应刻度和读数', async () => {
    const w = mount(SlopeBench, { props: { route: 'diy/slope' } });
    try {
      const angle = w.get('input[aria-label="倾角"]');
      for (const degrees of ['0', '85']) {
        await angle.setValue(degrees);
        const svg = w.get('.slope-art');
        expect(svg.attributes('aria-label')).toContain(degrees + ' 度');
        expect(svg.html()).not.toMatch(/NaN|Infinity|undefined/);
      }
      expect(w.findAll('.ruler-mark').length).toBeGreaterThan(1);
      await w.get('.parts button:nth-child(4)').trigger('click');
      expect(w.find('.ruler-mark').exists()).toBe(false);
      await w.get('.parts button:nth-child(6)').trigger('click');
      expect(w.get('.slope-art').text()).toContain('未接线');
      expect(
        w.get('input[aria-label="向上恒拉力"]').attributes('disabled'),
      ).toBeDefined();
    } finally {
      w.unmount();
    }
  });

  it('自重静止也能记录，避免重复，拆装后可复现并比较角度', async () => {
    const w = mount(SlopeBench, { props: { route: 'diy/slope' } });
    try {
      const release = w.get('.release');
      const record = w.get('.actions button:last-child');
      const angle = w.get<HTMLInputElement>('input[aria-label="倾角"]');
      await w.get('.choices button:nth-child(2)').trigger('click');
      expect(record.attributes('disabled')).toBeDefined();
      await release.trigger('click');
      expect(w.get('.reading').text()).toContain('保持静止');
      await record.trigger('click');
      expect(record.attributes('disabled')).toBeDefined();
      await w.get('.parts button:nth-child(2)').trigger('click');
      expect(release.attributes('disabled')).toBeDefined();
      await w.get('.history > button').trigger('click');
      expect(release.attributes('disabled')).toBeUndefined();
      expect(angle.element.value).toBe('20');
      await angle.setValue('19');
      await release.trigger('click');
      await record.trigger('click');
      expect(w.get('.history p').text()).toContain('只改变了倾角');
      expect(w.findAll('.history > button')).toHaveLength(2);
    } finally {
      w.unmount();
    }
  });
});
