import type { Impact } from './model';

import { fixed } from '../flask/model';
import {
  analysis,
  comparisons,
  frame,
  impact,
  pads,
  peak,
  release,
  seconds,
  signed,
  stage,
  tasks,
  touch,
  verdict,
} from './model';

export const impactColumns = ['小车与装置', '观测记录', '学生作答', '碰撞核对'];
export const pointColumns = [
  '时间 / s',
  '速度甲、乙 / (m/s)',
  '测力甲、乙 / N',
  '真实乙力 / N',
  '总动量 / (kg·m/s)',
  '动能 / J',
];
export function pointRows(s: Impact) {
  return Array.from({ length: s.reached + 1 }, (_, i) => {
    const m = frame(s, i);
    return [
      fixed(m.t),
      signed(m.va) + ' / ' + signed(m.vb),
      signed(m.fa) + ' / ' + signed(m.reading),
      signed(m.fb),
      fixed(m.p),
      fixed(m.energy),
    ];
  });
}
export function level(s: Impact) {
  if (!s.tilt) {
    return '水平';
  }
  return s.tilt > 0 ? '右低' : '左低';
}
export function probe(s: Impact) {
  const parts = [s.flip ? '乙反装' : '乙正装'];
  if (s.zero > 0) {
    parts.push('零漂');
  }
  if (s.zero < 0) {
    parts.push('带载调零');
  }
  return parts.join(' · ');
}
export function equipment(s: Impact) {
  return (
    '甲 ' +
    s.a +
    ' kg、' +
    signed(s.u, 1) +
    ' m/s · 乙 ' +
    s.b +
    ' kg、' +
    signed(s.v, 1) +
    ' m/s · ' +
    pads[s.pad] +
    ' · ' +
    level(s) +
    ' · ' +
    probe(s)
  );
}
function input(s: Impact) {
  const a = s.answer;
  if (!a) {
    return '未作答';
  }
  if (a.miss) {
    return '没有相撞';
  }
  const { first, second, third } = a;
  switch (s.task) {
    case 0:
      return first + ' / ' + second + ' N · ' + comparisons[third];
    case 1:
      return first + ' / ' + second + ' m/s² · 比 ' + third;
    case 2:
      return first + ' → ' + second + ' kg·m/s · Δp ' + third;
    default:
      return first + ' / ' + second + ' m/s · e ' + third;
  }
}
export function impactData(s: Impact) {
  const top = frame(s, peak);
  const shot = frame(s);
  let observation = '没有相撞';
  if (impact(s)) {
    observation =
      '力峰读数 · 甲 ' + signed(top.fa) + ' / 乙 ' + signed(top.reading) + ' N';
    if (s.task === 2) {
      observation = '末动量 ' + fixed(frame(s, s.reached).p) + ' kg·m/s';
    }
    if (s.task === 3) {
      const m = frame(s, release);
      observation = '碰后 ' + signed(m.va) + ' / ' + signed(m.vb) + ' m/s';
    }
  }
  return [
    tasks[s.task]?.[0] + ' · ' + equipment(s),
    observation + ' · 定格 ' + fixed(shot.t) + ' s',
    input(s),
    verdict(s) || '只观察',
  ];
}
export function impactDetails(s: Impact) {
  const offset = frame(s, 0).reading;
  return (
    '测力按保存时的标定重算。沿轨向右为正。乙空载示数 ' +
    signed(offset) +
    ' N，沿轨外力产生的加速度 ' +
    signed(s.tilt, 1) +
    ' m/s²。' +
    analysis(s)
  );
}
export function impactText(s: Impact) {
  return [
    impactDetails(s),
    ...[pointColumns, ...pointRows(s)].map((row) => row.join(' | ')),
  ].join(' / ');
}
export function impactSummary(rows: { impact?: Impact }[]) {
  const all = rows.flatMap((row) => (row.impact ? [row.impact] : []));
  if (!all.length) {
    return '';
  }
  const graded = all.filter((s) => s.answer);
  const issues = all.filter((s) => s.zero || s.flip || s.tilt || !impact(s));
  const parts = ['碰撞实操 ' + all.length + ' 次'];
  if (graded.length) {
    parts.push(
      '核对正确 ' +
        graded.filter((s) => verdict(s).startsWith('核对正确')).length +
        ' / ' +
        graded.length +
        ' 份',
    );
  }
  if (issues.length) {
    parts.push('异常装置或未碰撞 ' + issues.length + ' 次');
  }
  return parts.join(' · ');
}
export function impactView(s: Impact, n: number) {
  if (!Number.isInteger(n) || n < 0 || n > s.reached) {
    return;
  }
  const state = { ...s, answer: undefined, tick: n, reached: n };
  const m = frame(state);
  const readings = s.task < 2;
  return {
    state,
    columns: [
      '时刻',
      readings ? '甲表 / N' : '甲速 / (m/s)',
      readings ? '乙表 / N' : '乙速 / (m/s)',
      readings ? '乙接触力 / N' : '总动量 / (kg·m/s)',
    ],
    data: [
      fixed(m.t) + ' s · ' + stage(state),
      signed(readings ? m.fa : m.va),
      signed(readings ? m.reading : m.vb),
      signed(readings ? m.fb : m.p),
    ],
  };
}
export function impactContrast(a: Impact, b: Impact, n: number) {
  if (n < 0 || n > Math.min(a.reached, b.reached)) {
    return '';
  }
  const time = fixed(seconds(n)) + ' s · ';
  const mass = a.a !== b.a || a.b !== b.b;
  const speed = a.u !== b.u || a.v !== b.v;
  const device = a.zero !== b.zero || a.flip !== b.flip;
  const tilt = a.tilt !== b.tilt;
  const pad = a.pad !== b.pad;
  if ([mass, speed, device, tilt, pad].filter(Boolean).length > 1) {
    return time + '同时改变了多类条件，怎样只改一项再试？';
  }
  if (device) {
    return (
      time +
      (n > touch && n < release
        ? '乙表示数不同，乙车的真实受力有差别吗？'
        : '比较乙表的空载读数和安装方向。')
    );
  }
  if (tilt) {
    return time + '比较总动量，轨道是否调平会有什么影响？';
  }
  if (pad) {
    return time + '缓冲垫不同，哪组分离得更快？两组总动量呢？';
  }
  if (mass) {
    return time + '质量改变后，比较每一组内两车的接触力与速度变化。';
  }
  if (speed) {
    return time + '比较相对速度，甲车一定能追上乙车吗？';
  }
  return time + '装置相同，比较两组判断时采用的正方向和取值时刻。';
}
