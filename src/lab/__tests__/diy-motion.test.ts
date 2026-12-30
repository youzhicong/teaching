import type { Lesson } from '@/api/teaching/model';

import { mount, shallowMount } from '@vue/test-utils';

import { afterEach, assert, describe, expect, it, vi } from 'vitest';

import { kit } from '../guide/kits';
import Lab from '../guide/lab.vue';
import { fitSummary, linearFit, plotHint } from '../guide/line-fit';
import { motion, preset } from '../guide/missions';
import { journalKey, noteKey, validNoteLink } from '../guide/notebook';
import { plotCsv, plotLines, transformLine } from '../guide/plot';
import { readReport } from '../guide/reports';
import { shelfLink } from '../guide/shelf';
import Station from '../guide/station.vue';
import { draftKey, motionTasks, parseTask } from '../guide/task';
import * as log from '../workshop/lesson-log';

afterEach(() => {
  vi.restoreAllMocks();
  sessionStorage.removeItem(journalKey);
  sessionStorage.removeItem(draftKey);
});
describe('运动测量与拟合', () => {
  it('三套器材和课例参数可直接带入运动实验台', async () => {
    for (const m of motion) {
      const task = preset(m);
      const lesson: Lesson = {
        lessonId: 1,
        scene: m.scene,
        title: m.name,
        book: '',
        stage: '高中',
        subject: '物理',
        summary: '',
        published: true,
      };
      const picked = kit(m.scene);
      const first = task.urls[0] ?? '';
      const bench = noteKey(first);
      const w = mount(Lab, { props: { route: 'diy', lessons: [lesson] } });
      const station = shallowMount(Station, {
        props: {
          lesson,
          picked,
          point: {
            a: m.values[0] ?? 0,
            b: m.fixed,
            clue: '',
            condition: '',
            result: '',
          },
        },
      });
      try {
        await w.get('.bench-groups button:last-child').trigger('click');
        expect(
          w.get('.bench-list a[href="#diy/' + bench + '"]').text(),
        ).toBeTruthy();
        await w.setProps({ route: shelfLink(picked).slice(1) });
        const selector = ' a[href^="#diy/' + bench + '/"]';
        expect(
          validNoteLink(
            w.get('.mix-option' + selector).attributes('href') ?? '',
          ),
        ).toBe(true);
        expect(station.get('.view-switch' + selector).attributes('href')).toBe(
          first,
        );
      } finally {
        w.unmount();
        station.unmount();
      }
    }
  });
  it('少于三个独立横坐标不拟合，常量纵轴不显示虚假的相关性', () => {
    const points = [0, 1, 2].map((x) => ({ x, y: 0.1, url: String(x) }));
    const high = points[2];
    assert.isDefined(high);
    expect(linearFit(points.slice(0, 2))).toBeUndefined();
    expect(linearFit([high, high, ...points.slice(1)])).toBeUndefined();
    expect(linearFit([...points, { ...high, x: Number.NaN }])).toBeUndefined();
    const constant = linearFit(points);
    assert.isDefined(constant);
    expect(constant.slope).toBe(0);
    expect(constant.r2).toBeUndefined();
    expect(fitSummary(constant)).toContain('不适用');
    const noisy = points.map((p) => ({ ...p, y: p.x ** 2 }));
    const fit = linearFit(noisy);
    assert.isDefined(fit);
    assert.isDefined(noisy[1]);
    expect(fit.slope).toBeCloseTo(2);
    expect(fit.intercept).toBeCloseTo(-1 / 3);
    expect(fit.r2).toBeCloseTo(12 / 13);
    expect(fit.residual(noisy[1])).toBeCloseTo(-2 / 3);
    expect(fitSummary(fit)).toContain(' − 0.333333');
  });
  it('变换不改动原始读数，切换变量后不沿用上一次的物理解释', () => {
    const fall = plotLines(parseTask('diy/task/fall')?.urls ?? [])[0];
    assert.isDefined(fall);
    const line = transformLine(fall, false, false, true);
    expect(line.points.map((p) => p.x)).toEqual([0.25, 1, 2.25]);
    expect(fall.points.map((p) => p.x)).toEqual([0.5, 1, 1.5]);
    const fit = linearFit(line.points);
    assert.isDefined(fit);
    expect(fit.slope).toBeCloseTo(4.9);
    expect(plotHint(line, fit)).toContain('9.8 m/s²');
    expect(plotHint({ ...line, x: '重力加速度（m/s²）' }, fit)).toBe('');
    expect(plotHint(transformLine(fall, false, true, true), fit)).toBe('');
    const reversed = transformLine(fall, true, false, true);
    expect(reversed.x).toContain('1 / ');
    expect(reversed.points[0]?.url).toBe(fall.points.at(-1)?.url);
    const signed = {
      ...fall,
      points: fall.points.map((p) => ({ ...p, x: p.x - 1 })),
    };
    expect(transformLine(signed, false, false, true)).toEqual(signed);
    expect(plotCsv(fall)).not.toContain('拟合值');
    expect(plotCsv(line, fit)).toContain('0.25,1.225,1.225,0,');
  });
  it.each([
    ['fall', 'free-drop', '9.8 m/s²'],
    ['projectile', 'flight', '6 m/s'],
    ['tape', 'tape', '0.5 s'],
  ])(
    '%s 在学生端逐组测量、拟合、导出、复现实验并导回报告',
    async (slug, bench, result) => {
      const w = mount(Lab, { props: { route: 'diy', lessons: [] } });
      try {
        const path = '#diy/task/' + slug;
        expect(w.findAll('.task-rows a[href^="#diy/task/"]')).toHaveLength(27);
        expect(
          w.get('.motion-tasks a[href="' + path + '"]').text(),
        ).toBeTruthy();
        const task = motionTasks.find((t) => t.url === path);
        assert.isDefined(task);
        await w.setProps({ route: path.slice(1) });
        const click = (name: string) =>
          w.get('.' + bench + ' .' + name).trigger('click');
        const enter = (name: string, value: number) =>
          w
            .get('.' + bench + ' [aria-label="' + name + '"]')
            .setValue(String(value));
        for (const [i, h] of [1.225, 4.9, 11.025].entries()) {
          if (bench === 'tape') {
            await click('power');
          }
          await click('advance');
          switch (bench) {
            case 'flight':
              await enter('水平位移', 3 * (i + 1));
              await enter('竖直位移', h);
              break;
            case 'free-drop':
              await enter('下落距离', h);
              break;
            case 'tape':
              await enter('每段间隔数', 25);
              await enter('AB 距离', 62.5 + i * 12.5);
              await enter('BC 距离', 87.5 + i * 37.5);
              await enter('加速度', i + 1);
          }
          await click('record');
          expect(w.get('.comparison progress').attributes('value')).toBe(
            String(i + 1),
          );
          if (i < 2) {
            await w.get('.comparison .next').trigger('click');
          }
        }
        await w.get('.comparison .plot-pair').trigger('click');
        expect(w.findAll('.comparison .dot')).toHaveLength(3);
        const toggle = (name: string) =>
          w.get('[aria-label="' + name + '"]').setValue(true);
        await w.get('.plot .dot:last-child').trigger('click');
        const condition = w.get('.plot .details p').text();
        await w.get('.plot .options label:nth-child(3) input').setValue(true);
        expect(w.get('.plot .details p').text()).toBe(condition);
        await w.get('.plot .options label:nth-child(3) input').setValue(false);
        if (bench === 'free-drop') {
          await toggle('横轴平方');
        }
        await toggle('拟合直线');
        expect(w.get('.plot .hint').text()).toContain(result);
        expect(w.get('.plot .fit-result').text()).toContain('R² = 1');
        const save = vi
          .spyOn(log, 'downloadLesson')
          .mockImplementation(() => {});
        await w.get('.plot .print-chart').trigger('click');
        const sheet = new DOMParser().parseFromString(
          save.mock.calls[0]?.[1] ?? '',
          'text/html',
        );
        expect(sheet.querySelectorAll('svg .pin')).toHaveLength(3);
        expect(sheet.querySelector('svg .regression')).toBeTruthy();
        expect(
          sheet.querySelector('script,svg [role="button"],svg .mark'),
        ).toBeNull();
        expect(sheet.querySelectorAll('tbody tr')).toHaveLength(3);
        expect(sheet.body.textContent).toContain(result);
        await w.get('.plot .save').trigger('click');
        const csv = save.mock.calls[1]?.[1] ?? '';
        expect(csv).toContain('残差');
        for (const url of task.urls) {
          expect(csv).toContain(url);
        }
        if (bench === 'flight') {
          await w.get('[aria-label="纵轴"]').setValue('竖直位移（m）');
          expect(w.find('.plot .regression').exists()).toBe(false);
          await toggle('横轴平方');
          await toggle('拟合直线');
          expect(w.get('.plot .hint').text()).toContain('9.8 m/s²');
        }
        await w
          .get('.plot .details .heading:last-child button')
          .trigger('click');
        expect(w.find('.comparison .plot').exists()).toBe(false);
        await w.get('[aria-label="实验小组"]').setValue('5');
        await w.get('.comparison header button:last-child').trigger('click');
        const report = readReport(save.mock.calls[2]?.[1] ?? '');
        expect(report?.team).toBe('5');
        expect(report?.task.urls).toEqual(task.urls);
        expect(report?.results).toHaveLength(3);
      } finally {
        w.unmount();
      }
    },
  );
});
