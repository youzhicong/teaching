import type { Ref } from 'vue';

import type { Action, Answer, Ray } from './model';

import { shallowRef, watch } from 'vue';

import { firstTask, grade, operate, prepare, tasks, valid } from './model';

export function useRay(
  scene: string,
  question: Ref<string>,
  reveal: Ref<boolean>,
) {
  const first = firstTask(scene);
  const state = shallowRef<Ray>();
  const start = shallowRef<Ray>();
  const key = 'ganxue-ray-' + scene;
  let previous = question.value;
  function restore(saved?: Ray) {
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
      start.value = start.value ? undefined : { ...current, points: [] };
    }
  }
  function reset() {
    if (state.value) {
      restore(
        start.value
          ? { ...start.value, points: [] }
          : prepare(state.value.task),
      );
    }
  }
  function act(action: Action) {
    if (!state.value) {
      return;
    }
    state.value = operate(state.value, action);
    if (state.value.covered) {
      reveal.value = false;
    }
  }
  function analyze() {
    if (state.value?.covered) {
      act({ kind: 'cover' });
    }
    reveal.value = !reveal.value;
  }
  function check(a: Answer) {
    if (state.value) {
      state.value = grade(state.value, a);
    }
  }
  if (first !== undefined) {
    try {
      const data = JSON.parse(sessionStorage.getItem(key) ?? 'null');
      if (valid(data?.current) && typeof data.previous === 'string') {
        previous = data.previous;
        state.value = data.current;
        if (valid(data.base) && data.base.task === data.current.task) {
          start.value = { ...data.base, points: [] };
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
    act,
    check,
    analyze,
  };
}
