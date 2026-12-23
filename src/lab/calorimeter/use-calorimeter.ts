import type { Ref } from 'vue';

import type { Action, Answer, Calorimeter } from './model';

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

export function useCalorimeter(scene: string, question: Ref<string>) {
  const desk = useStation<Calorimeter>(scene, question, {
    prefix: 'calorimeter',
    firstTask,
    prepare,
    valid,
    tasks,
    fresh,
  });
  const { state } = desk;
  const { play, pause, phase, playing } = usePlayback(
    state,
    235,
    (s) => s.tick === end,
    (s) => operate(s, { kind: 'step' }),
  );
  function act(action: Action) {
    if (!state.value) {
      return;
    }
    const resume = playing.value && ['lid', 'probe'].includes(action.kind);
    const next = operate(state.value, action);
    if (next === state.value && resume) {
      return;
    }
    pause();
    state.value = next;
    if (resume) {
      play();
    }
  }
  function check(a: Answer) {
    if (state.value && !playing.value) {
      state.value = grade(state.value, a);
    }
  }
  function toggle() {
    if (!playing.value && state.value && state.value.tick === end) {
      act({ kind: 'tick', value: 0 });
    }
    play();
  }
  return { ...desk, act, check, play: toggle, pause, phase, playing };
}
