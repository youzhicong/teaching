import type { Axis, Topic } from '../course/topic';
import type { Pair } from './cases';

import { topics } from '../course/catalog';
import { numberText, shown } from '../course/topic';
import {
  archiveTasks,
  budgets,
  fieldValue,
  paintings,
  pairs,
  verseTasks,
} from './cases';

export const modes = {
  circle: '圆与波形',
  vectors: '向量作图',
  equilibrium: '平衡推演',
  field: '样方调查',
  verse: '选景写句',
  archive: '史料互证',
  budget: '预算听证',
  target: '反推条件',
  match: '线索配对',
};
export type Mode = keyof typeof modes;
export interface Work {
  version: number;
  a: number;
  b: number;
  marks: number[];
  answer: string;
  reason: string;
}
export interface Trial extends Work {
  group: string;
  slot: number;
}
export interface Mission {
  scene: string;
  kind: Mode;
  version: number;
  title: string;
  input: string;
  hint: string;
  items: Pair[];
  plot?: { x: number; y: number }[];
  target?: number;
  topic?: Topic;
}
export interface Verdict {
  pass: boolean;
  message: string;
}
export function mode(scene: string): Mode {
  if (['cosine', 'frequency', 'sine'].includes(scene)) {
    return 'circle';
  }
  if (['dot', 'forces'].includes(scene)) {
    return 'vectors';
  }
  if (['chemicalbalance', 'equilibriumconstant'].includes(scene)) {
    return 'equilibrium';
  }
  if (['population', 'richness'].includes(scene)) {
    return 'field';
  }
  if (['cliff', 'tengwang'].includes(scene)) {
    return 'verse';
  }
  if (scene === 'documents') {
    return 'archive';
  }
  if (['budget', 'council'].includes(scene)) {
    return 'budget';
  }
  return topics[scene]?.evidence || pairs[scene] ? 'match' : 'target';
}
function axisValues([, , min, max, , step = 1]: Axis) {
  const n = Math.floor((max - min) / step + 1e-7);
  return Array.from({ length: n + 1 }, (_, i) =>
    Number((min + i * step).toFixed(8)),
  );
}
// 测量类课例的前两轮使用常见读数，最后一轮让学生复现并质疑异常数据。
const observations: Record<string, [number, number][]> = {
  precipitate: [
    [7, 6],
    [2.5, 10],
    [5, 3],
  ],
  gravity: [
    [1.225, 0.5],
    [4.9, 1],
    [1.225, 0.25],
  ],
  swing: [
    [100, 40.1],
    [50, 28.4],
    [100, 20],
  ],
  glass: [
    [49, 30],
    [40, 25],
    [60, 10],
  ],
  mendel: [
    [50, 50],
    [0, 0],
    [100, 50],
  ],
};
function variableMission(m: Mission, t: Topic, w: Work) {
  const xs = axisValues(t.x);
  const ys = axisValues(t.y);
  const v = m.version;
  const sample = observations[t.scene]?.[v];
  let y = sample?.[1] ?? [t.y[4], ys.at(-1), ys[0]][v] ?? t.y[4];
  let plot = xs.map((x) => ({ x, y: Number(numberText(t.read(x, y))) }));
  // 部分曲线在某一端为常数，优先选择可以看出变化的固定条件。
  for (const next of [t.y[4], ys[0], ys.at(-1)]) {
    if (next === undefined || plot.some((p) => p.y !== plot[0]?.y)) {
      break;
    }
    y = next;
    plot = xs.map((x) => ({ x, y: Number(numberText(t.read(x, y))) }));
  }
  const index = Math.round((plot.length - 1) * ([0.72, 0.23, 0.58][v] ?? 0.5));
  const target =
    plot.find((p) => p.x === sample?.[0])?.y ?? plot[index]?.y ?? 0;
  w.a = (plot.find((p) => p.y !== target) ?? plot[0])?.x ?? t.x[2];
  w.b = y;
  m.plot = plot;
  m.target = target;
  m.title =
    '固定' +
    t.y[0] +
    '为 ' +
    shown(y, t.y[1]) +
    '，让' +
    t.output +
    '达到 ' +
    shown(target, t.unit) +
    '。';
  m.input = '预测' + t.x[0] + (t.x[1] ? ' / ' + t.x[1] : '');
  m.hint = '先写下预测，再拖动滑块验证。允许不同条件得到同一目标值。';
  if (v === 2 && ['glass', 'gravity', 'swing'].includes(t.scene)) {
    m.title = '复现异常读数 · ' + m.title;
    m.hint = '这是待排查的异常记录。达到目标后，解释为什么这组读数值得怀疑。';
  }
}
function standard(t: Topic, w: Work) {
  const [a, b] =
    [
      [t.x[4], t.y[4]],
      [t.x[3], t.y[4]],
      [t.x[2], t.y[3]],
    ][w.version] ?? [];
  w.a = a ?? t.x[4];
  w.b = b ?? t.y[4];
}
export function challenge(scene: string, v: number) {
  const t = topics[scene];
  const kind = mode(scene);
  const m: Mission = {
    scene,
    kind,
    version: v,
    title: '',
    input: '',
    hint: '',
    items: [],
    topic: t,
  };
  const w: Work = { version: v, a: 0, b: 0, marks: [], answer: '', reason: '' };
  if (t) {
    standard(t, w);
  }
  switch (kind) {
    case 'archive':
      m.title = archiveTasks[v]?.question ?? '';
      m.hint = '选两份独立材料，说明如何交叉验证。本页均为虚构教学材料。';
      break;
    case 'budget': {
      const task = budgets[v];
      w.a = 45;
      w.b = 45;
      m.title = task?.appeal ?? '';
      m.hint =
        '总额 80 万元，方案符合本轮三个最低要求即可。请解释优先保障了谁的需求。';
      break;
    }
    case 'circle':
    case 'vectors': {
      if (!t) {
        break;
      }
      w.a = [t.x[4], 120, 180][v] ?? 60;
      w.b = [t.y[4], t.y[3], t.y[2]][v] ?? 1;
      m.input = t.output + (t.unit ? ' / ' + t.unit : '');
      m.title = '拖动端点改变角度，算出此时的' + t.output + '。';
      m.hint = t.principle + ' 结果保留两位小数。';
      break;
    }
    case 'equilibrium': {
      if (scene === 'chemicalbalance') {
        w.a = [2, 0.5, 4][v] ?? 2;
        w.b = [1, 1.5, 2][v] ?? 1;
      } else {
        w.a = [1, 1.8, 1][v] ?? 1;
        w.b = [1.5, 0.6, 1][v] ?? 1;
      }
      m.title = '恒容下 A ⇌ B，改变初始条件后，平衡时 B 的浓度是多少？';
      m.input = '平衡 c(B) / (mol/L)';
      m.hint = '总浓度守恒，平衡时 c(B) / c(A) = K。保留两位小数。';
      break;
    }
    case 'field':
      m.title =
        scene === 'richness'
          ? '选取四个样方，合计有几种不同的草本？'
          : '选取四个样方，估算每平方米的平均株数。';
      m.input = scene === 'richness' ? '物种丰富度 / 种' : '估计密度 / (株/m²)';
      m.hint =
        scene === 'richness'
          ? '相同图案表示同一种植物，重复出现只计一次。'
          : '每格 1 m²。可先挑最密的四格，再与随机取样比较。';
      break;
    case 'match': {
      const ev = t?.evidence;
      const list: Pair[] = ev
        ? ev.clues.map((text, i) => [text, ev.results[i] ?? ''])
        : (pairs[scene] ?? []);
      const order =
        [
          [1, 0, 2],
          [2, 1, 0],
          [0, 2, 1],
        ][v] ?? [];
      for (const i of order) {
        const pair = list[i];
        if (pair) {
          m.items.push(v === 1 ? [pair[1], pair[0]] : pair);
        }
      }
      m.title = '把三条线索分别配给最合适的判断。';
      m.hint = '选中左侧一项，再点右侧的判断。点击已用过的选项可以交换配对。';
      w.marks = [-1, -1, -1];
      if (v === 1) {
        m.title = '从判断反推依据，哪条线索能支持它？';
        m.hint = '选中左侧的判断，再选右侧对应的线索。完成后请举例说明一项。';
      }
      if (v === 2) {
        m.title = '同学把两项配反了。请纠正并写下依据。';
        m.hint = '点击错配的左侧条目，再点右侧应选的内容，两项会自动交换。';
        const swapped = scene.length % 3;
        w.marks = [0, 1, 2];
        w.marks[swapped] = (swapped + 1) % 3;
        w.marks[(swapped + 1) % 3] = swapped;
      }
      break;
    }
    case 'target':
      if (t) {
        variableMission(m, t, w);
      }
      break;
    case 'verse': {
      const task = verseTasks[v];
      m.title = task?.title ?? '';
      m.hint =
        scene === 'cliff'
          ? '想象在江上泛舟。参考《赤壁赋》的江面视角，自拟新句。'
          : '想象登阁远眺赣江，从画面选两处景物，自拟新句。';
      break;
    }
  }
  return { m, w };
}
export function equilibrium(scene: string, w: Work) {
  const k = scene === 'chemicalbalance' ? w.a : 1;
  const a = scene === 'chemicalbalance' ? w.b : w.a;
  const b = scene === 'chemicalbalance' ? 0 : w.b;
  const total = a + b;
  const target = (total * k) / (1 + k);
  const direction = Math.sign(Number((target - b).toFixed(8)));
  return { a, b, total, target, k, direction };
}
export function validNumber(s: string) {
  return (
    s.trim() !== '' &&
    Number.isFinite(Number(s)) &&
    /^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(s.trim())
  );
}
export function prediction(m: Mission, w: Work) {
  if (!validNumber(w.answer)) {
    return;
  }
  return m.plot?.find((p) => Math.abs(p.x - Number(w.answer)) < 1e-7);
}
export function ready(m: Mission, w: Work) {
  const n = w.marks.length;
  switch (m.kind) {
    case 'archive':
    case 'verse':
      return n === 2 && !!w.reason.trim();
    case 'budget':
      return !!w.reason.trim();
    case 'field':
      return n === 4 && validNumber(w.answer);
    case 'match':
      return (
        n === 3 &&
        w.marks.every((i) => i >= 0) &&
        (m.version !== 2 || !!w.reason.trim())
      );
    default:
      return validNumber(w.answer);
  }
}
export function assess(m: Mission, w: Work): Verdict {
  const { kind, scene, topic: t, version: v } = m;
  const marks = w.marks;
  const answer = Number(w.answer);
  if (!ready(m, w)) {
    return { pass: false, message: '请先按题意完成选择或填写数值。' };
  }
  switch (kind) {
    case 'archive': {
      const task = archiveTasks[v];
      if (!task) {
        break;
      }
      return {
        pass: task.key.every((i) => marks.includes(i)),
        message: task.explain + ' 证据能支持到哪一步，请师生共同评议。',
      };
    }
    case 'budget': {
      const task = budgets[v];
      if (!task) {
        break;
      }
      const rest = 80 - w.a - w.b;
      const problems = [];
      if (rest < 0) {
        problems.push('超支 ' + -rest + ' 万元');
      }
      if (w.a < task.green) {
        problems.push('绿化差 ' + (task.green - w.a) + ' 万元');
      }
      if (w.b < task.light) {
        problems.push('照明差 ' + (task.light - w.b) + ' 万元');
      }
      if (rest < task.reserve) {
        problems.push('需为维护留出 ' + task.reserve + ' 万元');
      }
      return {
        pass: !problems.length,
        message:
          problems.join('，') ||
          '三项约束均满足。再比较两组的取舍，讨论不同群体的需求。',
      };
    }
    case 'circle':
    case 'vectors': {
      if (!t) {
        break;
      }
      const value = t.read(w.a, w.b);
      const pass = Math.abs(value - answer) <= 0.0050001;
      let hint = t.principle;
      if (scene === 'forces' && !pass && answer === 2 * w.b) {
        hint =
          '只有同向时，合力大小才等于两个力大小之和。试把夹角调到 0° 再比较。';
      }
      if (value < -0.005 && answer > 0) {
        hint = '注意正负号。' + hint;
      }
      return { pass, message: '模型值 ' + shown(value, t.unit) + '。' + hint };
    }
    case 'equilibrium': {
      const { target, direction } = equilibrium(scene, w);
      let title = '初始已经平衡';
      if (direction !== 0) {
        title = direction > 0 ? '净反应向右' : '净反应向左';
      }
      return {
        pass: Math.abs(target - answer) <= 0.0050001,
        message:
          title +
          '。平衡时 c(B) = ' +
          numberText(target) +
          ' mol/L。达到平衡后正逆反应速率相等，反应仍在进行。',
      };
    }
    case 'field': {
      const n = fieldValue(scene, marks, v);
      const all = fieldValue(
        scene,
        Array.from({ length: 16 }, (_, i) => i),
        v,
      );
      const suffix = scene === 'richness' ? ' 种' : ' 株/m²';
      return {
        pass: Math.abs(n - answer) < 0.001,
        message:
          '所选样方 ' +
          numberText(n) +
          suffix +
          '，全部 16 格为 ' +
          numberText(all) +
          suffix +
          '。' +
          (scene === 'richness'
            ? '不同物种按图案去重。'
            : '只挑茂密处容易高估，随机样本也可能有抽样误差。'),
      };
    }
    case 'match': {
      const ok = marks.filter((i, k) => i === k).length;
      const failed = m.items.find((_, i) => marks[i] !== i);
      return {
        pass: ok === 3,
        message:
          '匹配 ' +
          ok +
          ' / 3。' +
          (failed
            ? '请核对「' + failed[0] + '」对应的判断。'
            : (t?.principle ?? '三条线索均已匹配，换一位同学解释依据。')),
      };
    }
    case 'target': {
      if (!t) {
        break;
      }
      const predicted = prediction(m, w);
      const live = m.plot?.find((p) => p.x === w.a);
      const pass = live?.y === m.target;
      let note = '预测不在可选刻度，';
      if (predicted) {
        note =
          predicted.y === m.target
            ? '预测命中，'
            : '预测得到 ' + shown(predicted.y, t.unit) + '，';
      }
      const anomalies: Record<string, string> = {
        gravity:
          '时间少记一半会使计算值变成四倍。把本轮与第一轮的测量时间对照。',
        swing:
          '核对是二十次完整摆动还是二十次单程。误把单程当周期，算出的重力加速度会偏大。',
        glass:
          '反算结果远大于普通玻璃的常见折射率。检查折射角是否读错，两个角都应从法线量起。',
      };
      const reminder = v === 2 ? anomalies[scene] : '';
      return {
        pass,
        message:
          note +
          (pass ? '实测已达到目标。' : '实测仍未达到目标，可调整后再记录。') +
          (reminder || t.principle),
      };
    }
    case 'verse': {
      const task = verseTasks[v];
      if (!task) {
        break;
      }
      const pass =
        marks.some((i) => task.first.includes(i)) &&
        marks.some((i) => task.second.includes(i));
      return {
        pass,
        message:
          (pass ? '选景符合本轮要求。' : '再看两处景物之间的关系。') +
          task.hint +
          ' 参考句「' +
          task.example +
          '」写句质量由师生评议。',
      };
    }
  }
  return { pass: false, message: '请换一组条件重试。' };
}
export function describe(m: Mission, w: Work) {
  const { topic: t, kind } = m;
  switch (kind) {
    case 'archive':
      return w.marks
        .map((i) => archiveTasks[m.version]?.clues[i]?.[0])
        .join('、');
    case 'budget':
      return (
        '绿化 ' + w.a + '，照明 ' + w.b + '，结余 ' + (80 - w.a - w.b) + ' 万元'
      );
    case 'field':
      return '样方 ' + w.marks.map((i) => i + 1).join('、');
    case 'match':
      return w.marks
        .map((i, k) => m.items[k]?.[0] + ' → ' + m.items[i]?.[1])
        .join('；');
    case 'target':
      return t
        ? t.x[0] +
            ' ' +
            shown(w.a, t.x[1]) +
            ' · 实测' +
            t.output +
            ' ' +
            shown(t.read(w.a, w.b), t.unit)
        : '';
    case 'verse':
      return w.marks.map((i) => paintings[i]).join('、');
    default:
      return t
        ? t.x[0] +
            ' ' +
            shown(w.a, t.x[1]) +
            ' · ' +
            t.y[0] +
            ' ' +
            shown(w.b, t.y[1])
        : '';
  }
}
