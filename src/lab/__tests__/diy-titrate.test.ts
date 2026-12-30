import { mount } from '@vue/test-utils';

import { describe, expect, it } from 'vitest';

import { dropSize, operate, read } from '../burette/model';
import { topics } from '../course/catalog';
import {
  checkTitration,
  freshTitration,
  parseTitrate,
  titrateCondition,
  titrateFromLesson,
  titrateFromShelf,
  titrateLink,
  titrateNote,
  titrateParts,
  titrateSample,
  titrateSetup,
  validTitrateLink,
} from '../guide/titrate';
import Titrate from '../guide/titrate.vue';

describe('酸碱滴定台', () => {
  it('完整还原 3321 组原课例，保留每滴对应的整数刻度，分享条件不带 pH 结果', () => {
    for (let acid = 10; acid <= 30; acid += 0.5) {
      for (let base = 0; base <= 40; base += 0.5) {
        const url = titrateFromLesson('titration', base, acid);
        expect(validTitrateLink(url)).toBe(true);
        expect(titrateLink(parseTitrate(url.slice(1)))).toBe(url);
        expect(titrateSample(url).outputs[0]?.value).toBe(
          topics.titration?.read(base, acid),
        );
      }
    }
    for (let i = 0; i <= 800; i++) {
      const url = titrateFromLesson('titration', i * 0.05, 20);
      expect(parseTitrate(url.slice(1)).target).toBe(i * dropSize);
      expect(titrateCondition(url)).not.toMatch(/pH|等量|粉红/);
    }
  });
  it('仅完整、量程内且可复现的搭建链接可进入实验本', () => {
    const url = titrateFromShelf(titrateParts);
    expect(url).toBe(titrateLink(titrateSetup()));
    expect(titrateFromShelf(['烧杯', '铁夹'])).toBeUndefined();
    for (const part of titrateParts) {
      const partial =
        titrateFromShelf(titrateParts.filter((p) => p !== part)) ?? '';
      expect(parseTitrate(partial.slice(1)).parts).not.toContain(part);
      expect(validTitrateLink(partial)).toBe(false);
    }
    for (const link of [
      url + '/extra',
      '#diy/titrate',
      titrateLink({ ...titrateSetup(), target: 4005 }),
      titrateLink({ ...titrateSetup(), acid: 1999 }),
    ]) {
      expect(validTitrateLink(link)).toBe(false);
    }
    for (const [base, acid] of [
      [0.01, 20],
      [-0.05, 20],
      [40.05, 20],
      [40, 31],
      [10, 9.5],
      [20, 10.25],
      [Number.NaN, 20],
    ] as const) {
      expect(titrateFromLesson('titration', base, acid)).toBe('');
    }
  });
  it('未混匀无整瓶 pH，终读与差值分别核对，空白不当作零', () => {
    const sample = freshTitration(titrateSetup());
    expect(checkTitration(sample, '1.20', '1.20', '')).toContain('减去');
    expect(checkTitration(sample, '1.20', '1.20', '0')).toBe('');
    const before = operate(sample, { kind: 'dose', amount: 2000 });
    expect(read(before).ph).toBeUndefined();
    expect(titrateNote(before)).toBeUndefined();
    expect(checkTitration(before, '1.20', '21.2', '20')).toContain('摇匀');
    const after = operate(before, { kind: 'shake' });
    expect(checkTitration(after, '1.20', '21.21', '20')).toContain('终读');
    expect(checkTitration(after, '1.20', '21.20', '21.20')).toContain('减去');
    expect(checkTitration(after, '1.20', '21.20', '20')).toBe('');
    expect(titrateNote(after)?.result).toContain('恰好等量');
  });
  it('等量前后逐滴操作，局部粉红摇匀后消散或保留，继续滴加时重核读数', async () => {
    const w = mount(Titrate, {
      props: { route: titrateFromLesson('titration', 19.95, 20).slice(1) },
    });
    try {
      const enter = (name: string, value: string) =>
        w.get('[aria-label="' + name + '"]').setValue(value);
      const click = (name: string) => w.get('.' + name).trigger('click');
      expect(w.get('.drop').attributes('disabled')).toBeDefined();
      await enter('滴定管初读', '1.20');
      await click('near');
      for (const [base, ph, color] of [
        [19.95, '3.90', '无色'],
        [20, '7.00', '无色'],
        [20.05, '10.10', '粉红色'],
      ] as const) {
        await click('drop');
        expect(w.get('.digits').text()).toContain('—');
        expect(w.get('.record').attributes('disabled')).toBeDefined();
        expect(w.get('.drop').attributes('disabled')).toBeDefined();
        await click('shake');
        expect(w.get('.digits').text()).toBe(ph);
        await enter('滴定管终读', (base + 1.2).toFixed(2));
        await enter('碱液用量', base.toFixed(2));
        await click('record');
        expect(w.emitted('note')?.at(-1)?.[0]).toMatchObject({
          url: titrateFromLesson('titration', base, 20),
          result: expect.stringContaining('酚酞' + color),
        });
        expect(w.get('.record').attributes('disabled')).toBeDefined();
      }
      expect(w.emitted('note')).toHaveLength(3);
      expect(w.get('[role="alert"]').text()).toContain('超过目标量');
      await click('retry');
      expect(
        w.get<HTMLInputElement>('[aria-label="滴定管初读"]').element.value,
      ).toBe('');
      await w.get('.parts button').trigger('click');
      expect(w.find('.record').exists()).toBe(false);
      await click('complete');
      expect(w.get('.record').attributes('disabled')).toBeDefined();
    } finally {
      w.unmount();
    }
  });
});
