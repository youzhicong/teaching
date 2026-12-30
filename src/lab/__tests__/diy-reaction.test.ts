import { mount } from '@vue/test-utils';

import { afterEach, assert, describe, expect, it, vi } from 'vitest';

import {
  balanceReading,
  checkEquilibrium,
  equilibriumFromLesson,
  parseEquilibrium,
} from '../guide/equilibrium';
import { checkIonCup, ionCupFromLesson, parseIonCup } from '../guide/ion-cup';
import { kit } from '../guide/kits';
import Lab from '../guide/lab.vue';
import { linearFit, plotHint } from '../guide/line-fit';
import { journalKey, noteKey, validNoteLink } from '../guide/notebook';
import { plotLines, transformLine } from '../guide/plot';
import {
  checkRateCell,
  parseRateCell,
  rateCellFromLesson,
  rateReading,
  rateText,
} from '../guide/rate-cell';
import Reaction from '../guide/reaction.vue';
import { shelfLink } from '../guide/shelf';
import { draftKey, reactionTasks } from '../guide/task';

afterEach(() => {
  vi.restoreAllMocks();
  sessionStorage.removeItem(journalKey);
  sessionStorage.removeItem(draftKey);
});
describe('课堂化学反应', () => {
  it('全部离子卡组合按一比一沉淀，空白对照、过量离子和量程都能核对', () => {
    for (let a = 0; a <= 10; a += 0.5) {
      for (let b = 0; b <= 10; b += 0.5) {
        const url = ionCupFromLesson('precipitate', a, b);
        const setup = parseIonCup(url.slice(1));
        let choice = '均无剩余';
        if (a !== b) {
          choice = a > b ? 'Ag⁺' : 'Cl⁻';
        }
        expect(
          checkIonCup(setup, String(Math.min(a, b)), choice).note?.url,
        ).toBe(url);
      }
    }
    expect(ionCupFromLesson('precipitate', 1.2, 3)).toBe('');
    expect(
      checkIonCup(parseIonCup('diy/ion-cup'), '4', 'Ag⁺').note,
    ).toBeUndefined();
  });
  it('浓度在全部课例参数上都大于零，低浓度不丢失有效位，零秒可记录初值', () => {
    for (let half = 0; half <= 60; half++) {
      for (let i = 1; i <= 10; i++) {
        const t = half / 2;
        const k = i / 20;
        const url = rateCellFromLesson('rate', t, k);
        const s = parseRateCell(url.slice(1));
        const reading = rateReading(t, k);
        expect(reading.a + reading.b).toBeCloseTo(1);
        expect(reading.a).toBeCloseTo(Math.exp(-t * k), 10);
        expect(checkRateCell(s, rateText(reading.a)).note?.url).toBe(url);
        expect(checkRateCell(s, '0').note).toBeUndefined();
      }
    }
    expect(rateCellFromLesson('rate', 0.1, 0.05)).toBe('');
  });
  it('全部平衡参数满足浓度守恒、终态浓度比等于 K，速率相等且非零', () => {
    for (let i = 1; i <= 100; i++) {
      for (let j = 2; j <= 20; j++) {
        const k = i / 10;
        const initial = j / 10;
        const url = equilibriumFromLesson('chemicalbalance', k, initial);
        const s = parseEquilibrium(url.slice(1));
        const r = balanceReading(k, initial, null);
        const start = balanceReading(k, initial, 0);
        expect(start.reverse).toBe(0);
        expect(r.a + r.b).toBeCloseTo(initial);
        expect(r.b / r.a).toBeCloseTo(k);
        expect(r.forward).toBeGreaterThan(0);
        expect(r.forward).toBe(r.reverse);
        expect(checkEquilibrium(s, r.b.toFixed(4)).note?.url).toBe(url);
      }
    }
    expect(equilibriumFromLesson('equilibrium', 1, 1)).toBe('');
    expect(validNoteLink('#diy/eq-cell/11111/2/1/extra')).toBe(false);
  });
  it('三个实验都能从器材架进入，移除器材后停止测量，换参清除旧答案', async () => {
    for (const [i, scene] of [
      'precipitate',
      'rate',
      'chemicalbalance',
    ].entries()) {
      const first = reactionTasks[i]?.urls[0] ?? '';
      const key = noteKey(first);
      const picked = kit(scene);
      const w = mount(Lab, {
        props: {
          route: shelfLink(picked).slice(1),
          lessons: [
            {
              title: scene,
              scene,
              lessonId: 1,
              book: '',
              stage: '高中',
              subject: '化学',
              published: true,
              summary: '',
            },
          ],
        },
      });
      try {
        const url =
          w
            .get('.mix-option a[href^="#diy/' + key + '/"]')
            .attributes('href') ?? '';
        expect(validNoteLink(url)).toBe(true);
        await w.setProps({ route: first.slice(1) });
        const panel = w.getComponent(Reaction);
        await panel.get('.play').trigger('click');
        await panel.get('.parts button').trigger('click');
        expect(panel.find('.measure').exists()).toBe(false);
        await panel.get('.missing button').trigger('click');
        if (key === 'ion-cup') {
          await panel.get('.mix').trigger('click');
        }
        await panel.get('.advance').trigger('click');
        await panel.get('.measure input').setValue('999');
        expect(panel.get('.record').attributes('disabled')).toBeDefined();
        await panel.get('aside input').setValue('1');
        expect(
          panel.get<HTMLInputElement>('.measure input').element.value,
        ).toBe('');
        expect(panel.emitted('note')).toBeUndefined();
      } finally {
        w.unmount();
      }
    }
  });
  it('对剩余浓度取自然对数后拟合衰减常数，切换输出不再沿用原结论', () => {
    const line = plotLines(reactionTasks[1]?.urls ?? [])[0];
    assert.isDefined(line);
    const log = transformLine(line, false, false, false, true);
    const fit = linearFit(log.points);
    assert.isDefined(fit);
    expect(fit.slope).toBeCloseTo(-0.1, 4);
    expect(plotHint(log, fit)).toContain('半衰期');
    expect(plotHint({ ...log, y: '瞬时速率' }, fit)).toBe('');
    expect(log.points[0]?.url).toBe(line.points[0]?.url);
    expect(line.points[0]?.y).toBe(0.6065);
    expect(log.points[0]?.y).toBeCloseTo(-0.5, 3);
  });
});
