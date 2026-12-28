import type { Lesson } from '@/api/teaching/model';

export const stageOptions = ['全部学段', '高中', '初中'] as const;

const priority = ['slice', 'pendulum', 'lever'];

function sceneOrder(scene: string) {
  const index = priority.indexOf(scene);
  return index < 0 ? priority.length : index;
}

// 精选课只在各自学段内置顶，其余课例保持目录原有顺序。
export function compareLessons(
  a: Pick<Lesson, 'scene' | 'stage'>,
  b: Pick<Lesson, 'scene' | 'stage'>,
) {
  if (a.stage !== b.stage) {
    return stageOptions.indexOf(a.stage) - stageOptions.indexOf(b.stage);
  }
  return sceneOrder(a.scene) - sceneOrder(b.scene);
}
