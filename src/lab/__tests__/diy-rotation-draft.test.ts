import { flushPromises, mount } from '@vue/test-utils';

import { afterEach, assert, describe, expect, it, vi } from 'vitest';

import Lab from '../guide/lab.vue';
import { missions, vibrations } from '../guide/missions';
import { itinerary, rotationHash } from '../guide/rotation';
import {
  previewDraft,
  readDraft,
  restoreDraft,
  rotationDraft,
} from '../guide/rotation-draft';
import { groupReport, parseGroupReport } from '../guide/rotation-report';
import { draftKey, freshProgress, saveProgress } from '../guide/task';
import * as log from '../workshop/lesson-log';

const plan = { groups: 6, minutes: 8, stops: vibrations };
const scope = rotationHash(plan, 1);
const key = draftKey + scope;
const file = (s: string, name = '进度.json') => new File(['\uFEFF', s], name);
function partial() {
  const [first, second] = itinerary(plan, 1);
  assert.isDefined(first);
  assert.isDefined(second);
  saveProgress(
    first.task,
    {
      ...freshProgress(first.task),
      prediction: '频率加倍，波长减半',
      results: ['6 m', '3 m', '1.5 m'],
      explanation: '波速不变',
    },
    scope,
  );
  saveProgress(
    second.task,
    { ...freshProgress(second.task), active: 1, results: ['1.536', '', ''] },
    scope,
  );
  return rotationDraft(plan, 1);
}
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  sessionStorage.removeItem(key);
});
describe('轮换进度文件', () => {
  it('选择文件先预览，再恢复整站和未完成的读数，继续时仍在上次条件', async () => {
    const save = vi.spyOn(log, 'downloadLesson').mockImplementation(() => {});
    const route = scope.slice(1);
    const lab = () => mount(Lab, { props: { lessons: [], route } });
    partial();
    const first = lab();
    try {
      await first.get('.export-draft').trigger('click');
    } finally {
      first.unmount();
    }
    expect(save.mock.calls[0]?.[0]).toBe('第1组-轮换进度.json');
    const raw = save.mock.calls[0]?.[1] ?? '';
    expect(raw).not.toContain('http');
    sessionStorage.removeItem(key);
    const w = lab();
    try {
      const input = w.get<HTMLInputElement>('[aria-label="导入轮换进度"]');
      async function choose(text: string) {
        Object.defineProperty(input.element, 'files', {
          configurable: true,
          value: [file(text)],
        });
        await input.trigger('change');
        await flushPromises();
      }
      await choose(raw);
      expect(w.get('.review-draft').text()).toContain('待补 6 项');
      expect(sessionStorage.getItem(key)).toBeNull();
      await choose('{}');
      expect(w.find('.apply-draft').exists()).toBe(false);
      await choose(raw);
      await w.get('.apply-draft').trigger('click');
      expect(w.get('.bundle').text()).toContain('1 站');
      await w.get('.bundle').trigger('click');
      const group = parseGroupReport(save.mock.calls[1]?.[1] ?? '');
      expect(group).toHaveLength(1);
      expect(group?.[0]?.explanation).toBe('波速不变');
      await choose(raw);
      expect(w.get('.apply-draft').attributes('disabled')).toBeDefined();
      await w.setProps({ route: route + '/2' });
      expect(
        w.get<HTMLInputElement>('[aria-label="驱动频率"]').element.value,
      ).toBe('5');
      expect(w.get('.comparison').text()).toContain('1.536');
    } finally {
      w.unmount();
    }
  });
  it('不同安排、不同小组、字段超长、跨行、错位、重复、损坏和越界文件不会进入恢复步骤', async () => {
    const raw = partial();
    expect(await readDraft(plan, 2, file(raw))).toBeUndefined();
    expect(
      await readDraft({ ...plan, minutes: 9 }, 1, file(raw)),
    ).toBeUndefined();
    const { rows, ...rest } = JSON.parse(raw);
    const [a, b] = rows;
    const bad = (change: object) =>
      JSON.stringify({
        ...rest,
        rows: [{ ...a, progress: { ...a.progress, ...change } }],
      });
    for (const invalid of [
      file(raw, '报告.txt'),
      file('x'.repeat(256 * 1024 + 1)),
      file('{'),
      ...[
        bad({ team: '2' }),
        bad({ active: 3 }),
        bad({ results: ['x', 'y'] }),
        bad({ results: ['x', '', 'z'] }),
        bad({ prediction: '空'.repeat(301) }),
        bad({ explanation: '第一行\n第二行' }),
        bad({ prediction: '\u0000' }),
        JSON.stringify({ ...rest, rows: [a, a, b] }),
        JSON.stringify({ ...rest, rows: [{ ...a, id: '篡改条件' }] }),
      ].map((s) => file(s)),
    ]) {
      expect(await readDraft(plan, 1, invalid)).toBeUndefined();
    }
  });
  it('冲突读数整站跳过，保留原预测，确认时再次核对，重复导入无变化', async () => {
    const source = await readDraft(plan, 1, file(partial()));
    assert.isDefined(source);
    sessionStorage.removeItem(key);
    const [first, second] = itinerary(plan, 1);
    assert.isDefined(first);
    assert.isDefined(second);
    saveProgress(
      first.task,
      {
        ...freshProgress(first.task),
        prediction: '另一种预测',
        results: ['6 m', '', ''],
      },
      scope,
    );
    expect(previewDraft(plan, 1, source)).toMatchObject({
      total: 4,
      changes: [{ kept: 1, added: 3 }, { added: 1 }],
    });
    saveProgress(
      second.task,
      { ...freshProgress(second.task), results: ['新数据', '', ''] },
      scope,
    );
    expect(restoreDraft(plan, 1, source)).toBe(3);
    const [a, b] = itinerary(plan, 1);
    expect(a?.progress?.prediction).toBe('另一种预测');
    expect(b?.progress?.results).toEqual(['新数据', '', '']);
    expect(restoreDraft(plan, 1, source)).toBe(0);
  });
  it('恢复多站时只写一次，存储失败保留原文', async () => {
    const source = await readDraft(plan, 1, file(partial()));
    assert.isDefined(source);
    sessionStorage.removeItem(key);
    const write = vi.fn(() => {
      throw new Error('空间不足');
    });
    vi.stubGlobal('sessionStorage', { getItem: () => null, setItem: write });
    expect(restoreDraft(plan, 1, source)).toBeUndefined();
    expect(write).toHaveBeenCalledTimes(1);
    vi.unstubAllGlobals();
    expect(sessionStorage.getItem(key)).toBeNull();
  });
  it('最多六站能完整续做，所有预设任务都能再次生成合并报告', async () => {
    for (let i = 0; i < missions.length; i += 5) {
      const stops = [...missions, ...missions].slice(i, i + 6);
      const layout = { ...plan, groups: 24, stops };
      const k = draftKey + rotationHash(layout, 24);
      try {
        for (const v of itinerary(layout, 24)) {
          saveProgress(
            v.task,
            {
              ...freshProgress(v.task),
              results: v.task.urls.map((_, j) => '测量值 ' + j),
            },
            v.scope,
          );
        }
        const raw = rotationDraft(layout, 24);
        sessionStorage.removeItem(k);
        const rows = await readDraft(layout, 24, file(raw));
        assert.isDefined(rows);
        expect(restoreDraft(layout, 24, rows)).toBe(18);
        expect(
          parseGroupReport(groupReport(layout, 24, 'https://example.org/')),
        ).toHaveLength(6);
      } finally {
        sessionStorage.removeItem(k);
      }
    }
  });
});
