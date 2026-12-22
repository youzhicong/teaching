import type { Ref } from 'vue';

import type { Action, Answer, Weighing } from './model';

import { computed, shallowRef, watch } from 'vue';

import { available, judge, operate, prepare, tasks, weights } from './model';

export function useWeigh(scene: string, question: Ref<string>) {
  const choices = available(scene);
  const scale = shallowRef<Weighing>();
  const preset = shallowRef<Weighing>();
  const start = computed(() =>
    preset.value?.task === scale.value?.task ? preset.value : undefined,
  );
  const key = 'ganxue-weigh-' + scene;
  let previous = question.value;
  function restore(state?: Weighing) {
    if (state) {
      if (!scale.value) {
        previous = question.value;
      }
      scale.value = state;
    } else if (scale.value) {
      preset.value = undefined;
      scale.value = undefined;
      question.value = previous;
    }
  }
  function choose(i: number) {
    const task = tasks[i];
    if (task && choices.includes(i)) {
      restore(prepare(i));
      question.value = task[1];
    }
  }
  function remember() {
    if (scale.value) {
      preset.value = start.value
        ? undefined
        : { ...scale.value, answer: undefined };
    }
  }
  function reset() {
    if (scale.value) {
      scale.value = start.value
        ? { ...start.value }
        : prepare(scale.value.task);
    }
  }
  function act(action: Action) {
    if (scale.value) {
      scale.value = operate(scale.value, action);
    }
  }
  function check(answer: Answer) {
    if (scale.value) {
      scale.value = judge(scale.value, answer);
    }
  }
  function valid(s?: Weighing) {
    return (
      !!s &&
      choices.includes(s.task) &&
      Array.isArray(s.pans) &&
      s.pans.length === weights.length &&
      [s.sample, ...s.pans].every((p) => [0, 1, 2].includes(p)) &&
      Number.isInteger(s.rider) &&
      s.rider >= 0 &&
      s.rider <= 25 &&
      (s.variant === undefined ||
        (s.task === 0 && [0, 1, 2].includes(s.variant))) &&
      ((s.before === undefined && s.poured === undefined) ||
        (s.task === 4 &&
          s.before === 400 &&
          s.poured !== undefined &&
          Number.isInteger(s.poured) &&
          s.poured >= 10 &&
          s.poured <= 50)) &&
      Number.isInteger(s.trim) &&
      Math.abs(s.trim) <= 10
    );
  }
  if (choices.length) {
    try {
      const saved = JSON.parse(sessionStorage.getItem(key) ?? 'null');
      if (valid(saved?.scale) && typeof saved.previous === 'string') {
        previous = saved.previous;
        scale.value = saved.scale;
        if (valid(saved.start)) {
          preset.value = saved.start;
        }
      }
    } catch {
      // 无法读取暂存时保留当前课堂。
    }
    watch([scale, preset], ([current, base]) => {
      try {
        if (current) {
          sessionStorage.setItem(
            key,
            JSON.stringify({ previous, scale: current, start: base }),
          );
        } else {
          sessionStorage.removeItem(key);
        }
      } catch {
        // 禁用存储时仍可教学和导出。
      }
    });
  }
  return {
    choices,
    scale,
    start,
    restore,
    choose,
    remember,
    reset,
    act,
    check,
  };
}
