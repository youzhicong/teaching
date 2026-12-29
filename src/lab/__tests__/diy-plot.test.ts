import { mount } from '@vue/test-utils';

import { afterEach, describe, expect, it, vi } from 'vitest';

import { cartsFromLesson } from '../guide/carts';
import { experiment } from '../guide/experiment';
import { gasFromLesson, gasLink, gasSetup } from '../guide/gas';
import Lab from '../guide/lab.vue';
import { lightLink, lightSetup } from '../guide/light';
import {
  manometerFromLesson,
  manometerLink,
  pressureSetup,
} from '../guide/manometer';
import { mixtureLink, setup } from '../guide/mixture';
import { journalKey, noteEntries } from '../guide/notebook';
import {
  plotCsv,
  plotLines,
  sampleFromNote,
  scaleFor,
  transformLine,
  trendOf,
} from '../guide/plot';
import Plot from '../guide/plot.vue';
import { discSetup, refractionLink } from '../guide/refraction';
import { assemble, rigLink } from '../guide/rig';
import { slopeLink, slopeSetup } from '../guide/slope';
import { torqueFromLesson } from '../guide/torque';
import { wiringLink } from '../guide/wiring';
import { activities } from '../lessons';
import { layout } from '../wiring/board';
import * as lessonLog from '../workshop/lesson-log';

afterEach(() => {
  vi.restoreAllMocks();
  sessionStorage.removeItem(journalKey);
});

const gas = (v: number) => gasFromLesson('boyle', v, 100);
const water = (depth: number) => manometerFromLesson(depth, 1000);
const optical = (angle: number) =>
  refractionLink({ ...discSetup(), angle, n1: 1.5, n2: 1 });

describe('实验本数据绘图', () => {
  it('十个实验台的测点能按原装置复现，单个点不虚构连线', () => {
    const board = layout('series', 'diy');
    const lens = lightSetup();
    const mixture = setup('salt');
    for (const urls of [
      [gas(25), gas(50)],
      [optical(40), optical(45)],
      [water(10), water(20)],
      [
        cartsFromLesson('collision', 1, 4),
        cartsFromLesson('collision', 0.5, 4),
      ],
      [torqueFromLesson(2), torqueFromLesson(4)],
      [slopeLink(slopeSetup()), slopeLink(slopeSetup(40))],
      [rigLink(assemble()), rigLink({ ...assemble(), length: 90 })],
      [
        lightLink(lens),
        lightLink({
          ...lens,
          rail: { ...lens.rail, source: lens.rail.source + 1 },
        }),
      ],
      [mixtureLink(mixture), mixtureLink({ ...mixture, salt: 33 })],
      [wiringLink({ ...board, volts: 3 }), wiringLink({ ...board, volts: 6 })],
    ]) {
      const lines = plotLines(urls);
      expect(lines.length, urls.join(',')).toBeGreaterThan(0);
      for (const line of lines) {
        expect(line.points.map((p) => p.url).toSorted()).toEqual(
          urls.toSorted(),
        );
        expect(line.points.every((p) => Number.isFinite(p.y))).toBe(true);
      }
      expect(plotLines(urls.slice(0, 1))).toHaveLength(0);
    }
  });
  it('课例批量核对原始读数，文字观察与无效链接跳过', () => {
    const scenes = [...Object.keys(activities), 'slice'];
    let quantitative = 0;
    for (const scene of scenes) {
      const model = experiment(scene);
      const { pointA, pointB } = model;
      const urls = [pointA, pointB].map((p) =>
        ['#diy', scene, p.a, p.b].join('/'),
      );
      const [line] = plotLines(urls);
      if (
        pointA.value === undefined ||
        pointB.value === undefined ||
        model.options
      ) {
        expect(line, scene).toBeUndefined();
      } else if (urls[0] !== urls[1]) {
        expect(line?.points, scene).toHaveLength(2);
        expect(line?.y, scene).toContain(model.output ?? '');
        quantitative++;
      }
    }
    expect(quantitative).toBeGreaterThan(100);
    expect(sampleFromNote('#diy/unknown/2/0')).toBeUndefined();
    expect(plotLines(['#diy/manometer', water(25), water(25)])).toHaveLength(0);
  });
  it('分开不同密度、方向、取样状态，缺少折射光时不补零', () => {
    const turned = manometerLink({ ...pressureSetup(), face: 2 });
    const varied = [water(20), water(10), turned, manometerFromLesson(15, 850)];
    const groups = plotLines(varied);
    expect(groups).toHaveLength(2);
    expect(groups[0]?.points.map((p) => p.y)).toEqual([1000, 2000]);
    const fast = { ...gasSetup(), fast: true };
    expect(
      plotLines([
        gasLink({ ...fast, time: 1 }),
        gasLink({ ...fast, time: null }),
      ]),
    ).toHaveLength(0);
    const rows = plotLines([optical(30), optical(40), optical(45)]);
    const refracted = rows.find((l) => l.y.startsWith('折射角'));
    expect(refracted?.points.map((p) => p.x)).toEqual([30, 40]);
    expect(
      rows.find((l) => l.y.startsWith('反射角'))?.points.map((p) => p.x),
    ).toEqual([30, 40, 45]);
  });
  it('变换横轴重新排序，支持单摆周期平方和包含零的坐标范围', () => {
    const [line] = plotLines([gas(50), gas(25), gas(100)]);
    const [pendulum] = plotLines([
      '#diy/pendulum/1/100',
      '#diy/pendulum/0.5/100',
    ]);
    const [origin] = plotLines([water(0), water(20)]);
    if (!line || !pendulum || !origin) {
      throw new Error('缺少成组测点');
    }
    expect(trendOf(line.points)).toContain('逐次减小');
    const transformed = transformLine(line, true, false);
    expect(transformed.points.map((p) => p.x)).toEqual([0.01, 0.02, 0.04]);
    expect(transformed.points.map((p) => p.y)).toEqual([50, 100, 200]);
    expect(transformed.points[0]?.url).toBe(gas(100));
    expect(line.points[0]?.x).toBe(25);
    expect(plotCsv(transformed)).toContain('0.01,50,');
    expect(transformLine(origin, true, false)).toEqual(origin);
    expect(transformLine(pendulum, false, true).points.map((p) => p.y)).toEqual(
      pendulum.points.map((p) => p.y ** 2),
    );
    for (const values of [
      [1, 1],
      [0, 0],
      [-2, -3, 1],
      [1e-7, 2e-7],
      [0.1, 0.2, 0.3],
    ]) {
      for (const zero of [true, false]) {
        const scale = scaleFor(values, zero);
        expect(scale.ticks.length).toBeGreaterThan(1);
        for (const v of [...values, ...(zero ? [0] : [])]) {
          expect(scale.ratio(v)).toBeGreaterThanOrEqual(-1e-9);
          expect(scale.ratio(v)).toBeLessThanOrEqual(1 + 1e-9);
        }
      }
    }
  });
  it('从两组课堂任务记录到实验本，切换绘图、选点复现和表格下载', async () => {
    const w = mount(Lab, { props: { route: 'diy', lessons: [] } });
    try {
      const examples = w
        .findAll('.challenges a')
        .map((a) => a.attributes('href')?.slice(1) ?? '');
      for (const bench of ['gas-law', 'optical-disc']) {
        const route = examples.find((key) =>
          key.startsWith('diy/compare/' + bench + '/'),
        );
        if (!route) {
          throw new Error('缺少对照任务');
        }
        await w.setProps({ route });
        const record = () => w.get('.diy .record').trigger('click');
        await record();
        expect(w.find('.comparison .plot-pair').exists()).toBe(false);
        await w.get('.comparison .pair button:last-child').trigger('click');
        await record();
        expect(
          w.get('.comparison header button:last-child').attributes('disabled'),
        ).toBeUndefined();
        await w.get('.comparison .plot-pair').trigger('click');
        expect(w.findAll('.comparison .dot')).toHaveLength(2);
        await w
          .get('.comparison .plot .details .heading:last-child button')
          .trigger('click');
        expect(w.find('.comparison .plot').exists()).toBe(false);
        expect(
          w.get('.comparison header button:last-child').attributes('disabled'),
        ).toBeUndefined();
      }
      expect(
        noteEntries(sessionStorage.getItem(journalKey) ?? ''),
      ).toHaveLength(4);
      await w.get('.notebook > .book').trigger('click');
      await w.get('.memo textarea').setValue('不应导出此笔记');
      await w.get('.plot-toggle').trigger('click');
      expect(w.findAll('.plot .dot')).toHaveLength(2);
      await w.get('[aria-label="绘图实验"]').setValue('gas-law');
      expect(w.get('.plot .caption').text()).toContain('体积');
      await w.get('.plot .dot:last-child').trigger('keydown', { key: 'Enter' });
      expect(w.get('.plot .details').text()).toContain('50 mL');
      await w.get('.plot .options label:nth-child(3) input').setValue(true);
      expect(w.get('.plot .caption').text()).toContain('1 / ');
      expect(w.get('.plot .details').text()).toContain('50 mL');
      const save = vi
        .spyOn(lessonLog, 'downloadLesson')
        .mockImplementation(() => {});
      await w.get('.plot .save').trigger('click');
      expect(save).toHaveBeenCalledOnce();
      const text = save.mock.calls[0]?.[1] ?? '';
      expect(text).toContain('0.02,100,');
      expect(text).not.toContain('不应导出');
      expect(text).not.toContain('optical-disc');
      await w.get('.plot .details .heading:last-child button').trigger('click');
      expect(w.getComponent(Plot).emitted('open')?.[0]).toEqual([gas(50)]);
    } finally {
      w.unmount();
    }
  });
});
