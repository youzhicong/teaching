import { mount } from '@vue/test-utils';

import { describe, expect, it } from 'vitest';

import { topics } from '../course/catalog';
import {
  analyzerCondition,
  analyzerFromLesson,
  analyzerFromShelf,
  analyzerLink,
  analyzerParts,
  analyzerSample,
  analyzerSetup,
  checkAnalyzer,
  meterText,
  parseAnalyzer,
  validAnalyzerLink,
} from '../guide/analyzer';
import Bench from '../guide/analyzer.vue';
import { output } from '../polarization/model';

describe('偏振光实验台', () => {
  it('覆盖 370 组课内条件，平行透射且正交严格消光，分享条件不带答案', () => {
    for (let n = 1; n <= 10; n++) {
      for (let a = 0; a <= 180; a += 5) {
        const link = analyzerFromLesson('polarization', a, n);
        expect(validAnalyzerLink(link)).toBe(true);
        const setup = parseAnalyzer(link.slice(1));
        expect(setup).toMatchObject({ angle: a, source: n, placement: 'out' });
        expect(analyzerCondition(link)).not.toContain('透射光强');
        expect(analyzerSample(link).outputs[0]?.value).toBeCloseTo(
          topics.polarization?.read(a, n) ?? -1,
          10,
        );
        expect(checkAnalyzer(setup, meterText(output(setup))).note?.url).toBe(
          link,
        );
        if (a === 90) {
          expect(output(setup)).toBe(0);
        }
        if ([0, 180].includes(a)) {
          expect(output(setup)).toBe(n);
        }
      }
    }
  });
  it('区分附加片插在中间和末端，撤片后清除无效角度条件，微弱透射保留有效数字', () => {
    const s = { ...analyzerSetup(), angle: 90, source: 8 };
    const between = { ...s, placement: 'between' as const };
    const after = { ...s, placement: 'after' as const };
    expect(output(between)).toBeCloseTo(2);
    expect(output(after)).toBe(0);
    expect(checkAnalyzer(between, '4').hint).toContain('第二片');
    expect(checkAnalyzer(between, '2').note?.url).toBe(analyzerLink(between));
    expect(analyzerLink({ ...s, middle: 125 })).toBe(analyzerLink(s));
    for (const setup of [between, after]) {
      expect(parseAnalyzer(analyzerLink(setup).slice(1))).toEqual(setup);
    }
    const dim = { ...between, angle: 178, middle: 89, source: 1 };
    const text = meterText(output(dim));
    expect(text).not.toContain('e');
    expect(Number(text)).toBeGreaterThan(0);
    expect(checkAnalyzer(dim, text).note).toBeDefined();
    expect(checkAnalyzer(dim, '0').note).toBeUndefined();
  });
  it('只匹配偏振器材，拒绝缺件记录和越界或非规范条件', () => {
    const link = analyzerLink(analyzerSetup());
    expect(analyzerFromShelf(analyzerParts)).toBe(link);
    expect(analyzerFromShelf(['光源', '光具座'])).toBeUndefined();
    for (const item of analyzerParts) {
      const part =
        analyzerFromShelf(analyzerParts.filter((p) => p !== item)) ?? '';
      expect(validAnalyzerLink(part)).toBe(false);
      expect(analyzerSample(part).outputs).toHaveLength(0);
    }
    for (const bad of [
      link + '/extra',
      link.replace('/45/', '/045/'),
      link.replace('/45/', '/181/'),
      link.replace('/5/', '/0/'),
      link.replace('out', 'between/190'),
      link.replace('out', 'constructor'),
      '#diy/analyzer',
    ]) {
      expect(validAnalyzerLink(bad)).toBe(false);
    }
    expect(analyzerFromLesson('refraction', 45, 8)).toBe('');
    expect(analyzerFromLesson('polarization', 43, 8)).toBe('');
  });
  it('开灯后读数才可记录，键盘调盘与附加片移动即时重置，转盘支持两端', async () => {
    const w = mount(Bench, {
      props: { route: analyzerFromLesson('polarization', 0, 8).slice(1) },
    });
    try {
      const click = (name: string) => w.get('.' + name).trigger('click');
      const record = w.get('.record');
      const answer = w.get('[aria-label="透射光强"]');
      const angle = w.get('[aria-label="检偏器角度"]');
      expect(record.attributes('disabled')).toBeDefined();
      await click('power');
      await angle.setValue('45');
      expect(w.get('output').text()).toBe('4');
      await answer.setValue('4');
      await click('record');
      expect(w.emitted('note')?.[0]?.[0]).toMatchObject({
        url: analyzerFromLesson('polarization', 45, 8),
        result: expect.stringContaining('透射光强 4'),
      });
      const dial = w.get('[data-knob="angle"]');
      await dial.trigger('keydown', { key: 'End' });
      expect(dial.attributes('aria-valuenow')).toBe('180');
      expect(record.attributes('disabled')).toBeDefined();
      await dial.trigger('keydown', { key: 'Home' });
      expect(dial.attributes('aria-valuenow')).toBe('0');
      await angle.setValue('90');
      expect(w.find('[data-spot]').exists()).toBe(false);
      await answer.setValue('0');
      expect(record.attributes('disabled')).toBeUndefined();
      await click('between');
      expect(w.find('[data-spot]').exists()).toBe(true);
      expect(w.get('output').text()).toBe('2');
      expect(record.attributes('disabled')).toBeDefined();
      await click('after');
      expect(w.get('output').text()).toBe('0');
      await w.get('.parts button').trigger('click');
      expect(w.find('.meter').exists()).toBe(false);
      await click('complete');
      expect(w.get('output').text()).toBe('—');
    } finally {
      w.unmount();
    }
  });
});
