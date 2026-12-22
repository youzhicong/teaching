import type { Ref } from 'vue';

import type { Action, Answer, Cell } from './model';

import { usePlayback } from '../workshop/use-playback';
import { useStation } from '../workshop/use-station';
import {
  end,
  firstTask,
  fresh,
  grade,
  operate,
  prepare,
  tasks,
  valid,
} from './model';

export function useCell(scene: string, question: Ref<string>) {
  const desk = useStation<Cell>(scene, question, {
    prefix: 'cell',
    firstTask,
    prepare,
    valid,
    tasks,
    fresh,
  });
  const { state } = desk;
  const { play, pause, phase, playing } = usePlayback(state, 900, end, (s) =>
    operate(s, { kind: 'step' }),
  );
  function act(action: Action) {
    pause();
    if (state.value) {
      state.value = operate(state.value, action);
    }
  }
  function check(a: Answer) {
    if (state.value && !playing.value) {
      state.value = grade(state.value, a);
    }
  }
  return { ...desk, act, check, play, pause, phase, playing };
}
