import { mount, shallowMount } from '@vue/test-utils';

import { Group, Mesh } from 'three';
import { describe, expect, it, vi } from 'vitest';

import { topics } from '../course/catalog';
import { release } from '../geometry';
import { experiment, readPlan } from '../guide/experiment';
import Lab from '../guide/lab.vue';
import {
  assemble,
  parseRig,
  rigLink,
  rigModel,
  togglePart,
} from '../guide/rig';
import Station from '../guide/station.vue';
import { seniorModel } from '../guide/studio';
import { trials } from '../guide/trials';
import { humanities } from '../humanities';
import { science } from '../science';

const scenes = [
  ...Object.values(topics)
    .filter((t) => t.stage === '高中')
    .map((t) => t.scene),
  'pendulum',
  'cone',
  'slice',
  'dna',
  'methane',
  'print',
  'cliff',
  'council',
];
const lesson = {
  title: '探究单摆的周期',
  stage: '高中',
  scene: 'pendulum',
  book: '',
  summary: '',
  lessonId: 1,
  published: true,
  subject: '物理',
} as const;
describe('高中 DIY 实验室', () => {
  it('换装改变运动规律，移除仪表后不显示读数，链接可还原', () => {
    const original = assemble();
    const heavier = { ...original, grams: 200 };
    const pendulum = rigModel(original);
    expect(pendulum.duration).toBe(rigModel(heavier).duration);
    expect(pendulum.position(pendulum.duration / 4).x).toBeCloseTo(0);
    const spring = togglePart(original, '弹簧');
    expect(spring.parts).not.toContain('摆线');
    expect(rigModel(togglePart(heavier, '弹簧')).duration).toBeCloseTo(
      Math.SQRT2 * rigModel(spring).duration,
    );
    const drop = togglePart(spring, '弹簧');
    const free = rigModel(drop);
    expect(free.title).toBe('自由落体');
    expect(free.position(free.end).y).toBeCloseTo(1);
    expect(free.position(free.end / 2).y).toBeCloseTo(0.25 + 0.75 / 4);
    expect(
      rigModel(togglePart(togglePart(drop, '刻度尺'), '秒表')).measured,
    ).toBe('');
    expect(rigModel(togglePart(original, '小球')).ready).toBe(false);
    expect(parseRig(rigLink(spring).slice(1)).parts.sort()).toEqual(
      [...spring.parts].sort(),
    );
    expect(parseRig('diy/rig/1111111/-9/999/0/8')).toEqual(original);
  });
  it('逐课检查器材、单变量对照、量程、链接和自测', () => {
    expect(scenes).toHaveLength(140);
    expect(Object.keys(trials).sort()).toEqual([...scenes].sort());
    for (const scene of scenes) {
      const m = experiment(scene);
      expect(seniorModel(scene), scene).toBe(true);
      expect(new Set(m.gear).size, scene).toBeGreaterThanOrEqual(3);
      expect(m.gear, scene).toHaveLength(new Set(m.gear).size);
      expect(m.pointA.condition, scene).not.toBe(m.pointB.condition);
      const k = m.axis === 'y' ? 'b' : 'a';
      expect([m.pointA[k], m.pointB[k]], scene).toEqual(
        trials[scene]?.slice(0, 2),
      );
      expect(m.quiz.choices[m.quiz.correct], scene).toBeTruthy();
      expect(m.principle, scene).toBeTruthy();
      expect(m.check, scene).toBeTruthy();
      for (const p of [
        m.pointA,
        m.pointB,
        m.measure(m.x[2], m.y?.[2] ?? 0),
        m.measure(m.x[3], m.y?.[3] ?? 0),
      ]) {
        expect(p.result, scene).toBeTruthy();
        expect(p.result, scene).not.toMatch(/NaN|undefined|Infinity/);
        expect(
          readPlan(['diy', scene, p.a, p.b].join('/'))?.point,
          scene,
        ).toEqual(p);
      }
    }
    expect(seniorModel('lever')).toBe(false);
    expect(readPlan('diy/__proto__')).toBeUndefined();
    expect(readPlan('diy/pendulum/-5/5000')?.point?.b).toBe(300);
    expect(readPlan('diy/pendulum/abc/1')?.point).toBeUndefined();
  });
  it('两个对照点都能生成模型，并检查坐标有效', () => {
    for (const scene of scenes) {
      const m = experiment(scene);
      for (const p of [m.pointA, m.pointB]) {
        const g = new Group();
        const move = science(scene, g, p.a, undefined, p.b);
        humanities(scene, g, p.a);
        move?.(0.25);
        expect(g.children.length, scene).toBeGreaterThan(0);
        g.updateMatrixWorld();
        g.traverse((obj) => {
          if (obj instanceof Mesh) {
            if (
              !obj.matrixWorld.elements.every(Number.isFinite) ||
              !obj.geometry.attributes.position.array.every(Number.isFinite)
            ) {
              throw new Error(scene + ' 的顶点或矩阵无效');
            }
          }
        });
        release(g);
      }
    }
  }, 30000);
  it('单摆只变质量不改周期，摆长四倍对应周期两倍，截面跟随平移', () => {
    const m = experiment('pendulum');
    expect(m.measure(1, 300).value).toEqual(m.measure(1, 50).value);
    expect(m.pointB.value).toBeCloseTo(2 * (m.pointA.value ?? 0));
    const s = experiment('slice');
    expect(s.pointA.result).toContain('正三角形');
    expect(s.pointB.result).toContain('正六边形');
    expect(s.pointB.value).toBeCloseTo(Math.sqrt(3) * 3);
  });
  it('从器材反查并选课', async () => {
    const wrapper = mount(Lab, {
      props: {
        route: 'diy',
        lessons: [lesson, { ...lesson, scene: 'hooke', title: '弹力' }],
      },
    });
    try {
      await wrapper.get('input').setValue('摆球');
      expect(wrapper.findAll('.diy-cards a')).toHaveLength(1);
      await wrapper.get('input').setValue('');
      await wrapper.get('.open').trigger('click');
      await wrapper
        .findAll('.inventory button')
        .find((b) => b.text().includes('弹簧'))
        ?.trigger('click');
      expect(wrapper.get('.diy-cards a').attributes('href')).toBe('#diy/hooke');
    } finally {
      wrapper.unmount();
    }
  });
  it('配齐、记录、对照、遮挡、自动演示与复现', async () => {
    vi.useFakeTimers();
    const wrapper = shallowMount(Station, { props: { lesson, picked: [] } });
    async function click(name: string) {
      const button = wrapper.findAll('button').find((b) => b.text() === name);
      expect(button, name).toBeDefined();
      await button?.trigger('click');
    }
    try {
      expect(wrapper.find('.result strong').exists()).toBe(false);
      await click('一键配齐');
      expect(wrapper.get('.result strong').text()).toContain('1.004');
      await click('记录这一组');
      await click('对照 B');
      expect(wrapper.get('.result').text()).toContain('周期增加');
      await click('遮住结果');
      expect(wrapper.text()).not.toContain('1.004');
      await click('揭晓结果');
      await wrapper.get('.restore').trigger('click');
      expect(wrapper.get('.result strong').text()).toContain('1.004');
      await click('演示 A → B');
      await vi.advanceTimersByTimeAsync(4000);
      expect(wrapper.get('.result strong').text()).toContain('2.007');
    } finally {
      wrapper.unmount();
      vi.useRealTimers();
      sessionStorage.removeItem('ganxue-diy-1-pendulum');
    }
  });
});
