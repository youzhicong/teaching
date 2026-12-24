<script setup lang="ts">
import type { Setup } from './model';

import { computed } from 'vue';

import { levels, show } from './model';
import Rail from './rail.vue';

const props = defineProps<{
  locked?: boolean;
  masked: boolean;
  setup: Setup;
}>();
const emit = defineEmits<{ angle: [number]; middle: [number] }>();
const powers = computed(() => levels(props.setup));
const names = computed(() => {
  if (props.setup.placement === 'out') {
    return ['光源', '起偏后', '空架后', '屏上'];
  }
  if (props.setup.placement === 'after') {
    return ['光源', '起偏后', '检偏后', '屏上'];
  }
  return ['光源', '起偏后', '附加片后', '屏上'];
});
</script>
<template>
  <div class="pathway">
    <Rail
      :setup="setup"
      :levels="powers"
      :masked="masked"
      :locked="!!locked"
      @angle="emit('angle', $event)"
      @middle="emit('middle', $event)"
    />
    <div class="readings" aria-label="各段相对光强">
      <span v-for="(value, i) in powers" :key="i">
        {{ names[i] }} <b>{{ masked && i > 0 ? '？' : show(value) }}</b>
      </span>
    </div>
  </div>
</template>
<style scoped>
.pathway {
  display: grid;
  gap: 0.6em;
  min-width: 0;
}

.readings {
  display: flex;
  flex-wrap: wrap;
  gap: 0.35em;
  justify-content: space-between;
}

.readings span {
  display: flex;
  gap: 0.4em;
  align-items: baseline;
  color: var(--muted);
}

.readings b {
  font-size: 1.1em;
  color: var(--accent);
}

.readings span:last-child b {
  color: var(--amber);
}
</style>
