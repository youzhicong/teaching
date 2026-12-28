import { mount } from '@vue/test-utils';

import { describe, expect, it } from 'vitest';

import { topics } from '../course/catalog';
import Lab from '../guide/lab.vue';
import Mixing from '../guide/mixing.vue';
import {
  findings,
  fromShelf,
  mixtureLink,
  observe,
  parseMixture,
  presets,
  setup,
  tools,
} from '../guide/mixture';

describe('同一烧杯内的物理与化学', () => {
  it('逐步加盐使同一方柱从沉底到漂浮，漂浮后浮力不再增大', () => {
    const m = setup();
    const before = observe(m);
    expect(before.motion).toBe('沉底');
    expect(before.buoyancy).toBeCloseTo(0.4);
    expect(observe({ ...m, mass: 40 }).motion).toBe('悬浮');
    const after = observe({ ...m, salt: 10 });
    expect(after.motion).toBe('漂浮');
    expect(after.buoyancy).toBeCloseTo(0.42);
    expect(after.load).toBeCloseTo(152);
    const saturated = observe({ ...m, salt: 50 });
    expect(saturated.buoyancy).toBeCloseTo(after.buoyancy);
    expect(saturated.displaced).toBeLessThan(after.displaced);
    expect(saturated.displaced).toBeCloseTo(35);
  });
  it('饱和时只把溶解部分计入质量分数，继续加水复溶', () => {
    const m = setup('salt');
    const r = observe(m);
    expect(r.residue).toBe(9);
    expect(r.dissolved).toBe(36);
    expect(r.percent).toBeCloseTo((36 / 136) * 100);
    expect(r.density).toBeCloseTo(1.2);
    expect(r.load).toBe(145);
    const dilute = observe({ ...m, water: 180 });
    expect(dilute.residue).toBe(0);
    expect(dilute.percent).toBe(20);
    expect(dilute.density).toBeCloseTo(1.14779, 5);
    expect(dilute.load).toBe(225);
  });
  it('水量不足时不能假装已经完全浸没', () => {
    const r = observe({ ...setup(), water: 20, mass: 30 });
    expect(r.displaced).toBeCloseTo(10);
    expect(r.motion).toContain('触底');
    expect(r.grounded).toBe(true);
    expect(r.load).toBe(50);
  });
  it('天平与外部测力计共同承重，轻物漂起后不受向下的绳力', () => {
    const m = setup('force');
    const r = observe(m);
    expect(r.tension).toBeCloseTo(0.4);
    expect(r.buoyancy).toBeCloseTo(0.2);
    expect(r.load).toBeCloseTo(170);
    const up = observe({ ...m, depth: 0 });
    expect(up.load).toBeCloseTo(150);
    expect(up.tension).toBeCloseTo(0.6);
    const down = observe({ ...m, depth: 100, mass: 28 });
    expect(down.tension).toBeCloseTo(0);
    expect(down.motion).toBe('漂浮');
    expect(down.load).toBeCloseTo(178);
  });
  it('逐滴跨过等量点，石蕊、酚酞和试纸响应不同', () => {
    const m = setup('neutral');
    const a = observe(m);
    const neutral = observe({ ...m, base: 400 });
    const b = observe({ ...m, base: 401 });
    expect(a.ph).toBeCloseTo(3.9025, 3);
    expect(a.tint?.name).toBe('红色');
    expect(neutral.ph).toBe(7);
    expect(neutral.paper?.band).toBe(7);
    expect(neutral.tint?.name).toBe('紫色');
    expect(b.ph).toBeCloseTo(10.096, 3);
    expect(b.tint?.name).toBe('蓝色');
    expect(observe({ ...m, dye: '酚酞', base: 400 }).tint?.name).toBe('无色');
    expect(observe({ ...m, dye: '酚酞', base: 401 }).tint?.name).toBe('粉红');
    const dilute = observe({ ...m, tools: [...m.tools, '水'] });
    expect(dilute.ph).toBeGreaterThan(a.ph ?? 7);
    expect(dilute.ph).toBeLessThan(7);
  });
  it('干杯和移除的器材不能继续提供材料或虚构仪表读数', () => {
    const m = setup('neutral');
    const dry = observe({ ...m, acid: 0, base: 0 });
    expect(dry.wet).toBe(false);
    expect(dry.ph).toBeUndefined();
    expect(dry.tint).toBeUndefined();
    expect(dry.paper).toBeUndefined();
    const blank = setup('empty');
    expect(findings(blank, observe(blank))).toEqual([]);
    const water = fromShelf(['水']);
    if (!water) {
      throw new Error('缺少水');
    }
    expect(findings(water, observe(water)).join(' ')).not.toContain('pH');
  });
  it('核对所有器材组合和极限用量的质量、受力和量程', () => {
    let valid = 0;
    for (let bits = 0; bits < 2 ** tools.length; bits++) {
      const selected = tools.filter((_, i) => bits & (1 << i));
      for (const amount of [0, 1]) {
        const m = {
          ...setup(),
          tools: selected,
          water: 200 * amount,
          acid: 800 * amount,
          base: 800 * amount,
          salt: 80,
          mass: 68,
        };
        const r = observe(m);
        if (
          r.level < 0 ||
          r.level > 400 ||
          r.displaced > 40 ||
          r.buoyancy - r.weight > 1e-8 ||
          !Object.values(r).every(
            (v) => typeof v !== 'number' || Number.isFinite(v),
          ) ||
          Math.abs(
            r.load + r.tension * 100 - r.solvent - r.salt - r.weight * 100,
          ) > 1e-7 ||
          Math.abs(r.dissolved + r.residue - r.salt) > 1e-7
        ) {
          throw new Error('组合失衡 ' + mixtureLink(m));
        }
        valid++;
      }
    }
    expect(valid).toBe(2048);
  });
  it('分享链接还原器材、剂量、物块和指示剂，拒绝损坏的用量', () => {
    for (const id of Object.keys(presets)) {
      const m = parseMixture('diy/mix/' + id);
      const restored = parseMixture(mixtureLink(m).slice(1));
      expect(observe(restored)).toEqual(observe(m));
    }
    const link = mixtureLink({
      ...setup('neutral'),
      base: 401,
      dye: '酚酞',
    }).slice(1);
    expect(parseMixture(link).dye).toBe('酚酞');
    for (const invalid of ['NaN', 'Infinity', '-1', '801', '1.1', '']) {
      expect(parseMixture(link.replace('/401/', '/' + invalid + '/'))).toEqual(
        setup(),
      );
    }
    expect(parseMixture('diy/mix/__proto__')).toEqual(setup());
  });
});
describe('老师备课与学生复现', () => {
  it('保留烧杯兼容项，支持器材库中的同类选择', () => {
    expect(fromShelf(['光源'])).toBeUndefined();
    expect(
      fromShelf(['蒸馏水', '水', '木块', '测力计', '电子秤', '光源']),
    ).toMatchObject({
      tools: ['水', '被测物', '弹簧测力计', '电子天平'],
      mass: 28,
    });
  });
  it('跨课选择食盐和被测物时，即使没有共同课例也能进入烧杯实验台', async () => {
    const lessons = ['solution', 'density'].map((scene) => ({
      title: '课堂',
      stage: '初中' as const,
      subject: '物理' as const,
      ...topics[scene],
      scene,
      book: '',
      summary: '',
      lessonId: 1,
      published: true,
    }));
    const w = mount(Lab, { props: { route: 'diy/equipment', lessons } });
    try {
      for (const item of ['食盐', '被测物', '水']) {
        const button = w
          .findAll('.shelf button')
          .find((b) => b.text() === item);
        expect(button).toBeDefined();
        await button?.trigger('click');
      }
      expect(w.findAll('.diy-cards a')).toHaveLength(0);
      const url = w.get('.mix-option a').attributes('href');
      if (!url) {
        throw new Error('没有生成烧杯实验链接');
      }
      await w.setProps({ route: url.slice(1) });
      expect(w.get('.observations').text()).toContain('漂浮');
      await w.get('button.main').trigger('click');
      await w.get('[aria-label="食盐质量"]').setValue(0);
      expect(w.get('.observations').text()).toContain('沉底');
      expect(w.get('.comparison').text()).toContain('漂浮');
      expect(w.get('.beaker').text()).toContain('上次液面');
    } finally {
      w.unmount();
    }
  });
  it('一滴改变结果，记录可复原，移除仪器时同步移除示值', async () => {
    const w = mount(Mixing, { props: { route: 'diy/mix/neutral' } });
    try {
      const readings = () => w.get('.observations').text();
      expect(readings()).toContain('pH 3.90');
      await w.get('button.main').trigger('click');
      await w.get('[aria-label="碱液加一滴"]').trigger('click');
      expect(readings()).toContain('pH 7.00');
      await w.get('[aria-label="碱液加一滴"]').trigger('click');
      expect(readings()).toContain('pH 10.10');
      await w.get('.record').trigger('click');
      expect(readings()).toContain('pH 3.90');
      await w
        .findAll('.tools button')
        .find((b) => b.text().includes('pH计'))
        ?.trigger('click');
      expect(readings()).not.toContain('pH');
      expect(w.get('svg.beaker').text()).not.toContain('pH');
    } finally {
      w.unmount();
    }
  });
});
