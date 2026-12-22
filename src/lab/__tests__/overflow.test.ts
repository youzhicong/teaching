import type { Trial } from '../workshop/lesson-log';

import { ref } from 'vue';

import { Group } from 'three';
import { describe, expect, it } from 'vitest';

import { topics } from '../course/catalog';
import { release } from '../geometry';
import {
  area,
  grade,
  levels,
  liquids,
  moveBlock,
  notes,
  prepare,
  read,
  setLevel,
  tankArea,
  weight,
} from '../overflow/model';
import { tankDetails, tankSummary } from '../overflow/record';
import { overflowScene } from '../overflow/scene';
import { useOverflow } from '../overflow/use-overflow';
import { entryData, experimentTable } from '../workshop/lesson-log';
import { lessonReport } from '../workshop/lesson-report';

describe('溢水杯与浮力', () => {
  it('三维场景只在新液体溢出时滴液，反复操作复用原有仪器', () => {
    const g = new Group();
    const scene = overflowScene(g);
    const initial = [...g.children];
    const o = prepare(3);
    scene.update(o, 0);
    expect(scene.animate(5)).toBe(false);
    scene.update(moveBlock(o, 4), 10);
    expect(scene.animate(50)).toBe(false);
    const full = moveBlock(o, 10);
    scene.update(full, 100);
    expect(scene.animate(200)).toBe(true);
    expect(scene.animate(899)).toBe(false);
    scene.update(moveBlock(full, 15), 900);
    expect(scene.animate(920)).toBe(false);
    const lost = prepare(4);
    scene.update(lost, 1000);
    scene.update(moveBlock(lost, 5), 1100);
    expect(scene.animate(1200)).toBe(true);
    expect(g.children).toHaveLength(initial.length);
    expect(g.children.every((mesh, i) => mesh === initial[i])).toBe(true);
    release(g);
  });
  it('在三种液体中反复升降，液体体积守恒，拉力与浮力之和等于重力', () => {
    for (const fluid of liquids.keys()) {
      for (const gap of levels) {
        let o = setLevel(prepare(0, fluid), gap);
        for (const depth of [
          -1, 0, 1.5, 4, 2.5, 8, 10, 13, 18.5, 5, -2, 9, 11,
        ]) {
          const before = o;
          o = moveBlock({ ...o, cup: !o.cup }, depth);
          const t = read(o);
          expect(t.gap * tankArea + t.displaced).toBeCloseTo(
            o.shortfall + o.caught + o.lost,
          );
          expect(o.caught).toBeGreaterThanOrEqual(before.caught);
          expect(o.lost).toBeGreaterThanOrEqual(before.lost);
          expect(t.gap).toBeGreaterThanOrEqual(0);
          expect(t.force + t.tension).toBeCloseTo(weight);
          expect(t.force).toBeCloseTo(
            topics.buoyancy?.read(t.displaced, t.density) ?? Number.NaN,
          );
          expect(t.lower).toBeCloseTo(
            topics.hydro?.read(t.bottom, t.density) ?? Number.NaN,
          );
          expect(t.force).toBeCloseTo(((t.lower - t.upper) * area) / 10000);
        }
      }
    }
  });
  it('完全浸没后再下放，压强都增大，但压强差、浮力和接液质量不变', () => {
    const o = moveBlock(prepare(2), 10);
    expect(read(o)).toMatchObject({
      upper: 0,
      lower: 1000,
      force: 1,
      scale: 100,
    });
    const deep = moveBlock(o, 15);
    expect(read(deep)).toMatchObject({
      upper: 500,
      lower: 1500,
      force: 1,
      scale: 100,
    });
    expect(read(deep).force).toBe(topics.netforce?.read(15, area));
    const check = (force: number, comparison: number) =>
      grade({ ...deep, answer: { force, comparison } });
    expect(check(1, 1500)).toContain('下表面压强减去');
    expect(check(10, 1000)).toContain('0.001 m²');
    expect(check(1, 1000)).toContain('两项正确');
    expect(
      tankDetails({ ...deep, answer: { force: 1, comparison: 1000 } }),
    ).toContain('压强差 1000 Pa');
  });
  it('缺液时先抬高液面，液面到达溢水口才开始收集', () => {
    const o = prepare(3);
    expect(read(moveBlock(o, 1)).force).toBe(0);
    const partial = moveBlock(o, 3);
    expect(read(partial)).toMatchObject({ immersion: 2.5, gap: 0.5, scale: 0 });
    expect(setLevel(partial, 0)).toBe(partial);
    expect(moveBlock(partial, 5).caught).toBe(0);
    const full = moveBlock(partial, 10);
    expect(full.caught).toBe(50);
    expect(read(full)).toMatchObject({ force: 1, liquid: 0.5, displaced: 100 });
    expect(grade({ ...full, answer: { force: 1, comparison: 0.5 } })).toContain(
      '两个力不相等',
    );
    expect(read(moveBlock(setLevel(o, 2), 10))).toMatchObject({
      force: 1,
      liquid: 0,
    });
    expect(setLevel(o, 3)).toBe(o);
    expect(moveBlock(o, Number.NaN)).toBe(o);
    expect(moveBlock(o, 21).depth).toBe(19);
    expect(moveBlock(o, 1.3).depth).toBe(1.5);
  });
  it('漏接、缺液和往返操作可叠加，放回小杯不能追回漏接的液体', () => {
    const start = moveBlock(setLevel(prepare(4), 0.5), 5);
    expect(start).toMatchObject({ lost: 25, caught: 0 });
    const full = moveBlock({ ...start, cup: true }, 10);
    expect(full).toMatchObject({ lost: 25, caught: 50 });
    const raised = moveBlock(full, -2);
    expect(read(raised)).toMatchObject({ gap: 2, force: 0, liquid: 0.5 });
    expect(setLevel(raised, 0)).toBe(raised);
    expect(notes(raised)).toMatch(/初始缺液 25.*漏接 25.*没有回流/);
    expect(moveBlock(raised, 10)).toEqual(full);
  });
  it('未去皮会多计空杯质量，核对液重与拉力时给出不同提示', () => {
    const o = moveBlock(prepare(5, 2), 10);
    expect(read(o)).toMatchObject({
      mass: 120,
      scale: 160,
      force: 1.2,
      liquid: 1.2,
    });
    expect(grade({ ...o, answer: { force: 1.5, comparison: 1.6 } })).toContain(
      '再算浮力',
    );
    expect(grade({ ...o, answer: { force: 1.2, comparison: 1.6 } })).toContain(
      '40 g',
    );
    expect(grade({ ...o, answer: { force: 1.2, comparison: 1.2 } })).toContain(
      '两个力相等',
    );
  });
  it('切组恢复教师指定起点，清除作答，离开恢复原问题', () => {
    const q = ref('最初的设问');
    const desk = useOverflow('hydro', q);
    expect(desk.initial).toBe(1);
    desk.setTankTask(4);
    desk.editTank(moveBlock(prepare(4), 5));
    desk.checkTank({ force: 0.5, comparison: 0 });
    expect(desk.tank.value?.answer).toBeUndefined();
    desk.rememberTank();
    desk.editTank(moveBlock({ ...prepare(), lost: 50 }, 10));
    desk.checkTank({ force: -1, comparison: 0.5 });
    expect(desk.tank.value?.answer).toBeUndefined();
    desk.checkTank({ force: 1, comparison: 0.5 });
    expect(desk.tank.value?.answer?.comparison).toBe(0.5);
    desk.resetTank();
    expect(desk.tank.value).toMatchObject({ depth: 5, lost: 50, cup: false });
    expect(desk.tank.value?.answer).toBeUndefined();
    desk.setTankTask(1);
    expect(desk.start.value).toBeUndefined();
    desk.restoreTank();
    expect(q.value).toBe('最初的设问');
  });
  it('收集条件单独统计，不把压强实验、未浸入、提起后碰巧相等当成验证成功', () => {
    const full = moveBlock(prepare(3), 10);
    const raised = moveBlock(full, 6);
    expect(read(raised).force).toBe(read(raised).liquid);
    expect(
      grade({ ...raised, answer: { force: 0.5, comparison: 0.5 } }),
    ).toContain('碰巧相等');
    expect(
      grade({ ...prepare(), answer: { force: 0, comparison: 0 } }),
    ).toContain('还没有排开');
    expect(tankSummary([{}, { tank: prepare(1) }])).toBe('');
    expect(
      tankSummary(
        [
          full,
          raised,
          prepare(),
          moveBlock(prepare(5), 10),
          moveBlock(prepare(2), 12),
        ].map((tank) => ({ tank })),
      ),
    ).toContain('可对照 1 次 · 需重测 2 次 · 未完成 1 次');
  });
  it('普通实验和溢水杯共存时，表格与报告保留解释、实测值、误差原因与输入', () => {
    const trial = {
      group: '第三组',
      question: '怎样才算接全了？',
      thought: '没装满',
      prediction: '一样重',
      note: '对比修正前后',
      inquiry: { scene: 'buoyancy', value: 100, second: 1000 },
      tank: {
        ...moveBlock(prepare(3), 10),
        answer: { force: 1, comparison: 0.5 },
      },
    } as Trial;
    const rows = [{ ...trial, tank: undefined }, trial];
    expect(entryData(trial)[2]).toBe('1.000 N / 0.500 N');
    const csv = experimentTable(rows, false);
    expect(
      new Set(csv.split('\r\n').map((row) => row.split('","').length)).size,
    ).toBe(1);
    const report = lessonReport(
      '溢水杯',
      ['一', '二', '三', '四'],
      [],
      rows,
      [],
    );
    expect(report).toContain('需重测 1 次');
    for (const text of [csv, report]) {
      for (const word of [
        '第三组',
        '初始缺液 50 mL',
        '学生填写浮力 1 N、液重 0.5 N',
        '两个力不相等',
        '对比修正前后',
      ]) {
        expect(text).toContain(word);
      }
    }
  });
});
