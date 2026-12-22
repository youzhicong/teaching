import type { Ref } from 'vue';

import type { Answer, Operation, Spring, Task } from './model';

import { onScopeDispose, ref, shallowRef, watch } from 'vue';

import {
  displacement,
  firstTask,
  grade,
  operate,
  prepare,
  read,
  tasks,
  valid,
} from './model';

export function useSpring(scene: string, question: Ref<string>) {
  const first = firstTask(scene);
  const state = shallowRef<Spring>();
  const start = shallowRef<Spring>();
  const position = ref(0);
  const moving = ref(false);
  const key = 'ganxue-spring-' + scene;
  let previous = question.value;
  let frame = 0;
  function settle() {
    if (frame) {
      cancelAnimationFrame(frame);
      frame = 0;
    }
    moving.value = false;
    position.value = state.value ? read(state.value).position : 0;
  }
  function restore(saved?: Spring) {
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
    settle();
  }
  function choose(n: number) {
    const task = tasks[n];
    if (first !== undefined && task) {
      restore(prepare(n as Task));
      question.value = task[1];
    }
  }
  function remember() {
    if (state.value) {
      settle();
      start.value = start.value ? undefined : { ...state.value, points: [] };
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
  function act(a: Operation) {
    const current = state.value;
    if (!current) {
      return;
    }
    const s = operate(current, a);
    if (s === current) {
      return;
    }
    const from = position.value;
    state.value = s;
    settle();
    if (from === position.value) {
      return;
    }
    const begin = performance.now();
    const duration = 12 * Math.sqrt(Math.max(0.05, read(s).grams / 1000) / s.k);
    moving.value = true;
    function tick(time: number) {
      const seconds = (time - begin) / 1000;
      if (seconds >= duration || document.hidden) {
        settle();
        return;
      }
      position.value = displacement(s, from, seconds);
      frame = requestAnimationFrame(tick);
    }
    tick(begin);
  }
  function check(a: Answer) {
    if (state.value && !moving.value) {
      state.value = grade(state.value, a);
    }
  }
  if (first !== undefined) {
    onScopeDispose(settle);
    try {
      const saved = JSON.parse(sessionStorage.getItem(key) ?? 'null');
      if (valid(saved?.current) && typeof saved.previous === 'string') {
        state.value = saved.current;
        previous = saved.previous;
        if (valid(saved.base) && saved.base.task === saved.current.task) {
          start.value = saved.base;
        }
        settle();
      }
    } catch {
      // 禁用浏览器存储时仍可在本节课内操作。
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
        // 暂存失败时保留内存中的记录。
      }
    });
  }
  return {
    first,
    state,
    start,
    position,
    moving,
    settle,
    restore,
    choose,
    remember,
    reset,
    act,
    check,
  };
}
