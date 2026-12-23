// @vitest-environment happy-dom
import type { Lesson } from '@/api/teaching/model';

import { describe, expect, it } from 'vitest';

import { topics } from '../course/catalog';
import { shown } from '../course/topic';
import { printSet } from '../practice/print';
import { questionsFor } from '../practice/questions';
import {
  cast,
  newRound,
  pairedVotes,
  restore,
  summary,
} from '../practice/rounds';
import { science } from '../practice/science';
import { special } from '../practice/special';
import { transfer } from '../practice/transfer';

const lessons = [...Object.keys(special), ...Object.keys(topics)];
const first = { slot: 0, group: '同名组' };
const second = { slot: 1, group: '同名组' };
const third = { slot: 2, group: '三组' };

describe('初高中七科随堂练习', () => {
  it('内置 300 课各有三题，重复打开与纸上练习的选项顺序相同', () => {
    expect(new Set(lessons).size).toBe(300);
    expect(
      new Set(Object.values(topics).map((t) => t.stage + t.subject)).size,
    ).toBe(14);
    for (const scene of lessons) {
      const set = questionsFor(scene);
      expect(set, scene).toEqual(questionsFor(scene));
      expect(set, scene).toHaveLength(3);
      expect(new Set(set.map((q) => q.stem)).size, scene).toBe(3);
      expect(JSON.stringify(set)).not.toMatch(/undefined|NaN|Infinity|null/);
      for (const q of set) {
        expect(q.options, scene).toHaveLength(3);
        expect(
          q.options.every((s) => s.trim()),
          scene,
        ).toBe(true);
        expect(new Set(q.options).size, scene).toBe(3);
        expect(q.options[q.correct], scene).toBeTruthy();
        expect(q.explain.trim()).toBeTruthy();
      }
    }
    for (const scene of [...Object.keys(transfer), ...Object.keys(science)]) {
      expect(topics[scene], scene).toBeTruthy();
    }
  });
  it('97 节材料课的选项与线索配对，第三题用新情境', () => {
    const evidence = Object.values(topics).filter((t) => t.evidence);
    expect(evidence).toHaveLength(97);
    for (const { scene, evidence: e } of evidence) {
      const [a, b, c] = questionsFor(scene);
      if (!e || !a || !b || !c) {
        throw new Error(scene);
      }
      const i = e.results.indexOf(a.options[a.correct] ?? '');
      expect(a.material, scene).toContain(e.clues[i]);
      const j = e.clues.indexOf(b.options[b.correct] ?? '');
      expect(b.material, scene).toBe(e.results[j]);
      expect(c.kind, scene).toBe('换个情境');
    }
  });
  it('188 节变量课只改变一个量，按可见表格求差，预测与模型一致', () => {
    const all = Object.values(topics).filter((t) => !t.evidence);
    expect(all).toHaveLength(188);
    for (const t of all) {
      const [a, b, c] = questionsFor(t.scene);
      if (!a?.rows || !b?.rows || !c) {
        throw new Error(t.scene);
      }
      const pair = new Set(a.options[a.correct]?.split(' 和 '));
      const selected = b.rows.filter((row) => pair.has(row[0] ?? ''));
      expect(selected, t.scene).toHaveLength(2);
      expect(selected[0]?.[1]).not.toBe(selected[1]?.[1]);
      expect(selected[0]?.[2]).toBe(selected[1]?.[2]);
      for (const row of b.rows) {
        const [x, y] = [
          Number.parseFloat(row[1] ?? ''),
          Number.parseFloat(row[2] ?? ''),
        ];
        expect(row[3], t.scene).toBe(shown(t.read(x, y), t.unit));
      }
      const [l = 0, r = 0] = selected.map((row) =>
        Number.parseFloat(row[3] ?? ''),
      );
      expect(b.options[b.correct], t.scene).toBe(
        shown(Math.abs(l - r), t.unit === '%' ? '个百分点' : t.unit),
      );
      if (c.kind === '作预测') {
        const next = b.rows.find((row) => !pair.has(row[0] ?? ''));
        const final = Number.parseFloat(next?.[2] ?? '');
        const read = (y: number) =>
          Number.parseFloat(shown(t.read(t.x[4], y), t.unit));
        expect(c.correct, t.scene).toBe(
          1 + Math.sign(read(final) - read(t.y[4])),
        );
      }
    }
  });
  it('首答可更正，讨论阶段锁票，复答只统计参加两轮的小组', () => {
    const round = newRound();
    expect(cast(round, first, 8, '')).toBe(false);
    cast(round, first, 1, '第一稿');
    cast(round, first, 0, ' 更正 ');
    cast(round, second, 1, '同名但不同组');
    expect(round.first.map((v) => v.reason)).toEqual(['更正', '同名但不同组']);
    round.phase = 'discussion';
    expect(cast(round, second, 0, '')).toBe(false);
    round.phase = 'again';
    expect(cast(round, third, 0, '')).toBe(false);
    cast(round, { ...second, group: '改过的名字' }, 0, '改变了判断');
    expect(pairedVotes(round)[0]?.again.group).toBe(second.group);
    expect(summary(round, 0)).toBe(
      '两轮都答了的 1 组中，1 组改选，答对 0 → 1 组',
    );
    round.phase = 'revealed';
    expect(cast(round, first, 2, '')).toBe(false);
  });
  it('还原进度，拦截损坏的座位、题号、阶段及复答数据', () => {
    const state = restore(null, 3);
    state.index = 2;
    const round = newRound();
    cast(round, first, 1, '有依据');
    state.rounds[2] = round;
    expect(restore(JSON.stringify(state), 3)).toEqual(state);
    const empty = restore(null, 3);
    for (const raw of [
      '{',
      JSON.stringify({ ...state, index: 3 }),
      JSON.stringify({ ...state, rounds: [round] }),
      ...[
        { ...round, phase: 'anything' },
        { ...round, first: [...round.first, ...round.first] },
        { ...round, phase: 'again', again: [{ ...round.first[0], slot: 5 }] },
      ].map((bad) =>
        JSON.stringify({ ...state, rounds: [newRound(), newRound(), bad] }),
      ),
    ]) {
      expect(restore(raw, 3)).toEqual(empty);
    }
  });
  it('学习单隐藏参考答案、投票和小组理由，报告按纯文本写入', () => {
    const lesson: Lesson = {
      lessonId: '1',
      scene: 'ohm',
      subject: '物理',
      stage: '初中',
      title: '电流与电压',
      book: '课标主题',
      summary: '',
      published: true,
    };
    const state = restore(null, 3);
    state.book = '本校教材 <七>';
    const round = newRound();
    state.rounds[0] = round;
    cast(round, first, 1, '<script>不可执行</script>');
    const paper = printSet([lesson], false, state);
    expect(paper).toContain('本校教材');
    expect(paper).not.toMatch(/参考选项|不可执行|同名组/);
    const report = printSet([lesson], true, state);
    expect(report).toContain('参考选项');
    expect(report).toContain('同名组');
    expect(report).toContain('&lt;script&gt;不可执行');
    expect(report).not.toContain('<script>');
  });
});
