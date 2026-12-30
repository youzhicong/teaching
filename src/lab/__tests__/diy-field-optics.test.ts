import { mount } from '@vue/test-utils';

import { afterEach, assert, describe, expect, it, vi } from 'vitest';

import { topics } from '../course/catalog';
import { fields, lightAndMatter } from '../guide/field-optics';
import { kit } from '../guide/kits';
import Lab from '../guide/lab.vue';
import { emissionLine, linearFit, plotHint } from '../guide/line-fit';
import { fieldMissions, lightMissions, preset } from '../guide/missions';
import { journalKey, parsePair, validNoteLink } from '../guide/notebook';
import {
  alignClocks,
  checkPhysics,
  compareSetups,
  parsePhysics,
  physicsFromLesson,
  physicsFromShelf,
  physicsLink,
  physicsSample,
} from '../guide/physics-bench';
import Panel from '../guide/physics-bench.vue';
import { plotCsv, plotLines, transformLine } from '../guide/plot';
import Plot from '../guide/plot.vue';
import { shelfLink } from '../guide/shelf';
import { draftKey, parseTask } from '../guide/task';
import * as log from '../workshop/lesson-log';

const profiles = [...fields, ...lightAndMatter];
const missions = [...fieldMissions, ...lightMissions];
const route = (scene: string, a: number, b: number) =>
  physicsFromLesson(scene, a, b).slice(1);
const targets = (slug: string) => {
  const parsed = parseTask('diy/task/' + slug);
  assert.isDefined(parsed);
  return parsed.urls;
};
const formulas: Record<string, (a: number, b: number) => number> = {
  equipotential: (a, b) => (9e9 * b * 1e-9) / (a / 100),
  electron: (a, b) => (3.52 * a) / b ** 2,
  magpath: (a, b) => (10.44 * a) / b,
  grating: (a, b) => (Math.asin(a / (1000 * b)) * 180) / Math.PI,
  slit: (a, b) => (2 * b) / (a * 1000),
  photoelectric: (a, b) => Math.max(0, (a * 4136 - b * 1e6) / 1e6),
};
afterEach(() => {
  vi.restoreAllMocks();
  sessionStorage.removeItem(draftKey);
  sessionStorage.removeItem(journalKey);
});

describe('电场、磁场、衍射与光电实验', () => {
  it.each(profiles)(
    '$scene 全量参数往返、独立计算、仪表精度和缺件保护',
    (profile) => {
      const { key, scene } = profile;
      const lesson = topics[scene];
      const expected = formulas[scene];
      assert.isDefined(expected);
      assert.isDefined(lesson);
      const range = (axis: typeof lesson.x) => {
        const step = axis[5] ?? 1;
        return Array.from(
          { length: Math.round((axis[3] - axis[2]) / step) + 1 },
          (_, i) => Number((axis[2] + step * i).toFixed(8)),
        );
      };
      const partial = physicsFromShelf(profile, [profile.matches[0]]);
      assert.isDefined(partial);
      expect(validNoteLink(partial)).toBe(false);
      expect(physicsSample(partial)).toBeUndefined();
      expect(
        checkPhysics(parsePhysics(partial.slice(1)), '0').note,
      ).toBeUndefined();
      for (const a of range(lesson.x)) {
        for (const b of range(lesson.y)) {
          const url = physicsFromLesson(scene, a, b);
          const s = parsePhysics(url.slice(1));
          const data = physicsSample(url);
          assert.isDefined(data);
          expect(s.key).toBe(key);
          expect(physicsLink(s)).toBe(url);
          expect(data.outputs[0]?.value).toBeCloseTo(expected(a, b), 8);
          expect(data.outputs).toHaveLength(2);
          const value = lesson.read(a, b).toFixed(3);
          const note = checkPhysics(s, value).note;
          expect(note?.url).toBe(url);
          expect(note?.result).toContain(value);
          expect(
            checkPhysics(s, (Number(value) + 0.001).toFixed(3)).note,
          ).toBeUndefined();
          if (scene === 'photoelectric') {
            expect(note?.result.includes('无光电子逸出')).toBe(
              expected(a, b) === 0,
            );
          }
        }
      }
      expect(physicsFromLesson(scene, lesson.x[2] - 0.01, lesson.y[2])).toBe(
        '',
      );
      expect(physicsFromLesson(scene, lesson.x[2], lesson.y[3] + 1)).toBe('');
      expect(physicsFromLesson(scene, lesson.x[2], Number.NaN)).toBe('');
    },
  );
  it.each(missions)(
    '从器材架进入 $scene，对照三组数据并生成关系图',
    async (m) => {
      const { scene } = m;
      const lesson = topics[scene];
      assert.isDefined(lesson);
      const w = mount(Lab, {
        props: {
          route: shelfLink(kit(scene)).slice(1),
          lessons: [
            {
              title: lesson.title,
              scene,
              lessonId: 1,
              book: '',
              stage: '高中',
              subject: '物理',
              published: true,
              summary: '',
            },
          ],
        },
      });
      try {
        const task = preset(m);
        const profile = profiles.find((p) => p.scene === scene);
        assert.isDefined(profile);
        const entry = w
          .get('.mix-option a[href^="#diy/' + profile.key + '/"]')
          .attributes('href');
        expect(validNoteLink(entry ?? '')).toBe(true);
        await w.setProps({ route: task.url.slice(1) });
        for (const [i, url] of task.urls.entries()) {
          const panel = w.getComponent(Panel);
          const [first] = panel.findAll('.use-group');
          assert.isDefined(first);
          expect(panel.props('route')).toBe(url.slice(1));
          await first.trigger('click');
          expect(panel.get('.clue').text()).toContain('只改变了');
          expect(panel.find('.reference').exists()).toBe(true);
          const pair =
            panel.get('.reference-controls a').attributes('href') ?? '';
          expect(parsePair(pair.slice(1))?.[0]).toBe(url);
          await panel.get('.advance').trigger('click');
          const ids = panel
            .findAll('svg [id]')
            .map((el) => el.attributes('id'));
          expect(new Set(ids).size).toBe(ids.length);
          const s = parsePhysics(url.slice(1));
          const value = lesson.read(s.a, s.b).toFixed(3);
          expect(panel.get('.current').text()).toContain(value);
          expect(panel.get('.difference').text()).toContain(value);
          expect(panel.get('.viewports').html()).not.toMatch(
            /NaN|Infinity|undefined/,
          );
          await panel.get('.measure input').setValue(value);
          await panel.get('.measure').trigger('submit');
          expect(panel.emitted('note')).toHaveLength(1);
          expect(w.get('.comparison progress').attributes('value')).toBe(
            String(i + 1),
          );
          if (i < 2) {
            await w.get('.comparison .next').trigger('click');
          }
        }
        await w.get('.comparison .plot-pair').trigger('click');
        expect(w.findAll('.comparison .dot')).toHaveLength(3);
      } finally {
        w.unmount();
      }
    },
  );
  it('电子同步时刻先出板的一侧停在末帧，禁用跨台和缺件对照', async () => {
    const first = route('electron', 100, 10);
    const second = route('electron', 100, 20);
    const a = parsePhysics(first);
    const b = parsePhysics(second);
    expect(alignClocks(a, b)).toEqual({ current: 1, reference: 2 });
    expect(compareSetups(b, a)?.difference).toBe('+2.640');
    expect(compareSetups({ ...a, parts: [] }, b)).toBeUndefined();
    expect(compareSetups(a, parsePhysics('diy/field-probe'))).toBeUndefined();
    const w = mount(Panel, { props: { route: second } });
    try {
      await w.get('.pin-reference').trigger('click');
      await w.get('aside [aria-label="入射速度"]').setValue('10');
      await w.get('.same-time').trigger('click');
      await w.get('.progress input').setValue('125');
      for (const node of w.findAll('.caption small')) {
        expect(node.text()).toContain('1.000 ns');
      }
      await w.get('.progress input').setValue('375');
      expect(w.get('.reference .caption').text()).toContain('已到末帧');
      expect(w.get('.current .caption').text()).toContain('3.000 ns');
      expect(w.find('.difference').exists()).toBe(false);
      await w.get('.advance').trigger('click');
      expect(w.get('.difference').text()).toContain('+2.640');
      await w.get('aside [aria-label="板间电压"]').setValue('50');
      expect(w.get('.clue').text()).toContain('两项条件');
      await w.get('.parts button').trigger('click');
      expect(w.find('.reference').exists()).toBe(false);
      await w.setProps({ route: route('grating', 450, 2) });
      expect(w.find('.reference').exists()).toBe(false);
    } finally {
      w.unmount();
    }
  });
  it('同屏链接打开直接对照，两组交换时保留记录归属', async () => {
    const a = route('electron', 100, 10);
    const b = route('electron', 100, 20);
    const pair = 'diy/compare/deflector/111111/100/10~deflector/111111/100/20';
    const w = mount(Lab, { props: { route: pair, lessons: [] } });
    try {
      expect(w.getComponent(Panel).props('route')).toBe(a);
      expect(w.get('.reference .caption').text()).toContain('20 百万m/s');
      await w.get('.share-pair').trigger('click');
      expect(
        new URL(
          w.get<HTMLInputElement>('[aria-label="装置分享链接"]').element.value,
        ).hash,
      ).toBe('#' + pair);
      await w.get('.advance').trigger('click');
      await w.get('.measure input').setValue('3.520');
      await w.get('.measure').trigger('submit');
      await w.get('.comparison .next').trigger('click');
      expect(w.getComponent(Panel).props('route')).toBe(b);
      expect(w.get('.reference .caption').text()).toContain('10 百万m/s');
      expect(w.get('.comparison progress').attributes('value')).toBe('1');
    } finally {
      w.unmount();
    }
  });
  it('每个图表按轴名解释关系，坐标变换保留原链接', () => {
    for (const [slug, index, relation] of [
      ['potential', 0, '4 nC'],
      ['electron', 0, '电压'],
      ['magpath', 0, '4 万'],
      ['grating', 1, '2 μm'],
      ['slit', 0, '600 nm'],
    ] as const) {
      const base = plotLines(targets(slug))[index];
      assert.isDefined(base);
      const line = transformLine(
        base,
        !['electron', 'grating'].includes(slug),
        false,
        false,
        false,
        slug === 'electron',
      );
      const fit = linearFit(line.points);
      assert.isDefined(fit);
      expect(plotHint(line, fit)).toContain(relation);
      expect(plotCsv(line, fit)).toContain(line.x);
      expect(line.points.map((p) => p.url).sort()).toEqual(
        targets(slug).sort(),
      );
      if (slug === 'electron') {
        expect(fit.slope / 3.52).toBeCloseTo(100, 2);
      }
    }
  });
  it('从三组初测进入六组截止频率精测，未逸出点和拟合导出分别处理', async () => {
    const w = mount(Panel, {
      props: { route: route('photoelectric', 400, 2) },
    });
    const href = w.get('.cutoff-link').attributes('href') ?? '';
    await w.get('.advance').trigger('click');
    expect(w.get('.photocell').text()).toContain('没有光电子逸出');
    await w.get('.photocell button').trigger('click');
    expect(w.get('.photocell').text()).toContain('没有光电子逸出');
    w.unmount();
    const task = parseTask(href.slice(1));
    assert.isDefined(task);
    expect(task.urls).toHaveLength(6);
    const line = plotLines(task.urls)[0];
    assert.isDefined(line);
    expect(plotHint(line)).toContain('480 至 490 THz');
    const points = emissionLine(line);
    assert.isDefined(points);
    expect(points.points).toHaveLength(5);
    expect(line.points).toHaveLength(6);
    const save = vi.spyOn(log, 'downloadLesson').mockImplementation(() => {});
    const plot = mount(Plot, {
      props: { lines: [line], title: () => '光电效应台' },
    });
    try {
      expect(plot.find('[aria-label="拟合直线"]').exists()).toBe(false);
      await plot.get('[aria-label="只看逸出区"]').setValue(true);
      await plot.get('[aria-label="拟合直线"]').setValue(true);
      expect(plot.get('.hint').text()).toContain('逸出功');
      expect(plot.findAll('.pin')).toHaveLength(5);
      const button = plot
        .findAll('button')
        .find((b) => b.text().includes('CSV'));
      assert.isDefined(button);
      await button.trigger('click');
      const csv = save.mock.calls[0]?.[1] ?? '';
      expect(csv).not.toContain('/480/');
      expect(csv).toContain('仅逸出区');
      await plot.get('[aria-label="只看逸出区"]').setValue(false);
      expect(plot.findAll('.pin')).toHaveLength(6);
      expect(plot.find('.regression').exists()).toBe(false);
    } finally {
      plot.unmount();
    }
  });
});
