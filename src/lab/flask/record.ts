import type { Flask } from './model';

import {
  advice,
  bias,
  fixed,
  positions,
  read,
  response,
  sight,
  tasks,
} from './model';

export const flaskColumns = [
  '任务 / 定容视线',
  '实际体积',
  '瓶内溶质',
  '平均浓度 / 结果',
];
export const basicColumns = [
  '任务 / 定容视线',
  '实际体积',
  '平视液面',
  '相差滴数',
];

export function flaskData(f: Flask) {
  const t = read(f);
  const first = [
    tasks[f.task]?.[0] + ' · ' + sight(f.aligned ?? f.eye),
    fixed(t.volume) + ' mL',
  ];
  if (f.basic) {
    return [...first, positions[t.side] ?? '', Math.abs(t.drops) + ' 滴'];
  }
  const result = t.ok ? '配制完成' : bias(f);
  return [
    ...first,
    fixed(t.amount, 4) + ' mmol',
    f.volume ? fixed(t.concentration, 5) + ' mol/L · ' + result : result,
  ];
}
export function flaskDetails(f: Flask) {
  const t = read(f);
  const a = f.answer;
  let answer = '';
  if (a) {
    answer =
      '学生填写' +
      ('side' in a
        ? positions[a.side] + '、' + a.drops + ' 滴'
        : a.amount + ' mmol、' + a.concentration + ' mol/L');
  }
  return [
    '当前' + sight(f.eye),
    f.aligned !== undefined ? sight(f.aligned) + '定容' : '',
    f.mixed ? '已混匀' : '未混匀',
    f.basic ? '' : '原杯剩余 ' + fixed(t.residue) + ' mmol',
    '吸出 ' + fixed(f.removed) + ' mL',
    f.basic ? '' : '带走 ' + fixed(f.loss, 4) + ' mmol',
    answer,
    response(f),
    advice(f),
  ]
    .filter(Boolean)
    .join(' · ');
}
export function flaskSummary(rows: { flask?: Flask }[]) {
  const samples = rows.flatMap(({ flask }) => (flask ? [flask] : []));
  if (!samples.length) {
    return '';
  }
  const matched = samples.filter((f) => !read(f).drops);
  const label = '平视对线 ' + matched.length + ' / ' + samples.length + ' 次';
  if (samples[0]?.basic) {
    return label + ' · 看似对线时，换到平视复核';
  }
  return (
    label +
    ' · 配制完成 ' +
    matched.filter((f) => read(f).ok).length +
    ' 次 · 对线后仍有溶质损失 ' +
    matched.filter((f) => f.loss || f.cup === 'film').length +
    ' 次'
  );
}
