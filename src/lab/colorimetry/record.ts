import type { Desk, Index } from './model';

import { fixed } from '../flask/model';
import { colorNames, litmus, phenol } from './colors';
import {
  assessment,
  bandOf,
  cups,
  hydrolysis,
  ions,
  label,
  properties,
  sampleAt,
  status,
  tasks,
  tested,
  usable,
} from './model';
export const colorColumns = [
  '任务与取样',
  '原样 / 纸面 pH',
  '石蕊 / 酚酞',
  '操作与作答',
];
export const sampleColumns = [
  '样品与参考 pH',
  '纸面与操作',
  '石蕊 / 酚酞',
  '学生填写',
  '核对',
];
function paper(s: Desk, i: Index) {
  const c = s.rows[i];
  if (!c.paper || c.paper.previous !== undefined) {
    return status(c);
  }
  const value = c.paper.ph;
  return colorNames[bandOf(value)] + ' · ' + fixed(value) + ' · ' + status(c);
}
function wells(s: Desk, i: Index) {
  const c = s.rows[i];
  const a = c.litmus;
  const b = c.phenol;
  return [
    a ? litmus(a.ph).name + (a.tainted ? '（带液）' : '') : '—',
    b ? phenol(b.ph).name + (b.tainted ? '（带液）' : '') : '—',
  ].join(' / ');
}
function submitted(s: Desk, i: Index) {
  const a = s.rows[i].answer;
  if (!a) {
    return '—';
  }
  return [
    '色阶 ' + a.band,
    properties[a.property],
    a.usable ? '可用' : '需复测',
    a.ion === undefined ? '' : ions[a.ion],
  ]
    .filter(Boolean)
    .join(' · ');
}
export function sampleRows(s: Desk) {
  return cups.flatMap((_, index) => {
    const i = index as Index;
    if (!tested(s.rows[i])) {
      return [];
    }
    const t = sampleAt(s, i);
    return [
      [
        label(i) +
          ' ' +
          t.name +
          ' ' +
          fixed(t.ph) +
          (s.task === 2 ? ' · ' + hydrolysis(i) : ''),
        paper(s, i),
        wells(s, i),
        submitted(s, i),
        assessment(s, i) || '—',
      ],
    ];
  });
}
export function colorData(s: Desk) {
  const i = s.selected;
  const t = sampleAt(s, i);
  return [
    tasks[s.task][0] + ' · ' + label(i) + ' ' + t.name,
    fixed(t.ph) + ' / ' + paper(s, i),
    wells(s, i),
    [assessment(s, i), submitted(s, i), sampleRows(s).length + ' 杯有记录']
      .filter(Boolean)
      .join(' · '),
  ];
}
export function colorDetails(s: Desk) {
  const notes = new Set<string>();
  for (const c of s.rows) {
    if (c.paper && c.wet) {
      notes.add('湿纸水膜稀释了样滴，请换干纸复测。');
    }
    if (c.paper?.tainted || c.litmus?.tainted || c.phenol?.tainted) {
      notes.add('取样时有残液带入，请换净滴管并重做本杯。');
    }
    if (c.paper?.previous !== undefined) {
      notes.add('同一试纸重复滴样，斑点重叠，不判色阶。');
    }
  }
  return [
    s.shared ? '当前共用滴管' : '当前分杯专用',
    ...notes,
    '色卡仅供估读，纸面小数为模型计算值。',
  ].join(' · ');
}
export function colorText(s: Desk) {
  return [sampleColumns, ...sampleRows(s)]
    .map((row) => row.join(' | '))
    .join('   /   ');
}
export function colorSummary(rows: { colorTest?: Desk }[]) {
  const tests = rows.flatMap((r) => (r.colorTest ? [r.colorTest] : []));
  if (!tests.length) {
    return '';
  }
  let papers = 0;
  let clean = 0;
  let answers = 0;
  let right = 0;
  let dirty = 0;
  for (const s of tests) {
    for (const [i, c] of s.rows.entries()) {
      if (c.paper) {
        papers++;
        if (usable(c)) {
          clean++;
        }
      }
      if (c.paper?.tainted || c.litmus?.tainted || c.phenol?.tainted) {
        dirty++;
      }
      if (c.answer) {
        answers++;
        if (assessment(s, i as Index) === '作答正确') {
          right++;
        }
      }
    }
  }
  return [
    '比色 · 试纸可用 ' + clean + ' / ' + papers + ' 张',
    dirty ? '滴管带液 ' + dirty + ' 杯' : '',
    answers ? '作答正确 ' + right + ' / ' + answers + ' 份' : '',
  ]
    .filter(Boolean)
    .join(' · ');
}
