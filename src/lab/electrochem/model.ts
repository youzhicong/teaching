import { topics } from '../course/catalog';
import { fixed } from '../flask/model';

export const tasks = [
  ['金属置换', '没看到新金属，能直接判定金属片活动性较弱吗？'],
  ['电子转移', '金属片的净增重为什么不一定等于析出量？'],
  ['锌铜原电池', '拔掉盐桥和反接电流表，电子流向分别怎样变化？'],
  ['铜的电解', '中途断开或调换电源两极，B 片会怎样变化？'],
] as const;
export function firstTask(scene: string) {
  const i = ['metals', 'redox', 'battery', 'electrolysis'].indexOf(scene);
  return i < 0 ? undefined : i;
}
export const names = ['锌', '铁', '铜', '银'] as const;
export const metals = ['Zn', 'Fe', 'Cu', 'Ag'] as const;
export const salts = ['硫酸锌', '硫酸亚铁', '硫酸铜', '硝酸银'] as const;
export const ions = ['Zn²⁺', 'Fe²⁺', 'Cu²⁺', 'Ag⁺'] as const;
export const masses = [65.38, 55.85, 63.55, 107.87] as const;
export const pairs = [
  [1, 2],
  [2, 3],
  [2, 1],
  [0, 2],
  [3, 2],
  [2, 2],
  [0, 1],
  [1, 0],
] as const;
export const amps = [0.5, 1, 1.5, 2];
export const deposits = ['无新金属', '灰黑色铁', '红色铜', '银白色银'];
export const evidence = [
  '接触证据不足',
  '金属片较活泼',
  '金属片较弱',
  '同种金属',
];
export const donors = ['无电子转移', ...names];
export const electrons = ['无持续流动', '锌 → 铜', '铜 → 锌'];
export const anions = ['无定向净迁移', '向锌侧', '向铜侧'];

export interface Setting {
  left: boolean;
  right: boolean;
  bridge: boolean;
  closed: boolean;
  reverse: boolean;
  mask: boolean;
  amp: number;
}
export interface Answer {
  first: number;
  second: number;
  third: number;
}
export interface Cell {
  task: number;
  pair: number;
  now: Setting;
  history: Setting[];
  answer?: Answer;
}
export type Toggle = Exclude<keyof Setting, 'amp'>;
export type Action =
  | { kind: 'amp' | 'pair'; value: number }
  | { kind: 'back' | 'clear' | 'five' | 'step' | Toggle };
export function prepare(task: number): Cell {
  return {
    task,
    pair: task === 1 ? 3 : 0,
    now: {
      left: true,
      right: true,
      bridge: true,
      closed: true,
      reverse: false,
      mask: false,
      amp: task === 2 ? 0.5 : 1,
    },
    history: [],
  };
}
export function fresh(s: Cell): Cell {
  return { ...s, answer: undefined };
}
export function ready(s: Cell) {
  return s.history.length > 0;
}
export function end(s: Cell) {
  return s.history.length >= (s.task < 2 ? 10 : 20);
}
export function pairOf(s: Cell) {
  return pairs[s.pair] ?? pairs[0];
}
export function label(pair: number) {
  const [a, b] = pairs[pair] ?? pairs[0];
  return names[a] + '片 + ' + salts[b];
}
export function operate(s: Cell, a: Action): Cell {
  const next = fresh(s);
  const k = a.kind;
  switch (k) {
    case 'amp':
      if (s.task !== 3 || !amps.includes(a.value)) {
        return s;
      }
      return { ...next, now: { ...s.now, amp: a.value } };
    case 'back': {
      const prior = s.history.at(-1);
      return prior
        ? { ...next, now: prior, history: s.history.slice(0, -1) }
        : s;
    }
    case 'clear':
      return { ...next, history: [] };
    case 'five':
    case 'step': {
      if (end(s)) {
        return s;
      }
      const history = s.history.slice();
      for (
        let i = 0;
        i < (k === 'step' ? 1 : 5) && !end({ ...s, history });
        i++
      ) {
        history.push(s.now);
      }
      return { ...next, history };
    }
    case 'pair':
      if (
        s.task >= 2 ||
        !Number.isInteger(a.value) ||
        !pairs[a.value] ||
        s.pair === a.value
      ) {
        return s;
      }
      return { ...next, pair: a.value, history: [] };
    default:
      if (
        k !== 'left' &&
        (s.task < 2
          ? k !== 'mask'
          : k === 'mask' || (k === 'bridge' && s.task !== 2))
      ) {
        return s;
      }
      return { ...next, now: { ...s.now, [k]: !s.now[k] } };
  }
}
function validSetting(task: number, c: Setting) {
  if (!c || !amps.includes(c.amp)) {
    return false;
  }
  const standard = prepare(task).now;
  const keys: Toggle[] = [
    'left',
    'right',
    'bridge',
    'closed',
    'reverse',
    'mask',
  ];
  return (
    keys.every((k) => typeof c[k] === 'boolean') &&
    (task === 3 || standard.amp === c.amp) &&
    (task === 2 || c.bridge) &&
    (task < 2 || !c.mask) &&
    (task >= 2 || (c.right && c.closed && !c.reverse))
  );
}
function validAnswer(task: number, a: Answer) {
  if (
    !a ||
    ![a.first, a.second, a.third].every(
      (x) => Number.isFinite(x) && Math.abs(x) <= 1e6,
    )
  ) {
    return false;
  }
  const { first: f, second: b, third: c } = a;
  switch (task) {
    case 0:
      return Boolean(deposits[f] && evidence[b]) && c === 0;
    case 1:
      return Boolean(donors[c]);
    case 2:
      return Boolean(electrons[f] && anions[b]);
    default:
      return true;
  }
}
export function valid(s: Cell) {
  return Boolean(
    s &&
    Number.isInteger(s.task) &&
    tasks[s.task] &&
    Number.isInteger(s.pair) &&
    pairs[s.pair] &&
    (s.task < 2 || s.pair === 0) &&
    validSetting(s.task, s.now) &&
    Array.isArray(s.history) &&
    s.history.length <= (s.task < 2 ? 10 : 20) &&
    s.history.every((c) => validSetting(s.task, c)) &&
    (s.answer === undefined || (ready(s) && validAnswer(s.task, s.answer))),
  );
}
export function blocked(task: number, c: Setting) {
  if (!c.left) {
    return task < 2 ? '金属片未浸入' : '左片未浸入';
  }
  if (task < 2) {
    return c.mask ? '隔离膜阻挡接触' : '';
  }
  if (!c.right) {
    return '右片未浸入';
  }
  if (!c.closed) {
    return '开关断开';
  }
  if (task === 2 && !c.bridge) {
    return '缺少盐桥';
  }
  return '';
}
export function signed(value: number, digits = 2) {
  return (value > 0 ? '+' : '') + fixed(value, digits);
}
// 一轮是观察进度，不代表化学反应的真实速率。设溶出的金属离子均为二价。
export function reaction(s: Cell, phase = 0) {
  const [a, b] = pairOf(s);
  const contact = s.history.filter((c) => !blocked(s.task, c)).length;
  const progress = contact + (blocked(s.task, s.now) ? 0 : phase);
  const used = a < b ? Math.min(10, progress * 2) : 0;
  const transfer = used * (b === 3 ? 1 : 2);
  const gain = used * masses[b];
  const loss = (transfer * masses[a]) / 2;
  return { a, b, contact, used, transfer, gain, loss, net: gain - loss };
}
export function circuit(s: Cell, phase = 0) {
  const battery = s.task === 2;
  let elapsed = 0;
  let total = 0;
  let net = 0;
  function add(c: Setting, seconds: number) {
    if (!blocked(s.task, c)) {
      elapsed += seconds;
      total += seconds * c.amp;
      net += seconds * c.amp * (!battery && c.reverse ? -1 : 1);
    }
  }
  for (const c of s.history) {
    add(c, 30);
  }
  add(s.now, phase * 30);
  const live = !blocked(s.task, s.now);
  const current = live ? s.now.amp * (s.now.reverse ? -1 : 1) : 0;
  const right = topics.electrolysis?.read(net, 1) ?? 0;
  const left = battery ? (-right * masses[0]) / masses[2] : -right;
  return { live, current, elapsed, total, net, left, right };
}
export function expected(s: Cell): Answer {
  const r = reaction(s);
  const q = circuit(s);
  switch (s.task) {
    case 0: {
      let result = 0;
      if (r.contact) {
        result = 3;
        if (r.a !== r.b) {
          result = r.a < r.b ? 1 : 2;
        }
      }
      return { first: r.used ? r.b : 0, second: result, third: 0 };
    }
    case 1:
      return {
        first: r.transfer,
        second: r.net,
        third: r.transfer ? r.a + 1 : 0,
      };
    case 2:
      return {
        first: Number(q.live),
        second: Number(q.live),
        third: q.current,
      };
    default:
      return { first: q.elapsed, second: q.right, third: q.net };
  }
}
export function grade(s: Cell, a: Answer) {
  return ready(s) && validAnswer(s.task, a) ? { ...s, answer: { ...a } } : s;
}
export function verdict(s: Cell) {
  const a = s.answer;
  if (!a) {
    return '';
  }
  const e = expected(s);
  const correct = '核对正确';
  if (!s.task) {
    if (a.first !== e.first) {
      return reaction(s).contact
        ? '看金属片上累计析出了什么，取出后沉积仍在。'
        : '隔离或悬空时，没有新金属析出。';
    }
    if (a.second !== e.second) {
      if (!e.second) {
        return '还没有接触证据。去膜并浸入，再观察一轮。';
      }
      return '先排除同种金属，再用是否置换判定相对活动性。';
    }
  } else if (s.task === 1) {
    if (a.third !== e.third) {
      return '找出变成离子的金属原子，未反应时没有电子转移。';
    }
    if (a.first !== e.first) {
      return '每个银离子得 1 个电子，每个二价离子得 2 个。';
    }
    if (Math.abs(a.second - e.second) > 0.011) {
      return '片的净变化要用析出质量减去溶解质量，减轻记负。';
    }
  } else if (s.task === 2) {
    if (!e.first && (a.first || a.second || a.third)) {
      return '检查两极浸入、盐桥和开关。回路不通时没有持续电流。';
    }
    if (a.first !== e.first) {
      return '表笔接反只改变示数，电子仍从失电子的锌片出发。';
    }
    if (a.second !== e.second) {
      return '哪一侧产生了新的阳离子？阴离子向那边迁移。';
    }
    if (a.third !== e.third) {
      return '检查电流进入的是表的哪个接线柱。';
    }
  } else {
    if (a.first !== e.first) {
      return '只累计通电时间，断路时也在走表。';
    }
    if (a.third !== e.third) {
      return '逐段算 I × t，B 片接正极的时段要扣除。';
    }
    if (Math.abs(a.second - e.second) > 0.011) {
      return '每摩尔铜对应 2 mol 电子，注意正负号和 mg 换算。';
    }
  }
  return correct;
}
export function analysis(s: Cell) {
  const r = reaction(s);
  const q = circuit(s);
  const problem = blocked(s.task, s.now);
  const prefix = problem ? problem + '，下一段不计入有效过程。' : '';
  if (s.task < 2) {
    if (!r.contact) {
      return prefix + '尚未有效接触，不能据此比较活动性。去膜并浸入后再观察。';
    }
    if (!r.used) {
      return (
        prefix +
        (r.a === r.b
          ? '同种金属与自身盐溶液无净置换。'
          : '有效接触但不能置换，片的活动性较弱。')
      );
    }
    const eq =
      metals[r.a] +
      ' + ' +
      (r.b === 3 ? '2' : '') +
      ions[r.b] +
      ' → ' +
      ions[r.a] +
      ' + ' +
      (r.b === 3 ? '2' : '') +
      metals[r.b];
    return (
      prefix +
      eq +
      '，转移 ' +
      r.transfer +
      ' mmol 电子。析出 ' +
      fixed(r.gain) +
      ' mg，溶解 ' +
      fixed(r.loss) +
      ' mg，净变化 ' +
      signed(r.net) +
      ' mg。'
    );
  }
  if (s.task === 2) {
    return (
      prefix +
      (q.live
        ? '电子从锌经导线到铜，硝酸根向锌侧，钾离子向铜侧。'
        : '无持续电流，盐桥内无维持电流的定向净迁移。') +
      (s.now.reverse ? '表笔接反不改变电极反应。' : '') +
      '锌片 ' +
      signed(q.left) +
      ' mg，铜片 ' +
      signed(q.right) +
      ' mg。'
    );
  }
  return (
    prefix +
    '有效 ' +
    q.elapsed +
    ' s，累计通过 ' +
    q.total +
    ' C，按 B 片得电子为正计算净电量 ' +
    signed(q.net, 0) +
    ' C。B 片净变化 ' +
    signed(q.right) +
    ' mg，A 片相反。'
  );
}
