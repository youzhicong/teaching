import type { Lesson } from '@/api/teaching/model';

import { mount } from '@vue/test-utils';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { cartsFromLesson } from '../guide/carts';
import { displacementFromLesson } from '../guide/displacement';
import { experiment } from '../guide/experiment';
import { extensionFromLesson } from '../guide/extension';
import { gasFromLesson } from '../guide/gas';
import Lab from '../guide/lab.vue';
import { lightLink, lightSetup } from '../guide/light';
import { manometerFromLesson } from '../guide/manometer';
import { mixtureLink, setup } from '../guide/mixture';
import {
  journalKey,
  noteCondition,
  noteEntries,
  noteReport,
  pairLink,
  parsePair,
  validNoteLink,
} from '../guide/notebook';
import { refractionFromLesson } from '../guide/refraction';
import { assemble, rigLink } from '../guide/rig';
import { slopeLink, slopeSetup } from '../guide/slope';
import { draftKey } from '../guide/task';
import { torqueFromLesson } from '../guide/torque';
import { wireGaugeFromLesson } from '../guide/wire-gauge';
import { wiringLink } from '../guide/wiring';
import { activities } from '../lessons';
import { layout } from '../wiring/board';
import * as lessonLog from '../workshop/lesson-log';

const first = manometerFromLesson(15, 1000);
const second = manometerFromLesson(30, 1000);
const link = pairLink([first, second]);
function reset() {
  sessionStorage.removeItem(journalKey);
  sessionStorage.removeItem(draftKey);
  vi.restoreAllMocks();
}
beforeEach(reset);
afterEach(reset);

describe('实验本与对照探究', () => {
  it('全部课例与十三个实验台的有效配置都能复现', () => {
    const scenes = [...Object.keys(activities), 'slice'];
    expect(scenes).toHaveLength(300);
    for (const scene of scenes) {
      const { pointA, pointB } = experiment(scene);
      for (const p of [pointA, pointB]) {
        const url = ['#diy', scene, p.a, p.b].join('/');
        expect(validNoteLink(url), url).toBe(true);
        expect(noteCondition(url), url).toBe(p.condition);
      }
    }
    for (const url of [
      gasFromLesson('boyle', 25, 100),
      displacementFromLesson('density', 78, 10),
      extensionFromLesson('hooke', 4, 50),
      wireGaugeFromLesson('resistivity', 8, 0.4),
      refractionFromLesson('totalreflection', 1.5, 1),
      cartsFromLesson('collision', 1, 4),
      torqueFromLesson(4),
      second,
      slopeLink(slopeSetup()),
      lightLink(lightSetup()),
      mixtureLink(setup('salt')),
      rigLink(assemble()),
      wiringLink(layout('series', 'diy')),
    ]) {
      expect(validNoteLink(url), url).toBe(true);
      expect(noteCondition(url), url).toBeTruthy();
      expect(validNoteLink(url + '/more')).toBe(false);
    }
  });
  it('只接受同一实验的两组不同条件，忽略损坏记录和外链', () => {
    expect(parsePair(link.slice(1))).toEqual([first, second]);
    for (const hash of [
      pairLink([first, first]),
      pairLink([first, torqueFromLesson(4)]),
      link + '~',
      link + '/more',
      link + '?redirect=1',
      '#diy/compare/constructor/1/1~constructor/2/2',
    ]) {
      expect(parsePair(hash.slice(1))).toBeUndefined();
    }
    const row = {
      url: first,
      condition: '探头',
      result: '1500 Pa',
      reflection: '我的观察',
    };
    const raw = JSON.stringify([
      row,
      row,
      null,
      { ...row, url: 'https://example.org/' },
      { ...row, url: second, reflection: '字'.repeat(501) },
    ]);
    expect(noteEntries(raw)).toEqual([row]);
    expect(noteEntries('损坏')).toEqual([]);
    const text = noteReport([row], () => '压强', 'https://example.org/#diy');
    expect(text).toContain('我的观察');
    expect(text).toContain('https://example.org/' + first);
  });
  it('从示例切换 A/B，拒绝将改动过的条件冒充 B 组，复原后可完成报告', async () => {
    const w = mount(Lab, { props: { lessons: [], route: 'diy' } });
    try {
      const links = w
        .findAll('.challenges a')
        .map((a) => a.attributes('href') ?? '');
      expect(links).toHaveLength(5);
      for (const url of links) {
        expect(parsePair(url.slice(1))).toBeDefined();
      }
      expect(links).toContain(link);
      await w.setProps({ route: link.slice(1) });
      const depth = () =>
        w.get<HTMLInputElement>('.manometer [aria-label="液面下深度"]');
      const record = () => w.get('.manometer .actions button').trigger('click');
      const report = () => w.get('.comparison header button:last-of-type');
      expect(depth().element.value).toBe('15');
      const conditions = w.get('.comparison .pair').text();
      expect(conditions).toContain('15 cm');
      expect(conditions).toContain('30 cm');
      expect(conditions).not.toContain('Pa');
      await w.get('.comparison input').setValue('猜想');
      await record();
      expect(w.get('.comparison .pair button').text()).toContain('1500 Pa');
      await w.get('.comparison .pair button:last-child').trigger('click');
      expect(depth().element.value).toBe('30');
      await depth().setValue('40');
      await record();
      expect(w.get('.comparison [role="alert"]').text()).toContain(
        '改变了指定条件',
      );
      expect(report().attributes('disabled')).toBeDefined();
      await w.get('.comparison header button:first-of-type').trigger('click');
      expect(depth().element.value).toBe('30');
      await record();
      expect(report().attributes('disabled')).toBeUndefined();
      expect(w.get('.comparison .pair button:last-child').text()).toContain(
        '3000 Pa',
      );
      expect(w.get<HTMLInputElement>('.comparison input').element.value).toBe(
        '猜想',
      );
      expect(w.get('.notebook .book').text()).toContain('3');
      const download = vi
        .spyOn(lessonLog, 'downloadLesson')
        .mockImplementation(() => {});
      await w
        .get('.comparison label:last-child input')
        .setValue('深度加倍，压强也加倍');
      await report().trigger('click');
      expect(download).toHaveBeenCalledOnce();
      const output = download.mock.calls[0]?.[1] ?? '';
      for (const fragment of [
        '1500 Pa',
        '3000 Pa',
        '猜想',
        '深度加倍，压强也加倍',
        first,
        second,
      ]) {
        expect(output).toContain(fragment);
      }
      expect(output).not.toContain('4000 Pa');
      await w.setProps({ route: 'diy/compare/unknown' });
      expect(w.find('.comparison').exists()).toBe(false);
      expect(w.get('[role="alert"]').text()).toContain('链接不完整');
    } finally {
      w.unmount();
    }
  });
  it('指定课例任务不覆盖课例原来的自由实验记录，当前学段未收录时给出提示', async () => {
    const route = pairLink(['#diy/lever/2/0', '#diy/lever/4/0']).slice(1);
    const lesson: Lesson = {
      scene: 'lever',
      title: '杠杆',
      stage: '初中',
      subject: '物理',
      summary: '',
      lessonId: 1,
      published: true,
      book: '',
    };
    const key = 'ganxue-diy-1-lever';
    const previous = '[[2,0],[6,0]]';
    sessionStorage.setItem(key, previous);
    const w = mount(Lab, {
      props: { lessons: [lesson], route },
      global: { stubs: { Viewer: true, EquipmentBoard: true } },
    });
    try {
      const record = () =>
        w.get('.station .result button.diy-primary').trigger('click');
      await record();
      await w.get('.comparison .pair button:last-child').trigger('click');
      await record();
      expect(
        w.get('.comparison header button:last-child').attributes('disabled'),
      ).toBeUndefined();
      expect(sessionStorage.getItem(key)).toBe(previous);
      expect(
        noteEntries(sessionStorage.getItem(journalKey) ?? ''),
      ).toHaveLength(2);
      await w.setProps({ lessons: [] });
      expect(w.find('.comparison').exists()).toBe(false);
      expect(w.get('[role="alert"]').text()).toContain('未收录');
    } finally {
      w.unmount();
      sessionStorage.removeItem(key);
    }
  });
  it('恢复笔记后能分享条件，链接不带结果或解释，移出时同步取消选择', async () => {
    const rows = [first, second, torqueFromLesson(2)].map((url) => ({
      url,
      condition: '条件',
      result: '读数',
      reflection: '',
    }));
    sessionStorage.setItem(journalKey, JSON.stringify(rows));
    const w = mount(Lab, { props: { lessons: [], route: 'diy' } });
    try {
      await w.get('.notebook > .book').trigger('click');
      await w.get('.memo textarea').setValue('只留在本地');
      expect(
        noteEntries(sessionStorage.getItem(journalKey) ?? '')[0]?.reflection,
      ).toBe('只留在本地');
      await w.get('.pages article button[aria-pressed]').trigger('click');
      expect(
        w
          .get('.pages article:last-child button[aria-pressed]')
          .attributes('disabled'),
      ).toBeDefined();
      await w
        .get('.pages article:nth-child(2) button[aria-pressed]')
        .trigger('click');
      await w.get('.compare .actions button:last-child').trigger('click');
      expect(
        new URL(w.get<HTMLInputElement>('.compare input').element.value).hash,
      ).toBe(link);
      await w.get('.memo button').trigger('click');
      expect(w.find('.compare input').exists()).toBe(false);
      expect(
        noteEntries(sessionStorage.getItem(journalKey) ?? ''),
      ).toHaveLength(2);
    } finally {
      w.unmount();
    }
  });
});
