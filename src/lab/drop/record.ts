import type { Drop } from './model';

import { fixed } from '../flask/model';
import {
  analysis,
  clock,
  energy,
  gateDistance,
  height,
  modes,
  options,
  position,
  stamp,
  tasks,
  verdict,
} from './model';
export const dropColumns = ['条件与时刻', '测量证据', '学生作答', '落体核对'];
export function pointColumns(s: Drop) {
  if (s.task === 1) {
    return [
      '时刻',
      '光电门距离 / m',
      '小球下降 / m',
      '竖直速度 / (m/s)',
      '表显用时',
      '落体分析',
    ];
  }
  return [
    '时刻',
    '甲下降 / m',
    '乙下降 / m',
    '乙竖直速度 / (m/s)',
    '观察记录',
    '落体分析',
  ];
}
export function setting(s: Drop) {
  switch (s.task) {
    case 0:
      return 'g = ' + s.g + ' m/s² · 乙向下 ' + s.push + ' m/s';
    case 1:
      return (
        '光电门 ' + fixed(gateDistance(s.gate), 3) + ' m · ' + modes[s.mode]
      );
    case 2:
      return (
        '水平 ' +
        s.speed +
        ' m/s · 推迟 ' +
        stamp(s, s.lag) +
        ' · 预测 ' +
        fixed(s.aim / 10, 1) +
        ' m'
      );
    default:
      return (
        '高 ' + height(s) + ' m · ' + s.mass + ' kg · 制动 ' + s.brake + '%'
      );
  }
}
export function reading(s: Drop, n = s.tick) {
  if (s.task === 1) {
    const t = clock(s, n);
    let status = '待启动';
    if (t.running) {
      status = '计时中';
    }
    if (t.stopped) {
      status = '已停表';
    }
    if (n === s.gate) {
      status += ' · 到门';
    }
    return fixed(t.time) + ' s · ' + status;
  }
  const b = position(s, true, n);
  if (s.task === 2) {
    if (b.waiting) {
      return '乙待发射';
    }
    return '乙水平 ' + fixed(b.x) + ' m · 飞行 ' + fixed(b.t) + ' s';
  }
  if (s.task >= 3) {
    return '乙剩余高 ' + fixed(height(s) - b.y, 3) + ' m';
  }
  return '甲速度 ' + fixed(position(s, false, n).vy) + ' m/s';
}
function details(s: Drop, n: number) {
  const b = position(s, true, n);
  if (s.task === 1) {
    const t = clock(s, n);
    if (!t.crossed || t.measured === undefined) {
      return '—';
    }
    return 'g ≈ ' + fixed(t.measured) + ' m/s²';
  }
  if (s.task >= 3) {
    const e = energy(s, n);
    return (
      '动能 ' +
      fixed(e.kinetic) +
      ' J · 势能 ' +
      fixed(e.potential) +
      ' J · 耗散 ' +
      fixed(e.lost) +
      ' J'
    );
  }
  const labels = [];
  if (position(s, false, n).landed) {
    labels.push('甲已落地');
  }
  if (b.landed) {
    labels.push('乙已落地');
  }
  if (!labels.length) {
    return '—';
  }
  return labels.join(' · ');
}
function pair(s: Drop, n: number) {
  if (s.task === 1) {
    return [fixed(gateDistance(s.gate), 3), fixed(position(s, true, n).y, 3)];
  }
  return [false, true].map((b) => fixed(position(s, b, n).y, 3));
}
export function pointRows(s: Drop) {
  return Array.from({ length: s.seen + 1 }, (_, n) => [
    stamp(s, n),
    ...pair(s, n),
    fixed(position(s, true, n).vy, 3),
    reading(s, n),
    details(s, n),
  ]);
}
function input(s: Drop) {
  if (!s.answer) {
    return '未作答';
  }
  const { first, second, third } = s.answer;
  const units = [
    ['m', 'm'],
    ['s', 'm/s²'],
    ['m', 's'],
  ][s.task] ?? ['J', 'J'];
  return (
    first +
    ' ' +
    units[0] +
    ' / ' +
    second +
    ' ' +
    units[1] +
    ' · ' +
    options[s.task]?.[third]
  );
}
export function dropData(s: Drop) {
  return [
    tasks[s.task]?.[0] + ' · ' + setting(s) + ' · ' + stamp(s),
    (s.task === 1 ? '门距 / 下降 ' : '甲 / 乙下降 ') +
      pair(s, s.tick).join(' / ') +
      ' m · ' +
      reading(s),
    input(s),
    verdict(s) || '只观察',
  ];
}
export function dropDetails(s: Drop) {
  return analysis(s) + ' 触地后保留碰撞前一瞬的速度和能量，地面为零势能面。';
}
export function dropText(s: Drop) {
  return [
    dropDetails(s),
    ...[pointColumns(s), ...pointRows(s)].map((row) => row.join(' | ')),
  ].join(' / ');
}
export function dropSummary(rows: { drop?: Drop }[]) {
  const all = rows.flatMap((t) => (t.drop ? [t.drop] : []));
  if (!all.length) {
    return '';
  }
  const answers = all.filter((s) => s.answer);
  const parts = ['落体实操 ' + all.length + ' 次'];
  if (answers.length) {
    parts.push(
      '核对正确 ' +
        answers.filter((s) => verdict(s) === '核对正确').length +
        ' / ' +
        answers.length +
        ' 份',
    );
  }
  const timing = all.filter(
    (s) => s.task === 1 && Math.abs(clock(s).time - s.gate / 20) > 1e-8,
  ).length;
  if (timing) {
    parts.push('计时偏差 ' + timing + ' 次');
  }
  return parts.join(' · ');
}
export function dropView(s: Drop, n: number) {
  if (!Number.isInteger(n) || n < 0 || n > s.seen) {
    return;
  }
  const stop = s.stop && s.stop <= n ? s.stop : undefined;
  const state = { ...s, tick: n, seen: n, stop, answer: undefined };
  if (s.task === 1) {
    return {
      state,
      columns: ['装置与计时', '小球下降 / m', '表显用时', '测量结果'],
      data: [
        setting(s),
        fixed(position(s, true, n).y, 3),
        reading(state),
        details(state, n),
      ],
    };
  }
  return {
    state,
    columns: ['释放条件', '甲下降 / m', '乙下降 / m', '本帧观察'],
    data: [setting(s), ...pair(s, n), reading(state, n)],
  };
}
export function dropContrast(a: Drop, b: Drop, n: number) {
  if (n < 0 || n > Math.min(a.seen, b.seen) || a.task !== b.task) {
    return '';
  }
  const start = stamp(a, n) + ' · ';
  const changes = [
    a.g !== b.g,
    a.push !== b.push,
    a.gate !== b.gate,
    a.mode !== b.mode || clock(a, n).time !== clock(b, n).time,
    a.speed !== b.speed,
    a.lag !== b.lag,
    a.mass !== b.mass,
    a.brake !== b.brake,
  ];
  if (changes.filter(Boolean).length > 1) {
    return start + '有多项条件不同，能只变一个条件再试吗？';
  }
  if (a.task === 1 && a.gate !== b.gate) {
    return start + '两组光电门位置不同，改变距离会改变当地的 g 吗？';
  }
  return (
    start +
    [
      '比较两组的初速度与相等时间内的速度增量。',
      '球的位置相同，计时器的示数也相同吗？',
      '区分发射时刻和飞行时长，对照两组的预测环。',
      '势能减少后，多少转化为动能？',
      '对比动能和重力势能之和，怎样解释差异？',
    ][a.task]
  );
}
