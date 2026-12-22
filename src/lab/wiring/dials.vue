<script setup lang="ts">
import type { Estimate } from './reading';
import type { Measurement } from './solve';

import { onBeforeUnmount, onMounted, ref, watch } from 'vue';

import { numberText } from '../course/topic';
import { brush, ink, muted, paper, red, steel, teal } from '../mistakes/paint';
import { dials } from './reading';

const props = defineProps<{ estimate: Estimate; reading: Measurement; }>();
const canvas = ref<HTMLCanvasElement>();
let resize: ResizeObserver;

function paint() {
  const el = canvas.value;
  const c = el?.getContext('2d');
  if (!el || !c || !el.clientWidth || !el.clientHeight) {
    return;
  }
  const height = el.clientHeight;
    const width = el.clientWidth;
  const ratio = Math.min(window.devicePixelRatio, 2);
  el.width = Math.round(width * ratio);
  el.height = Math.round(height * ratio);
  const scale = Math.min((width - 16) / 960, (height - 72) / 412);
  c.setTransform(
    ratio * scale,
    0,
    0,
    ratio * scale,
    (ratio * (width - scale * 960)) / 2,
    ratio * (60 + (height - 60 - scale * 412) / 2),
  );
  c.lineCap = 'round';
  c.lineJoin = 'round';
  const { line, text, dot, rect, path } = brush(c);
  for (const [i, dial] of dials(props.reading, props.estimate).entries()) {
    const x = 241 + i * 478;
    const cy = 270;
    const { value, name, unavailable, unit, max, step, comment, valid } = dial;
    c.save();
    c.shadowColor = 'rgb(13 32 39 / 34%)';
    c.shadowBlur = 13;
    c.shadowOffsetY = 6;
    rect(x - 231, 8, 462, 393, ink, 22);
    c.restore();
    rect(x - 221, 58, 442, 250, paper, 15);
    text(name + ' · 直流', x - 203, 33, paper, 20, 185, 'left');
    text('0 – ' + max + ' ' + unit, x + 202, 33, paper, 18, 144, 'right');
    for (let n = 0; n <= 30; n++) {
      const a = (n / 30 - 0.5) * 2;
      const major = n % 5 === 0;
      const r = major ? 147 : 159;
      line(
        x + r * Math.sin(a),
        cy - r * Math.cos(a),
        x + 168 * Math.sin(a),
        cy - 168 * Math.cos(a),
        ink,
        major ? 3 : 1.8,
      );
      if (major) {
        text(
          numberText(step * n),
          x + 192 * Math.sin(a),
          cy - 192 * Math.cos(a),
          ink,
          18,
        );
      }
    }
    c.strokeStyle = steel;
    c.lineWidth = 1.8;
    c.beginPath();
    c.arc(x, cy, 168, -Math.PI / 2 - 1, -Math.PI / 2 + 1);
    c.stroke();
    text(unit, x, 206, muted, 32);
    if (!unavailable && value !== null) {
      c.save();
      c.translate(x, cy);
      c.rotate((value / max - 0.5) * 2);
      path(
        [
          [-4, 7],
          [4, 7],
          [0, -163],
        ],
        red,
      );
      c.restore();
    }
    dot(x, cy, 15, ink);
    dot(x, cy, 8, steel);
    line(x - 4, cy + 2, x + 4, cy - 2, paper, 2);
    if (unavailable) {
      text(unavailable, x, 350, paper, 20);
    } else if (props.estimate.checked && value !== null) {
      rect(x - 220, 317, 440, 74, valid ? teal : 'rgb(152 60 26)', 11);
      text('模型示数 ' + numberText(value) + ' ' + unit, x, 339, paper, 21);
      text(comment, x, 370, paper, 18, 412);
    } else {
      text('量程分成 30 小格，最小一格是多少？', x, 352, paper, 19, 412);
    }
  }
}
watch(() => [props.estimate, props.reading], paint, { deep: true });
onMounted(() => {
  resize = new ResizeObserver(paint);
  if (canvas.value) {
    resize.observe(canvas.value);
  }
  paint();
});
onBeforeUnmount(() => resize?.disconnect());
</script>
<template>
  <canvas
    class="dials"
    ref="canvas"
    aria-label="指针式电流表和电压表放大读数"
  ></canvas>
</template>
<style scoped>
.dials {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
}
</style>
