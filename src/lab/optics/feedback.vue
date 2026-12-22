<script setup lang="ts">
import type { Measurement, Rail } from './model';

import { computed, ref, watch } from 'vue';

import { assess, cm, explain, mystery, observe } from './model';
const props = defineProps<{ rail: Rail }>();
const emit = defineEmits<{ check: [Measurement]; editing: [] }>();
const t = computed(() => observe(props.rail));
const reveal = ref(false);
const labels = { u: '物距', v: '像距', f: '焦距' };
const input = ref<Partial<Measurement>>({ ...props.rail.answer });
const pending = computed(() =>
  Object.keys(labels).some((field) => {
    const key = field as keyof Measurement;
    const n = input.value[key];
    return (Number.isFinite(n) ? n : undefined) !== props.rail.answer?.[key];
  }),
);
defineExpose({ pending });
watch(
  () => props.rail,
  (next) => {
    input.value = { ...next.answer };
    reveal.value = false;
  },
);
function submit() {
  const { u, v, f } = input.value;
  if (u && v && f) {
    emit('check', { u, v, f });
  }
}
</script>
<template>
  <div class="result optical-result" aria-live="polite">
    <template v-if="rail.task === mystery">
      <b>{{ t.state }} · 测焦距</b>
      <form
        v-if="t.measurable"
        @input="emit('editing')"
        @submit.prevent="submit"
      >
        <label v-for="(label, key) in labels" :key="key"
          >{{ label }}
          <input
            v-model.number="input[key]"
            type="number"
            :aria-label="`实测${label}`"
            required
            step="any"
            min="0.01"
            max="100"
            placeholder="cm"
          />
        </label>
        <button type="submit">核对</button>
      </form>
      <p v-if="pending">用 f = uv / (u + v) 计算。请先核对新读数，再记录。</p>
      <p v-else-if="rail.answer">{{ assess(rail) }}</p>
      <p v-else-if="t.measurable">
        读数单位为 cm。用 f = uv / (u + v) 计算，保留一位小数。
      </p>
      <p v-else>先调出清晰、完整的像，再根据三处刻度填写物距和像距。</p>
    </template>
    <template v-else>
      <div class="optical-heading">
        <b>{{ t.state }}</b>
        <button @click="reveal = !reveal">
          {{ reveal ? '收起分析' : '分析光路' }}
        </button>
      </div>
      <template v-if="reveal">
        <strong
          >{{ t.nature
          }}<template v-if="t.v !== null">
            · 像距 {{ cm(Math.abs(t.v)) }}</template
          ></strong
        >
        <p>{{ explain(rail) }}</p>
      </template>
      <p v-else-if="rail.task === 2">
        对焦后，依次遮住透镜的上半片、下半片。观察屏上字母的形状和亮度。
      </p>
      <p v-else-if="rail.task === 3">
        两个高差都相对透镜中心测量。试着上下移动光源，观察像朝哪边偏。
      </p>
      <p v-else-if="t.canCompare">
        切换「虚像示意」和「看光屏」，再把物体向焦点移动。观察反向延长线的交点。
      </p>
      <p v-else>
        左右拖动底座，比较字母和圆点的位置。光屏上的像最清晰时，记下这组数据。
      </p>
    </template>
  </div>
</template>
<style scoped>
.optical-heading,
form {
  display: flex;
  gap: 7px;
  align-items: center;
  justify-content: space-between;
}

strong {
  display: block;
  margin-top: 4px;
  color: var(--gold);
}

button {
  padding: 5px 9px;
  font: inherit;
  font-weight: 600;
  color: var(--ink);
  cursor: pointer;
  background: var(--gold);
  border: none;
  border-radius: var(--small);
}

form {
  align-items: flex-end;
  margin: 5px 0;
}

label {
  display: grid;
  flex: 1;
  gap: 3px;
  min-width: 0;
  font-size: 0.9em;
}

input {
  box-sizing: border-box;
  width: 100%;
  min-width: 0;
  padding: 5px;
  font: inherit;
  color: var(--ink);
  background: var(--ivory);
  border: 0;
  border-radius: 5px;
}

p {
  margin: 5px 0 0;
  font-size: 0.94em;
}
</style>
