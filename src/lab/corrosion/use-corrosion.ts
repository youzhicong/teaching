import type { Ref } from 'vue';

import type { Action, Answer, Corrosion } from './model';

import { onScopeDispose, ref } from 'vue';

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
  const playing = ref(false);
  const phase = ref(0);
  let frame = 0;
  function pause() {
    cancelAnimationFrame(frame);
    playing.value = false;
    phase.value = 0;
  }
  onScopeDispose(pause);
  function play() {
    const current = state.value;
    if (playing.value || !current || current.day === 7) {
      pause();
      return;
    }
    playing.value = true;
    let start = performance.now();
    let last = current;
    function tick(now: number) {
      if (!playing.value || state.value !== last || document.hidden) {
        pause();
        return;
      }
      phase.value = Math.max(0, (now - start) / 1150);
      if (phase.value >= 1) {
        phase.value = 0;
        start = now;
        last = operate(last, { kind: 'step' });
        state.value = last;
        if (last.day === 7) {
          pause();
          return;
        }
      }
      frame = requestAnimationFrame(tick);
    }
    frame = requestAnimationFrame(tick);
  }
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
