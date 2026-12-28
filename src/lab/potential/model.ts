import { MathUtils } from 'three';

import { signed } from '../beam/model';
import { topics } from '../course/catalog';

export interface Setup {
  source: number;
  probe: number;
  a: number;
  b: number;
  via: number;
  alpha: number;
  beta: number;
}
export interface Entry extends Setup {
  group: string;
  slot: number;
  reason: string;
  voltage: number;
  work: number;
}
const initial = {
  source: 4,
  probe: 1,
  a: 20,
  b: 20,
  via: 20,
  alpha: 20,
  beta: 145,
};
export const presets = {
  沿等势线: initial,
  绕近再回: { ...initial, via: 10 },
  终点靠近: { ...initial, b: 10 },
  终点远离: { ...initial, b: 30, via: 30 },
};
export function setup(s: Setup): Setup {
  const { source, probe, a, b, via, alpha, beta } = s;
  return { source, probe, a, b, via, alpha, beta };
}

export function snap(radius: number, angle: number) {
  return {
    r: MathUtils.clamp(Math.round(radius), 5, 40),
    angle: MathUtils.euclideanModulo(Math.round(angle / 5) * 5, 360),
  };
}

export function potential(s: Setup, r: number) {
  const topic = topics.equipotential;
  if (!topic) {
    throw new Error('未找到点电荷的电场线与等势面课例');
  }
  return Math.sign(s.source) * topic.read(r, Math.abs(s.source));
}

// 路径由两段径向线和一段逆时针圆弧组成。φ 用 V，q 用 pC，W 直接得到 pJ。
export function journey(s: Setup) {
  const sweep = MathUtils.euclideanModulo(s.beta - s.alpha, 360);
  const inside = Math.abs(s.a - s.via);
  const arc = s.via * MathUtils.degToRad(sweep);
  const outside = Math.abs(s.b - s.via);
  const length = inside + arc + outside;
  const start = potential(s, s.a);
  const middle = potential(s, s.via);
  const end = potential(s, s.b);
  const work = (v: number) => s.probe * v || 0;
  return {
    sweep,
    length,
    start,
    middle,
    end,
    firstStop: length ? inside / length : 0,
    secondStop: length ? (inside + arc) / length : 0,
    first: work(start - middle),
    second: work(middle - end),
    total: work(start - end),
  };
}

// 在分段交界处，保留刚走完的非空路段，方便老师停下讲解。
function stageAt(t: number, path: ReturnType<typeof journey>) {
  if (!path.length) {
    return -1;
  }
  if (path.firstStop && t <= path.firstStop) {
    return 0;
  }
  return path.sweep && t <= path.secondStop ? 1 : 2;
}

export function sample(s: Setup, progress: number, path = journey(s)) {
  const t = MathUtils.clamp(progress, 0, 1);
  const { firstStop, secondStop, sweep } = path;
  const stage = stageAt(t, path);
  let r = s.via;
  let angle = s.alpha;
  let leg = '沿等势线';
  if (stage === 0) {
    r = MathUtils.lerp(s.a, s.via, t / firstStop);
    leg = t === firstStop ? '首段末' : '首段径向';
  } else if (stage === 1) {
    if (t === secondStop) {
      angle = s.beta;
      leg = '圆弧末';
    } else {
      angle += sweep * ((t - firstStop) / (secondStop - firstStop));
    }
  } else {
    angle = s.beta;
    if (secondStop < 1) {
      r = MathUtils.lerp(s.via, s.b, (t - secondStop) / (1 - secondStop));
    }
    leg = '末段径向';
  }
  if (!path.length) {
    leg = '原地静止';
  } else if (!t) {
    leg = '起点 A';
  } else if (t === 1) {
    leg = '终点 B';
  }
  const voltage = potential(s, r);
  return {
    r,
    angle,
    stage,
    leg,
    voltage,
    field: (Math.abs(voltage) * 100) / r,
    work: s.probe * (path.start - voltage) || 0,
  };
}

export function direction(s: Setup, t: number, path = journey(s)) {
  const force = s.probe * s.source > 0 ? 1 : -1;
  const label = force > 0 ? '电场力向外' : '电场力向内';
  if (!path.length) {
    return '起终点重合且没有绕行，电场力不为零，位移和功都为零。';
  }
  const stage = stageAt(t, path);
  if (stage === 1) {
    return label + '，沿圆弧移动时，力与每一小段位移垂直，做功为零。';
  }
  const delta = stage === 0 ? s.via - s.a : s.b - s.via;
  const motion = delta > 0 ? '向外移动' : '向内移动';
  return (
    label +
    '，试探电荷' +
    motion +
    (force * delta > 0 ? '，同向做正功。' : '，反向做负功。')
  );
}

export function settings(s: Setup) {
  return `Q ${s.source} nC · q ${s.probe} pC · ${s.a}→${s.via}→${s.b} cm · ${s.alpha}°→${s.beta}°`;
}
export function evidence(s: Setup) {
  const j = journey(s);
  return `φB ${signed(j.end)} V · W ${signed(j.first)} / 0 / ${signed(j.second)} → ${signed(j.total)} pJ`;
}
export function prediction(row: Entry) {
  return `预测 φB ${row.voltage} V · W ${row.work} pJ`;
}
export function evaluate(row: Entry) {
  const j = journey(row);
  const close = (n: number, m: number) => Math.abs(n - m) <= 0.5;
  const voltageOK = close(row.voltage, j.end);
  const workOK = close(row.work, j.total);
  const tips: string[] = [];
  if (!voltageOK) {
    if (Math.sign(row.voltage) !== Math.sign(row.source)) {
      tips.push('以无穷远为零，φB 的正负看源电荷 Q，与试探电荷无关。');
    } else if (close(row.voltage, j.middle)) {
      tips.push('你读的是绕行圆的电势，改用终点 B 的半径。');
    } else {
      tips.push('用 900 × Q(nC) ÷ rB(cm) 算电势，距离不用平方。');
    }
  }
  if (!workOK) {
    if (!j.length) {
      tips.push('电场力存在，但试探电荷没有移动，所以没有做功。');
    } else if (row.a === row.b && row.a === row.via) {
      tips.push('全程沿等势线，力始终垂直于移动方向，每一小段都做零功。');
    } else if (row.a === row.b) {
      tips.push('起终点等势，径向两段功相抵。');
      if (close(row.work, Math.abs(j.first) + Math.abs(j.second))) {
        tips.push('你填的是两段功的绝对值之和，试试保留正负号再相加。');
      }
    } else if (close(row.work, -j.total)) {
      tips.push('符号反了。电场力做功是 q(φA − φB)，与电势能变化相反。');
    } else {
      tips.push('圆弧段不做功。把两段径向功带符号相加，注意 q 的正负。');
    }
  }
  if (!tips.length) {
    if (!j.length) {
      tips.push('试探电荷静止。拖开 B，试试移动后电场力还能否做零功。');
    } else if (row.a === row.b && row.b === row.via) {
      tips.push('圆弧上电场方向在变，力始终垂直于位移，沿途电势不变。');
    } else {
      tips.push('试着只换绕行半径。分段功会变，起终点间的电势差和总功不变。');
    }
  }
  return {
    correct: voltageOK && workOK,
    voltageOK,
    workOK,
    feedback: tips.join(''),
  };
}
export function verdict(row: Entry) {
  const result = evaluate(row);
  if (result.correct) {
    return '两项预测正确';
  }
  if (!result.workOK && !result.voltageOK) {
    return '再核对电势与做功';
  }
  return result.workOK ? '再核对 B 点电势' : '再核对电场力做功';
}
export function compare(a: Entry, b: Entry) {
  const diff = (Object.keys(setup(a)) as (keyof Setup)[]).filter(
    (k) => a[k] !== b[k],
  );
  if (!diff.length) {
    return '条件相同，核对两组对电势正负和电场力做功的判断。';
  }
  if (diff.every((k) => ['alpha', 'beta', 'via'].includes(k))) {
    if (diff.length === 1 && diff.includes('via')) {
      return '起终点相同，绕行半径不同。两段径向功重新分配，圆弧段做功为零，总功相同。';
    }
    return '两组起、终点半径分别相同，改变方向或绕行路径不改变电势差和总功。';
  }
  if (diff.length > 1) {
    return '两组改变了多个条件。恢复一组，先只改绕行半径再比较。';
  }
  const zero = a.a === a.b;
  if (diff.includes('probe')) {
    return zero
      ? '只将试探电荷反号，电势不变。起终点等势，两次总功都为零。'
      : '只将试探电荷反号，电场和电势不变，电场力与总功反号。';
  }
  if (diff.includes('source')) {
    return zero
      ? '改变源电荷会改变电势，但两组起终点都等势，总功仍为零。'
      : '固定半径和试探电荷时，电势和总功都与带符号的源电荷量成正比。';
  }
  return diff.includes('a')
    ? '只移动起点，B 点电势不变。比较 φA 改变后总功的变化。'
    : '只移动终点，越靠近源电荷，电势的绝对值越大。用 q(φA − φB) 比较总功。';
}
