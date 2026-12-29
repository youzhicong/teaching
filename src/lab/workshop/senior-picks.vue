<script setup lang="ts">
import type { Lesson } from '@/api/teaching/model';

import { computed, ref, watch } from 'vue';

const props = defineProps<{ lessons: Lesson[] }>();
defineEmits<{ open: [string, boolean?] }>();
const investigations = [
  ['sine', '数学', '拖动圆上点'],
  ['forces', '物理', '合成两个力'],
  ['chemicalbalance', '化学', '推演平衡'],
  ['population', '生物', '样方取样'],
  ['tengwang', '语文', '选景写句'],
  ['documents', '历史', '史料互证'],
  ['budget', '政治', '预算听证'],
] as const;
const shortcuts = computed(() =>
  investigations.filter(([scene]) =>
    props.lessons.some((l) => l.scene === scene),
  ),
);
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
    scene: 'faraday',
    title: '磁铁穿过线圈，平均电动势为零，表针会动吗？',
    step: '点「感应实操」，让两组先选「停在中心」和「穿过」，记录预测后慢放对照。',
    review:
      '保持 N 极朝右、回路闭合。静止时指针不动，对称穿过时先左偏再右偏。两次平均电动势都为零。断开开关再推入，观察电流和电动势的区别。',
  },
  {
    scene: 'precipitate',
    title: '再加一份溶液，白色沉淀一定会增多吗？',
    step: '点「沉淀实操」。保留初始配比，每次加入 2 mmol。第一组加 Cl⁻，第二组加 Ag⁺，记录观察。',
    review:
      '初始有 4 mmol AgCl 和 2 mmol 过量 Cl⁻。补氯离子时沉淀仍为 4 mmol，补银离子时增至 6 mmol。点「分组对照」逐步回放，比较两次操作。',
  },
  {
    scene: 'polarization',
    title: '两片正交时，再插一片能让光透过吗？',
    step: '点「偏振实操」和「暂不揭晓」。保持两片正交，让两组把 45° 附加片分别插在中间和移到最后。',
    review:
      '默认水平线偏振光强度为 8。插在中间时，光强依次为 8、4、2。移到最后时，光已经在检偏片处被挡住，屏上强度为 0。换成自然光再试。',
  },
  {
    scene: 'dissociation',
    title: '加水过量，取回到刻线就对了吗？',
    step: '点「稀释实操」和「暂不揭晓」。第一组加水 50 mL 后取液到刻线，第二组直接加水至刻线。',
    review:
      '两组都剩 50 mL。第一组取出混合液时也带走了弱酸，仍为 6 倍稀释，第二组才是 5 倍。比较电离度和氢离子浓度的变化方向。',
  },
  {
    scene: 'sine',
    title: '转过半圈，纵坐标怎么变？',
    step: '点「小组探究」，从 60° 出发，拖动圆上点，让学生预判波形的正负。',
    review:
      '半径为 1 时，60° 和 240° 的纵坐标分别约为 0.87 和 −0.87。在「分组对照」中让两组解释符号变化。',
  },
  {
    scene: 'forces',
    title: '两个 5 N 的力合起来一定是 10 N 吗？',
    step: '打开「小组探究」，一组保持 60°，另一组拖到 180°，各自计算合力。',
    review:
      '夹角从 60° 增大到 180°，合力从约 8.66 N 降到 0 N。请学生指出平行四边形中的合力。',
  },
  {
    scene: 'chemicalbalance',
    title: '达到平衡时两种物质一样多吗？',
    step: '点「小组探究」，改变平衡常数，再拖动平衡进度，观察两条速率条。',
    review:
      '初始只有 A，浓度为 1 mol/L，K = 2 时平衡浓度 c(B) 约为 0.67 mol/L。正逆速率相等，浓度可以不同。',
  },
  {
    scene: 'population',
    title: '算式一样，为何估计的密度不同？',
    step: '打开「小组探究」，一组只挑最密处，一组随机抽四格，分别计算密度。',
    review:
      '取样方法会影响估计结果。先让每组说出选格依据，再对照全部 16 格的实际密度。',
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
    step: '点「小组探究」，从江景中选两处景物，各组写一句话，再并排赏读。',
    review:
      '请两组分别找出画面中运动的主体和相对静止的背景，再改写一句景物描写。',
  },
  {
    scene: 'budget',
    title: '两项都重要，预算怎么分？',
    step: '点「小组探究」，先算经费缺口，再调整绿化和照明预算，保留维护经费。',
    review:
      '总额 80 万元，两个项目各 45 万元，缺口 10 万元。请学生说明优先级和理由。',
  },
  {
    scene: 'documents',
    title: '渡口告示能证明已经通航吗？',
    step: '点「小组探究」，从四份模拟材料中选两份互证，写下理由再讨论。',
    review: '请比较材料形成的时间、记录者的立场以及其他证据，区分事实与推断。',
  },
];
const active = ref('');
const list = computed(() => {
  const available = guides.filter((g) =>
    props.lessons.some((l) => l.scene === g.scene),
  );
  const singleSubject = new Set(props.lessons.map((l) => l.subject)).size === 1;
  return singleSubject ? available : available.slice(0, 3);
});
watch(list, () => {
  active.value = '';
});
</script>
<template>
  <section
    v-if="list.length"
    class="picks"
    :class="{ expanded: list.length > 3 }"
    aria-label="高中试讲"
  >
    <nav v-if="shortcuts.length" aria-label="七科探究">
      <b>小组探究</b>
      <button
        v-for="[scene, subject, label] in shortcuts"
        :key="scene"
        @click="$emit('open', scene, true)"
      >
        {{ subject }} · {{ label }}
      </button>
    </nav>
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

.picks.expanded {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
}

.expanded nav,
.expanded .review {
  flex-basis: 100%;
}

.expanded article {
  flex: 1 0 calc((100% - 24px) / 3);
  min-width: 0;
  padding-block: 0.8em;
}

nav {
  display: flex;
  flex-wrap: wrap;
  grid-column: 1/-1;
  gap: 8px;
  align-items: center;
}

nav b {
  margin-right: 0.5em;
}

nav button {
  padding: 0.55em 0.7em;
  background: var(--paper);
  border: 1px solid var(--edge);
  border-radius: var(--small);
}

nav button:hover {
  background: var(--faint);
  border-color: var(--green);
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

@media (max-width: 820px) {
  .picks {
    grid-template-columns: minmax(0, 1fr);
  }

  .expanded article {
    flex-basis: 100%;
  }

  div {
    flex-wrap: wrap;
  }
}
</style>
