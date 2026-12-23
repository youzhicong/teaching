import type { Acoustics } from './model';

import { fixed } from '../flask/model';
import {
  analysis,
  arrival,
  cycles,
  directions,
  estimate,
  heard,
  measured,
  mode,
  pulse,
  reading,
  ready,
  seconds,
  speed,
  stamp,
  tasks,
  verdict,
} from './model';

export const acousticsColumns = [
  '现场条件',
  '测量记录',
  '学生作答',
  '声波核对',
];
export function pointColumns(s: Acoustics) {
  if (!s.task) {
    return ['时刻', '脉冲', '游标', '距声源 / m', '累计声程 / m'];
  }
  if (s.task === 1) {
    return ['时刻', '振动次数', '相对振幅', '实频 / Hz', '按记录 / Hz'];
  }
  return ['时刻', '声源位置 / m', '听者', '实收 / Hz', '按记录 / Hz'];
}
export function pointRows(s: Acoustics) {
  return Array.from({ length: s.seen + 1 }, (_, n) => {
    const t = stamp(s, n);
    if (!s.task) {
      const p = pulse(s, n);
      return [
        t,
        p.phase,
        s.mark === n ? '取点' : '—',
        fixed(p.x),
        fixed(speed * seconds(Math.min(n, arrival(s)))),
      ];
    }
    const calc = fixed(estimate({ ...s, tick: n }));
    if (s.task === 1) {
      return [
        t,
        String(Math.round(cycles(s, n))),
        s.amplitude + '%',
        String(s.frequency),
        n >= 10 ? calc : '—',
      ];
    }
    return [
      t,
      fixed(s.velocity * seconds(n)),
      reading(s, n),
      n >= 20 ? fixed(heard(s)) : '—',
      n >= 20 ? calc : '—',
    ];
  });
}
function setting(s: Acoustics) {
  if (!s.task) {
    return '墙距 ' + s.distance + ' m';
  }
  const param =
    s.task === 1 ? '振幅 ' + s.amplitude + '%' : s.velocity + ' m/s';
  return s.frequency + ' Hz · ' + param;
}
function observation(s: Acoustics) {
  if (!s.task) {
    return s.mark ? '计时 ' + stamp(s, s.mark) : '未取点';
  }
  return s.task === 1 ? reading(s) + ' / ' + stamp(s) : '听者在右侧';
}
function input(s: Acoustics) {
  if (!s.answer) {
    return '未作答';
  }
  const { first, second, third } = s.answer;
  return (
    first +
    ([' s', ' 次', ' Hz'][s.task] ?? '') +
    ' / ' +
    second +
    (s.task ? ' Hz' : ' m') +
    ' · ' +
    directions[third]
  );
}
export function acousticsData(s: Acoustics) {
  return [
    tasks[s.task]?.[0] + ' · ' + setting(s),
    mode(s) + ' · ' + observation(s),
    input(s),
    verdict(s) || '只观察',
  ];
}
export function acousticsDetails(s: Acoustics) {
  return analysis(s) + ' 声速取 340 m/s。示波与波面作时间缩放，试听为合成声。';
}
export function acousticsText(s: Acoustics) {
  return [
    acousticsDetails(s),
    ...[pointColumns(s), ...pointRows(s)].map((r) => r.join(' | ')),
  ].join(' / ');
}
export function acousticsSummary(rows: { acoustics?: Acoustics }[]) {
  const all = rows.flatMap((r) => (r.acoustics ? [r.acoustics] : []));
  if (!all.length) {
    return '';
  }
  const answers = all.filter((s) => s.answer);
  const parts = ['声波实操 ' + all.length + ' 次'];
  if (answers.length) {
    parts.push(
      '核对正确 ' +
        answers.filter((s) => verdict(s) === '核对正确').length +
        ' / ' +
        answers.length +
        ' 份',
    );
  }
  const errors = all.filter((s) => {
    if (!s.task) {
      return Boolean(s.mode) || s.mark !== arrival(s);
    }
    return Math.abs(estimate(s) - measured(s)) > 1e-7;
  }).length;
  if (errors) {
    parts.push('记录有误 ' + errors + ' 次');
  }
  return parts.join(' · ');
}
export function acousticsView(s: Acoustics, n: number) {
  if (!Number.isInteger(n) || n < 0 || n > s.seen) {
    return;
  }
  const mark = s.mark && s.mark <= n ? s.mark : undefined;
  const state = { ...s, tick: n, seen: n, answer: undefined, mark };
  const unit = s.task ? ' Hz' : ' m';
  const result = ready(state) ? fixed(estimate(state)) + unit : '待测';
  return {
    state,
    columns: ['现场条件', '此刻', '记录方式', '按记录估算'],
    data: [setting(state), reading(state), mode(state), result],
  };
}
export function acousticsContrast(a: Acoustics, b: Acoustics, n: number) {
  if (
    !Number.isInteger(n) ||
    n < 0 ||
    n > Math.min(a.seen, b.seen) ||
    a.task !== b.task
  ) {
    return '';
  }
  const label = stamp(a, n) + ' · ';
  if (!a.task) {
    if (a.distance !== b.distance) {
      return label + '哪面墙的回声先到？相差多久？';
    }
    if (a.mode !== b.mode) {
      return label + '让大家数一数，收到回声前走了几个单程？';
    }
    return label + '哪组把计时游标放在了回声到达处？';
  }
  if (a.task === 1) {
    if (a.frequency !== b.frequency) {
      return label + '先听两组现场声，再比较同一时间的振动次数。';
    }
    if (a.amplitude !== b.amplitude) {
      return label + '现场声的强弱和音调，哪一项发生了改变？';
    }
    return label + '两组记录的是同一段时长吗？';
  }
  return label + '听者在右侧，哪组的速度方向与记录相符？';
}
