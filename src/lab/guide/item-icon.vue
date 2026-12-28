<script setup lang="ts">
import { computed } from 'vue';

import { drawings } from './icons';
import { describeItem } from './inventory';

const props = defineProps<{ name: string }>();
const paths = computed(() => drawings[describeItem(props.name).shape]);
</script>
<template>
  <svg
    v-if="paths"
    class="item-icon"
    viewBox="0 0 48 48"
    fill="none"
    stroke="var(--ink)"
    stroke-width="1.8"
    stroke-linejoin="round"
    stroke-linecap="round"
    aria-hidden="true"
  >
    <path :d="paths[0]" fill="var(--mint)" />
    <path v-if="paths[1]" :d="paths[1]" fill="var(--gold)" />
    <path :d="paths[2]" />
  </svg>
</template>
<style scoped>
.item-icon {
  display: block;
  width: 34px;
  height: 34px;
  flex: none;
  filter: drop-shadow(0 2px 1px rgb(16 54 51 / 9%));
}
</style>
