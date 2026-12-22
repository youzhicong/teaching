import type { Weighing } from './model';

import {
  cylinderColumns,
  cylinderData,
  cylinderDetails,
  cylinderSummary,
} from '../cylinder/record';
import {
  advice,
  analysis,
  direction,
  grams,
  positions,
  read,
  response,
  specimen,
  tasks,
  weightName,
} from './model';

export const scaleColumns = [
  '任务 / 样品位置',
  '左盘 / 右盘砝码',
  '游码 / 指针',
  '测量结果与核对',
];
export function measurementColumns(rows: { scale?: Weighing }[]) {
  const states = rows.flatMap((r) => (r.scale ? [r.scale] : []));
  if (!states.some((s) => s.cylinder)) {
    return scaleColumns;
  }
  if (states.every((s) => s.cylinder)) {
    return cylinderColumns;
  }
  return ['器材与条件', '砝码 / 初读', '游码 / 终读', '测量结果与核对'];
}
export function scaleData(s: Weighing) {
  if (s.cylinder) {
    return cylinderData(s.cylinder);
  }
  const t = read(s);
  let result = '尚未称得质量';
  if (t.reading !== undefined) {
    result = grams(t.reading);
    if (
      t.density !== undefined &&
      (s.task !== 3 || s.answer?.density !== undefined)
    ) {
      const value = t.density + (s.task === 3 ? ' g/cm³' : ' g/mL');
      result = s.trim ? '零点异常' : grams(t.net) + ' · ' + value;
    }
    if (!t.standard) {
      result += ' · 需要复测';
    }
  }
  const label =
    tasks[s.task]?.[0] + ' · ' + specimen(s) + '在' + positions[s.sample];
  const filled = s.answer ? '填 ' + s.answer.mass + ' g' : '';
  const estimate = s.answer?.rider;
  const submitted = s.answer?.density;
  return [
    s.poured ? label + ' · ' + s.poured + ' mL' : label,
    grams(t.left) + ' / ' + grams(t.right),
    [
      grams(s.rider),
      direction(s),
      estimate !== undefined && estimate !== s.rider / 5
        ? '填 ' + estimate + ' g'
        : '',
    ]
      .filter(Boolean)
      .join(' · '),
    [
      result,
      filled,
      submitted === undefined
        ? ''
        : '填 ' + submitted + (s.task === 3 ? ' g/cm³' : ' g/mL'),
      response(s).split(/[。，]/u)[0],
    ]
      .filter(Boolean)
      .join(' · '),
  ];
}
export function scaleDetails(s: Weighing) {
  if (s.cylinder) {
    return cylinderDetails(s.cylinder);
  }
  const answer = s.answer;
  const actual = answer ? '学生填写 ' + answer.mass + ' g' : '';
  const density =
    answer?.density === undefined
      ? ''
      : '密度 ' + answer.density + (s.task === 3 ? ' g/cm³' : ' g/mL');
  const items = s.pans
    .map((p, i) => (p ? weightName(i) + ' 在' + positions[p] : ''))
    .filter(Boolean);
  return [
    ...items,
    s.before === undefined
      ? ''
      : '倒出前 ' + grams(s.before) + '，倒出 ' + s.poured + ' mL',
    s.task === 3 && answer?.density !== undefined
      ? '例题读数 30 mL → 40 mL'
      : '',
    '螺母等效偏置 ' + grams(s.trim),
    analysis(s),
    answer?.rider === undefined ? '' : '学生读游码 ' + answer.rider + ' g',
    actual,
    density,
    response(s),
    advice(s),
  ]
    .filter(Boolean)
    .join(' · ');
}
export function scaleSummary(rows: { scale?: Weighing }[]) {
  const samples = rows.flatMap(({ scale }) =>
    scale && !scale.cylinder ? [scale] : [],
  );
  const water = cylinderSummary(
    rows.flatMap(({ scale }) => (scale?.cylinder ? [scale.cylinder] : [])),
  );
  if (!samples.length) {
    return water;
  }
  const centered = samples.filter((s) => read(s).level && s.sample);
  const standard = centered.filter((s) => read(s).complete);
  return (
    '天平 · 样品上盘且指针居中 ' +
    centered.length +
    ' / ' +
    samples.length +
    ' 次 · 规范完成 ' +
    standard.length +
    ' 次 · ' +
    (water || '比较零点、摆放和游码读法')
  );
}
