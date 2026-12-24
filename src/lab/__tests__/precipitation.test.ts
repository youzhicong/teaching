import type { Dose } from '../precipitation/model';

import { describe, expect, it } from 'vitest';

import { topics } from '../course/catalog';
import {
  canAdd,
  compare,
  correction,
  evaluate,
  frame,
  state,
} from '../precipitation/model';
import { restore } from '../precipitation/record';

function silver(amount: number): Dose {
  return { ion: 'silver', amount };
}
function chloride(amount: number): Dose {
  return { ion: 'chloride', amount };
}

describe('高中离子反应与沉淀实操', () => {
  it('换组后恢复多次加液，过滤缺项、超量和错误的离子名称', () => {
    const r = {
      steps: [silver(4), chloride(6), chloride(2)],
      group: '第 1 组',
      reason: '曾经补错',
      answer: 6,
      excess: '均无剩余',
    };
    const bad = [
      null,
      {},
      { ...r, steps: [] },
      { ...r, steps: [silver(10), silver(0.5)] },
      { ...r, excess: 'AgCl' },
      { ...r, steps: [{ ion: '水', amount: 1 }] },
      { ...r, answer: '6' },
    ];
    expect(restore('无效记录')).toEqual([]);
    expect(restore(JSON.stringify([...bad, r]))).toEqual([r]);
  });
  it('逐格核对课例读数，两种反应离子的加入量各自等于剩余量与沉淀量之和', () => {
    for (let ag = 0; ag <= 10; ag += 0.5) {
      for (let cl = 0; cl <= 10; cl += 0.5) {
        const steps = [silver(ag), chloride(cl)].filter((d) => d.amount > 0);
        const s = state(steps);
        const next = correction(steps);
        if (ag === cl) {
          expect(next).toBeUndefined();
        } else {
          expect(next).toEqual(ag > cl ? chloride(ag - cl) : silver(cl - ag));
          if (!next) {
            throw new Error('未找到可以补齐的离子');
          }
          expect(canAdd(steps, next)).toBe(true);
          expect(state([...steps, next])).toMatchObject({
            freeSilver: 0,
            freeChloride: 0,
            solid: Math.max(ag, cl),
          });
        }
        expect(s.solid).toBe(topics.precipitate?.read(ag, cl));
        expect(s.freeSilver + s.solid).toBe(ag);
        expect(s.freeChloride + s.solid).toBe(cl);
        expect(s.freeSilver).toBeGreaterThanOrEqual(0);
        expect(s.freeChloride).toBeGreaterThanOrEqual(0);
        expect(s.freeSilver * s.freeChloride).toBe(0);
      }
    }
  });

  it('单独加入一种反应离子不能形成沉淀，恰好等量时两种反应离子均无剩余', () => {
    expect(state([])).toMatchObject({ solid: 0, lastGain: 0 });
    for (const first of [silver(4), chloride(4)]) {
      expect(state([first])).toMatchObject({ solid: 0, lastGain: 0 });
    }
    const equal = [chloride(4), silver(4)];
    expect(state(equal)).toMatchObject({
      solid: 4,
      lastGain: 4,
      freeSilver: 0,
      freeChloride: 0,
    });
    expect(evaluate(equal, 4, '均无剩余').pass).toBe(true);
    expect(evaluate(equal, 4, 'Ag⁺').pass).toBe(false);
  });

  it('继续补过量离子不增加沉淀，改补不足一方后只消耗可配对的量', () => {
    const base = [silver(4), chloride(6)];
    const wrong = [...base, chloride(1.5)];
    const corrected = [...wrong, silver(1.5)];
    expect(state(wrong)).toMatchObject({
      solid: 4,
      lastGain: 0,
      freeChloride: 3.5,
    });
    expect(state(corrected)).toMatchObject({
      solid: 5.5,
      lastGain: 1.5,
      freeChloride: 2,
    });
    expect(state([...corrected, silver(3)])).toMatchObject({
      solid: 7.5,
      lastGain: 2,
      freeSilver: 1,
      freeChloride: 0,
    });
    expect(state([silver(6), chloride(4), chloride(2.5)])).toMatchObject({
      solid: 6,
      lastGain: 2,
      freeSilver: 0,
      freeChloride: 0.5,
    });
  });

  it('调换顺序或拆成多次滴加时，最终总量相同，逐次增量能够重现不同过程', () => {
    const steps = [silver(1), chloride(1.5), chloride(2.5), silver(5)];
    const reversed = [...steps].reverse();
    for (const order of [steps, reversed, [silver(6), chloride(4)]]) {
      expect(state(order)).toMatchObject({
        silver: 6,
        chloride: 4,
        solid: 4,
        freeSilver: 2,
        freeChloride: 0,
      });
    }
    const gains = (order: Dose[]) =>
      order.map((_, i) => state(order.slice(0, i + 1)).lastGain);
    expect(gains(steps)).toEqual([0, 1, 0, 3]);
    expect(gains(reversed)).toEqual([0, 2.5, 1.5, 0]);
  });

  it('每种离子的累计上限相互独立，拒绝越界、非整步、未知离子及损坏历史', () => {
    const full: Dose[] = [];
    for (let i = 0; i < 20; i++) {
      for (const d of [silver(0.5), chloride(0.5)]) {
        expect(canAdd(full, d)).toBe(true);
        full.push(d);
      }
    }
    expect(state(full).solid).toBe(10);
    expect(canAdd(full, silver(0.5))).toBe(false);
    expect(canAdd([silver(10)], chloride(10))).toBe(true);
    expect(canAdd([silver(9.5)], silver(1))).toBe(false);
    expect(canAdd([chloride(6), chloride(5)], silver(1))).toBe(false);
    const invalid = [
      silver(0),
      chloride(-1),
      silver(0.25),
      chloride(10.5),
      silver(Number.NaN),
      chloride(Number.POSITIVE_INFINITY),
      { ion: 'unknown', amount: 1 } as unknown as Dose,
    ];
    for (const d of invalid) {
      expect(canAdd([], d)).toBe(false);
      expect(canAdd([d], silver(1))).toBe(false);
    }
  });

  it('分别检查沉淀总量和剩余离子，区分相加、取较大值、只算本次新增量三种误判', () => {
    const steps = [silver(4), chloride(6), silver(0.5)];
    expect(evaluate(steps, 4.5, 'Cl⁻')).toMatchObject({
      pass: true,
      amountOK: true,
      excessOK: true,
    });
    expect(evaluate(steps, 4.5, 'Ag⁺')).toMatchObject({
      pass: false,
      amountOK: true,
      excessOK: false,
    });
    const mistakes = [10.5, 6, 0.5].map((v) => evaluate(steps, v, 'Cl⁻'));
    for (const verdict of mistakes) {
      expect(verdict).toMatchObject({
        pass: false,
        amountOK: false,
        excessOK: true,
      });
      expect(verdict.message.trim()).toBeTruthy();
    }
    expect(new Set(mistakes.map((v) => v.message)).size).toBe(3);
    expect(evaluate(steps, Number.NaN, 'Cl⁻').pass).toBe(false);
  });

  it('液滴到达前不提前反应，到达时只悬浮新增沉淀，静置后原有固体仍在杯底', () => {
    const steps = [silver(4), chloride(2), chloride(3), chloride(1)];
    expect(frame(steps, 1.39)).toMatchObject({
      done: 1,
      solid: 0,
      suspended: 0,
    });
    for (const t of [1.4, 2.4]) {
      const current = frame(steps, t);
      expect(current.done).toBe(Math.floor(t) + 1);
      expect(current.lastGain).toBe(2);
      expect(current.suspended).toBeCloseTo(2);
    }
    const settling = frame(steps, 2.7);
    expect(settling.solid).toBe(4);
    expect(settling.suspended).toBeGreaterThan(0);
    expect(settling.suspended).toBeLessThan(2);
    expect(frame(steps, 3).suspended).toBe(0);
    expect(frame(steps, 3.4)).toMatchObject({
      solid: 4,
      freeChloride: 2,
      suspended: 0,
    });
    expect(frame(steps, 6)).toMatchObject({ done: 4, drop: null });
    expect(frame(steps, -1)).toMatchObject({ done: 0, solid: 0 });
  });

  it('回放、核对和对照不改动原始记录，对不同操作给出不同讲评', () => {
    const steps = [silver(4), chloride(6)];
    const snapshot = structuredClone(steps);
    const alternatives = [
      structuredClone(steps),
      [...steps].reverse(),
      [silver(6), chloride(4)],
      [...steps, silver(1)],
    ];
    const comments = alternatives.map((other) => compare(steps, other));
    expect(comments.every((s) => s.trim())).toBe(true);
    expect(new Set(comments).size).toBe(alternatives.length);
    frame(steps, 0.5);
    evaluate(steps, 4, 'Cl⁻');
    canAdd(steps, chloride(1));
    expect(steps).toEqual(snapshot);
  });
});
