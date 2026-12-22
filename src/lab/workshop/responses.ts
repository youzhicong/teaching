import { computed, ref, watch } from 'vue';

interface Draft {
  slot: number;
  question: string;
  prediction: string;
  thought: string;
}

function fresh(question: string) {
  return {
    question,
    active: 0,
    count: 6,
    names: Array.from({ length: 13 }, (_, i) => '第 ' + (i + 1) + ' 组'),
    drafts: [] as Draft[],
  };
}

// 用座位编号关联发言。修改组名不丢稿，同名小组也可以各自作答。
export function useResponses(scene: string, prompts: string[]) {
  const key = 'ganxue-answers-' + scene;
  const initial = () => fresh(prompts[0] ?? '');
  const state = ref(initial());
  const volatile = ref(false);
  try {
    const saved = JSON.parse(sessionStorage.getItem(key) ?? 'null');
    if (saved && Array.isArray(saved.drafts) && saved.names?.length === 13) {
      state.value = saved;
    }
  } catch {
    volatile.value = true;
  }
  watch(
    state,
    () => {
      try {
        sessionStorage.setItem(key, JSON.stringify(state.value));
      } catch {
        volatile.value = true;
      }
    },
    { deep: true },
  );

  const question = computed({
    get: () => state.value.question,
    set: (value: string) => {
      state.value.question = value;
    },
  });
  const topic = computed(() => question.value.trim() || '自由探究');
  const history = computed(() => [
    ...new Set(state.value.drafts.map((d) => d.question)),
  ]);
  const active = computed(() => state.value.active);
  const group = computed({
    get: () => state.value.names[active.value] ?? '',
    set: (name: string) => {
      state.value.names[active.value] = name;
    },
  });
  function label(i: number) {
    return state.value.names[i]?.trim() || '第 ' + (i + 1) + ' 组';
  }
  const count = computed({
    get: () => state.value.count,
    set: (n: number) => {
      state.value.count = n;
      if (active.value >= n) {
        state.value.active = 0;
      }
    },
  });
  function select(i: number) {
    if (i >= 0 && i < count.value) {
      state.value.active = i;
    }
  }
  const drafts = computed(() =>
    state.value.drafts.map((d) => ({ ...d, group: label(d.slot) })),
  );
  const cards = computed(() =>
    Array.from({ length: count.value }, (_, slot) => {
      const draft = drafts.value.find(
        (d) => d.slot === slot && d.question === topic.value,
      );
      return {
        slot,
        group: label(slot),
        prediction: draft?.prediction.trim() ?? '',
        thought: draft?.thought.trim() ?? '',
      };
    }),
  );
  const filled = computed(() => cards.value.filter((c) => c.prediction).length);
  const current = computed(() =>
    state.value.drafts.find(
      (d) => d.slot === active.value && d.question === topic.value,
    ),
  );
  function field(name: 'prediction' | 'thought') {
    return computed({
      get: () => current.value?.[name] ?? '',
      set: (text: string) => {
        let draft = current.value;
        if (!draft) {
          draft = {
            slot: active.value,
            question: topic.value,
            prediction: '',
            thought: '',
          };
          draft[name] = text;
          if (text) {
            state.value.drafts.push(draft);
          }
          return;
        }
        draft[name] = text;
        if (!draft.prediction && !draft.thought) {
          state.value.drafts.splice(state.value.drafts.indexOf(draft), 1);
        }
      },
    });
  }
  const prediction = field('prediction');
  const thought = field('thought');
  function clear() {
    state.value = initial();
  }
  return {
    active,
    cards,
    clear,
    count,
    drafts,
    filled,
    group,
    history,
    prediction,
    question,
    select,
    thought,
    topic,
    volatile,
  };
}
