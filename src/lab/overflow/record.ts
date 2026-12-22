import type { Overflow } from './model';

import {
  byPressure,
  collectionIssues,
  grade,
  newtons,
  notes,
  number,
  read,
  tasks,
} from './model';
function collectionStatus(tank: Overflow) {
  if (byPressure(tank)) {
    return '';
  }
  if (!read(tank).displaced && !tank.caught && !tank.lost) {
    return '未完成';
  }
  if (collectionIssues(tank).length) {
    return '需重测';
  }
  return tank.cup ? '可对照' : '未完成';
}
export function tankSummary(records: { tank?: Overflow }[]) {
  const counts = { 可对照: 0, 需重测: 0, 未完成: 0 };
  for (const { tank } of records) {
    const status = tank && collectionStatus(tank);
    if (status) {
      counts[status]++;
    }
  }
  if (!Object.values(counts).some(Boolean)) {
    return '';
  }
  const results = Object.entries(counts).map(
    ([label, count]) => label + ' ' + count + ' 次',
  );
  return '用液重验证浮力 · ' + results.join(' · ') + '（未去皮时扣除空杯）';
}
export const tankColumns = [
  '液体 / 状态',
  '排液 / 收集',
  '浮力 / 液重',
  '上 / 下表面压强',
];
export function tankData(o: Overflow) {
  const t = read(o);
  return [
    [t.name, t.stage, collectionStatus(o)].filter(Boolean).join(' · '),
    number(t.displaced) + ' / ' + number(o.caught) + ' mL',
    newtons(t.force) + ' / ' + newtons(t.liquid),
    number(t.upper) + ' / ' + number(t.lower) + ' Pa',
  ];
}
export function tankDetails(o: Overflow) {
  const t = read(o);
  const a = o.answer;
  return [
    tasks[o.task]?.[0],
    '柱底相对溢水口 ' + o.depth + ' cm',
    '拉力 ' + newtons(t.tension),
    '初始缺液 ' + o.shortfall + ' mL',
    '漏接 ' + o.lost + ' mL',
    o.tare ? '空杯已去皮' : '未去皮',
    o.cup ? '天平 ' + number(t.scale) + ' g' : '小杯不在出水口',
    a
      ? '学生填写浮力 ' +
        a.force +
        ' N、' +
        (byPressure(o)
          ? '压强差 ' + a.comparison + ' Pa'
          : '液重 ' + a.comparison + ' N')
      : '',
    grade(o),
    notes(o),
  ]
    .filter(Boolean)
    .join(' · ');
}
