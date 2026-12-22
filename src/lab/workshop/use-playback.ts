import type { Ref } from 'vue';

import { onScopeDispose, ref } from 'vue';

// 仅完整的观察步写入实验记录，过渡帧只驱动画面。
export function usePlayback<T>(
  state: Ref<T | undefined>,
  interval: number,
  done: (s: T) => boolean,
  advance: (s: T) => T,
) {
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
    if (playing.value || current === undefined || done(current)) {
      pause();
      return;
    }
    playing.value = true;
    let start = performance.now();
    let last: T = current;
    function tick(now: number) {
      if (!playing.value || state.value !== last || document.hidden) {
        pause();
        return;
      }
      phase.value = Math.max(0, (now - start) / interval);
      if (phase.value >= 1) {
        phase.value = 0;
        start = now;
        last = advance(last);
        state.value = last;
        if (done(last)) {
          pause();
          return;
        }
      }
      frame = requestAnimationFrame(tick);
    }
    frame = requestAnimationFrame(tick);
  }

  return { play, pause, phase, playing };
}
