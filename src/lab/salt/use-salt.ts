import type { Ref } from 'vue';

import type { Action, Batch } from './model';

import { computed, shallowRef, watch } from 'vue';

import {
  newBatch,
  perform,
  prompts,
  readBatch,
  saltLessons,
  seek,
} from './model';

export function useSalt(scene: string, question: Ref<string>) {
  const index = saltLessons.indexOf(scene);
  const batch = shallowRef<Batch>();
  const sameStart = shallowRef<Batch>();
  const tray = computed(() =>
    batch.value ? readBatch(batch.value) : undefined,
  );
  const key = 'ganxue-salt-' + scene;
  let previous = question.value;
  function restoreBatch(saved?: Batch) {
    if (saved) {
      if (!batch.value) {
        previous = question.value;
      }
      batch.value = saved;
    } else if (batch.value) {
      question.value = previous;
      batch.value = undefined;
      sameStart.value = undefined;
    }
  }
  function openSalt() {
    restoreBatch(newBatch());
    question.value = prompts[index] ?? '';
  }
  function setStart() {
    const b = batch.value;
    if (sameStart.value) {
      sameStart.value = undefined;
    } else if (b?.cursor) {
      sameStart.value = { cursor: b.cursor, steps: b.steps.slice(0, b.cursor) };
    }
  }
  function resetBatch(fresh = false) {
    if (batch.value) {
      batch.value =
        !fresh && sameStart.value ? { ...sameStart.value } : newBatch();
    }
  }
  function act(action: Action) {
    if (batch.value) {
      batch.value = perform(batch.value, action);
    }
  }
  function moveStep(cursor: number) {
    if (batch.value) {
      batch.value = seek(batch.value, cursor);
    }
  }
  function mark(answer: number, recovery?: number, purity?: number) {
    if (
      batch.value &&
      tray.value?.done &&
      Number.isFinite(answer) &&
      answer >= 0
    ) {
      batch.value = {
        ...batch.value,
        answer,
        recovery: Number.isFinite(recovery) ? recovery : undefined,
        purity: Number.isFinite(purity) ? purity : undefined,
      };
    }
  }
  if (index >= 0) {
    try {
      const data = JSON.parse(sessionStorage.getItem(key) ?? 'null');
      if (
        Array.isArray(data?.batch?.steps) &&
        typeof data.previous === 'string'
      ) {
        previous = data.previous;
        batch.value = data.batch;
        if (Array.isArray(data.base?.steps)) {
          sameStart.value = data.base;
        }
      }
    } catch {
      // 禁用暂存时仍能操作。
    }
    watch([batch, sameStart], ([b, base]) => {
      try {
        if (b) {
          sessionStorage.setItem(
            key,
            JSON.stringify({ previous, batch: b, base }),
          );
        } else {
          sessionStorage.removeItem(key);
        }
      } catch {
        // 草稿空间不足时仍可导出本课记录。
      }
    });
  }
  return {
    hasSalt: index >= 0,
    batch,
    tray,
    restoreBatch,
    openSalt,
    resetBatch,
    setStart,
    sameStart,
    act,
    moveStep,
    mark,
  };
}
