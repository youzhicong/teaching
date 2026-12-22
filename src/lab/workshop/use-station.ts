import type { Ref } from 'vue';

import { shallowRef, watch } from 'vue';

export function useStation<T extends { task: number }>(
  scene: string,
  question: Ref<string>,
  {
    prefix,
    firstTask,
    prepare,
    valid,
    tasks,
    fresh,
  }: {
    firstTask: (scene: string) => number | undefined;
    fresh: (s: T) => T;
    prefix: string;
    prepare: (task: number) => T;
    tasks: readonly (readonly [string, string])[];
    valid: (data: T) => boolean;
  },
) {
  const first = firstTask(scene);
  const state = shallowRef<T>();
  const start = shallowRef<T>();
  const key = 'ganxue-' + prefix + '-' + scene;
  let previous = question.value;
  function restore(saved?: T) {
    if (saved) {
      if (!state.value) {
        previous = question.value;
      }
      if (state.value?.task !== saved.task) {
        start.value = undefined;
      }
      state.value = saved;
    } else if (state.value) {
      state.value = undefined;
      start.value = undefined;
      question.value = previous;
    }
  }
  function choose(i: number) {
    const task = tasks[i];
    if (first !== undefined && task) {
      restore(prepare(i));
      question.value = task[1];
    }
  }
  function remember() {
    const current = state.value;
    if (current) {
      start.value = start.value ? undefined : fresh(current);
    }
  }
  function reset() {
    if (state.value) {
      restore(start.value ? fresh(start.value) : prepare(state.value.task));
    }
  }
  if (first !== undefined) {
    try {
      const data = JSON.parse(sessionStorage.getItem(key) ?? 'null');
      if (valid(data?.current) && typeof data.previous === 'string') {
        previous = data.previous;
        state.value = data.current;
        if (valid(data.base) && data.base.task === data.current.task) {
          start.value = fresh(data.base);
        }
      }
    } catch {
      // 学校电脑可能禁用会话存储。
    }
    watch([state, start], ([current, base]) => {
      try {
        if (current) {
          sessionStorage.setItem(
            key,
            JSON.stringify({ current, base, previous }),
          );
        } else {
          sessionStorage.removeItem(key);
        }
      } catch {
        // 暂存失败时仍可完成当前实验。
      }
    });
  }
  return {
    first,
    state,
    start,
    choose,
    restore,
    remember,
    reset,
  };
}
