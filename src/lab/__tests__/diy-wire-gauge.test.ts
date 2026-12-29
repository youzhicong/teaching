import { mount } from '@vue/test-utils';

import { describe, expect, it } from 'vitest';

import { topics } from '../course/catalog';
import { kit } from '../guide/kits';
import {
  gaugeFeedback,
  gaugeNote,
  gaugeParts,
  gaugeScale,
  gaugeSetup,
  gaugeState,
  parseWireGauge,
  validWireGaugeLink,
  wireGaugeCondition,
  wireGaugeFromLesson,
  wireGaugeFromShelf,
  wireGaugeLink,
  wireGaugeSample,
} from '../guide/wire-gauge';
import WireGauge from '../guide/wire-gauge.vue';

describe('金属丝测量台', () => {
  it('核对每个课例量程点、读数和复现参数', () => {
    for (let length = 1; length <= 20; length++) {
      for (let i = 2; i <= 20; i++) {
        const area = i / 20;
        const url = wireGaugeFromLesson('resistivity', length, area);
        expect(validWireGaugeLink(url)).toBe(true);
        const s = parseWireGauge(url.slice(1));
        expect(wireGaugeLink(s)).toBe(url);
        const r = gaugeState(s);
        expect(r.ohms).toBe(topics.resistivity?.read(length, area));
        expect(r.diameter / 1000).toBeCloseTo(
          Math.sqrt((4 * area) / Math.PI),
          3,
        );
        expect(wireGaugeCondition(url)).not.toContain('Ω');
        expect(wireGaugeSample(url).outputs[0]?.value).toBe(r.ohms);
      }
    }
    const thin = gaugeState({ ...gaugeSetup(), byDiameter: true, size: 20 });
    const thick = gaugeState({ ...gaugeSetup(), byDiameter: true, size: 70 });
    expect(thick.ohms).toBeCloseTo(thin.ohms / 4);
  });
  it('偏零修正与半毫米进位都能判读', () => {
    expect(gaugeScale(499)).toEqual({ base: 0, divisions: 49.9 });
    expect(gaugeScale(500)).toEqual({ base: 0.5, divisions: 0 });
    expect(gaugeScale(1000)).toEqual({ base: 1, divisions: 0 });
    const s = { ...gaugeSetup(), byDiameter: true, size: 19, offset: 20 };
    expect(gaugeState(s)).toMatchObject({ diameter: 490, indicated: 510 });
    expect(gaugeFeedback(s, '0.5', '1', '0.020')).toBe('');
    expect(gaugeFeedback(s, '0', '1', '0.020')).toContain('半毫米');
    expect(gaugeFeedback(s, '0.5', '1', '0')).toContain('零位');
    expect(gaugeFeedback(s, '0.5', '3', '0.020')).toContain('格');
  });
  it('缺件、超量程及无关器材不能产生读数', () => {
    const link = wireGaugeFromShelf(kit('resistivity'));
    expect(link).toBe(wireGaugeLink(gaugeSetup()));
    expect(wireGaugeFromShelf(['刻度尺', '导线'])).toBeUndefined();
    for (const item of gaugeParts) {
      const partial = {
        ...gaugeSetup(),
        parts: gaugeParts.filter((p) => p !== item),
      };
      expect(validWireGaugeLink(wireGaugeLink(partial))).toBe(false);
      expect(gaugeNote(partial)).toBeUndefined();
    }
    expect(wireGaugeFromLesson('resistivity', 2, 0.123)).toBe('');
    for (const url of [
      link + '/x',
      '#diy/wire-gauge',
      wireGaugeLink({ ...gaugeSetup(), size: 19 }),
      wireGaugeLink({ ...gaugeSetup(), metal: 9 }),
      wireGaugeLink({ ...gaugeSetup(), offset: 2 }),
    ]) {
      expect(validWireGaugeLink(url)).toBe(false);
    }
  });
  it('接触后才能核读，接通两夹后才可记录，改动条件会清除旧答案', async () => {
    const w = mount(WireGauge, { props: { route: 'diy/wire-gauge' } });
    try {
      const record = w.get('.record');
      expect(record.attributes('disabled')).toBeDefined();
      expect(w.get('.digits').text()).toBe('OL');
      await w.get('.handle').trigger('keydown', { key: 'Home' });
      await w.get('.base').setValue('0.5');
      await w.get('.ticks').setValue('21.4');
      expect(w.get('.feedback').text()).toContain('正确');
      await w.get('.left').trigger('click');
      expect(record.attributes('disabled')).toBeDefined();
      await w.get('.right').trigger('click');
      expect(record.attributes('disabled')).toBeUndefined();
      expect(w.get('.digits').text()).toContain('0.35 Ω');
      await record.trigger('click');
      expect(w.emitted('note')?.[0]?.[0]).toEqual(gaugeNote(gaugeSetup()));
      await w.get('[aria-label="偏零练习"]').setValue(true);
      await w.get('.zero').trigger('click');
      expect(record.attributes('disabled')).toBeDefined();
      expect(w.find('.answer').exists()).toBe(false);
      await w.get('.zero').trigger('click');
      await w.get('.tighten').trigger('click');
      await w.get('.demonstrate').trigger('click');
      expect(w.get('.answer').text()).toContain('0.020');
      expect(w.get('.digits').text()).toBe('OL');
    } finally {
      w.unmount();
    }
  });
});
