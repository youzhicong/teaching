import { flushPromises, mount } from '@vue/test-utils';

import { afterEach, assert, describe, expect, it, vi } from 'vitest';

import Lab from '../guide/lab.vue';
import { missions } from '../guide/missions';
import { journalKey, validNoteLink } from '../guide/notebook';
import { readReport } from '../guide/reports';
import {
  assignments,
  defaultRotation,
  itinerary,
  maxStops,
  maxTeams,
  readRotation,
  rotationHash,
  shortage,
  stationStock,
  stopIndex,
} from '../guide/rotation';
import { draftKey, electricTasks } from '../guide/task';
import { rotationSheet } from '../guide/worksheet';
import * as log from '../workshop/lesson-log';

const path = 'diy/rotation/6/8/emf,faraday,ac';
const lab = (route: string) => mount(Lab, { props: { route, lessons: [] } });
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  for (const key of [
    journalKey,
    draftKey,
    draftKey + '#' + path + '/1',
    draftKey + '#' + path + '/2',
  ]) {
    sessionStorage.removeItem(key);
  }
});
describe('分站轮换', () => {
  it('所有组数和站数下，每组每轮有且仅有一站，走遍所有站且各站人数之差至多一组', () => {
    for (let n = 2; n <= maxStops; n++) {
      for (let groups = 1; groups <= maxTeams; groups++) {
        const plan = { stops: missions.slice(0, n), groups, minutes: 10 };
        expect(readRotation(rotationHash(plan).slice(1))?.plan).toEqual(plan);
        for (let round = 1; round <= n; round++) {
          const stations = assignments(plan, round);
          const counts = stations.map((s) => s.teams.length);
          expect(Math.max(...counts) - Math.min(...counts)).toBeLessThanOrEqual(
            1,
          );
          expect(new Set(stations.flatMap((s) => s.teams)).size).toBe(groups);
          expect(counts.reduce((a, b) => a + b, 0)).toBe(groups);
        }
        for (let team = 1; team <= groups; team++) {
          expect(
            new Set(plan.stops.map((_, i) => stopIndex(plan, team, i + 1)))
              .size,
          ).toBe(n);
        }
      }
    }
  });
  it('不接收未知、重复、空或越界任务以及尾随路径', async () => {
    for (const route of [
      path + '/1/4',
      path + '/7',
      path + '/1/0',
      path + '/edit/1',
      path + '?x=1',
      path + '/1/1/more',
      path + '/0',
      path + '/02',
      path + '/1.5',
      path + '/',
      path + ',emf',
      path + ',constructor',
      path.replace('6/8', '0/8'),
      path.replace('6/8', '6/46'),
      'diy/rotation/6/8/emf',
      'diy/rotation/6/8/emf,ac,faraday,fall,tape,density,wire',
    ]) {
      expect(readRotation(route), route).toBeUndefined();
    }
    const w = lab(path + '/9');
    try {
      expect(w.get('[role="alert"]').text()).toContain('轮换链接不完整');
      expect(w.find('.comparison').exists()).toBe(false);
    } finally {
      w.unmount();
    }
  });
  it('同名器材汇总，各站按最大同时组数备料，空白和零库存分别处理', () => {
    const plan = { ...defaultRotation(), groups: 7 };
    expect(stationStock(plan).find((s) => s.name === '导线')).toMatchObject({
      total: 9,
      perStop: [3, 3, 3],
    });
    expect(shortage(9, '0')).toBe(9);
    expect(shortage(9, '12')).toBe(0);
    for (const text of ['', '-1', '   ', '2.5', '1e3', '55555']) {
      expect(shortage(9, text)).toBeUndefined();
    }
    const sheet = rotationSheet(
      plan,
      { 导线: '3', 电池: '<b>' },
      'https://example.org/?secret=1',
    );
    expect(sheet).not.toContain('secret');
    const doc = new DOMParser().parseFromString(sheet, 'text/html');
    expect(doc.querySelector('a')?.getAttribute('href')).toBe(
      'https://example.org/' + rotationHash(plan),
    );
    expect(doc.querySelectorAll('section')).toHaveLength(3);
    const row = [...doc.querySelectorAll('main tr')].find(
      (r) => r.querySelector('th')?.textContent === '导线',
    );
    expect(row?.lastElementChild?.textContent).toBe('6');
  });
  it('可在 21 个预设中选站和重排，更改参数后移除过期链接，学生链接不带库存', async () => {
    const w = lab('diy');
    try {
      expect(w.get('.tour-card a').attributes('href')).toBe('#diy/rotation');
      const samples = w
        .findAll('.tour-card a')
        .map((a) => a.attributes('href'));
      expect(samples).toContain('#' + path);
      expect(samples).toContain('#diy/rotation/6/8/wave,resonance,doppler');
      await w.setProps({ route: 'diy/rotation' });
      expect(w.findAll('.choices button')).toHaveLength(21);
      await w.get('[aria-label="全班组数"]').setValue('7');
      await w.get('[aria-label="每轮分钟"]').setValue('9');
      await w.get('[aria-label="已有导线"]').setValue('2');
      expect(w.get('tr.short td:last-child').text()).toBe('7');
      const save = vi.spyOn(log, 'downloadLesson').mockImplementation(() => {});
      await w.get('button.print').trigger('click');
      expect(save.mock.calls[0]?.[1]).toContain('7 个小组 · 3 站');
      await w.get('.share').trigger('click');
      await flushPromises();
      const address = w.get<HTMLInputElement>('[aria-label="全班轮换链接"]')
        .element.value;
      expect(new URL(address).hash).toBe('#diy/rotation/7/9/emf,faraday,ac');
      await w.get('[aria-label="前移看感应方向"]').trigger('click');
      expect(w.find('.share-box').exists()).toBe(false);
      await w.get('[data-task="ac"]').trigger('click');
      expect(w.get('.actions .primary').attributes('href')).toBe(
        '#diy/rotation/7/9/faraday,emf',
      );
      expect(w.get('[data-task="emf"]').attributes('disabled')).toBeDefined();
      for (const slug of ['fall', 'projectile', 'tape', 'wire']) {
        await w.get('[data-task="' + slug + '"]').trigger('click');
      }
      expect(
        w.get('[data-task="density"]').attributes('disabled'),
      ).toBeDefined();
      expect(w.findAll('.cards article')).toHaveLength(6);
    } finally {
      w.unmount();
    }
  });
  it('投屏计时可以暂停，倒计时结束不强制跳转，换轮恢复完整时长，离开后清理', async () => {
    vi.useFakeTimers();
    const w = lab(path);
    try {
      expect(w.get('.cards strong').text()).toContain('1、4');
      await w.get('.timer').trigger('click');
      await vi.advanceTimersByTimeAsync(10_000);
      expect(w.get('[role="timer"]').text()).toBe('07:50');
      await w.get('.timer').trigger('click');
      await vi.advanceTimersByTimeAsync(5000);
      expect(w.get('[role="timer"]').text()).toBe('07:50');
      await w.get('.timer').trigger('click');
      await vi.advanceTimersByTimeAsync(470_000);
      expect(w.get('.rotation [role="status"]').text()).toContain('本轮时间到');
      await w.get('.next-round').trigger('click');
      expect(w.get('[role="timer"]').text()).toBe('08:00');
      expect(w.get('.cards strong').text()).toContain('3、6');
      await w.get('.timer').trigger('click');
    } finally {
      w.unmount();
    }
    expect(vi.getTimerCount()).toBe(0);
  });
  it('三站依次完成读数、拟合和报告，切换学生组号与单项任务时隔离草稿', async () => {
    const w = lab(path + '/1');
    const save = vi.spyOn(log, 'downloadLesson').mockImplementation(() => {});
    const enter = (label: string, value: number) =>
      w.get('[aria-label="' + label + '"]').setValue(String(value));
    const click = (selector: string) => w.get(selector).trigger('click');
    try {
      expect(
        itinerary(defaultRotation(), 2).map((v) => v.mission.slug),
      ).toEqual(['faraday', 'ac', 'emf']);
      for (const [j, bench] of ['cell-meter', 'flux', 'scope'].entries()) {
        const route = path + '/1/' + (j + 1);
        expect(w.get('.cards a[href="#' + route + '"]').text()).toContain(
          '进入实验',
        );
        await w.setProps({ route });
        expect(w.get('.tour-bar').text()).toContain('第 1 组');
        for (let i = 0; i < 3; i++) {
          const current = [5, 0, -5][i] ?? 0;
          switch (bench) {
            case 'cell-meter':
              await click('.cell-meter .power');
              await enter('电流表示数', [0.2, 0.5, 0.8][i] ?? 0);
              await enter('路端电压', [1.4, 1.25, 1.1][i] ?? 0);
              break;
            case 'flux':
              await click('.flux .advance');
              await enter('平均电动势', current);
              break;
            case 'scope':
              await click('.scope .run');
              await click('.scope .freeze');
              await enter('读数游标', 5 * (i + 1));
              await enter('瞬时电流', current);
          }
          await click('.' + bench + ' .record');
          expect(w.get('.comparison progress').attributes('value')).toBe(
            String(i + 1),
          );
          if (i < 2) {
            await click('.comparison .next');
          }
        }
        await click('.plot-pair');
        await w.get('[aria-label="拟合直线"]').setValue(true);
        const hint = w.get('.plot .hint').text();
        expect(hint).toContain(
          ['r ≈ 0.5 Ω', 'N ≈ 100 匝', '恰好共线'][j] ?? '',
        );
        expect(
          w.get<HTMLSelectElement>('[aria-label="实验小组"]').element.disabled,
        ).toBe(true);
        await click('.comparison .download');
        const text = save.mock.calls[j]?.[1] ?? '';
        const submitted = readReport(text);
        assert.isDefined(submitted);
        expect(submitted.team).toBe('1');
        expect(submitted.task.urls).toEqual(electricTasks[j]?.urls);
        expect(submitted.task.urls.every((url) => validNoteLink(url))).toBe(
          true,
        );
        expect(text).not.toContain('/rotation/');
        if (bench === 'scope') {
          await w.get('[aria-label="叠加理论波形"]').setValue(true);
          expect(w.get('.wave-panel').text()).toContain('3.536 A');
          expect(w.get('.wave-panel').text()).toContain('2.500 A');
          await enter('波形对照时刻', 12.5);
          expect(w.get('.wave-panel').text()).toContain('-3.536 A');
          expect(w.findAll('.plot .dot')).toHaveLength(3);
          await click('.plot .print-chart');
          const page = new DOMParser().parseFromString(
            save.mock.calls.at(-1)?.[1] ?? '',
            'text/html',
          );
          expect(page.querySelector('svg .waveform')).toBeTruthy();
          expect(page.querySelector('svg .wave-probe')).toBeNull();
          await click('.plot .save');
          expect(save.mock.calls.at(-1)?.[1]?.split('\r\n')).toHaveLength(4);
          await w.get('[aria-label="横轴平方"]').setValue(true);
          expect(w.find('.wave-panel').exists()).toBe(false);
          expect(w.find('.plot .waveform').exists()).toBe(false);
        }
        await w.setProps({ route: path + '/1' });
        expect(w.get('.rotation progress').attributes('value')).toBe(
          String(j + 1),
        );
      }
      await w.setProps({ route: path + '/2/3' });
      expect(w.get('.comparison progress').attributes('value')).toBe('0');
      await w.setProps({ route: 'diy/task/emf' });
      expect(w.get('.comparison progress').attributes('value')).toBe('0');
      await w.setProps({ route: path + '/1/1' });
      expect(w.get('.comparison progress').attributes('value')).toBe('3');
    } finally {
      w.unmount();
    }
  });
});
