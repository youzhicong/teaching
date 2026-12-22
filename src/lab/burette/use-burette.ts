import type { Ref } from 'vue';

import type { Answer, Burette, Operation } from './model';

import { onScopeDispose, shallowRef, watch } from 'vue';

import {
  available,
  grade,
  limit,
  operate,
  prepare,
  read,
  tasks,
  valid,
} from './model';

export function useBurette(scene: string, question: Ref<string>) {
  const choices = available(scene);
  const basic = scene === 'neutral';
  const state = shallowRef<Burette>();
  const start = shallowRef<Burette>();
  const running = shallowRef(false);
  const key = 'ganxue-burette-' + scene;
  let previous = question.value;
  let timer: ReturnType<typeof setInterval> | undefined;
  function pause() {
    running.value = false;
    clearInterval(timer);
    timer = undefined;
  }
  function restore(s?: Burette) {
    pause();
    if (s) {
      if (!state.value) {
        previous = question.value;
      }
      if (state.value?.task !== s.task) {
        start.value = undefined;
      }
      state.value = s;
    } else if (state.value) {
      state.value = undefined;
      start.value = undefined;
      question.value = previous;
    }
  }
  function choose(i: number) {
    const item = choices.find((t) => t === i);
    if (item !== undefined) {
      restore(prepare(item, basic));
      question.value = tasks[item][1];
    }
  }
  function remember() {
    pause();
    if (state.value) {
      start.value = start.value
        ? undefined
        : { ...state.value, answer: undefined };
    }
  }
  function reset() {
    pause();
    if (state.value) {
      state.value = start.value
        ? { ...start.value }
        : prepare(state.value.task, basic);
    }
  }
  function act(a: Operation) {
    pause();
    if (state.value) {
      state.value = operate(state.value, a);
    }
  }
  function check(input: Answer) {
    pause();
    if (state.value) {
      state.value = grade(state.value, input);
    }
  }
  function drip() {
    const s = state.value;
    if (!s || document.hidden) {
      pause();
      return;
    }
    const left = limit - read(s).end;
    state.value = operate(s, { kind: 'dose', amount: Math.min(left, 25) });
    if (left <= 25) {
      pause();
    }
  }
  function open() {
    if (running.value || !state.value || read(state.value).end >= limit) {
      return;
    }
    running.value = true;
    timer = setInterval(drip, 140);
    drip();
  }
  if (choices.length) {
    onScopeDispose(pause);
    try {
      const saved = JSON.parse(sessionStorage.getItem(key) ?? 'null');
      if (valid(saved?.current, basic) && typeof saved.previous === 'string') {
        previous = saved.previous;
        state.value = saved.current;
        if (
          valid(saved.base, basic) &&
          saved.base.task === saved.current.task
        ) {
          start.value = saved.base;
        }
      }
    } catch {
      // 未启用浏览器存储时仍可实验。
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
        // 暂存失败不影响课堂演示。
      }
    });
  }
  return {
    state,
    start,
    choices,
    restore,
    choose,
    reset,
    remember,
    act,
    check,
    open,
    pause,
    running,
  };
}
