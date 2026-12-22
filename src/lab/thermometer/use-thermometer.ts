import type { Ref } from 'vue';

import type { Answer, Operation, Probe, Task } from './model';

import { onScopeDispose, shallowRef, watch } from 'vue';

import {
  duration,
  firstTask,
  grade,
  operate,
  prepare,
  tasks,
  valid,
} from './model';

export function useThermometer(scene: string, question: Ref<string>) {
  const first = firstTask(scene);
  const probe = shallowRef<Probe>();
  const start = shallowRef<Probe>();
  const running = shallowRef(false);
  const key = 'ganxue-thermometer-' + scene;
  let previous = question.value;
  let timer: ReturnType<typeof setInterval> | undefined;
  function pause() {
    running.value = false;
    clearInterval(timer);
    timer = undefined;
  }
  function restore(saved?: Probe) {
    pause();
    if (saved) {
      if (!probe.value) {
        previous = question.value;
      }
      if (saved.task !== probe.value?.task) {
        start.value = undefined;
      }
      probe.value = saved;
    } else if (probe.value) {
      start.value = undefined;
      probe.value = undefined;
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
    if (probe.value) {
      pause();
      start.value = start.value
        ? undefined
        : { ...probe.value, answer: undefined, points: [] };
    }
  }
  function reset() {
    pause();
    if (probe.value) {
      probe.value = start.value
        ? { ...start.value, points: [] }
        : prepare(probe.value.task);
    }
  }
  function act(a: Operation) {
    if (probe.value) {
      if (a.kind === 'time' || a.kind === 'initial') {
        pause();
      }
      probe.value = operate(probe.value, a);
    }
  }
  function check(a: Answer) {
    if (probe.value) {
      pause();
      probe.value = grade(probe.value, a);
    }
  }
  function toggle() {
    const s = probe.value;
    if (running.value || !s || s.elapsed >= duration(s)) {
      pause();
      return;
    }
    running.value = true;
    const stopAt =
      s.task === 2 ? duration(s) : Math.min(duration(s), s.elapsed + 30);
    timer = setInterval(() => {
      const current = probe.value;
      if (!current || document.hidden) {
        pause();
        return;
      }
      const seconds = Math.min(
        stopAt - current.elapsed,
        current.task === 2 ? 5 : 1,
      );
      probe.value = operate(current, { kind: 'time', seconds });
      if (probe.value.elapsed >= stopAt) {
        pause();
      }
    }, 150);
  }
  if (first !== undefined) {
    onScopeDispose(pause);
    try {
      const saved = JSON.parse(sessionStorage.getItem(key) ?? 'null');
      if (valid(saved?.probe) && typeof saved.previous === 'string') {
        probe.value = saved.probe;
        previous = saved.previous;
        if (valid(saved.start) && saved.start.task === saved.probe.task) {
          start.value = saved.start;
        }
      }
    } catch {
      // 暂存不可用时仍可演示和导出。
    }
    watch([probe, start], ([current, base]) => {
      try {
        if (current) {
          sessionStorage.setItem(
            key,
            JSON.stringify({ probe: current, start: base, previous }),
          );
        } else {
          sessionStorage.removeItem(key);
        }
      } catch {
        // 学校电脑可能限制浏览器存储。
      }
    });
  }
  return {
    first,
    probe,
    start,
    running,
    restore,
    choose,
    remember,
    reset,
    act,
    check,
    pause,
    toggle,
  };
}
