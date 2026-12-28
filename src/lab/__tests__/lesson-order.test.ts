import { describe, expect, it } from 'vitest';

import { compareLessons, stageOptions } from '../course/order';

describe('实验大厅的课例排序', () => {
  it('高中排在初中之前，各学段内精选课置顶，普通课保持原序', () => {
    const lessons = [
      { scene: 'water', stage: '初中' },
      { scene: 'dna', stage: '高中' },
      { scene: 'lever', stage: '初中' },
      { scene: 'pendulum', stage: '高中' },
      { scene: 'cone', stage: '高中' },
      { scene: 'slice', stage: '高中' },
      { scene: 'cell', stage: '初中' },
    ] as const;
    const sorted = [...lessons].sort(compareLessons);
    expect(sorted.map((row) => row.scene)).toEqual([
      'slice',
      'pendulum',
      'dna',
      'cone',
      'lever',
      'water',
      'cell',
    ]);
    expect(stageOptions).toEqual(['全部学段', '高中', '初中']);
  });
});
