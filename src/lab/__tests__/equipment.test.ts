import { mount, shallowMount } from '@vue/test-utils';

import { Group } from 'three';
import { describe, expect, it } from 'vitest';

import { topics } from '../course/catalog';
import { release } from '../geometry';
import EquipmentBoard from '../guide/equipment-board.vue';
import { experiment, readPlan } from '../guide/experiment';
import { drawings } from '../guide/icons';
import { instruments } from '../guide/instruments';
import { describeItem, packingList, searchKit } from '../guide/inventory';
import { kit, packing, supplies } from '../guide/kits';
import Lab from '../guide/lab.vue';
import Measurement from '../guide/measurement.vue';
import Station from '../guide/station.vue';
import { trials } from '../guide/trials';
import { humanities } from '../humanities';
import { activities } from '../lessons';
import { science } from '../science';

const scenes = [...Object.keys(activities), 'slice'];
const lesson = {
  scene: 'titration',
  title: '强酸强碱中和滴定曲线',
  subject: '化学',
  stage: '高中',
  summary: '',
  published: true,
  lessonId: 1,
  book: '',
} as const;
describe('按课例配齐器材', () => {
  it('全部课例的器材均有数量、图示、用途与可复现的对照点', () => {
    expect(scenes).toHaveLength(300);
    const names = new Set<string>();
    for (const scene of scenes) {
      const items = supplies(scene);
      expect(items.length, scene).toBeGreaterThanOrEqual(3);
      expect(new Set(kit(scene)).size, scene).toBe(items.length);
      for (const { name, count } of items) {
        expect(name, scene).toBeTruthy();
        expect(Number.isInteger(count) && count > 0, scene).toBe(true);
        names.add(name);
        const info = describeItem(name);
        expect(drawings[info.shape]?.[0], name).toBeTruthy();
        expect(info.hint, name).toBeTruthy();
      }
      const m = experiment(scene);
      expect(m.pointA.condition, scene).not.toEqual(m.pointB.condition);
      for (const p of [m.pointA, m.pointB]) {
        expect(p.result, scene).toBeTruthy();
        expect(p.result, scene).not.toMatch(/undefined|NaN|Infinity/);
        expect(
          readPlan(['diy', scene, p.a, p.b].join('/'))?.point,
          scene,
        ).toEqual(p);
      }
    }
    expect(names.size).toBeGreaterThanOrEqual(570);
    for (const [scene, [name]] of Object.entries(instruments)) {
      expect(kit(scene), scene).toContain(name);
    }
    expect(kit('__proto__')).toEqual([]);
    expect(readPlan('diy/constructor')).toBeUndefined();
  });
  it('初中各课例对照点能装入对应的模型', () => {
    const junior = scenes.filter((s) => !Object.hasOwn(trials, s));
    expect(junior).toHaveLength(160);
    for (const scene of junior) {
      const m = experiment(scene);
      for (const p of [m.pointA, m.pointB]) {
        const group = new Group();
        const update = science(scene, group, p.a, undefined, p.b);
        humanities(scene, group, p.a);
        update?.(0.25);
        expect(group.children.length, scene).toBeGreaterThan(0);
        group.updateMatrixWorld();
        group.traverse((obj) => {
          if (!obj.matrixWorld.elements.every(Number.isFinite)) {
            throw new Error(scene + ' 的变换无效');
          }
        });
        release(group);
      }
    }
  }, 30000);
  it('重复器件按每组数量汇总，兼容常用别名', () => {
    expect(packing('collision', 6)).toContain('小车 × 12');
    expect(packing('methane', 5)).toContain('氢原子球 × 20');
    expect(packingList('titration', '滴定', 3)).toContain(
      '烧杯\t容器与实验工具\t2\t6',
    );
    expect(searchKit('resistivity', '千分尺')).toBe(true);
    expect(searchKit('balance', '天平')).toBe(true);
    expect(searchKit('series', '电键')).toBe(true);
  });
  it('用器材库反查初高中，切换学段后仍保留选择', async () => {
    const rows = ['lens', 'interference', 'series'].map((scene) => ({
      ...lesson,
      ...topics[scene],
      scene,
    }));
    const w = mount(Lab, { props: { route: 'diy/equipment', lessons: rows } });
    try {
      await w.get('[aria-label="在器材库中搜索"]').setValue('光具座');
      await w.get('.shelf button').trigger('click');
      expect(w.findAll('.diy-cards a')).toHaveLength(2);
      await w.get('select').setValue('初中');
      expect(w.findAll('.diy-cards a')).toHaveLength(1);
      expect(w.get('.diy-cards a').attributes('href')).toBe('#diy/lens');
      expect(w.get('.list').text()).toContain('光具座');
    } finally {
      w.unmount();
    }
  });
  it('从台面装配、排布、取下器材', async () => {
    const w = mount(EquipmentBoard, {
      props: { items: supplies('lens'), chosen: ['光具座'] },
    });
    try {
      await w.get('[aria-label="添加凸透镜"]').trigger('click');
      expect(w.emitted('pick')?.[0]).toEqual(['凸透镜']);
      await w
        .get('[aria-label="查看光具座"]')
        .trigger('keydown', { key: 'ArrowRight' });
      expect(w.findAll('.slots button')[1]?.text()).toContain('光具座');
      await w.get('[aria-label="查看光具座"]').trigger('click');
      await w.get('.description button').trigger('click');
      expect(w.emitted('pick')?.[1]).toEqual(['光具座']);
    } finally {
      w.unmount();
    }
  });
  it('配齐前禁用专项仪器，缺件时返回器材台，组数改变合计', async () => {
    const w = shallowMount(Station, { props: { lesson, picked: ['滴定管'] } });
    try {
      expect(w.get('.view-switch .diy-primary').attributes()).toHaveProperty(
        'disabled',
      );
      await w.get('.equipment-grid + button').trigger('click');
      expect(
        w.get('.view-switch .diy-primary').attributes(),
      ).not.toHaveProperty('disabled');
      await w.get('[aria-label="实验组数"]').setValue(8);
      expect(w.get('details').text()).toContain('烧杯 · 每组 2 · 共 16');
      await w.get('.equipment-grid button').trigger('click');
      expect(w.get('.view-switch .diy-primary').attributes()).toHaveProperty(
        'disabled',
      );
    } finally {
      w.unmount();
    }
  });
  it('滴定管读数差与含气泡时的入瓶量分开，移动光屏改变成像', async () => {
    const w = shallowMount(Measurement, { props: { lesson } });
    try {
      await w
        .findAll('button')
        .find((b) => b.text() === '设置尖端气泡')
        ?.trigger('click');
      await w
        .findAll('button')
        .find((b) => b.text() === '接近等量点')
        ?.trigger('click');
      expect(w.text()).toContain('19.50 mL');
      expect(w.text()).toContain('19.20 mL');
      await w.setProps({ lesson: { ...lesson, scene: 'lens' } });
      await w.get('[aria-label="光屏"]').setValue('65');
      expect(w.text()).toContain('清晰完整');
    } finally {
      w.unmount();
    }
  });
});
