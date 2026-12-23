<script setup lang="ts">
import type { Lesson } from '@/api/teaching/model';

import { computed, ref, watch } from 'vue';

const props = defineProps<{ lessons: Lesson[] }>();
defineEmits<{ open: [string] }>();
const guides = [
  {
    scene: 'interference',
    title: '五条亮纹，为什么只除以四？',
    step: '点「光屏测量」，保留绿光。让两组分别填 5 和 4 个间隔。',
    review:
      '跨度 4.40 mm，缝距 0.50 mm，屏距 1.0 m。第一组填 440 nm，第二组填 550 nm，在「分组对照」里比较。换红光再点「示范对线」，让学生独立反算。',
  },
  {
    scene: 'titration',
    title: '滴定管读数差就是入瓶量吗？',
    step: '点「滴定实操」，选「尖端气泡」。先让学生猜测浓度偏高还是偏低。',
    review:
      '用默认设置点「近等量点」，两次加 0.25 mL，等液滴落稳后点「滴定分析」。读数差 20.00 mL，实际入瓶 19.70 mL，另有 0.30 mL 补满管尖。换组排气后复测。',
  },
  {
    scene: 'slit',
    title: '把缝调窄，中央亮纹怎么变？',
    step: '点「光屏测量」，横向拖动游标，量出两侧第一条暗纹之间的宽度。',
    review:
      '默认橙光下，缝宽 0.20 mm，中央亮纹全宽 6.00 mm。若忘记除以 2 会得到 1200 nm。把缝宽减半，保持屏距不变，再次测量。',
  },
  {
    scene: 'slice',
    title: '经过中心一定切出六边形吗？',
    step: '先请学生画出预测截面，再把切面转到平行底面的位置。',
    review:
      '平行底面且过中心时截面是正方形。改为垂直体对角线且过中心，连接六个交点后核对边长。',
  },
  {
    scene: 'dna',
    title: '改变一条链，另一条如何配对？',
    step: '让两组写出互补序列，再回到模型核对。',
    review:
      '以一条链上的 A、C、T 为例，沿对应位置依次匹配 T、G、A。请学生解释两条链的方向。',
  },
  {
    scene: 'tengwang',
    title: '赣江的秋景如何写出动静？',
    step: '在「随堂练习」第三题里选一个画面，输入理由，再展示全班分布。',
    review:
      '请两组分别找出画面中运动的主体和相对静止的背景，再改写一句景物描写。',
  },
  {
    scene: 'budget',
    title: '两项都重要，预算怎么分？',
    step: '打开「随堂练习」第三题，先算经费缺口，再让两组提出取舍方案。',
    review:
      '总额 80 万元，两个项目各 45 万元，缺口 10 万元。请学生说明优先级和理由。',
  },
  {
    scene: 'documents',
    title: '口述与日记有出入，如何核实？',
    step: '在「随堂练习」第三题选一种处理方式，先留理由再讨论。',
    review: '请比较材料形成的时间、记录者的立场以及其他证据，区分事实与推断。',
  },
];
const active = ref('');
const list = computed(() =>
  guides
    .filter((g) => props.lessons.some((l) => l.scene === g.scene))
    .slice(0, 3),
);
watch(list, () => {
  active.value = '';
});
</script>
<template>
  <section v-if="list.length" class="picks" aria-label="高中试讲">
    <article v-for="g in list" :key="g.scene">
      <b>{{ lessons.find((l) => l.scene === g.scene)?.subject }} · 课堂提问</b>
      <h2>{{ g.title }}</h2>
      <p>{{ g.step }}</p>
      <div>
        <button @click="$emit('open', g.scene)">进入课堂 →</button
        ><button
          :aria-expanded="active === g.scene"
          @click="active = active === g.scene ? '' : g.scene"
        >
          {{ active === g.scene ? '收起提示' : '教师提示' }}
        </button>
      </div>
    </article>
    <p v-if="active" class="review">
      {{ list.find((g) => g.scene === active)?.review }}
    </p>
  </section>
</template>
<style scoped>
.picks {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px;
  margin-top: 19px;
}

article {
  display: flex;
  flex-direction: column;
  gap: 0.55em;
  align-items: flex-start;
  padding: 1em 1.2em;
  background: linear-gradient(
    135deg,
    var(--paper),
    color-mix(in srgb, var(--paper) 57%, var(--faint))
  );
  border: 1px solid var(--edge);
  border-radius: var(--small);
}

b,
button {
  font-weight: 700;
  color: var(--green);
}

h2 {
  font-size: 1.22em;
}

p {
  line-height: 1.6;
}

div {
  display: flex;
  gap: 15px;
  padding-top: 0.35em;
  margin-top: auto;
}

button:first-child {
  padding: 8px 14px;
  color: var(--paper);
  background: var(--green);
  border-radius: var(--small);
}

.review {
  grid-column: 1/-1;
  padding: 1em;
  background: var(--faint);
  border-radius: var(--small);
}
</style>
