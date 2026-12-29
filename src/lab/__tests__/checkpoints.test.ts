import { describe, expect, it } from 'vitest';

import { checkpointFor } from '../cinema/checkpoints';
import films from '../cinema/films.json';

describe('语文分镜自测', () => {
  it('每一段都有独立的三选一题，解析引用本段字幕', () => {
    const prompts = new Set<string>();
    const counts = [0, 0, 0];
    for (const [scene, { shots, title }] of Object.entries(films)) {
      for (const [index, shot] of shots.entries()) {
        const label = title + ' · ' + shot.name;
        const question = checkpointFor(scene, index);
        if (!question) {
          throw new Error('缺少分镜自测题 ' + label);
        }
        const { choices, correct, explanation, prompt } = question;
        expect(prompt.trim(), label).toBeTruthy();
        expect(prompts.has(prompt), label).toBe(false);
        prompts.add(prompt);
        expect(choices, label).toHaveLength(3);
        expect(
          new Set(choices.map((choice) => choice.trim())).size,
          label,
        ).toBe(3);
        expect(
          choices.every((choice) => choice.trim()),
          label,
        ).toBe(true);
        expect([0, 1, 2], label).toContain(correct);
        counts[correct] = (counts[correct] ?? 0) + 1;
        const evidence = [...explanation.matchAll(/“([^”]+)”/gu)];
        expect(
          evidence.some(([, text]) => text && shot.line.includes(text)),
          label,
        ).toBe(true);
      }
      expect(checkpointFor(scene, shots.length)).toBeUndefined();
    }
    expect(prompts.size).toBe(48);
    expect(counts).toEqual([16, 16, 16]);
  });

  it('忽略未知篇目、原型属性及无效分镜序号', () => {
    for (const key of ['', 'constructor', 'toString', '__proto__', 'missing']) {
      expect(checkpointFor(key, 0)).toBeUndefined();
    }
    for (const index of [-1, 0.5, 3, Infinity, Number.NaN]) {
      expect(checkpointFor('tengwang', index)).toBeUndefined();
    }
  });
});
