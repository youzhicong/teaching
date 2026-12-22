import type { Ref } from 'vue';

import type { Measurement, Rail } from './model';

import { computed, shallowRef, watch } from 'vue';

import { exercises, initialRail, mystery, observe } from './model';

export function useRail(scene: string, question: Ref<string>) {
  const hasRail = scene === 'lens';
  const rail = shallowRef<Rail>();
  const preset = shallowRef<Rail>();
  const optics = computed(() => (rail.value ? observe(rail.value) : undefined));
  const key = 'ganxue-rail-' + scene;
  let previous = question.value;
  function restoreRail(saved?: Rail) {
    if (saved) {
      if (!rail.value) {
        previous = question.value;
      }
      if (rail.value?.task !== saved.task) {
        preset.value = undefined;
      }
      rail.value = saved;
    } else if (rail.value) {
      rail.value = undefined;
      preset.value = undefined;
      question.value = previous;
    }
  }
  function setExercise(i: number) {
    if (!exercises[i]) {
      return;
    }
    restoreRail(initialRail(i));
    question.value = exercises[i][1];
  }
  function resetRail() {
    if (rail.value) {
      const fresh = initialRail(rail.value.task);
      if (rail.value.task === mystery) {
        fresh.f = rail.value.f;
      }
      rail.value = preset.value ? { ...preset.value } : fresh;
    }
  }
  function replaceLens() {
    const r = rail.value;
    if (!r || r.task !== mystery || preset.value) {
      return;
    }
    const choices = [8, 10, 12, 15].filter((n) => n !== r.f);
    const f = choices[Math.floor(Math.random() * choices.length)] ?? 12;
    rail.value = { ...initialRail(mystery), f };
  }
  function setRailStart() {
    if (rail.value) {
      preset.value = preset.value
        ? undefined
        : { ...rail.value, answer: undefined };
    }
  }
  function editRail(next: Rail) {
    if (rail.value && rail.value !== next) {
      const settings = [
        'source',
        'lens',
        'screen',
        'mask',
        'rise',
        'lift',
        'f',
      ] as const;
      const sameSetup = settings.every(
        (key) => next[key] === rail.value?.[key],
      );
      rail.value = {
        ...next,
        virtual: next.virtual && observe(next).canCompare,
        answer: sameSetup ? rail.value.answer : undefined,
      };
    }
  }
  function measureRail(answer: Measurement) {
    if (
      rail.value?.task === mystery &&
      optics.value?.measurable &&
      Object.values(answer).every((n) => Number.isFinite(n) && n > 0)
    ) {
      rail.value = { ...rail.value, answer };
    }
  }
  if (hasRail) {
    try {
      const data = JSON.parse(sessionStorage.getItem(key) ?? 'null');
      if (
        data?.rail &&
        exercises[data.rail.task] &&
        typeof data.previous === 'string'
      ) {
        previous = data.previous;
        rail.value = data.rail;
        preset.value = data.preset;
      }
    } catch {
      // 课堂电脑可以禁用暂存。
    }
    watch([rail, preset], ([current, base]) => {
      try {
        if (current) {
          sessionStorage.setItem(
            key,
            JSON.stringify({ rail: current, preset: base, previous }),
          );
        } else {
          sessionStorage.removeItem(key);
        }
      } catch {
        // 暂存空间不足时可继续操作和导出。
      }
    });
  }
  return {
    hasRail,
    rail,
    optics,
    preset,
    setExercise,
    restoreRail,
    resetRail,
    replaceLens,
    setRailStart,
    editRail,
    measureRail,
  };
}
