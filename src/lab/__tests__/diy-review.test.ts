import type { Task } from '../guide/task';

import { flushPromises, mount } from '@vue/test-utils';

import { afterEach, describe, expect, it, vi } from 'vitest';

import { designFor, designPreview } from '../guide/design';
import Lab from '../guide/lab.vue';
import { missions, preset } from '../guide/missions';
import { journalKey, noteCondition } from '../guide/notebook';
import {
  fileLimit,
  readReport,
  readSubmission,
  reportText,
} from '../guide/reports';
import { openArchive, saveArchive } from '../guide/review-archive';
import {
  draftKey,
  freshProgress,
  labels,
  parseTask,
  taskLink,
} from '../guide/task';
import { activities } from '../lessons';
import * as log from '../workshop/lesson-log';

const host = 'https://example.org/high-school?track=123#diy';
function raw(
  task: Task,
  team = '',
  prediction = '先预测',
  explanation = '我的解释',
) {
  const progress = {
    ...freshProgress(task),
    prediction,
    explanation,
    results: task.urls.map((_, i) => labels[i] + ' 记录'),
  };
  return reportText('课堂测试', task, progress, team, host);
}
function sample(route = 'diy/task/fringe') {
  const task = parseTask(route);
  if (!task) {
    throw new Error('缺少任务');
  }
  return task;
}
function lab(route = 'diy') {
  return mount(Lab, { props: { route, lessons: [] } });
}
function file(text: string, name = '小组.txt') {
  return new File(['\uFEFF', text], name, { type: 'text/plain' });
}
async function pick(w: ReturnType<typeof lab>, files: File[]) {
  const input = w.get<HTMLInputElement>('.review input[type="file"]');
  Object.defineProperty(input.element, 'files', {
    configurable: true,
    value: files,
  });
  await input.trigger('change');
  await flushPromises();
}
afterEach(() => {
  vi.restoreAllMocks();
  sessionStorage.removeItem(journalKey);
  sessionStorage.removeItem(draftKey);
});
describe('课堂报告汇总', () => {
  it('导出进度后在新页面继续批阅，保留原任务和评语，避免覆盖未保存的报告', async () => {
    const w = lab('diy/review');
    const save = vi.spyOn(log, 'downloadLesson').mockImplementation(() => {});
    const other = sample('diy/task/capacitor');
    try {
      await pick(w, [file(raw(sample(), '8')), file(raw(other, '6'))]);
      await w
        .get('[aria-label="查看任务"]')
        .setValue(taskLink(other.urls, other.question));
      await w.get('article textarea').setValue('请检查电压单位');
      await w.get('article .check').trigger('click');
      await w.get('.archive').trigger('click');
      expect(save.mock.calls[0]?.[2]).toBe('application/json');
      await pick(w, [file('损坏', '批阅进度.json')]);
      expect(w.get('.review [role="status"]').text()).toContain('本页已有报告');
      expect(w.get('.review .stats').text()).toContain('已阅 1');
    } finally {
      w.unmount();
    }
    const restored = lab('diy/review');
    try {
      const input = restored.get<HTMLInputElement>(
        '[aria-label="打开批阅存档"]',
      );
      const backup = file(save.mock.calls[0]?.[1] ?? '', '批阅进度.json');
      Object.defineProperty(input.element, 'files', {
        configurable: true,
        value: [backup],
      });
      await input.trigger('change');
      await flushPromises();
      expect(restored.get('.review .summary h2').text()).toBe(other.question);
      expect(
        restored.get<HTMLTextAreaElement>('article textarea').element.value,
      ).toBe('请检查电压单位');
      expect(restored.get('.review article').text()).toContain('已阅');
      await pick(restored, [file(raw(other, '7'))]);
      expect(restored.findAll('.review article')).toHaveLength(2);
      expect(restored.get('[aria-label="对照报告 3"]').attributes('type')).toBe(
        'checkbox',
      );
    } finally {
      restored.unmount();
    }
  });
  it('校验批阅存档的版本、任务、条数和评语长度，拒绝损坏的整包', async () => {
    const imported = await readSubmission(file(raw(sample())), [], 1);
    if (!imported.report) {
      throw new Error('没有生成测试报告');
    }
    const row = imported.report;
    const restore = (data: string) => openArchive(file(data, '进度.json'));
    const archive = saveArchive([row], row.key);
    expect((await restore(archive))?.reports[0]).toEqual(row);
    for (const invalid of [
      '{}',
      '{',
      'null',
      archive.replace('review-v1', 'review-v2'),
      saveArchive([row, row], row.key),
      saveArchive([row], '#diy/unknown'),
      saveArchive([{ ...row, results: [] }], row.key),
      saveArchive([{ ...row, feedback: '长'.repeat(501) }], row.key),
      saveArchive([{ ...row, key: '#diy/unknown' }], '#diy/unknown'),
    ]) {
      expect(await restore(invalid)).toBeUndefined();
    }
  });
  it('搜索器材能直接打开新实验台，清除后保留所选分类', async () => {
    const w = lab();
    try {
      await w.get('.bench-groups button:nth-child(3)').trigger('click');
      expect(w.findAll('.bench-list a')).toHaveLength(4);
      const search = w.get('[aria-label="搜索课名或器材"]');
      await search.setValue('双缝片');
      expect(w.findAll('.bench-list a')).toHaveLength(1);
      expect(w.get('.bench-list a').attributes('href')).toBe('#diy/fringe');
      await search.setValue('');
      expect(w.findAll('.bench-list a')).toHaveLength(4);
      await w.get('.bench-groups button').trigger('click');
      expect(w.findAll('.bench-list a')).toHaveLength(37);
    } finally {
      w.unmount();
    }
  });
  it('全库 300 节课和实操任务生成的文本均能导回，去掉页面查询参数', () => {
    const scenes = [...Object.keys(activities), 'slice'];
    expect(scenes).toHaveLength(300);
    for (const scene of scenes) {
      const task = designPreview(designFor(scene, false)).task;
      if (!task) {
        throw new Error(scene);
      }
      const text = raw(task, '6');
      expect(text).not.toContain('track=123');
      expect(readReport(text), scene).toMatchObject({
        task,
        team: '6',
        explanation: '我的解释',
      });
    }
    for (const m of missions) {
      const task = preset(m);
      expect(readReport(raw(task, '3'))?.task.urls).toEqual(task.urls);
    }
  }, 15000);
  it('接受旧式无组号两组报告与 Windows 换行，拒绝顺序错误、条件不一致和无效复现地址', async () => {
    const task = { urls: sample().urls.slice(0, 2), question: '' };
    const text = raw(task, '', '', '');
    expect(text).toContain('#diy/compare/');
    expect(readReport('\uFEFF' + text.replaceAll('\n', '\r\n'))).toMatchObject({
      prediction: '',
      explanation: '',
      team: '',
      task,
    });
    for (const bad of [
      text.replace('A 组 · ', 'B 组 · '),
      text.replace(noteCondition(task.urls[0] ?? ''), '其他条件'),
      text.replace('复现 https://', '复现 javascript:'),
      text.replace('结果 A 记录', '结果 '),
      text.replace('重新做对照', '地址'),
      text.slice(0, -10),
      text + '\n额外说明',
      text.replace('我的预测', '实验小组 0\n\n我的预测'),
      raw(sample()).replace('探究问题 ', '探究问题 新问题'),
    ]) {
      expect(readReport(bad)).toBeUndefined();
    }
    expect(
      (await readSubmission(file('a'.repeat(fileLimit + 1)), [], 1)).error,
    ).toContain('64 KB');
    expect(
      (await readSubmission(file(text, '报告.html'), [], 1)).error,
    ).toBeTruthy();
  });
  it('同任务对照、重复提示、待阅筛选和单份反馈互不串组，重构本地链接', async () => {
    const w = lab('diy/review');
    const task = sample();
    const other = sample('diy/task/heat');
    const modified = { ...task, question: '同条件换问题' };
    const reversed = { ...task, urls: task.urls.toReversed() };
    const first = file(raw(task, '2', '', '<img src=x onerror="bad()">'));
    try {
      await pick(w, [
        first,
        file(raw(task, '2', '预测二', '结论二'), '第二份.txt'),
        file(raw(other, '1')),
        first,
        file(raw(modified, '2')),
        file(raw(reversed, '2')),
        file('不完整'),
      ]);
      expect(w.findAll('.review .summary option')).toHaveLength(4);
      expect(w.findAll('.review article')).toHaveLength(2);
      expect(w.get('.review .duplicate').text()).toContain('第 2 小组');
      expect(w.findAll('.review .errors p')).toHaveLength(2);
      const href = w.get('.review .summary a').attributes('href') ?? '';
      expect(new URL(href).origin).toBe(location.origin);
      expect(w.find('.review article img').exists()).toBe(false);
      for (const box of w.findAll('.review article input[type="checkbox"]')) {
        await box.setValue(true);
      }
      expect(w.get('.review .side').text()).toContain('结论二');
      expect(w.get('.review .side').text()).toContain('C 记录');
      await w
        .get('.review article textarea')
        .setValue('请再看第二组 <script>1</script>');
      await w.get('.review .check').trigger('click');
      const save = vi.spyOn(log, 'downloadLesson').mockImplementation(() => {});
      await w.get('.review .individual').trigger('click');
      const html = save.mock.calls[0]?.[1] ?? '';
      const doc = new DOMParser().parseFromString(html, 'text/html');
      expect(doc.body.textContent).toContain('请再看第二组 <script>1</script>');
      expect(doc.querySelectorAll('img,script')).toHaveLength(0);
      expect(html).not.toContain('结论二');
      expect(html).not.toContain('小组.txt');
      await w.get('[aria-label="筛选报告"]').setValue('waiting');
      expect(w.findAll('.review article')).toHaveLength(1);
      expect(w.get('.review article').text()).toContain('预测二');
      await w.get('.review .export').trigger('click');
      const all = new DOMParser().parseFromString(
        save.mock.calls[1]?.[1] ?? '',
        'text/html',
      );
      expect(all.querySelectorAll('article')).toHaveLength(4);
      expect(all.querySelectorAll('section')).toHaveLength(5);
      await w
        .get('[aria-label="查看任务"]')
        .setValue(taskLink(other.urls, other.question));
      expect(w.find('.review .side').exists()).toBe(false);
      expect(w.get('.review .summary h2').text()).toBe(other.question);
      await w.get('.review .clear').trigger('click');
      await w.get('.review .confirm-clear').trigger('click');
      expect(w.find('.review .batch').exists()).toBe(false);
    } finally {
      w.unmount();
    }
  });
  it.each([
    {
      slug: 'fringe',
      bench: 'fringe',
      values: [0.9, 1.1, 1.3],
      label: '实测间距 ',
    },
    {
      slug: 'polarization',
      bench: 'analyzer',
      values: [8, 4, 0],
      label: '透射光强 ',
    },
    {
      slug: 'capacitor',
      bench: 'rc-circuit',
      values: [2.36, 3.79, 5.19],
      label: '端电压 ',
    },
  ])(
    '$slug 逐组操作，绘图后下载学生报告并在本地汇总',
    async ({ slug, bench, values, label }) => {
      const w = lab();
      try {
        const path = '#diy/task/' + slug;
        expect(w.get('.wave-tasks a[href="' + path + '"]').text()).toBeTruthy();
        await w.setProps({ route: path.slice(1) });
        const click = (name: string) =>
          w.get('.' + bench + ' .' + name).trigger('click');
        const enter = (name: string, v: number) =>
          w
            .get('.' + bench + ' [aria-label="' + name + '"]')
            .setValue(String(v));
        for (const [i, value] of values.entries()) {
          switch (bench) {
            case 'analyzer':
              await click('power');
              await enter('检偏器角度', i * 45);
              await enter('透射光强', value);
              break;
            case 'fringe':
              await click('align');
              await enter('亮纹间隔数', 4);
              await enter('条纹间距', value);
              break;
            case 'rc-circuit':
              await click('advance');
              await enter('电容器端电压', value);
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
        await w.get('[aria-label="实验小组"]').setValue('12');
        await w.get('[aria-label="解释与结论"]').setValue('观察到的规律');
        const save = vi
          .spyOn(log, 'downloadLesson')
          .mockImplementation(() => {});
        await w.get('.comparison header button:last-child').trigger('click');
        const text = save.mock.calls[0]?.[1] ?? '';
        expect(text).toContain(path);
        for (const v of values) {
          expect(text).toContain(label + v);
        }
        await w.setProps({ route: 'diy/review' });
        await pick(w, [file(text)]);
        expect(w.get('.review article').text()).toContain('第 12 小组');
        expect(w.get('.review article').text()).toContain('观察到的规律');
        expect(w.findAll('.review .result')).toHaveLength(3);
        await w.setProps({ route: path.slice(1) });
        expect(
          w.get<HTMLSelectElement>('[aria-label="实验小组"]').element.value,
        ).toBe('12');
        await w.get('.comparison .copy-task').trigger('click');
        const address = w.get<HTMLInputElement>('[aria-label="课堂任务链接"]')
          .element.value;
        expect(new URL(address).hash).toBe(path);
      } finally {
        w.unmount();
      }
    },
  );
});
