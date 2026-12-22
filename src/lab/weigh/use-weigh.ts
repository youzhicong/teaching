import type { Ref } from 'vue';

import type { Input, Operation } from '../cylinder/model';
import type { Action, Answer, Weighing } from './model';

import { computed, shallowRef, watch } from 'vue';

import {
  prepare as cylinder,
  grade,
  operate as measure,
  valid as validCylinder,
} from '../cylinder/model';
import {
  available,
  judge,
  operate,
  prepare,
  read,
  tasks,
  weights,
} from './model';

export function useWeigh(scene: string, question: Ref<string>) {
  const choices = available(scene);
  const scale = shallowRef<Weighing>();
  const preset = shallowRef<Weighing>();
  const start = computed(() =>
    preset.value?.task === scale.value?.task ? preset.value : undefined,
  );
  const key = 'ganxue-weigh-' + scene;
  let previous = question.value;
  let paused: undefined | Weighing;
  function restore(state?: Weighing) {
    paused = undefined;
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
      const c = scale.value.cylinder;
      preset.value = start.value
        ? undefined
        : {
            ...scale.value,
            answer: undefined,
            cylinder: c ? { ...c, answer: undefined } : undefined,
          };
    }
  }
  function reset() {
    paused = undefined;
    if (scale.value) {
      const c = scale.value.cylinder;
      if (!start.value && c?.proof) {
        scale.value = {
          ...scale.value,
          answer: undefined,
          cylinder: cylinder('density', c.proof),
        };
        return;
      }
      scale.value = start.value
        ? { ...start.value }
        : prepare(scale.value.task);
    }
  }
  function transfer() {
    const state = scale.value;
    if (!state) {
      return;
    }
    if (state.cylinder?.proof) {
      paused = state;
      question.value = state.weighingQuestion ?? tasks[3][1];
      scale.value = {
        ...state,
        task: 3,
        cylinder: undefined,
        weighingQuestion: undefined,
      };
      return;
    }
    const t = read(state);
    if (state.task !== 3 || !t.standard || t.reading === undefined) {
      return;
    }
    scale.value = {
      ...state,
      task: 5,
      blind: false,
      weighingQuestion: question.value,
      cylinder:
        paused?.cylinder ??
        cylinder('density', {
          mass: t.reading / 5,
          weights: t.right / 5,
          rider: state.rider / 5,
        }),
    };
    paused = undefined;
    if (question.value === tasks[3][1]) {
      question.value = tasks[5][1];
    }
  }
  function editCylinder(action: Operation) {
    const state = scale.value;
    if (state?.cylinder) {
      const next = measure(state.cylinder, action);
      if (next !== state.cylinder) {
        scale.value = { ...state, cylinder: next };
      }
    }
  }
  function checkCylinder(input: Input) {
    const state = scale.value;
    if (state?.cylinder) {
      scale.value = { ...state, cylinder: grade(state.cylinder, input) };
    }
  }
  function act(action: Action) {
    if (scale.value) {
      const next = operate(scale.value, action);
      if (next !== scale.value && action.kind !== 'blind') {
        paused = undefined;
      }
      scale.value = next;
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
      (s.cylinder
        ? validCylinder(s.cylinder) &&
          s.task === (s.cylinder.mode === 'density' ? 5 : 6)
        : s.task < 5) &&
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
    transfer,
    editCylinder,
    checkCylinder,
    reset,
    act,
    check,
  };
}
