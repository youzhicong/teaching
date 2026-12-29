import type { Lesson } from '@/api/teaching/model';

import { mount, shallowMount } from '@vue/test-utils';

import { afterEach, describe, expect, it, vi } from 'vitest';

import { parseCarts } from '../guide/carts';
import { parseDisplacement, specimenOf } from '../guide/displacement';
import { parseExtension } from '../guide/extension';
import { parseGas } from '../guide/gas';
import { kit } from '../guide/kits';
import Lab from '../guide/lab.vue';
import { lightModel, parseLight } from '../guide/light';
import { parseManometer } from '../guide/manometer';
import { parseMixture } from '../guide/mixture';
import { parseRefraction } from '../guide/refraction';
import { parseRig } from '../guide/rig';
import { parsePlans, readShelf, shelfLink } from '../guide/shelf';
import { parseSlope } from '../guide/slope';
import Slope from '../guide/slope.vue';
import Station from '../guide/station.vue';
import { parseTorque, torqueModel } from '../guide/torque';
import { parseWireGauge } from '../guide/wire-gauge';
import { parseWiring } from '../guide/wiring';
import { activities } from '../lessons';

const lessons: Lesson[] = [
  'incline',
  'swing',
  'series',
  'solution',
  'lens',
].map((scene, i) => ({
  scene,
  title: scene,
  stage: i < 2 ? '高中' : '初中',
  subject: scene === 'solution' ? '化学' : '物理',
  summary: '',
  lessonId: i + 1,
  published: true,
  book: '',
}));
const storageKey = 'ganxue-diy-plans-1';
afterEach(() => {
  localStorage.removeItem(storageKey);
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});
describe('DIY 备课与搭建', () => {
  it('300 个方案分享后保留顺序，只接受当前课堂已有的器材', () => {
    const all = [...Object.keys(activities), 'slice'];
    expect(all).toHaveLength(300);
    const available = new Set(all.flatMap(kit));
    for (const scene of all) {
      const items = kit(scene);
      expect(readShelf(shelfLink(items).slice(1), available)).toEqual(items);
    }
    for (const route of [
      'diy/equipment/%ZZ',
      'diy/equipment/秒表,秒表',
      'diy/equipment/__proto__',
      'diy/equipment/量角器/123',
      'diy/equipment/秒表,虚构器材',
    ]) {
      expect(readShelf(route, available)).toBeUndefined();
    }
    expect(parsePlans('[null,{},{"name":"x","items":[1]}]')).toEqual([]);
    expect(parsePlans('错误')).toEqual([]);
  });
  it('各台从课程清单带入适用的器材，分享后能恢复装配', async () => {
    const w = mount(Lab, { props: { route: 'diy', lessons } });
    async function target(scene: string, name: string) {
      await w.setProps({ route: shelfLink(kit(scene)).slice(1) });
      return (
        w
          .get('.mix-option a[href^="#diy/' + name + '/"]')
          .attributes('href')
          ?.slice(1) ?? ''
      );
    }
    try {
      expect(w.findAll('.bench-list a')).toHaveLength(13);
      expect(parseRig(await target('swing', 'rig')).parts).toContain('小球');
      expect(parseWiring(await target('series', 'wiring')).picked).toContain(
        '小灯泡',
      );
      expect(parseMixture(await target('solution', 'mix'))).toMatchObject({
        rod: true,
        clock: { elapsed: 0, stirred: 0 },
      });
      expect(parseLight(await target('lens', 'light')).parts).toContain(
        '凸透镜',
      );
      const route = await target('incline', 'slope');
      expect(parseSlope(route).parts).not.toContain('秒表');
      await w.setProps({ route });
      expect(w.getComponent(Slope).find('.timer').exists()).toBe(false);
      await w.setProps({ route: 'diy/equipment' });
      expect(w.get('.list').text()).toContain('斜面');
      await w.setProps({ route: 'diy/equipment/%' });
      expect(w.get('[role=alert]').text()).toContain('保留');
      expect(w.get('.list').text()).toContain('斜面');
    } finally {
      w.unmount();
    }
  });
  it('按课选齐后能保存和重用，更新器材时不再显示过期链接', async () => {
    const w = mount(Lab, { props: { route: 'diy', lessons } });
    try {
      await w.get('.diy-cards article button').trigger('click');
      expect(w.findAll('.list button')).toHaveLength(kit('incline').length);
      await w.get('[aria-label="清单名称"]').setValue('第一节课');
      await w.get('.plans form').trigger('submit');
      await w.get('.plans button[type="button"]').trigger('click');
      const link = w.get<HTMLInputElement>('[aria-label="器材清单链接"]')
        .element.value;
      expect(new URL(link).hash).toBe(shelfLink(kit('incline')));
      expect(link).not.toContain(encodeURIComponent('第一节课'));
      await w.get('.list button').trigger('click');
      expect(w.find('.address').exists()).toBe(false);
    } finally {
      w.unmount();
    }
    const next = mount(Lab, { props: { route: 'diy/equipment', lessons } });
    try {
      await next.get('.pair button').trigger('click');
      expect(next.findAll('.list button')).toHaveLength(kit('incline').length);
      await next.get('[aria-label="删除清单第一节课"]').trigger('click');
      expect(next.find('.pair').exists()).toBe(false);
    } finally {
      next.unmount();
    }
  });
  it('从光滑斜面的原课例带入倾角、质量，保留原课例数值', () => {
    const lesson = lessons.find((l) => l.scene === 'incline');
    if (!lesson) {
      throw new Error('缺少斜面课例');
    }
    const w = shallowMount(Station, {
      props: {
        lesson,
        picked: kit('incline'),
        point: { a: 55, b: 4.5, result: '', condition: '', clue: '' },
      },
    });
    try {
      const route = w
        .get('.view-switch a[href^="#diy/slope/"]')
        .attributes('href');
      expect(parseSlope(route?.slice(1) ?? '')).toMatchObject({
        angle: 55,
        mass: 4.5,
        surface: 0,
      });
    } finally {
      w.unmount();
    }
  });
  it('物距焦距、摆长质量、食盐用量都能转到对应的自由台，量程边界不静默回退', () => {
    function link(scene: string, bench: string, a: number, b: number) {
      const base = lessons[0];
      if (!base) {
        throw new Error('缺少课例');
      }
      const w = shallowMount(Station, {
        props: {
          lesson: { ...base, scene },
          picked: kit(scene),
          point: { a, b, result: '', condition: '', clue: '' },
        },
      });
      try {
        return (
          w
            .get('.view-switch a[href^="#diy/' + bench + '/"]')
            .attributes('href')
            ?.slice(1) ?? ''
        );
      } finally {
        w.unmount();
      }
    }
    expect(parseExtension(link('hooke', 'extension', 6, 50))).toMatchObject({
      k: 50,
      grams: 300,
    });
    expect(
      parseWireGauge(link('resistivity', 'wire-gauge', 7, 0.8)),
    ).toMatchObject({ length: 7, size: 14 });
    expect(
      specimenOf(parseDisplacement(link('density', 'displacement', 150, 20))),
    ).toMatchObject({ mass: 150, volume: 20, density: 7.5 });
    expect(parseGas(link('boyle', 'gas-law', 65, 95))).toMatchObject({
      scene: 'boyle',
      volume: 65,
      pressure: 95,
    });
    expect(parseGas(link('charles', 'gas-law', 415, 90))).toMatchObject({
      scene: 'charles',
      target: 415,
      pressure: 90,
    });
    expect(parseGas(link('idealvolume', 'gas-law', 350, 150))).toMatchObject({
      scene: 'idealvolume',
      target: 350,
      pressure: 150,
    });
    expect(
      parseRefraction(link('refraction', 'optical-disc', 55, 1.33)),
    ).toMatchObject({ angle: 55, n2: 1.33 });
    expect(
      parseRefraction(link('totalreflection', 'optical-disc', 1.62, 1.04)),
    ).toMatchObject({ n1: 1.62, n2: 1.04 });
    expect(
      parseRefraction(link('reflection', 'optical-disc', 35, 5)),
    ).toMatchObject({ angle: 35, turn: 5 });
    expect(parseCarts(link('collision', 'carts', 0.5, 6))).toMatchObject({
      e: 0.5,
      speed: 6,
    });
    expect(parseCarts(link('momentum', 'carts', 5, 3))).toMatchObject({
      a: 3,
      speed: 5,
      parts: expect.arrayContaining(['粘扣']),
    });
    expect(parseManometer(link('hydro', 'manometer', 60, 1300))).toMatchObject({
      depth: 60,
      density: 1300,
    });
    expect(
      torqueModel(parseTorque(link('lever', 'torque', 6, 0))).right.sum,
    ).toBe(6);
    expect(parseRig(link('pendulum', 'rig', 1.5, 300))).toMatchObject({
      length: 150,
      grams: 300,
    });
    expect(parseRig(link('swing', 'rig', 113, 40)).length).toBe(113);
    expect(parseMixture(link('solution', 'mix', 7.5, 115))).toMatchObject({
      salt: 7.5,
      water: 115,
    });
    expect(parseMixture(link('solubility', 'mix', 80, 50))).toMatchObject({
      salt: 80,
      water: 50,
    });
    const rail = lightModel(parseLight(link('lens', 'light', 50, 4)));
    expect(rail.image?.u).toBe(50);
    expect(rail.image?.v).toBeCloseTo(200 / 46);
    expect(rail.state).toContain('滑座间隙');
  });
  it('受力箭头与连接状态联动，慢放跳过终点时停在挡块处', async () => {
    let step: FrameRequestCallback = () => {};
    vi.stubGlobal('requestAnimationFrame', (fn: FrameRequestCallback) => {
      step = fn;
      return 1;
    });
    const w = mount(Slope, { props: { route: 'diy/slope' } });
    try {
      await w.get('.actions label:last-of-type input').setValue(true);
      expect(w.findAll('.force-vector')).toHaveLength(2);
      await w.get('[aria-label="向上恒拉力"]').setValue('14');
      expect(w.findAll('.force-vector')).toHaveLength(3);
      await w.get('.parts button:nth-child(6)').trigger('click');
      expect(w.findAll('.force-vector')).toHaveLength(2);
      await w.get('.release').trigger('click');
      step(performance.now() + 5000);
      await w.vm.$nextTick();
      expect(w.get('.reading').text()).toContain('已到挡块');
      expect(w.get('.release').text()).toBe('再次释放');
      expect(w.get('.values').text()).toContain('3.13');
    } finally {
      w.unmount();
    }
  });
});
