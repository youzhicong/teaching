import type { Tape } from './model';

import { fixed } from '../flask/model';
import {
  analysis,
  cm,
  gapAt,
  marks,
  mass,
  measure,
  net,
  readings,
  seconds,
  speed,
  stop,
  tasks,
  verdict,
} from './model';
export const tapeColumns = ['小车与阻力', '取点与测量', '学生作答', '核对'];
export const pointColumns = [
  '标记',
  '时刻 / s',
  '位置 / cm',
  '速度 / (m/s)',
  '纸带',
];
export function pointRows(s: Tape) {
  return Array.from({ length: s.tick + 1 }, (_, i) => {
    const tags: string[] = marks(s).filter((m) => s[m] === i);
    if (!s.task && i === stop(s)) {
      tags.push('停表');
    }
    return [
      tags.join(' · ') || '—',
      fixed(seconds(i)),
      fixed(cm(s, i), 3),
      fixed(speed(s, i), 3),
      gapAt(s) === i ? '漏印' : '有点',
    ];
  });
}
export function conditions(s: Tape) {
  return (
    '拉力 ' + s.pull + ' N · 阻力 ' + s.drag + ' N · 总质量 ' + mass(s) + ' kg'
  );
}
function input(s: Tape) {
  if (!s.answer) {
    return '未作答';
  }
  const { first, second, result } = s.answer;
  if (!s.task) {
    return first + ' cm · ' + second + ' m/s · ' + readings[result];
  }
  if (s.task === 3) {
    return first + ' N · ' + second + ' kg · ' + result + ' m/s²';
  }
  return (
    first +
    ' / ' +
    second +
    ' 拍 · ' +
    result +
    (s.task === 1 ? ' m/s' : ' m/s²')
  );
}
export function tapeData(s: Tape) {
  const { ab, bc, elapsed } = measure(s);
  let record = 'AB ' + fixed(ab.length) + ' cm';
  if (s.task) {
    record += ' · BC ' + fixed(bc.length) + ' cm';
  } else {
    record +=
      ' · 用时 ' +
      fixed(ab.time) +
      (s.manual ? ' s · 手动表显 ' : ' s · 表显 ') +
      fixed(elapsed) +
      ' s';
  }
  return [
    tasks[s.task]?.[0] + ' · ' + conditions(s) + (s.gap ? ' · 漏印' : ''),
    record,
    input(s),
    verdict(s) || '只观察',
  ];
}
export function tapeDetails(s: Tape) {
  return (
    '50 Hz · ' +
    marks(s)
      .map((m) => m + ' 在 ' + fixed(seconds(s[m])) + ' s')
      .join(' · ') +
    '。' +
    analysis(s)
  );
}
export function tapeText(s: Tape) {
  return [
    tapeDetails(s),
    ...[pointColumns, ...pointRows(s)].map((r) => r.join(' | ')),
  ].join(' / ');
}
export function tapeSummary(rows: { tape?: Tape }[]) {
  const all = rows.flatMap((row) => (row.tape ? [row.tape] : []));
  if (!all.length) {
    return '';
  }
  const answers = all.filter((s) => s.answer);
  const problem = all.filter((s) => s.gap || s.delay).length;
  return [
    '纸带 · ' + all.length + ' 次实验',
    answers.length
      ? '核对正确 ' +
        answers.filter((s) => verdict(s) === '核对正确').length +
        ' / ' +
        answers.length +
        ' 份'
      : '',
    problem ? '漏印或停表偏差 ' + problem + ' 次' : '',
  ]
    .filter(Boolean)
    .join(' · ');
}

export function contrast(a: Tape, b: Tape, tick: number) {
  const distance = Math.abs(cm(a, tick) - cm(b, tick));
  const stamp = '车头相距 ' + fixed(distance) + ' cm · ';
  const force = net(a) !== net(b);
  const load = mass(a) !== mass(b);
  if (force && load) {
    return stamp + '合力和总质量都变了。只改一项再试。';
  }
  if (force) {
    return stamp + '总质量相同，哪辆车的速度变化更快？';
  }
  if (load) {
    return stamp + '合力相同，增加质量后速度怎样变化？';
  }
  if (a.pull !== b.pull) {
    return stamp + '拉力不同，为什么两车仍能并排？';
  }
  if (a.gap !== b.gap) {
    return stamp + '一条纸带漏印了，小车的运动也变了吗？';
  }
  if (a.delay !== b.delay) {
    return stamp + '观察车头过 B 的时刻和停表时刻。';
  }
  return stamp + '两车运动相同，比较两组的取点和读数。';
}
export function tickView(s: Tape, tick: number) {
  if (!Number.isInteger(tick) || tick < 0 || tick > s.tick) {
    return;
  }
  return {
    state: { ...s, tick, answer: undefined },
    columns: ['合外力', '总质量', '车头位置', '瞬时速度'],
    data: [
      net(s) + ' N',
      mass(s) + ' kg',
      fixed(cm(s, tick)) + ' cm',
      fixed(speed(s, tick), 3) + ' m/s',
    ],
  };
}
