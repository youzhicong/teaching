import { describe, expect, it } from 'vitest';

import sql from '../../../backend/script/sql/teaching_topics.sql?raw';
import { readTopic, topics } from '../course/catalog';
import { sample } from '../course/figures';
import { choices, quiz } from '../course/topic';
import { canRecord, initialInquiry, setValue } from '../workshop/inquiry';

describe('通用课标主题', () => {
  it('数据库、科目、学段、预览图和场景逐条对应', () => {
    const covers = import.meta.glob('/public/models/*.webp');
    const rows = [
      ...sql.matchAll(
        /\((\d+),'(\w+)','([^']+)','([^']+)','([^']+)','([^']+)','([^']+)'\)/g,
      ),
    ];
    expect(rows.length).toBe(285);
    expect(new Set(rows.map((row) => row[1])).size).toBe(rows.length);
    expect(rows.map((row) => row[2]).sort()).toEqual(
      Object.keys(topics).sort(),
    );
    for (const [, num, scene, subject, stage, title, book, summary] of rows) {
      const t = topics[scene ?? ''];
      if (!t) {
        throw new Error('场景未注册 ' + num);
      }
      expect([
        t.subject,
        t.stage,
        t.title,
        t.stage + t.subject + ' · ' + t.theme,
        t.question,
      ]).toEqual([subject, stage, title, book, summary]);
      expect(
        covers['/public/models/' + t.scene + '.webp'],
        t.scene,
      ).toBeDefined();
    }
  });
  it('参数有合法起点，边界和图线不产生无效结果，每道自测都有唯一选项', () => {
    for (const t of Object.values(topics)) {
      const q = quiz(t);
      expect(new Set(q.choices).size, t.scene).toBe(3);
      expect(q.choices[q.correct], t.scene).toBeTruthy();
      for (const [, , min, max, initial, step = 1] of [t.x, t.y]) {
        expect(initial, t.scene).toBeGreaterThanOrEqual(min);
        expect(initial, t.scene).toBeLessThanOrEqual(max);
        for (const v of [initial, max]) {
          const n = (v - min) / step;
          expect(n, t.scene).toBeCloseTo(Math.round(n));
        }
      }
      for (const b of [t.y[2], t.y[3], t.y[4]]) {
        const { values } = sample(t, b);
        expect(values.every(Number.isFinite), t.scene).toBe(true);
        for (const a of [t.x[2], t.x[3], t.x[4]]) {
          const data = readTopic(t, a, b, -1);
          expect(data.join(' '), t.scene).not.toMatch(/NaN|Infinity|undefined/);
        }
      }
    }
  });
  it('每个观察点都可独立选择、核对和换题', () => {
    for (const t of Object.values(topics)) {
      if (!t.evidence) {
        continue;
      }
      const s = initialInquiry(t.scene);
      for (const [i, text] of t.evidence.results.entries()) {
        setValue(s, i);
        expect(canRecord(s)).toBe(false);
        s.answer = choices(t).indexOf(text);
        expect(canRecord(s)).toBe(true);
        expect(readTopic(t, i, s.second, s.answer)[3]).toBe('匹配');
        expect(readTopic(t, i, s.second, (s.answer + 1) % 3)[3]).toBe(
          '再看依据',
        );
      }
    }
  });
  it('用可手算的条件核对代表性模型', () => {
    for (const [id, a, b, v] of [
      ['lens', 20, 10, 20],
      ['hydro', 30, 1000, 3000],
      ['buoyancy', 100, 1000, 1],
      ['projectile', 1.5, 4, 6],
      ['fall', 2, 9.8, 19.6],
      ['parallel', 10, 20, 0.9],
      ['linear', 1, 4, 2],
      ['capillary', 0.5, 72, 144 / 4.9],
      ['electron', 100, 20, 0.88],
      ['equipotential', 20, 4, 180],
      ['collision', 1, 4, 4],
      ['doppler', 0, 440, 440],
      ['netforce', 22, 40, 4],
      ['thirdlaw', 2, 4, 2],
      ['film', 50, 500, 1],
      ['distill', 50, 3, 6],
      ['ratetemp', 30, 2, 2],
      ['brownian', 10, 2, 2],
      ['shadow', 1.5, 5, 5],
      ['limitsecant', 1, 0.5, 2],
      ['polyhedron', 5, 4, 15],
      ['respiration', 30, 20, 1.8],
      ['survival', 60, 10, 50],
      ['rotate', 90, 2, Math.PI],
      ['focus', 2, 2, 2],
      ['nightlight', 100, 100, 0],
      ['nightlight', 95, 100, 12],
      ['thermistor', 25, 10, 10],
      ['swing', 100, 40, Math.PI ** 2],
      ['incline', 30, 2, 9.8],
      ['rheostat', 50, 20, 0.3],
      ['diffusion', 4, 1, 87.5],
      ['surface', 12, 2, 1],
      ['capture', 30, 5, 120],
      ['ion', 8, 10, -2],
      ['isotope', 6, 8, 14],
      ['recovery', 50, 25, 7],
      ['halflife', 20, 10, 25],
      ['solution', 10, 90, 10],
      ['titration', 20, 20, 7],
      ['normal', 0, 1, 1 / Math.sqrt(2 * Math.PI)],
      ['binomial', 5, 50, 24.609375],
      ['mendel', 50, 50, 25],
      ['budget', 40, 50, -10],
    ] as const) {
      expect(topics[id]?.read(a, b), id).toBeCloseTo(v, 6);
    }
  });
});
