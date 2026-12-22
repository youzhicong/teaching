import type { Ref } from 'vue';

import type { Answer, Desk, Operation, Task } from './model';

import { onScopeDispose, shallowRef, watch } from 'vue';

import { firstTask, grade, operate, prepare, tasks, valid } from './model';

type Test = Extract<Operation, { kind: 'test' }>;
export type Flight = Test & { progress: number };
export function useColorimetry(scene: string, question: Ref<string>) {
  const first = firstTask(scene);
  const state = shallowRef<Desk>();
  const start = shallowRef<Desk>();
  const flight = shallowRef<Flight>();
  const key = 'ganxue-colorimetry-' + scene;
  let previous = question.value;
  let frame = 0;
  function cancel() {
    if (frame) {
      cancelAnimationFrame(frame);
      frame = 0;
    }
    flight.value = undefined;
  }
  function restore(saved?: Desk) {
    cancel();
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
      restore(prepare(i as Task));
      question.value = task[1];
    }
  }
  function remember() {
    const s = state.value;
    if (s && !flight.value) {
      if (start.value) {
        start.value = undefined;
      } else {
        const copy: Desk = JSON.parse(JSON.stringify(s));
        for (const c of copy.rows) {
          delete c.answer;
        }
        start.value = copy;
      }
    }
  }
  function reset() {
    if (state.value) {
      restore(
        start.value
          ? JSON.parse(JSON.stringify(start.value))
          : prepare(state.value.task),
      );
    }
  }
  function act(a: Operation) {
    const s = state.value;
    if (!s || flight.value) {
      return;
    }
    const next = operate(s, a);
    if (a.kind !== 'test' || next === s) {
      state.value = next;
      return;
    }
    const test = a;
    state.value = operate(s, { kind: 'take', index: test.index });
    const begin = performance.now();
    function tick(now: number) {
      const progress = Math.max(0, Math.min(1, (now - begin) / 580));
      if (progress >= 0.59 || document.hidden) {
        state.value = next;
      }
      if (progress >= 1 || document.hidden) {
        cancel();
        return;
      }
      flight.value = { ...test, progress };
      frame = requestAnimationFrame(tick);
    }
    tick(begin);
  }
  function check(a: Answer) {
    if (state.value && !flight.value) {
      state.value = grade(state.value, a);
    }
  }
  if (first !== undefined) {
    onScopeDispose(cancel);
    try {
      const data = JSON.parse(sessionStorage.getItem(key) ?? 'null');
      if (valid(data?.current) && typeof data.previous === 'string') {
        previous = data.previous;
        state.value = data.current;
        if (valid(data.base) && data.base.task === data.current.task) {
          start.value = data.base;
        }
      }
    } catch {
      // 暂存异常不影响新实验。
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
        // 学校电脑可能禁用了会话存储。
      }
    });
  }
  return {
    first,
    state,
    start,
    flight,
    act,
    choose,
    restore,
    remember,
    reset,
    check,
  };
}
