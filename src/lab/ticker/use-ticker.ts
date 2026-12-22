import type { Ref } from 'vue';

import type { Action, Answer, Tape } from './model';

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

export function useTicker(scene: string, question: Ref<string>) {
  const desk = useStation<Tape>(scene, question, {
    prefix: 'ticker',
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
    const resume = action.kind === 'stopwatch' && playing.value;
    pause();
    if (state.value) {
      state.value = operate(state.value, action);
      if (resume) {
        play();
      }
    }
  }
  function check(a: Answer) {
    if (state.value && !playing.value) {
      state.value = grade(state.value, a);
    }
  }
  function toggle() {
    if (!playing.value && state.value?.tick === end) {
      act({ kind: 'seek', value: 0 });
    }
    play();
  }
  return { ...desk, act, check, play: toggle, pause, phase, playing };
}
