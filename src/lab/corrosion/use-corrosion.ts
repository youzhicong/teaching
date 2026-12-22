import type { Ref } from 'vue';

import type { Action, Answer, Corrosion } from './model';

import { usePlayback } from '../workshop/use-playback';
import { useStation } from '../workshop/use-station';
import {
  firstTask,
  fresh,
  grade,
  operate,
  prepare,
  tasks,
  valid,
} from './model';

export function useCorrosion(scene: string, question: Ref<string>) {
  const desk = useStation<Corrosion>(scene, question, {
    prefix: 'corrosion',
    firstTask,
    prepare,
    valid,
    tasks,
    fresh,
  });
  const { state } = desk;
  const { play, pause, phase, playing } = usePlayback(
    state,
    1150,
    (s) => s.day === 7,
    (s) => operate(s, { kind: 'step' }),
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
