import { mount } from '@vue/test-utils';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { masses } from '../guide/displacement';
import { extensionFromLesson } from '../guide/extension';
import Lab from '../guide/lab.vue';
import { manometerFromLesson } from '../guide/manometer';
import { journalKey, noteEntries, pairLink } from '../guide/notebook';
import { plotLines } from '../guide/plot';
import {
  draftKey,
  draftLimit,
  freshProgress,
  parseTask,
  restoreProgress,
  saveProgress,
  taskAddress,
  taskLink,
} from '../guide/task';
import * as lessonLog from '../workshop/lesson-log';

const urls = [1, 2, 3, 4, 5, 6].map((v) => extensionFromLesson('hooke', v, 50));
const question = '挂重加倍，伸长量如何变化？';
function cleanup() {
  vi.restoreAllMocks();
  sessionStorage.removeItem(draftKey);
  sessionStorage.removeItem(journalKey);
}
beforeEach(cleanup);
afterEach(cleanup);
function lab(route = 'diy') {
  return mount(Lab, { props: { route, lessons: [] } });
}

describe('课堂多组探究', () => {
  it('保留两组旧地址，复杂问题和六组条件能按原顺序分享', () => {
    const pair = pairLink([
      manometerFromLesson(10, 1000),
      manometerFromLesson(20, 1000),
    ]);
    const old = parseTask(pair.slice(1));
    expect(taskLink(old?.urls ?? [])).toBe(pair);
    const title = 'A+B 与 C # 改变 25% & ~ ? <标记>，哪组更大？';
    for (const n of [2, 3, 4, 5, 6]) {
      const group = urls.slice(0, n);
      const link = taskLink(group, title);
      const hash = new URL(link, 'https://example.org/high-school').hash;
      expect(parseTask(hash.slice(1))).toEqual({
        urls: group,
        question: title,
      });
    }
    expect(parseTask(taskLink(urls).slice(1))?.urls).toEqual(urls);
    const link = taskLink(urls, question);
    expect(
      taskAddress(
        { urls, question },
        'https://example.org/high-school?from=teacher#diy',
      ),
    ).toBe('https://example.org/high-school' + link);
    for (const bad of [
      link + '#',
      link + '?q=x',
      link + '&result=3',
      link.split('?')[0] + '?q=%ZZ',
      '#diy/task/constructor/1/2~constructor/2/2',
      '#diy/task/a~b',
    ]) {
      expect(parseTask(bad.slice(1))).toBeUndefined();
    }
    for (const group of [
      [...urls, extensionFromLesson('hooke', 7, 50)],
      urls.slice(0, 1),
      [...urls.slice(1), ...urls.slice(2, 3)],
      [...urls.slice(1), manometerFromLesson(20, 1000)],
    ]) {
      expect(taskLink(group)).toBe('');
    }
    expect(taskLink(urls, '字'.repeat(101))).toBe('');
  });
  it('同一实验按顺序编辑公开问题，分享不带读数或笔记，修改后旧链接失效提示清除', async () => {
    const entries = urls.map((url, i) => ({
      url,
      condition: '条件' + i,
      result: '答案',
      reflection: '仅本机',
    }));
    sessionStorage.setItem(journalKey, JSON.stringify(entries));
    const w = lab();
    try {
      await w.get('.notebook > .book').trigger('click');
      for (const btn of w.findAll('.pages article button[aria-pressed]')) {
        await btn.trigger('click');
      }
      await w.get('[aria-label="探究问题"]').setValue(question);
      await w.get('[aria-label="B 组前移"]').trigger('click');
      await w.get('.compare .actions button:last-child').trigger('click');
      const address = w.get<HTMLInputElement>('.compare input').element.value;
      const order = [
        ...urls.slice(1, 2),
        ...urls.slice(0, 1),
        ...urls.slice(2),
      ];
      expect(parseTask(new URL(address).hash.slice(1))).toEqual({
        urls: order,
        question,
      });
      expect(decodeURIComponent(address)).not.toMatch(/答案|仅本机/);
      await w.get('[aria-label="探究问题"]').setValue('改题');
      expect(w.find('.compare input').exists()).toBe(false);
    } finally {
      w.unmount();
    }
  });
  it('三项测量挑战能还原全部配置，且三个测点均能进入同一张图', async () => {
    const w = lab();
    try {
      const tasks = w
        .findAll('.measure-tasks a')
        .map((link) => link.attributes('href')?.slice(1) ?? '');
      expect(tasks).toEqual([
        'diy/task/spring',
        'diy/task/wire',
        'diy/task/density',
      ]);
      for (const route of tasks) {
        const task = parseTask(route);
        if (!task) {
          throw new Error('无效示例 ' + route);
        }
        expect(task.urls).toHaveLength(3);
        expect(
          plotLines(task.urls).some((line) => line.points.length === 3),
        ).toBe(true);
        await w.setProps({ route });
        await w.get('.comparison .copy-task').trigger('click');
        const link = w.get<HTMLInputElement>('[aria-label="课堂任务链接"]')
          .element.value;
        expect(new URL(link).hash).toBe('#' + route);
        expect(w.get('.comparison .prompt').text()).toBe(task.question);
        expect(w.findAll('.comparison .pair button')).toHaveLength(3);
        expect(w.find('.comparison .plot-pair').exists()).toBe(false);
      }
    } finally {
      w.unmount();
    }
  });
  it('在问题和弹簧测量台间跳转不会清空估读，逐组核对伸长量并记录', async () => {
    const w = lab('diy/task/spring');
    try {
      const nav = w.get<HTMLElement>('.experiment-nav');
      const focusBench = vi.spyOn(nav.element, 'focus');
      const focusTask = vi.spyOn(
        w.get<HTMLElement>('.comparison').element,
        'focus',
      );
      await w.get('.comparison .to-bench').trigger('click');
      await w.vm.$nextTick();
      expect(focusBench).toHaveBeenCalled();
      for (const stretch of [2, 4, 6]) {
        expect(nav.text()).toContain(stretch * 50 + ' g');
        await w.get('.extension input[type="checkbox"]').setValue(true);
        await w.get('[aria-label="空载示数"]').setValue('10');
        await nav.get('button').trigger('click');
        await w.vm.$nextTick();
        expect(focusTask).toHaveBeenCalled();
        await w
          .get('.comparison .pair button[aria-pressed="true"]')
          .trigger('click');
        await w.get('[aria-label="挂码示数"]').setValue(String(10 + stretch));
        await w.get('[aria-label="伸长量"]').setValue(String(stretch));
        expect(w.get('.exercise').text()).toContain('正确');
        await w.get('.extension .reveal').trigger('click');
        await w.get('.extension .record').trigger('click');
        if (stretch < 6) {
          await w.get('.comparison .next').trigger('click');
        }
      }
      await w.get('.comparison .plot-pair').trigger('click');
      expect(w.findAll('.comparison .dot')).toHaveLength(3);
    } finally {
      w.unmount();
    }
  });
  it('按任务指定的三种截面积读测微器、接通电表，在图上比较铜丝电阻', async () => {
    const w = lab('diy/task/wire');
    try {
      for (const [index, [base, ticks]] of (
        [
          [0.5, 0.5],
          [0.5, 21.4],
          [1, 0.9],
        ] as const
      ).entries()) {
        const click = (selector: string) =>
          w.get('.wire-gauge .' + selector).trigger('click');
        await click('tighten');
        await w.get('.wire-gauge .base').setValue(String(base));
        await w.get('.wire-gauge .ticks').setValue(String(ticks));
        await click('left');
        await click('right');
        await click('record');
        expect(w.get('.comparison progress').attributes('value')).toBe(
          String(index + 1),
        );
        if (index < 2) {
          await w.get('.comparison .next').trigger('click');
        }
      }
      await w.get('.comparison .plot-pair').trigger('click');
      expect(w.findAll('.comparison .dot')).toHaveLength(3);
      for (const result of ['0.7 Ω', '0.35 Ω', '0.175 Ω']) {
        expect(w.get('.comparison .pair').text()).toContain(result);
      }
    } finally {
      w.unmount();
    }
  });
  it('逐组称量干样、排水和计算密度，下载三组对照报告', async () => {
    const w = lab('diy/task/density');
    try {
      const input = (name: string, n: number) =>
        w.get('.displacement [aria-label="' + name + '"]').setValue(String(n));
      const click = (name: string) =>
        w.get('.displacement .' + name).trigger('click');
      for (const [index, mass] of [54, 78, 89].entries()) {
        await click('zero');
        await click('load');
        let remaining = mass;
        for (const [i, weight] of masses.entries()) {
          if (weight <= remaining) {
            await w.findAll('.displacement .weight')[i]?.trigger('click');
            remaining -= weight;
          }
        }
        await input('游码', remaining * 5);
        await input('称量结果', mass);
        await click('transfer');
        await input('量筒初读', 25);
        await click('start');
        await click('immerse');
        await input('量筒终读', 35);
        await input('排水体积', 10);
        await input('样品密度', mass / 10);
        await click('record');
        expect(w.get('.comparison progress').attributes('value')).toBe(
          String(index + 1),
        );
        if (index < 2) {
          await w.get('.comparison .next').trigger('click');
        }
      }
      await w.get('.comparison .plot-pair').trigger('click');
      expect(w.findAll('.comparison .dot')).toHaveLength(3);
      const save = vi
        .spyOn(lessonLog, 'downloadLesson')
        .mockImplementation(() => {});
      await w.get('.comparison header button:last-child').trigger('click');
      const report = save.mock.calls[0]?.[1] ?? '';
      for (const text of [
        '5.4 g/cm³',
        '7.8 g/cm³',
        '8.9 g/cm³',
        '#diy/task/density',
      ]) {
        expect(report).toContain(text);
      }
    } finally {
      w.unmount();
    }
  });
  it('中途刷新可恢复当前组和预测，完成后只导出指定的六组，再做一次保留实验本', async () => {
    const route = taskLink(urls, question).slice(1);
    const w = lab(route);
    try {
      await w.get('.comparison label input').setValue('预测一');
      await w.get('.extension .record').trigger('click');
      await w.get('.comparison .next').trigger('click');
      expect(w.get('.comparison progress').attributes('value')).toBe('1');
    } finally {
      w.unmount();
    }
    const resumed = lab(route);
    try {
      await resumed.vm.$nextTick();
      expect(
        resumed.get<HTMLInputElement>('.comparison label input').element.value,
      ).toBe('预测一');
      expect(
        resumed.get('.comparison .pair button[aria-pressed="true"]').text(),
      ).toContain('B 组');
      const record = () => resumed.get('.extension .record').trigger('click');
      for (let index = 1; index < 6; index++) {
        expect(
          resumed
            .get('.comparison header button:last-child')
            .attributes('disabled'),
        ).toBeDefined();
        await record();
        if (index < 5) {
          await resumed.get('.comparison .next').trigger('click');
        }
      }
      expect(resumed.get('.comparison progress').attributes('value')).toBe('6');
      await resumed
        .get('.comparison label:last-child input')
        .setValue('结论一');
      await resumed.get('.comparison .plot-pair').trigger('click');
      expect(resumed.findAll('.comparison .dot')).toHaveLength(6);
      const save = vi
        .spyOn(lessonLog, 'downloadLesson')
        .mockImplementation(() => {});
      await resumed
        .get('.comparison header button:last-child')
        .trigger('click');
      const report = save.mock.calls[0]?.[1] ?? '';
      for (const text of [
        ...urls,
        'A 组',
        'F 组',
        question,
        '预测一',
        '结论一',
      ]) {
        expect(report).toContain(text);
      }
      await resumed.get('.comparison .restart').trigger('click');
      await resumed.get('.comparison .clear-task').trigger('click');
      expect(resumed.find('.comparison .plot-pair').exists()).toBe(false);
      expect(resumed.get('.comparison progress').attributes('value')).toBe('0');
      expect(restoreProgress({ urls, question })).toBeUndefined();
      expect(
        noteEntries(sessionStorage.getItem(journalKey) ?? ''),
      ).toHaveLength(6);
    } finally {
      resumed.unmount();
    }
  });
  it('草稿按问题、顺序和装置隔离，损坏记录或超限不会阻止继续做题', () => {
    const task = { urls, question };
    const progress = { ...freshProgress(task), active: 2, prediction: '预测' };
    sessionStorage.setItem(draftKey, '无效内容');
    expect(restoreProgress(task)).toBeUndefined();
    expect(saveProgress(task, progress)).toBe(true);
    expect(restoreProgress(task)).toEqual(progress);
    expect(
      restoreProgress({ urls: urls.toReversed(), question }),
    ).toBeUndefined();
    expect(restoreProgress({ urls, question: '不同问题' })).toBeUndefined();
    for (let i = 0; i < draftLimit; i++) {
      saveProgress({ urls, question: '另一个任务' + i }, progress);
    }
    expect(restoreProgress(task)).toBeUndefined();
    sessionStorage.setItem(
      draftKey,
      JSON.stringify([
        { id: taskLink(urls, question), progress: { ...progress, active: 7 } },
      ]),
    );
    expect(restoreProgress(task)).toBeUndefined();
  });
});
