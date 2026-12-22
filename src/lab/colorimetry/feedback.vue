<script setup lang="ts">
import type { Answer, Cup, Desk } from './model';

import { computed, ref, watch } from 'vue';

import { litmus, paperColor, phenol } from './colors';
import {
  advice,
  analysis,
  canAnswer,
  cups,
  feedback,
  ions,
  label,
  properties,
} from './model';
const props = defineProps<{ busy: boolean; show: boolean; state: Desk }>();
const emit = defineEmits<{ check: [Answer]; editing: [] }>();
const c = computed(() => props.state.rows[props.state.selected]);
function entry(row: Cup) {
  return {
    band: row.answer?.band ?? ('' as const),
    property: row.answer?.property ?? ('' as const),
    usable: row.answer?.usable ?? ('' as const),
    ion: row.answer?.ion ?? ('' as const),
    editing: false,
  };
}
type Draft = ReturnType<typeof entry>;
function answers(s: Desk): [Draft, Draft, Draft] {
  return [entry(s.rows[0]), entry(s.rows[1]), entry(s.rows[2])];
}
const forms = ref(answers(props.state));
const draft = computed(() => forms.value[props.state.selected]);
const band = computed(() => draft.value.band);
const unfinished = computed(() =>
  cups.filter((_, i) => forms.value[i]?.editing).join('、'),
);
const pending = computed(() => !!unfinished.value);
const showAdvice = computed(() => {
  if (!canAnswer(c.value)) {
    return true;
  }
  if (props.show) {
    return props.state.task !== 2;
  }
  return !draft.value.editing && !c.value.answer?.usable;
});
// 补测两种指示剂或换杯观察时，已填写的纸面估读仍属于原来那张纸。
watch(
  () => props.state,
  (s, prev) => {
    const next = answers(s);
    for (const i of [0, 1, 2] as const) {
      const row = s.rows[i];
      if (
        row.paper &&
        row.paper === prev.rows[i].paper &&
        row.answer === prev.rows[i].answer
      ) {
        next[i] = forms.value[i];
      }
    }
    forms.value = next;
  },
);
function edit() {
  draft.value.editing = true;
  emit('editing');
}
function pick(n: number) {
  if (!props.busy && canAnswer(c.value)) {
    draft.value.band = n;
    edit();
  }
}
defineExpose({ pending, pick, band });
function check() {
  const { band, property, usable, ion } = draft.value;
  if (props.busy || band === '' || property === '' || usable === '') {
    return;
  }
  emit('check', {
    band,
    property,
    usable,
    ion: ion === '' ? undefined : ion,
  });
}
</script>
<template>
  <div class="result color-result" aria-live="polite">
    <div class="headline">
      <b>{{ label(state.selected) }}</b>
      <span v-if="c.paper"
        ><i :style="{ background: paperColor(c.paper.ph) }"></i>试纸</span
      >
      <span v-if="c.litmus">石蕊 · {{ litmus(c.litmus.ph).name }}</span>
      <span v-if="c.phenol">酚酞 · {{ phenol(c.phenol.ph).name }}</span>
    </div>
    <strong v-if="busy">观察液滴落点和颜色变化。</strong>
    <template v-else>
      <form v-if="canAnswer(c)" @input="edit" @submit.prevent="check">
        <label
          >pH 色阶<input
            v-model.number="draft.band"
            aria-label="纸面 pH 色阶"
            required
            min="0"
            max="14"
            step="1"
            type="number"
            placeholder="0~14"
        /></label>
        <label
          >纸面显示<select
            v-model="draft.property"
            aria-label="纸面酸碱性"
            required
          >
            <option disabled value="">请选择</option>
            <option v-for="(name, i) in properties" :key="name" :value="i">
              {{ name }}
            </option>
          </select></label
        >
        <label
          >试纸结果<select
            v-model="draft.usable"
            aria-label="试纸是否可用"
            required
          >
            <option disabled value="">请选择</option>
            <option :value="true">可用</option>
            <option :value="false">需复测</option>
          </select></label
        >
        <label v-if="state.task === 2" class="ion"
          >明显水解的离子
          <select v-model="draft.ion" aria-label="明显水解的离子" required>
            <option disabled value="">请选择</option>
            <option v-for="(name, i) in ions" :key="name" :value="i">
              {{ name }}
            </option>
          </select>
        </label>
        <button type="submit">核对</button>
      </form>
      <strong v-if="pending">请先核对{{ unfinished }}杯，再记录。</strong>
      <strong v-if="!draft.editing && c.answer">{{ feedback(state) }}</strong>
      <strong v-if="show">{{ analysis(state) }}</strong>
      <p v-if="showAdvice">{{ advice(state) }}</p>
    </template>
  </div>
</template>
<style scoped>
.result.color-result {
  padding: 9px 11px;
  font-size: clamp(14px, 1.68vh, 1em);
  line-height: 1.36;
}

.headline,
span {
  display: flex;
  gap: 5px;
  align-items: center;
}

.headline {
  flex-wrap: wrap;
  justify-content: space-between;
}

span {
  font-size: 0.9em;
}

i {
  width: 1em;
  height: 1em;
  border: 1px solid var(--ivory);
  border-radius: 50%;
}

form {
  display: grid;
  grid-template-columns: 1fr 1.14fr 1.12fr auto;
  gap: 6px 4px;
  align-items: end;
  margin-top: 6px;
}

label {
  display: grid;
  gap: 4px;
  min-width: 0;
  font-size: 0.88em;
  white-space: nowrap;
}

.ion {
  display: flex;
  grid-area: 2 / 1 / auto / span 3;
  align-items: center;
}

input,
select,
button {
  padding: 6px 3px;
  font: inherit;
  color: var(--ink);
  background: var(--ivory);
  border: 0;
  border-radius: var(--small);
}

input,
select {
  box-sizing: border-box;
  width: 100%;
  min-width: 0;
}

button {
  grid-column: 4;
  padding-inline: 6px;
  font-weight: bold;
  cursor: pointer;
  background: var(--gold);
}

p,
strong {
  display: block;
  margin: 5px 0 0;
  font-size: 0.96em;
}

strong {
  color: var(--gold);
}

@media (max-height: 775px) {
  .result.color-result {
    padding-block: 6px;
  }

  form {
    row-gap: 3px;
    margin-top: 3px;
  }

  input,
  select,
  button {
    padding-block: 5px;
  }
}
</style>
