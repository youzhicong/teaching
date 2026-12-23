import type { Lesson } from '@/api/teaching/model';

import type { Group } from './rounds';

import { computed, ref, watch } from 'vue';

import { downloadLesson } from '../workshop/lesson-log';
import { printSet } from './print';
import { questionsFor } from './questions';
import { cast, newRound, restore } from './rounds';

export function usePractice(lesson: Lesson, groups: () => Group[]) {
  const items = questionsFor(lesson.scene);
  const key = 'ganxue-practice-v1-' + lesson.scene;
  const volatile = ref(false);
  let saved = null;
  try {
    saved = sessionStorage.getItem(key);
  } catch {
    volatile.value = true;
  }
  const state = ref(restore(saved, items.length));
  watch(
    state,
    () => {
      try {
        sessionStorage.setItem(key, JSON.stringify(state.value));
      } catch {
        volatile.value = true;
      }
    },
    { deep: true, flush: 'post' },
  );

  const round = computed(
    () => state.value.rounds[state.value.index] ?? newRound(),
  );
  const question = computed(() => {
    const item = items[state.value.index];
    if (!item) {
      throw new Error('没有找到对应的随堂练习');
    }
    return item;
  });
  const collecting = computed(() =>
    ['again', 'first'].includes(round.value.phase),
  );
  const revealed = computed(() => round.value.phase === 'revealed');
  const again = computed(() => round.value.phase === 'again');
  const rows = computed(() =>
    again.value ? round.value.again : round.value.first,
  );
  const seats = computed(() => {
    if (again.value) {
      return round.value.first;
    }
    const current = groups();
    const first = round.value.first;
    // 讲台调整组数或组名后，已投小组仍按当时的名称列出。
    return [
      ...current.map((g) => first.find((v) => v.slot === g.slot) ?? g),
      ...first.filter((v) => !current.some((g) => g.slot === v.slot)),
    ];
  });
  const slot = ref(-1);
  const submitted = (n: number) => rows.value.some((v) => v.slot === n);
  const active = computed(
    () =>
      seats.value.find((g) => g.slot === slot.value) ??
      seats.value.find((g) => !submitted(g.slot)),
  );
  const drafts = ref<Record<string, { pick: number; reason: string }>>({});
  const draftId = computed(() =>
    [state.value.index, round.value.phase, active.value?.slot].join('-'),
  );
  watch(
    draftId,
    (id) => {
      drafts.value[id] ??= { pick: -1, reason: '' };
    },
    { immediate: true },
  );
  const draft = computed(
    () => drafts.value[draftId.value] ?? { pick: -1, reason: '' },
  );
  const confirm = ref<'all' | 'one' | null>(null);
  watch([round, () => round.value.phase], () => {
    slot.value = -1;
    confirm.value = null;
  });
  function submit() {
    const id = draftId.value;
    if (
      !active.value ||
      !collecting.value ||
      !cast(round.value, active.value, draft.value.pick, draft.value.reason)
    ) {
      return;
    }
    drafts.value[id] = { pick: -1, reason: '' };
    slot.value = -1;
  }
  function reset() {
    if (confirm.value === 'all') {
      state.value.rounds = items.map(() => newRound());
      state.value.index = 0;
      drafts.value = { [draftId.value]: { pick: -1, reason: '' } };
    } else if (confirm.value === 'one') {
      state.value.rounds[state.value.index] = newRound();
      for (const id of Object.keys(drafts.value)) {
        if (id.startsWith(state.value.index + '-')) {
          drafts.value[id] = { pick: -1, reason: '' };
        }
      }
    }
    confirm.value = null;
  }
  function download(teacher: boolean) {
    const name = teacher ? '教师练习报告' : '学生学习单';
    downloadLesson(
      lesson.title + '-' + name + '.html',
      printSet([lesson], teacher, state.value),
      'text/html',
    );
  }
  function shortcut(e: KeyboardEvent) {
    if (
      !collecting.value ||
      !active.value ||
      e.repeat ||
      e.isComposing ||
      e.ctrlKey ||
      e.metaKey ||
      e.altKey ||
      confirm.value
    ) {
      return;
    }
    const field = e.target instanceof HTMLInputElement;
    if (field && !(e.target as HTMLInputElement).classList.contains('reason')) {
      return;
    }
    if (
      e.key === 'Enter' &&
      (field ||
        !(e.target instanceof HTMLButtonElement) ||
        e.target.classList.contains('option'))
    ) {
      e.preventDefault();
      submit();
      if (e.currentTarget instanceof HTMLElement) {
        e.currentTarget.focus();
      }
    } else if (!field) {
      const code = 'abc123'.indexOf(e.key.toLowerCase());
      if (code >= 0 && e.key.length === 1) {
        e.preventDefault();
        draft.value.pick = code % 3;
        if (e.currentTarget instanceof HTMLElement) {
          e.currentTarget.focus();
        }
      }
    }
  }
  return {
    state,
    items,
    round,
    question,
    collecting,
    revealed,
    again,
    rows,
    seats,
    slot,
    submitted,
    active,
    draft,
    confirm,
    submit,
    reset,
    download,
    shortcut,
    volatile,
  };
}
