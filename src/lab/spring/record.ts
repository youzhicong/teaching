import type { Spring } from './model';

import { fixed } from '../flask/model';
import {
  advice,
  assessment,
  feedback,
  instrument,
  natural,
  point,
  read,
  tasks,
} from './model';

export const springColumns = [
  '器材与零点',
  '钩码与重力',
  '示数或伸长',
  '状态与核对',
];
export function pointColumns(s: Spring) {
  return s.task === 2
    ? ['质量 / g', '重力 / N', '总长 / cm', '伸长 / cm', 'k / (N/m)', '核对']
    : ['质量 / g', '重力 / N', '每格 / N', '填写 / N', '能否直接用', '核对'];
}
export function pointRows(s: Spring) {
  return s.points.map((p) => {
    const a = p.input;
    const cells =
      'reading' in a
        ? [a.division, a.reading, a.usable ? '能' : '不能']
        : [a.length, a.extension, a.k ?? '—'];
    return [
      String(p.grams),
      fixed(p.grams / 100, 1),
      ...cells.map(String),
      assessment(s, p),
    ];
  });
}
export function pointText(s: Spring) {
  if (!s.points.length) {
    return '';
  }
  return [pointColumns(s), ...pointRows(s)]
    .map((row) => row.join(' | '))
    .join('   /   ');
}
export function slope(s: Spring) {
  const first = s.points.at(0);
  const last = s.points.at(-1);
  if (
    !first ||
    !last ||
    first === last ||
    !('extension' in first.input) ||
    !('extension' in last.input)
  ) {
    return '';
  }
  const span = last.input.extension - first.input.extension;
  if (!span) {
    return '两点伸长量相同，斜率无定义';
  }
  return '首末两点斜率 ' + fixed((last.grams - first.grams) / span, 1) + ' N/m';
}
export function springData(s: Spring) {
  const t = read(s);
  let value = '不可读';
  if (!t.blocked) {
    value = t.hooke
      ? '伸长 ' + t.extension + ' cm'
      : '示数 ' + fixed(t.reading ?? 0, 1) + ' N';
  }
  const calibration = t.hooke
    ? '原长 ' + natural + ' cm'
    : '零偏 ' + fixed(s.bias / 10, 1) + ' N';
  return [
    instrument(s) + ' · ' + calibration,
    t.grams + ' g · ' + fixed(t.force, 1) + ' N',
    value,
    [
      t.status,
      assessment(s),
      s.points.length ? s.points.length + ' 个测点' : '',
    ]
      .filter(Boolean)
      .join(' · '),
  ];
}
export function springDetails(s: Spring) {
  const t = read(s);
  const a = point(s)?.input;
  let input = '';
  if (a) {
    if ('reading' in a) {
      input =
        '学生填写每格 ' +
        a.division +
        ' N，示数 ' +
        a.reading +
        ' N，判断' +
        (a.usable ? '可用' : '需调零');
    } else {
      input = '学生填写总长 ' + a.length + ' cm，伸长 ' + a.extension + ' cm';
      if (a.k !== undefined) {
        input += '，劲度系数 ' + a.k + ' N/m';
      }
    }
  }
  return [
    tasks[s.task][0],
    s.weights.length ? s.weights.join(' + ') + ' g' : '空载',
    t.hooke ? '劲度系数 ' + s.k + ' N/m' : '分度值 ' + t.division + ' N',
    t.hooke && t.length !== undefined ? '总长 ' + t.length + ' cm' : '',
    input,
    feedback(s),
    slope(s),
    advice(s),
  ]
    .filter(Boolean)
    .join(' · ');
}
export function springSummary(rows: { spring?: Spring }[]) {
  const all = rows.flatMap((r) => (r.spring ? [r.spring] : []));
  if (!all.length) {
    return '';
  }
  const usable = all.filter((s) => read(s).usable);
  const offset = all.filter((s) => s.bias);
  const over = all.filter((s) => read(s).overload);
  const submitted = all.filter((s) => point(s));
  const correct = submitted.filter((s) => assessment(s) === '作答正确');
  return [
    '弹簧 · 条件可用 ' + usable.length + ' / ' + all.length + ' 次',
    offset.length ? '零点偏移 ' + offset.length + ' 次' : '',
    over.length ? '超范围 ' + over.length + ' 次' : '',
    submitted.length
      ? '当前作答正确 ' + correct.length + ' / ' + submitted.length + ' 份'
      : '',
  ]
    .filter(Boolean)
    .join(' · ');
}
