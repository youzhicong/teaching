import type { Trial } from '../workshop/lesson-log';

import { ref } from 'vue';

import { describe, expect, it } from 'vitest';

import { topics } from '../course/catalog';
import { optics } from '../mistakes/diagnosis';
import {
  assess,
  conjugate,
  explain,
  initialRail,
  mystery,
  observe,
  place,
  pupil,
  ray,
} from '../optics/model';
import { focalSummary } from '../optics/record';
import { useRail } from '../optics/use-rail';
import { entryData, experimentTable } from '../workshop/lesson-log';
import { lessonReport } from '../workshop/lesson-report';

describe('可移动光具座', () => {
  it('测量按标称焦距分别统计，错答和未提交的实验不影响均值', () => {
    const rail = {
      ...initialRail(mystery),
      screen: 74,
      answer: { u: 24, v: 24, f: 12 },
    };
    const records = [
      { rail },
      {
        rail: {
          ...rail,
          source: 20,
          screen: 70,
          answer: { u: 30, v: 20, f: 12 },
        },
      },
      { rail: { ...rail, answer: { u: 24, v: 74, f: 18 } } },
      { rail: { ...rail, f: 8, screen: 62, answer: { u: 24, v: 12, f: 8 } } },
      { rail: initialRail(mystery) },
      {},
    ];
    expect(focalSummary(records)).toEqual([
      '标称 12 cm · 有效测量 2 次 · 平均焦距 12 cm · 待复核 1 次',
      '标称 8 cm · 有效测量 1 次 · 平均焦距 8 cm · 待复核 0 次',
    ]);
  });
  it('实像与已有透镜实验一致，焦面、虚像和导轨外像分别处理', () => {
    const r = initialRail();
    for (let u = 12; u <= 50; u++) {
      const v = conjugate(u, 10, 10).v;
      expect(v).toBeCloseTo(topics.lens?.read(u, 10) ?? Number.NaN);
      expect(v).toBe(optics([u, 10, 0]).image);
    }
    expect(observe({ ...r, screen: 65 })).toMatchObject({
      focused: true,
      nature: '倒立缩小实像',
      m: -0.5,
    });
    expect(observe(initialRail(1))).toMatchObject({
      focused: true,
      nature: '倒立放大实像',
      m: -2,
    });
    expect(observe(initialRail(2))).toMatchObject({
      focused: true,
      nature: '倒立等大实像',
      m: -1,
    });
    expect(observe({ ...r, source: 40 })).toMatchObject({
      v: null,
      focused: false,
      m: null,
    });
    expect(observe(initialRail(4))).toMatchObject({
      v: -40,
      m: 5,
      canCompare: true,
      measurable: false,
    });
    expect(explain({ ...r, source: 39 })).toContain('超出了导轨');
    expect(conjugate(30, 15.25, 10).focused).toBe(true);
    expect(conjugate(30, 15.5, 10).focused).toBe(false);
  });
  it('不同孔径的光线在同一像点交会，虚像用出射光线的反向延长线', () => {
    for (const f of [5, 8, 10, 12, 15, 20]) {
      for (let u = 5; u <= 70; u += 0.5) {
        const { v } = conjugate(u, 0, f);
        for (const h of [-3, -1, 0, 1, 3]) {
          if (v === null) {
            expect(ray(2, h, u, f, 10) - h).toBeCloseTo(-20 / u);
          } else {
            expect(ray(2, h, u, f, v)).toBeCloseTo((-2 * v) / u);
          }
        }
      }
    }
  });
  it('区分像被光屏裁掉、偏出屏外、遮半片和全遮挡', () => {
    const r = initialRail(2);
    expect(observe(initialRail(3))).toMatchObject({
      focused: true,
      clipped: true,
      measurable: false,
    });
    expect(observe({ ...r, rise: 4, lift: 4 }).missed).toBe(true);
    expect(observe({ ...r, rise: 2, lift: -2 }).centered).toBe(true);
    expect(pupil('upper')).toEqual([-3, 0]);
    expect(pupil('lower')).toEqual([0, 3]);
    for (const mask of ['upper', 'lower'] as const) {
      expect(observe({ ...r, mask })).toMatchObject({
        measurable: true,
        state: '清晰完整 · 亮度降低',
      });
    }
    expect(observe({ ...r, mask: 'closed' })).toMatchObject({
      state: '光路被遮断',
      measurable: false,
    });
  });
  it('各支架保持间距，边界、半厘米刻度、高差可控', () => {
    const r = initialRail();
    expect(place(r, 'lens', 0).lens).toBe(25);
    expect(place(r, 'source', 90, 9)).toMatchObject({ source: 45, rise: 4 });
    expect(place(r, 'screen', 150, -8)).toMatchObject({
      screen: 100,
      lift: -4,
    });
    expect(place(r, 'lens', 42.3).lens).toBe(42.5);
    expect(place(r, 'source', Number.NaN)).toBe(r);
  });
  it('区分两个刻度读错、公式错误和真实测量误差', () => {
    const r = { ...initialRail(mystery), screen: 74 };
    const correct = { u: 24, v: 24, f: 12 };
    expect(assess({ ...r, answer: { ...correct, u: 26 } })).toContain(
      '光源刻度',
    );
    expect(assess({ ...r, answer: { ...correct, v: 74 } })).toContain(
      '光屏刻度',
    );
    expect(assess({ ...r, answer: { ...correct, f: 24 } })).toContain('乘积');
    expect(assess({ ...r, answer: correct })).toContain('测量正确');
    expect(assess({ ...r, screen: 76, answer: correct })).toBe('');
  });
  it('保留统一起点，换组清空测量并保持未知镜片，退出恢复老师问题', () => {
    const q = ref('原有提问');
    const desk = useRail('lens', q);
    desk.setExercise(mystery);
    desk.replaceLens();
    const f = desk.rail.value?.f;
    expect(f).not.toBe(12);
    desk.resetRail();
    expect(desk.rail.value?.f).toBe(f);
    desk.editRail({ ...initialRail(mystery), screen: 74 });
    desk.setRailStart();
    desk.measureRail({ u: 24, v: 24, f: 12 });
    expect(desk.rail.value?.answer?.f).toBe(12);
    desk.resetRail();
    expect(desk.rail.value?.screen).toBe(74);
    expect(desk.rail.value?.answer).toBeUndefined();
    desk.restoreRail();
    expect(q.value).toBe('原有提问');
  });
  it('混合课堂记录保留器材、作答、点评及错误原因', () => {
    const t = {
      group: '第二组',
      question: '测焦距',
      thought: '找到倒像',
      note: '用刻度差',
      prediction: '10 cm',
      inquiry: { scene: 'lens', value: 30, second: 10 },
      rail: {
        ...initialRail(mystery),
        screen: 74,
        answer: { u: 24, v: 74, f: 12 },
      },
    } as Trial;
    const rows = [{ ...t, rail: undefined }, t];
    expect(entryData(t)[2]).toContain('清晰完整');
    const csv = experimentTable(rows, false);
    expect(
      new Set(csv.split('\r\n').map((row) => row.split('","').length)).size,
    ).toBe(1);
    for (const text of [
      csv,
      lessonReport('光具座', ['一', '二', '三', '四'], [], rows, []),
    ]) {
      for (const word of [
        '第二组',
        '测未知焦距',
        '74 cm',
        '再量像距',
        '用刻度差',
      ]) {
        expect(text).toContain(word);
      }
    }
  });
});
