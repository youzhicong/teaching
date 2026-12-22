import type { Ref } from 'vue';

import type { Board, Goal } from './board';

import { computed, ref, shallowRef, watch } from 'vue';

import { faultBoard, goals, layout, lessons } from './board';
import { solve } from './solve';

export function useWiring(scene: string, question: Ref<string>) {
  const initial = lessons[scene];
  const board = shallowRef<Board>();
  const start = shallowRef<Board>();
  const history = ref<Board[]>([]);
  const cutting = ref(false);
  const masked = ref(false);
  const showCurrent = ref(false);
  const highlight = ref(-1);
  const reading = computed(() =>
    board.value ? solve(board.value) : undefined,
  );
  let previous = question.value;
  let slideAt = 0;
  const key = 'ganxue-wiring-' + scene;
  function fresh(goal: Goal) {
    const preset = layout(goal, scene);
    return scene === 'fault' ? faultBoard(preset, 0) : preset;
  }
  function resetBoard(b = start.value) {
    board.value = b;
    history.value = [];
    cutting.value = false;
    highlight.value = -1;
    slideAt = 0;
  }
  function setGoal(goal: Goal) {
    if (!board.value) {
      previous = question.value;
    }
    start.value = fresh(goal);
    resetBoard();
    question.value = goals[goal][1];
  }
  function leaveBoard() {
    if (!board.value) {
      return;
    }
    question.value = previous;
    start.value = undefined;
    resetBoard();
    masked.value = false;
    showCurrent.value = false;
  }
  function replayBoard(record?: Board) {
    if (!record) {
      leaveBoard();
      return;
    }
    if (!board.value) {
      previous = question.value;
    }
    if (start.value?.goal !== record.goal) {
      start.value = fresh(record.goal);
    }
    resetBoard(record);
    masked.value = false;
  }
  function edit(next: Board, sliding = false) {
    const current = board.value;
    if (!current || current === next) {
      return;
    }
    const time = performance.now();
    if (!sliding || !slideAt || time - slideAt > 400) {
      history.value.push(current);
      if (history.value.length > 60) {
        history.value.shift();
      }
    }
    slideAt = sliding ? time : 0;
    highlight.value = -1;
    board.value = next;
  }
  function slide(value: number) {
    const b = board.value;
    if (b && b.rheostat !== value) {
      edit({ ...b, rheostat: value }, true);
    }
  }
  function undo() {
    const last = history.value.pop();
    if (last) {
      board.value = last;
      cutting.value = false;
      highlight.value = -1;
      slideAt = 0;
    }
  }
  function remember() {
    start.value = board.value;
    cutting.value = false;
  }
  if (initial) {
    try {
      const saved = JSON.parse(sessionStorage.getItem(key) ?? 'null');
      if (
        saved?.board &&
        saved?.start &&
        typeof saved.previous === 'string' &&
        goals[saved.board.goal as Goal]
      ) {
        previous = saved.previous;
        start.value = saved.start;
        resetBoard(saved.board);
      }
    } catch {
      // 允许禁用本地存储的教学电脑继续接线。
    }
    watch([board, start], ([b, base]) => {
      try {
        if (b) {
          sessionStorage.setItem(
            key,
            JSON.stringify({ board: b, start: base, previous }),
          );
        } else {
          sessionStorage.removeItem(key);
        }
      } catch {
        // 临时草稿无法保存时仍可在本页继续实验并导出记录。
      }
    });
  }
  return {
    initial,
    board,
    start,
    reading,
    cutting,
    masked,
    highlight,
    showCurrent,
    history,
    setGoal,
    resetBoard,
    replayBoard,
    leaveBoard,
    edit,
    slide,
    undo,
    remember,
  };
}
