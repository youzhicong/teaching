import type { Rail } from './model';

import {
  assess,
  cm,
  evaluate,
  exercises,
  explain,
  masks,
  mystery,
  observe,
} from './model';

export function focalSummary(records: { rail?: Rail }[]) {
  const groups = new Map<
    number,
    { count: number; retry: number; sum: number }
  >();
  for (const { rail } of records) {
    if (rail?.task !== mystery || !rail.answer) {
      continue;
    }
    const group = groups.get(rail.f) ?? { sum: 0, count: 0, retry: 0 };
    const { estimate } = evaluate(rail);
    if (estimate === undefined) {
      group.retry++;
    } else {
      group.sum += estimate;
      group.count++;
    }
    groups.set(rail.f, group);
  }
  return Array.from(groups, ([f, { sum, count, retry }]) => {
    const label = count
      ? '有效测量 ' + count + ' 次 · 平均焦距 ' + cm(sum / count)
      : '暂无有效测量';
    return '标称 ' + cm(f) + ' · ' + label + ' · 待复核 ' + retry + ' 次';
  });
}

export const railColumns = [
  '任务 / 焦距',
  '物距 / 屏距',
  '光屏现象',
  '理论成像',
];
export function railData(r: Rail) {
  const t = observe(r);
  const image = t.v === null ? t.nature : t.nature + ' · ' + cm(Math.abs(t.v));
  return [
    exercises[r.task]?.[0] + ' · ' + cm(r.f),
    cm(t.u) + ' / ' + cm(t.s),
    masks[r.mask] + ' · ' + t.state,
    image,
  ];
}
export function railDetails(r: Rail) {
  const a = r.answer;
  return [
    '刻度（光源、透镜、光屏） ' +
      [r.source, r.lens, r.screen].map(cm).join('、'),
    '相对光轴高度（光源、光屏） ' + [r.rise, r.lift].map(cm).join('、'),
    a
      ? '学生填写（物距、像距、焦距） ' + [a.u, a.v, a.f].map(cm).join('、')
      : '',
    assess(r),
    explain(r),
  ]
    .filter(Boolean)
    .join(' · ');
}
