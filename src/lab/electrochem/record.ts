import type { Cell, Setting } from './model';

import {
  analysis,
  anions,
  blocked,
  circuit,
  deposits,
  donors,
  electrons,
  evidence,
  label,
  reaction,
  signed,
  tasks,
  verdict,
} from './model';
export const cellColumns = ['装置与当前接法', '累计变化', '学生作答', '核对'];
export const intervalColumns = [
  '时段末',
  '该段条件',
  '观察',
  '有效累计',
  '片的净变化 / mg',
];
export function stamp(s: Cell, n = s.history.length) {
  return s.task < 2 ? '第 ' + n + ' 轮' : 30 * n + ' s';
}
export function setup(s: Cell, c: Setting = s.now) {
  if (s.task < 2) {
    return [
      label(s.pair),
      c.left ? '浸入' : '取出',
      c.mask ? '覆膜' : '裸片',
    ].join(' · ');
  }
  const parts = [c.closed ? '闭合' : '断开'];
  if (!c.left) {
    parts.push('左片悬空');
  }
  if (!c.right) {
    parts.push('右片悬空');
  }
  if (s.task === 2) {
    parts.push(c.bridge ? '有桥' : '无桥', c.reverse ? '表反接' : '表正接');
  } else {
    parts.push(c.reverse ? 'B 接正' : 'B 接负', c.amp + ' A');
  }
  return parts.join(' · ');
}
function input(s: Cell) {
  if (!s.answer) {
    return '未作答';
  }
  const { first, second, third } = s.answer;
  switch (s.task) {
    case 0:
      return deposits[first] + ' · ' + evidence[second];
    case 1:
      return first + ' mmol · ' + second + ' mg · ' + donors[third];
    case 2:
      return electrons[first] + ' · ' + anions[second] + ' · ' + third + ' A';
    default:
      return first + ' s · B ' + second + ' mg · ' + third + ' C';
  }
}
export function cellData(s: Cell) {
  let record = stamp(s) + ' · ';
  if (s.task < 2) {
    const r = reaction(s);
    record += deposits[r.used ? r.b : 0] + ' · ' + signed(r.net) + ' mg';
  } else {
    const q = circuit(s);
    record +=
      '通电 ' +
      q.elapsed +
      ' s · ' +
      (s.task === 2 ? '铜' : 'B') +
      ' ' +
      signed(q.right) +
      ' mg';
  }
  return [
    tasks[s.task]?.[0] + ' · ' + setup(s),
    record,
    input(s),
    verdict(s) || '只观察',
  ];
}
export function segment(s: Cell, n: number) {
  return {
    ...s,
    answer: undefined,
    history: s.history.slice(0, n),
    now: s.history[Math.max(0, n - 1)] ?? s.now,
  };
}
export function observation(s: Cell) {
  const stop = blocked(s.task, s.now);
  if (stop) {
    return stop;
  }
  if (s.task < 2) {
    const r = reaction(s);
    if (!r.used) {
      return '无净置换';
    }
    return r.contact > 5 ? '原盐金属离子耗尽' : '析出' + deposits[r.b];
  }
  const q = circuit(s);
  return s.task === 2
    ? '表显 ' + signed(q.current, 1) + ' A'
    : 'B ' + (q.current > 0 ? '析铜' : '溶解');
}
export function intervalRows(s: Cell) {
  return s.history.map((c, i) => {
    const frame = segment(s, i + 1);
    const row = [stamp(frame), setup(s, c), observation(frame)];
    if (s.task < 2) {
      const r = reaction(frame);
      return [...row, r.contact + ' 轮接触', signed(r.net)];
    }
    const q = circuit(frame);
    return [
      ...row,
      q.elapsed + ' s · ' + signed(q.net, 0) + ' C',
      signed(q.left) + ' / ' + signed(q.right),
    ];
  });
}
export function cellDetails(s: Cell) {
  const model = [
    '置换仅比较给定组合，观察轮次不代表真实反应时间。',
    '初始金属阳离子 10 mmol，假设析出物全部附着。',
    '锌在左，铜在右。理想闭路取 0.5 A，不计瞬态。',
    '铜片 A 在左、B 在右。按 100% 电流效率，F 取 96485 C/mol。',
  ];
  return model[s.task] + analysis(s);
}
export function cellText(s: Cell) {
  return [
    cellDetails(s),
    ...[intervalColumns, ...intervalRows(s)].map((row) => row.join(' | ')),
  ].join(' / ');
}
export function cellSummary(rows: { cell?: Cell }[]) {
  const all = rows.flatMap((row) => (row.cell ? [row.cell] : []));
  if (!all.length) {
    return '';
  }
  const answers = all.filter((s) => s.answer);
  const count = all.filter((s) =>
    s.history.some((c) => blocked(s.task, c)),
  ).length;
  const parts = ['金属实操 ' + all.length + ' 次'];
  if (answers.length) {
    parts.push(
      '核对正确 ' +
        answers.filter((s) => verdict(s) === '核对正确').length +
        ' / ' +
        answers.length +
        ' 份',
    );
  }
  if (count) {
    parts.push('含隔离或断路 ' + count + ' 次');
  }
  return parts.join(' · ');
}
// 沿两组已经完成的时段查找操作差异，不提前揭示后面的改变。
export function cellContrast(a: Cell, b: Cell, n: number) {
  if (
    a.task !== b.task ||
    n < 0 ||
    n > Math.min(a.history.length, b.history.length)
  ) {
    return '';
  }
  if (!n) {
    return '先找不同的初始条件，再预测第一段结束时会出现什么。';
  }
  for (let i = 0; i < n; i++) {
    const x = a.history[i];
    const y = b.history[i];
    if (!x || !y || setup(a, x) === setup(b, y)) {
      continue;
    }
    const when =
      a.task < 2 ? stamp(a, i + 1) : i * 30 + '～' + (i + 1) * 30 + ' s';
    const lead = '首次操作差异在' + when + ' · ';
    const changes: (keyof Setting)[] = [
      'left',
      'right',
      'bridge',
      'closed',
      'reverse',
      'mask',
      'amp',
    ];
    const diff = changes.filter((k) => x[k] !== y[k]);
    if (diff.length + Number(a.pair !== b.pair) > 1) {
      return lead + '多项条件同时改变，怎样只改一项再试？';
    }
    if (a.pair !== b.pair) {
      return lead + '两组金属片和盐的搭配不同，怎样用置换证据排序？';
    }
    switch (diff[0]) {
      case 'amp':
        return lead + '通电时间相同，为什么要逐段比较电流？';
      case 'bridge':
        return lead + '导线仍接通，谁在两杯溶液之间传递电荷？';
      case 'closed':
        return lead + '两组走表时间相同，通电时间也相同吗？';
      case 'mask':
        return lead + '为什么两组都浸入了，实际接触的轮次却可能不同？';
      case 'reverse':
        return (
          lead +
          (a.task === 2
            ? '调换表笔后，锌片会改为增重吗？'
            : '调换电源后，B 片上的铜发生了什么变化？')
        );
      default:
        return lead + '哪一片离开了溶液？之前的变化还能看到吗？';
    }
  }
  return '到这里，两组操作相同。对照预测，下一段会怎样？';
}
export function cellView(s: Cell, n: number) {
  if (!Number.isInteger(n) || n < 0 || n > s.history.length) {
    return;
  }
  const state = segment(s, n);
  const r = reaction(state);
  const q = circuit(state);
  const columns = [
    '条件',
    n ? '本段现象' : '起点',
    s.task < 2 ? '有效接触' : '通电累计',
    s.task < 2 ? '金属片净变化' : '右片净变化',
  ];
  const data = [
    setup(state),
    n ? observation(state) : '尚未开始',
    s.task < 2 ? r.contact + ' 轮' : q.elapsed + ' s',
    signed(s.task < 2 ? r.net : q.right) + ' mg',
  ];
  return { state, columns, data };
}
