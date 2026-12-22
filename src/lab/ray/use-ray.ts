import type { Ref } from 'vue';

import type { Action, Answer, Ray } from './model';

import { useStation } from '../workshop/use-station';
import { firstTask, grade, operate, prepare, tasks, valid } from './model';

export function useRay(
  scene: string,
  question: Ref<string>,
  reveal: Ref<boolean>,
) {
  const desk = useStation<Ray>(scene, question, {
    prefix: 'ray',
    firstTask,
    prepare,
    valid,
    tasks,
    fresh: (s) => ({ ...s, points: [] }),
  });
  const { state } = desk;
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
  return { ...desk, act, check, analyze };
}
