import type { Lesson } from '@/api/teaching/model';

import { mount } from '@vue/test-utils';

import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  appendValue,
  changeVariable,
  controls,
  designFor,
  designPreview,
  spread,
} from '../guide/design';
import { designsKey, readDesigns } from '../guide/designs';
import { kit } from '../guide/kits';
import Lab from '../guide/lab.vue';
import { missions, preset } from '../guide/missions';
import { journalKey, noteKey } from '../guide/notebook';
import { shelfLink } from '../guide/shelf';
import {
  chemistryTasks,
  draftKey,
  parseTask,
  taskAddress,
  taskLink,
} from '../guide/task';
import { worksheet } from '../guide/worksheet';
import { activities } from '../lessons';
import * as log from '../workshop/lesson-log';

const all = [...Object.keys(activities), 'slice'];
const lessons: Lesson[] = [
  'titration',
  'enthalpy',
  'molar',
  'hooke',
  'tyndall',
  'pendulum',
].map((scene, i) => ({
  lessonId: i,
  stage: '高中',
  scene,
  title: ['滴定', '量热', '定容', '弹簧', '丁达尔效应', '单摆'][i] ?? '',
  book: '',
  published: true,
  summary: '',
  subject: i === 3 || i === 5 ? '物理' : '化学',
}));
const base = 'https://example.org/?from=student#diy/design';
function lab(route = 'diy') {
  return mount(Lab, { props: { route, lessons } });
}
afterEach(() => {
  localStorage.removeItem(designsKey);
  vi.restoreAllMocks();
  sessionStorage.removeItem(journalKey);
  sessionStorage.removeItem(draftKey);
});
describe('直接设计课堂任务', () => {
  it('浓度小数与等量点附近的 pH 保留和实验报告相同的精度', () => {
    const d = designFor('molar');
    d.fixed = '1';
    d.values = ['450', '490', '500'];
    expect(designPreview(d).lines?.[0]?.points.map((p) => p.y)).toEqual([
      0.00222, 0.00204, 0.002,
    ]);
    expect(
      designPreview(designFor('titration')).lines?.[0]?.points.map((p) => p.y),
    ).toEqual([3.9, 7, 10.1]);
  });
  it('本机存档与当前编辑独立，学生链接不含教师命名，删除需确认', async () => {
    const w = lab('diy/design/molar');
    const name = '周三备课';
    try {
      await w.get('#design-question').setValue('体积怎样改变浓度？');
      await w.get('[aria-label="本机任务名称"]').setValue(name);
      await w.get('.save-plan').trigger('submit');
      await w.get('#design-question').setValue('另一个问题');
      await w.get('[aria-label="本机任务名称"]').setValue(name);
      await w.get('.save-plan').trigger('submit');
      expect(w.get('aside [role="status"]').text()).toContain('同名');
      expect(w.findAll('.use-plan')).toHaveLength(1);
    } finally {
      w.unmount();
    }
    const reopened = lab('diy/design');
    try {
      await reopened.get('.use-plan').trigger('click');
      expect(reopened.get('aside .problem').text()).toContain(
        '体积怎样改变浓度',
      );
      expect(
        decodeURIComponent(reopened.get('aside a').attributes('href') ?? ''),
      ).not.toContain(name);
      await reopened.get('[aria-label="删除任务周三备课"]').trigger('click');
      expect(readDesigns(localStorage.getItem(designsKey) ?? '')).toHaveLength(
        1,
      );
      await reopened.get('.plans .tools button:nth-child(2)').trigger('click');
      expect(readDesigns(localStorage.getItem(designsKey) ?? '')).toHaveLength(
        0,
      );
    } finally {
      reopened.unmount();
    }
  });
  it('只恢复当前模型可复现的本机设计，过滤越界、损坏和重复数据', () => {
    const d = designFor('molar');
    const original = { name: '定容', draft: d };
    const raw = JSON.stringify([
      null,
      { name: '无效', draft: { ...d, scene: 'constructor' } },
      { name: '坏刻度', draft: { ...d, values: ['0', '50'] } },
      { name: '坏条件', draft: { ...d, change: 'y', values: ['20', '500'] } },
      original,
      original,
    ]);
    expect(readDesigns(raw)).toEqual([original]);
    expect(readDesigns('坏数据')).toEqual([]);
  });
  it('全库每节课的默认条件均可复现，可切换变量并按离散刻度补组', () => {
    expect(all).toHaveLength(300);
    const failed: string[] = [];
    for (const scene of all) {
      const draft = designFor(scene, false);
      const options = [draft];
      if (controls(draft).constant) {
        options.push(changeVariable(draft, draft.change === 'x' ? 'y' : 'x'));
      }
      for (const d of options) {
        const { limit } = controls(d);
        for (let n = d.values.length; n <= limit; n++) {
          const preview = designPreview(d);
          if (!preview.task || preview.task.urls.length !== n) {
            failed.push(
              scene +
                ' ' +
                d.change +
                ' ' +
                n +
                ' ' +
                (preview.error ?? '组数不符'),
            );
            break;
          }
          const url = taskLink(preview.task.urls, preview.task.question);
          expect(parseTask(url.slice(1)), scene).toEqual(preview.task);
          expect(preview.conditions?.every(Boolean), scene).toBe(true);
          appendValue(d);
        }
      }
    }
    expect(failed).toEqual([]);
  }, 20000);
  it('二十七项仪器实操默认链接与学生端短地址一致，调换变量后仍能绘图', () => {
    for (const mission of missions) {
      const defaults = preset(mission);
      const d = designFor(mission.scene);
      const pair = [d, changeVariable(d, d.change === 'x' ? 'y' : 'x')];
      for (const design of pair) {
        const preview = designPreview(design);
        if (!preview.task) {
          throw new Error(design.scene + preview.error);
        }
        if (design === d) {
          expect(taskAddress(preview.task, base)).toBe(
            'https://example.org/' + defaults.url,
          );
          expect(parseTask(defaults.url.slice(1))).toEqual(preview.task);
        }
        expect(preview.lines?.length, mission.name).toBeGreaterThan(0);
        expect(preview.lines?.[0]?.points.length).toBe(3);
      }
    }
  });
  it('校验重复组、空值、不同量程和精度，均分支持逆序与小数', () => {
    const d = designFor('titration');
    expect(spread(controls(d).variable, 5, 20.1, 19.9)).toEqual([
      '20.1',
      '20.05',
      '20',
      '19.95',
      '19.9',
    ]);
    for (const bad of ['', '20', '20.01', 'NaN', '-1', '41']) {
      expect(designPreview({ ...d, values: [bad, '20'] }).task).toBeUndefined();
    }
    expect(designPreview({ ...d, fixed: '20.01' }).error).toContain('酸液');
    const spring = designFor('hooke');
    expect(
      designPreview({ ...spring, values: ['200', '605'] }).error,
    ).toContain('600 g');
  });
  it('纸质任务单保留中文条件并将自填问题当作文字处理，链接不带来源或读数', () => {
    const task = {
      urls: chemistryTasks[0]?.urls ?? [],
      question: '<img src=x onerror="f()"> & 请预测',
    };
    const html = worksheet('titration', '滴定台', task, base);
    const doc = new DOMParser().parseFromString(html, 'text/html');
    expect(doc.querySelectorAll('tbody tr')).toHaveLength(3);
    expect(doc.querySelectorAll('img,script')).toHaveLength(0);
    expect(doc.body.textContent).toContain(task.question);
    expect(doc.body.textContent).not.toMatch(/3\.90|10\.10/);
    expect(doc.body.textContent).toContain('滴定管');
    const link = doc.querySelector('a')?.href ?? '';
    expect(new URL(link).search).toBe('');
    expect(parseTask(new URL(link).hash.slice(1))).toEqual(task);
  });
  it('直接组题、保存空白实验单、修改后撤下过期地址，再通过器材搜索选课', async () => {
    const w = lab('diy/design/molar');
    try {
      expect(w.get('aside a').attributes('href')).toContain('#diy/task/molar');
      await w.get('.append').trigger('click');
      await w.get('[aria-label="D 组条件"]').setValue('400');
      await w.get('#design-question').setValue('比较这四组浓度');
      await w.get('.reverse').trigger('click');
      await w.get('.designer .primary').trigger('click');
      const url = w.get<HTMLInputElement>('[aria-label="学生任务地址"]').element
        .value;
      const task = parseTask(new URL(url).hash.slice(1));
      expect(task?.question).toBe('比较这四组浓度');
      expect(task?.urls).toHaveLength(4);
      const save = vi.spyOn(log, 'downloadLesson').mockImplementation(() => {});
      await w.get('.sheet').trigger('click');
      expect(save.mock.calls[0]?.[1]).toContain('比较这四组浓度');
      await w.get('[aria-label="A 组条件"]').setValue('500');
      expect(w.find('[aria-label="学生任务地址"]').exists()).toBe(false);
      expect(w.get('.designer .primary').attributes('disabled')).toBeDefined();
      expect(w.get('aside [role="alert"]').text()).toContain('相同');
      await w.get('[aria-label="搜索设计课例"]').setValue('量热计');
      await w.get('.hit').trigger('click');
      expect(w.get('aside a').attributes('href')).toContain('#diy/task/heat');
      await w.get('[aria-label="任务课例"]').setValue('tyndall');
      await w.get('.append').trigger('click');
      expect(w.findAll('.groups select')).toHaveLength(3);
      expect(w.find('.append').exists()).toBe(false);
      expect(w.get('aside').text()).toContain('对照观察');
    } finally {
      w.unmount();
    }
  });
  it('化学分类和三套器材分别接入对应装置，切换分类可回到 37 台', async () => {
    const w = lab();
    try {
      expect(w.find('a[href="#diy/design"]').exists()).toBe(true);
      await w.get('.bench-groups button:nth-child(2)').trigger('click');
      expect(w.findAll('.bench-list a')).toHaveLength(7);
      for (const [i, scene] of ['titration', 'molar', 'enthalpy'].entries()) {
        const url = chemistryTasks[i]?.urls[0] ?? '';
        await w.setProps({ route: shelfLink(kit(scene)).slice(1) });
        const selector = '.mix-option a[href^="#diy/' + noteKey(url) + '/"]';
        const address = w.get(selector).attributes('href');
        expect(address).toBeTruthy();
      }
      await w.get('.bench-groups button').trigger('click');
      expect(w.findAll('.bench-list a')).toHaveLength(37);
    } finally {
      w.unmount();
    }
  });
});
describe('从化学课堂任务完成仪器实操', () => {
  it.each([
    {
      slug: 'titration',
      bench: 'titrate',
      values: [19.95, 20, 20.05],
      expected: ['pH 3.90', 'pH 7.00', 'pH 10.10'],
    },
    {
      slug: 'molar',
      bench: 'volumetric',
      values: [100, 250, 500],
      expected: ['0.25 mol/L', '0.1 mol/L', '0.05 mol/L'],
    },
    {
      slug: 'heat',
      bench: 'heat-cup',
      values: [50, 100, 200],
      expected: ['1.05 kJ', '2.1 kJ', '4.2 kJ'],
    },
  ])(
    '$slug 从实验室入口逐次操作并检验三组图表与报告',
    async ({ slug, bench, values, expected }) => {
      const w = lab();
      try {
        const path = '#diy/task/' + slug;
        const href =
          w.get('.chem-tasks a[href="' + path + '"]').attributes('href') ?? '';
        await w.setProps({ route: href.slice(1) });
        const click = (name: string) =>
          w.get('.' + bench + ' .' + name).trigger('click');
        const enter = (name: string, v: string) =>
          w.get('.' + bench + ' [aria-label="' + name + '"]').setValue(v);
        for (const [i, n] of values.entries()) {
          switch (bench) {
            case 'titrate':
              await enter('滴定管初读', '1.20');
              await click('near');
              await click('drop');
              await click('shake');
              await enter('滴定管终读', (n + 1.2).toFixed(2));
              await enter('碱液用量', n.toFixed(2));
              break;
            case 'volumetric':
              for (const step of ['transfer', 'wash', 'fill', 'align', 'mix']) {
                await click(step);
              }
              await enter('物质的量浓度', String(25 / n));
              break;
            case 'heat-cup':
              await enter('初温', '20');
              await click('mix');
              await click('advance');
              await enter('终温', '25');
              await enter('溶液吸热', String((21 * n) / 1000));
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
        const save = vi
          .spyOn(log, 'downloadLesson')
          .mockImplementation(() => {});
        await w.get('.comparison header button:last-child').trigger('click');
        const report = save.mock.calls[0]?.[1] ?? '';
        for (const item of [path, ...expected]) {
          expect(report).toContain(item);
        }
      } finally {
        w.unmount();
      }
    },
  );
});
