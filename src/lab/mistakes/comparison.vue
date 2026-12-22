<script setup lang="ts">
import type { Inquiry } from '../workshop/inquiry';
import type { Attempt, Mistake } from './case';

import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';

import { shown } from '../course/topic';
import Viewer from '../viewer.vue';
import { reading, readingAt } from './case';
import { chemical } from './chemical';
import { blue, brush, ink, muted, red, teal } from './paint';
import { particles } from './particles';
import { physical } from './physical';
import { taskFor } from './tasks';

const props = defineProps<{
  attempt?: Attempt;
  example: Mistake;
  fixed: boolean;
  inquiry: Inquiry;
  passed?: boolean;
  progress: number;
}>();
const canvas = ref<HTMLCanvasElement>();
const unavailable = ref(false);
const viewers = ref<InstanceType<typeof Viewer>[]>([]);
const values = computed(() => {
  const change = props.example.change;
  if (!change) {
    return [];
  }
  return [
    reading(change, 0),
    props.attempt
      ? readingAt(change, props.attempt.values[0])
      : reading(change, props.progress / 100),
  ];
});
let resize: ResizeObserver;
function paint() {
  const el = canvas.value;
  if (!el || !el.clientWidth || !el.clientHeight) {
    return;
  }
  const w = el.clientWidth;
  const h = el.clientHeight;
  const dpr = Math.min(window.devicePixelRatio, 2);
  if (el.width !== Math.round(w * dpr) || el.height !== Math.round(h * dpr)) {
    el.width = Math.round(w * dpr);
    el.height = Math.round(h * dpr);
  }
  const c = el.getContext('2d');
  if (!c) {
    return;
  }
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  c.clearRect(0, 0, w, h);
  c.lineCap = 'round';
  c.lineJoin = 'round';
  const p = brush(c);
  const { example: ex, fixed } = props;
  const f = props.attempt?.values[0] ?? props.progress / 100;
  const fs = Math.max(15, Math.min(24, Math.min(w / 53, h / 21)));
  const top = Math.min(h * 0.2, 82);
  const width = w * 0.465;
  const bottom = h - Math.max(14, h * 0.045);
  for (const side of [0, 1]) {
    const x = w * (0.024 + side * 0.487);
    const cx = x + width / 2;
    const k = side ? f : 0;
    let color = side && !fixed ? red : teal;
    let background = side && !fixed ? 'rgb(255 235 218)' : 'rgb(221 244 233)';
    const current = values.value[side];
    const title = fixed ? '改正重做' : '错误操作';
    let stage = side ? title : '正确对照';
    if (props.attempt) {
      stage = side ? '我的操作' : '基准对照';
      if (side && !props.attempt.checked) {
        color = blue;
        background = 'rgb(226 242 252)';
      } else if (side && props.passed) {
        stage = '已通过';
        color = teal;
        background = 'rgb(221 244 233)';
      } else if (side) {
        stage = '待改进';
      }
    }
    c.save();
    c.shadowColor = 'rgb(15 50 46 / 16%)';
    c.shadowBlur = 14;
    p.rect(x, top, width, bottom - top, 'rgb(255 254 249 / 97%)', 16);
    c.restore();
    p.rect(x + fs, top + fs * 0.92, fs * 0.28, fs * 1.22, color, 3);
    p.text(
      stage,
      x + fs * 1.8,
      top + fs * 1.54,
      color,
      fs * 1.12,
      width * 0.38,
      'left',
    );
    let descriptor = side ? ex.title : '基准示例';
    if (fixed && side) {
      descriptor = '按正确方法重做';
    }
    if (current) {
      descriptor = current.input;
    }
    if (props.attempt) {
      if (!side && !props.attempt.checked) {
        descriptor = ex.change ? '待复现的条件' : '基准示例';
      } else if (side && !current) {
        const field = taskFor(ex).fields[0];
        descriptor = field?.choices?.[f] ?? '';
      }
    }
    p.text(
      descriptor,
      x + width - fs,
      top + fs * 1.55,
      muted,
      fs * 0.91,
      width * 0.53,
      'right',
    );
    p.line(
      x + fs,
      top + fs * 2.74,
      x + width - fs,
      top + fs * 2.74,
      'rgb(212 226 220)',
      1,
    );
    const y0 = top + fs * 2.85;
    const y1 = bottom - fs * 3.9;
    if (!ex.change) {
      const s = Math.min((width - 8) / 400, (y1 - y0) / 236);
      c.save();
      c.translate(cx - 200 * s, (y0 + y1) / 2 - 118 * s);
      c.scale(s, s);
      if (!physical(ex, p, k) && !chemical(ex, p, k) && !particles(ex, p, k)) {
        throw new Error('缺少错误现象图 ' + ex.scene);
      }
      c.restore();
    } else if (unavailable.value) {
      const max = Math.max(
        0.000001,
        ...values.value.map((v) => Math.abs(v.value)),
      );
      const size = (y1 - y0) * 0.35;
      const bar = (size * (current?.value ?? 0)) / max;
      p.line(
        cx - width * 0.3,
        (y0 + y1) / 2,
        cx + width * 0.3,
        (y0 + y1) / 2,
        ink,
      );
      p.rect(
        cx - width * 0.09,
        (y0 + y1) / 2 - Math.max(0, bar),
        width * 0.18,
        Math.abs(bar),
        color,
        3,
      );
      p.text('数据对照 · 同一刻度', cx, y0 + fs, muted, fs * 0.85);
    }
    const waiting = !props.attempt && side && !f && !fixed;
    let value = side && !fixed ? ex.observed : ex.correct;
    if (current) {
      value = current.result;
    }
    if (props.attempt && !current) {
      value = side && f ? ex.observed : ex.correct;
    } else if (waiting) {
      value = '先预测，再点「演示错误」';
    } else if (side && f > 0 && f < 1 && !current) {
      value = '观察装置变化…';
    }
    p.rect(
      x + fs * 0.65,
      bottom - fs * 3.4,
      width - fs * 1.3,
      fs * 2.72,
      background,
      10,
    );
    p.text(
      value,
      cx,
      bottom - fs * 2.03,
      waiting ? ink : color,
      fs * 1.06,
      width - 2.34 * fs,
    );
  }
}
onMounted(() => {
  resize = new ResizeObserver(paint);
  if (canvas.value) {
    resize.observe(canvas.value);
  }
  paint();
});
watch(
  () => [
    props.example,
    props.progress,
    props.fixed,
    unavailable.value,
    props.attempt,
    props.passed,
  ],
  paint,
);
onBeforeUnmount(() => resize?.disconnect());
const condition = computed(() => {
  const change = props.example.change;
  if (!change) {
    return '';
  }
  const axis = change.axis === 'x' ? change.topic.y : change.topic.x;
  return '固定' + axis[0] + ' ' + shown(axis[4], axis[1]);
});
defineExpose({
  snapshot: () => viewers.value.map((v) => v.snapshot()),
  restore: (views: ReturnType<InstanceType<typeof Viewer>['snapshot']>[]) => {
    viewers.value.forEach((v, i) => {
      const view = views[i];
      if (view) {
        v.restore(view);
      }
    });
  },
});
</script>
<template>
  <canvas
    class="mistake-sheet"
    ref="canvas"
    :aria-label="attempt ? '基准与我的操作同屏对照' : '正确与错误现象同屏对照'"
  ></canvas>
  <template v-if="!unavailable">
    <div
      v-for="(v, i) in values"
      :key="i"
      class="specimen"
      :class="{ other: i === 1 }"
    >
      <Viewer
        ref="viewers"
        :scene="example.scene"
        :value="v.x"
        :inquiry="{ ...inquiry, value: v.x, second: v.y }"
        @unavailable="unavailable = true"
      />
    </div>
  </template>
  <span v-if="condition" class="constant">{{ condition }}</span>
</template>
<style scoped>
.mistake-sheet {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
}

.specimen {
  position: absolute;
  inset: calc(min(20%, 82px) + clamp(44px, 5vw, 69px)) 52%
    calc(4.5% + clamp(57px, 7vw, 90px)) 3%;
}

.specimen.other {
  right: 3%;
  left: 52%;
}

.constant {
  position: absolute;
  top: 24px;
  left: 50%;
  padding: 6px 11px;
  font-size: 0.86em;
  color: var(--ivory);
  background: var(--ink);
  border-radius: var(--small);
  transform: translateX(-50%);
}

@media (max-width: 1250px) {
  .constant {
    display: none;
  }
}
</style>
