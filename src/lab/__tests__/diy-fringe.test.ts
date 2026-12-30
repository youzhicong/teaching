import { mount } from '@vue/test-utils';

import { describe, expect, it } from 'vitest';

import { topics } from '../course/catalog';
import { extent, fresh, intensity } from '../fringes/model';
import {
  checkFringe,
  fringeCondition,
  fringeFromLesson,
  fringeFromShelf,
  fringeLink,
  fringeParts,
  fringeSample,
  fringeSetup,
  markers,
  parseFringe,
  screenIntensity,
  spacing,
  validFringeLink,
} from '../guide/fringe';
import Bench from '../guide/fringe.vue';

describe('双缝干涉台', () => {
  it('全课例 684 组条件按原刻度还原，11 档屏距都有可测的亮纹', () => {
    for (let nm = 400; nm <= 750; nm += 10) {
      for (let index = 2; index <= 20; index++) {
        const slit = index / 20;
        const url = fringeFromLesson('interference', nm, index * 0.05);
        const s = parseFringe(url.slice(1));
        expect(validFringeLink(url)).toBe(true);
        expect(fringeLink(s)).toBe(url);
        expect(fringeSample(url).outputs[0]?.value).toBe(
          topics.interference?.read(nm, slit),
        );
        for (let k = 5; k <= 15; k++) {
          const setup = { ...s, distance: k / 10 };
          const m = markers(setup, true);
          expect(Math.abs(m.left)).toBeLessThanOrEqual(extent);
          expect(Math.abs(m.right)).toBeLessThanOrEqual(extent);
          const count = Math.round((m.right - m.left) / spacing(setup));
          const answer = ((m.right - m.left) / count).toFixed(2);
          const r = checkFringe(setup, m, false, String(count), answer);
          expect(r.note?.url).toBe(fringeLink(setup));
        }
      }
    }
  });
  it('同波长的光强复用课内模型，遮住一缝后中央减到四分之一，暗纹随波长移动', () => {
    const s = fringeSetup();
    const at = screenIntensity(s, false);
    for (const x of [-3, -0.15, 0, 0.5, 1, 3.1, 8]) {
      expect(at(x)).toBeCloseTo(intensity(fresh(false), x));
    }
    for (let nm = 400; nm <= 750; nm += 10) {
      const next = { ...s, nm };
      const open = screenIntensity(next, false);
      const covered = screenIntensity(next, true);
      expect(open(0)).toBe(1);
      expect(covered(0)).toBe(0.25);
      const dark = spacing(next) / 2;
      expect(open(dark)).toBeCloseTo(0, 10);
      expect(covered(dark)).toBeGreaterThan(0.2);
    }
  });
  it('缺少器材和非法条件不能导入实验本，条件不包含答案', () => {
    const s = fringeSetup();
    expect(fringeFromShelf(['光源', '光屏'])).toBeUndefined();
    expect(fringeFromShelf(fringeParts)).toBe(fringeLink(s));
    for (const part of fringeParts) {
      const url = fringeFromShelf(fringeParts.filter((p) => p !== part)) ?? '';
      expect(validFringeLink(url)).toBe(false);
      expect(parseFringe(url.slice(1)).parts).not.toContain(part);
      expect(fringeSample(url).outputs).toHaveLength(0);
    }
    expect(fringeCondition(fringeLink(s))).not.toContain('条纹间距');
    for (const wrong of [
      fringeLink(s) + '/3',
      fringeLink({ ...s, slit: 0.41 }),
      fringeLink({ ...s, distance: 2 }),
      fringeLink({ ...s, nm: 390 }),
      fringeLink({ ...s, distance: 1.01 }),
    ]) {
      expect(validFringeLink(wrong)).toBe(false);
    }
    expect(fringeFromLesson('interference', 450, 0.13)).toBe('');
    expect(fringeFromLesson('interference', 450, NaN)).toBe('');
    expect(fringeFromLesson('slit', 450, 0.5)).toBe('');
  });
  it('错把亮纹条数当间隔、对线不准和遮光时均给出针对性提示', () => {
    const s = fringeSetup();
    const m = markers(s, true);
    expect(checkFringe(s, m, true, '4', '1.1').note).toBeUndefined();
    expect(checkFringe(s, m, false, '5', '1.1').hint).toContain('亮纹条数');
    expect(checkFringe(s, m, false, '4', '1').hint).toContain('读数差');
    expect(checkFringe(s, markers(s), false, '4', '1.1').hint).toContain(
      '亮纹中心',
    );
    expect(
      checkFringe(s, { left: -0.04, right: 1.17 }, false, '1', '1.21').hint,
    ).toContain('3%');
    expect(checkFringe(s, m, false, '4', '1.1').note?.url).toBe(fringeLink(s));
  });
  it('键盘微调、示范对准、记录和复现，改变条件会清除旧读数', async () => {
    const w = mount(Bench, { props: { route: 'diy/fringe' } });
    try {
      const click = (name: string) => w.get('.' + name).trigger('click');
      const input = (name: string, n: string) =>
        w.get('[aria-label="' + name + '"]').setValue(n);
      await click('align');
      await w
        .get('[aria-label="A 测量线"]')
        .trigger('keydown', { key: 'ArrowRight', shiftKey: true });
      expect(w.get('[aria-label="A 测量线"]').attributes('aria-valuenow')).toBe(
        '-2.1',
      );
      await click('align');
      await input('亮纹间隔数', '4');
      await input('条纹间距', '1.1');
      await click('record');
      expect(w.emitted('note')?.[0]?.[0]).toMatchObject({
        url: fringeLink(fringeSetup()),
        result: expect.stringContaining('实测间距 1.1 mm'),
      });
      expect(w.get('.record').attributes('disabled')).toBeDefined();
      await input('波长', '650');
      expect(
        w.get<HTMLInputElement>('[aria-label="条纹间距"]').element.value,
      ).toBe('');
      expect(w.get('.record').attributes('disabled')).toBeDefined();
      await click('cover');
      expect(w.get('.message').text()).toContain('1/4');
      expect(w.find('.record').exists()).toBe(false);
      await w.get('.history button').trigger('click');
      expect(w.get<HTMLInputElement>('[aria-label="波长"]').element.value).toBe(
        '550',
      );
      await w.get('.parts button').trigger('click');
      expect(w.find('.fringe-board').exists()).toBe(false);
      await click('complete');
      expect(w.find('.fringe-board').exists()).toBe(true);
    } finally {
      w.unmount();
    }
  });
});
