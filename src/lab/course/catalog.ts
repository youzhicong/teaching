import type { Topic } from './topic';

import { advancedPhysics } from './advancedPhysics';
import { biology } from './biology';
import { chemistry } from './chemistry';
import { chinese } from './chinese';
import { civics } from './civics';
import { fieldTopics } from './fieldTopics';
import { geometryTopics } from './geometryTopics';
import { history } from './history';
import { math } from './math';
import { observationTopics } from './observationTopics';
import { organTopics } from './organTopics';
import { physics } from './physics';
import { projectionTopics } from './projectionTopics';
import { reactionTopics } from './reactionTopics';
import { sensorTopics } from './sensorTopics';
import { structureTopics } from './structureTopics';
import { choices, quiz, shown } from './topic';

export const topics: Record<string, Topic> = Object.fromEntries(
  [
    ...physics,
    ...advancedPhysics,
    ...math,
    ...chemistry,
    ...biology,
    ...chinese,
    ...history,
    ...civics,
    ...organTopics,
    ...reactionTopics,
    ...projectionTopics,
    ...fieldTopics,
    ...observationTopics,
    ...structureTopics,
    ...sensorTopics,
    ...geometryTopics,
  ].map((row) => [row.scene, row]),
);
const original: Record<string, string> = {
  slice: '空间与解析几何',
  cone: '空间与解析几何',
  square: '图形与几何',
  lever: '力与运动',
  pendulum: '振动与光学',
  water: '仪器与物质变化',
  methane: '结构与有机物',
  cell: '显微观察与生物结构',
  dna: '遗传与生态',
  peach: '文言游踪',
  cliff: '诗歌与散文',
  bridge: '古代文明与交流',
  print: '科技与经济',
  green: '道德与法治',
  council: '政治与思维',
};
export function themeOf(scene: string) {
  return topics[scene]?.theme ?? original[scene] ?? '综合探究';
}
export function toActivity(t: Topic) {
  const [control, unit, min, max, initial, step = 1] = t.x;
  return {
    control,
    min,
    max,
    initial,
    step,
    value: (a: number) => t.evidence?.names[a] ?? shown(a, unit),
    result: (a: number) =>
      t.evidence?.clues[a] ?? t.output + ' ' + shown(t.read(a, t.y[4]), t.unit),
    explain: () => t.principle,
    ...quiz(t),
  };
}
export function toPlan(t: Topic) {
  const [x, y] = [t.x[0], t.y[0]];
  const columns: [string, string, string, string] = t.evidence
    ? ['观察点', '判断', '材料对应', '核对']
    : [x, y, t.output, '变化量 · 相对起点'];
  const prompts = [t.question];
  if (t.evidence) {
    prompts.push(
      '请从「' + t.evidence.names[1] + '」找出支持你判断的证据。',
      '对照「' +
        t.evidence.names[0] +
        '」和「' +
        t.evidence.names[2] +
        '」，关键区别在哪里？',
    );
  } else {
    prompts.push(
      '保持' + y + '不变，调节' + x + '，观察' + t.output + '怎样变化。',
      '把' +
        x +
        '固定在 ' +
        shown(t.x[4], t.x[1]) +
        '，只改' +
        y +
        '，结果如何？',
    );
  }
  return {
    label: t.theme,
    columns,
    prompts,
    hint: t.evidence
      ? '切换观察点 · 从材料中选出匹配的判断'
      : '在图中拖动竖线取值 · 两个变量都能直接输入',
    task: t.evidence
      ? '读材料，挑选匹配项，再说出判断依据。'
      : '先固定一个条件，比较两次' + t.output + '读数。',
  };
}
export function readTopic(
  t: Topic,
  a: number,
  b: number,
  answer: number,
): [string, string, string, string] {
  if (t.evidence) {
    const selected = choices(t)[answer];
    const result = t.evidence.results[a] ?? '';
    let feedback = '待选择';
    if (selected) {
      feedback = selected === result ? '匹配' : '再看依据';
    }
    return [t.evidence.names[a] ?? '', selected ?? '待选择', result, feedback];
  }
  const value = t.read(a, b);
  return [
    shown(a, t.x[1]),
    shown(b, t.y[1]),
    shown(value, t.unit),
    shown(value - t.read(t.x[2], b), t.unit),
  ];
}

export function modeOf(scene: string) {
  const t = topics[scene];
  if (!t) {
    return '专项操作';
  }
  return t.evidence ? '材料研判' : '变量探究';
}
export function matches(scene: string, theme: string, mode: string) {
  return (
    (!theme || theme === themeOf(scene)) && (!mode || mode === modeOf(scene))
  );
}
