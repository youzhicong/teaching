import type { Ref } from 'vue';

import type { Acoustics, Action, Answer } from './model';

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

export function useAcoustics(scene: string, question: Ref<string>) {
  const desk = useStation<Acoustics>(scene, question, {
    prefix: 'acoustics',
    firstTask,
    prepare,
    valid,
    tasks,
    fresh,
  });
  const { state } = desk;
  const { play, pause, phase, playing } = usePlayback(
    state,
    160,
    (s) => s.tick === end,
    (s) => operate(s, { kind: 'step' }),
  );
  function act(action: Action) {
    if (!state.value) {
      return;
    }
    pause();
    state.value = operate(state.value, action);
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
