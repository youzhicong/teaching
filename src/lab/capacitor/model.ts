export type Mode = 'charge' | 'drain' | 'open';
export const modes: Record<Mode, string> = {
  charge: '充电',
  open: '断开',
  drain: '放电',
};
export type Direction = 'in' | 'out' | 'zero';
export const directions: Record<Direction, string> = {
  in: '流入正极板',
  out: '流出正极板',
  zero: '无电流',
};
export const resistances = [0.5, 1, 2, 3, 4, 5];
export const capacitances = [500, 1000, 2000];
export const initials = [0, 3, 6];

interface Action {
  time: number;
  mode: Mode;
}
export interface Setup {
  resistance: number;
  capacitance: number;
  initial: number;
  switches: Action[];
}
export interface Entry extends Setup {
  time: number;
  group: string;
  prediction: Direction;
  answer: number;
  reason: string;
}

export function fresh(): Setup {
  return {
    resistance: 2,
    capacitance: 1000,
    initial: 0,
    switches: [{ time: 0, mode: 'charge' }],
  };
}

export function isTime(t: number) {
  return Number.isFinite(t) && t >= 0 && t <= 10 && Number.isInteger(t * 10);
}

function isMode(mode: Mode) {
  return typeof mode === 'string' && Object.hasOwn(modes, mode);
}

export function isSetup(s: Setup) {
  if (
    !resistances.includes(s?.resistance) ||
    !capacitances.includes(s.capacitance) ||
    !initials.includes(s.initial) ||
    !Array.isArray(s.switches) ||
    s.switches.length > 101 ||
    s.switches[0]?.time !== 0
  ) {
    return false;
  }
  let last = -1;
  for (const step of s.switches) {
    if (!isTime(step?.time) || step.time <= last || !isMode(step.mode)) {
      return false;
    }
    last = step.time;
  }
  return true;
}

// 同一刻只保留最后一次拨挡。相邻同挡也保留，方便回到前一刻重新设计实验。
export function toggle(s: Setup, t: number, mode: Mode): Setup {
  const time = Math.round(t * 10) / 10;
  if (t < 0 || t > 10 || !isTime(time) || !isMode(mode)) {
    return s;
  }
  const switches = s.switches
    .filter((step) => step.time !== time)
    .map((step) => ({ ...step }));
  switches.push({ time, mode });
  switches.sort((a, b) => a.time - b.time);
  return { ...s, switches };
}

// R 取 kΩ，C 取 μF。τ 的单位为 s，电流为 mA，正极板电荷量为 mC。
// 先按原挡位计算至切换瞬间，再用新挡位计算支路电流。
export function sample(s: Setup, t: number) {
  const tau = (s.resistance * s.capacitance) / 1000;
  let voltage = s.initial;
  let gap = 6 - voltage;
  let mode: Mode = 'open';
  let from = 0;
  function advance(end: number) {
    if (end <= from || mode === 'open') {
      return;
    }
    const decay = Math.exp((from - end) / tau);
    if (mode === 'charge') {
      // 单独追踪剩余压差。即便电压舍入为 6 V，微小的充电电流仍为正。
      gap *= decay;
      voltage = 6 - gap;
    } else {
      voltage *= decay;
      gap = 6 - voltage;
    }
  }
  for (const step of s.switches) {
    if (step.time > t) {
      break;
    }
    if (step.mode !== mode) {
      advance(step.time);
      from = step.time;
      mode = step.mode;
    }
  }
  advance(t);
  let current = 0;
  if (mode === 'charge') {
    current = gap / s.resistance;
  } else if (mode === 'drain' && voltage > 0) {
    current = -voltage / s.resistance;
  }
  return {
    voltage,
    current,
    charge: (s.capacitance * voltage) / 1000,
    mode,
    tau,
  };
}

export function direction(s: Setup, t: number): Direction {
  const { current } = sample(s, t);
  if (!current) {
    return 'zero';
  }
  return current > 0 ? 'in' : 'out';
}

// 讲评只比较取样前真正改变了连接方式的动作。
function history(s: Entry) {
  return s.switches.filter(
    (step, i, all) => step.time <= s.time && step.mode !== all[i - 1]?.mode,
  );
}

export function evaluate(r: Entry) {
  const { voltage, current, mode } = sample(r, r.time);
  const correct =
    r.answer >= 0 &&
    Math.abs(voltage - r.answer) <= 0.005 + 1e-12 &&
    direction(r, r.time) === r.prediction;
  const step = history(r).at(-1);
  let feedback = '';
  if (step?.time === r.time && r.time > 0) {
    feedback = '拨挡瞬间电容器端电压连续，电流取新回路的值。';
  }
  if (mode === 'open') {
    feedback +=
      '断开后没有电流。理想电容器保留断开时的电压，接通放电回路才能放电。';
  } else if (mode === 'drain') {
    feedback +=
      current < 0
        ? '放电时电流流出正极板，端电压从接通时的值逐渐下降。'
        : '电容器未带电，接通放电回路也没有电流。';
  } else if (current > 0) {
    feedback += '电流流入正极板，端电压逐渐接近 6 V。';
    if (r.initial > 0 && step?.time === 0) {
      feedback += '开始时已有残压，初始压差只有 ' + (6 - r.initial) + ' V。';
    } else if (r.answer >= 6 && voltage < 5.995) {
      feedback += '取样过早，此时电阻两端仍有明显压差。';
    }
  } else {
    feedback += '初始电压已等于电源电压，电阻两端没有压差，充电电流为零。';
  }
  if (current && Math.abs(current) < 0.001) {
    feedback += '电流很小，注意科学计数法中的指数和电流符号。';
  }
  return { correct, feedback };
}

function sameSteps(a: Action[], b: Action[]) {
  return (
    a.length === b.length &&
    a.every((step, i) => step.time === b[i]?.time && step.mode === b[i]?.mode)
  );
}

export function compare(a: Entry, b: Entry) {
  if (a.time !== b.time) {
    return '取样时刻不同。先把两组调到同一时刻，再比较电压和电流。';
  }
  const left = history(a);
  const right = history(b);
  const changed = (['resistance', 'capacitance', 'initial'] as const).filter(
    (k) => a[k] !== b[k],
  );
  if (sameSteps(left, right)) {
    if (!changed.length) {
      return '取样前的条件和拨挡过程相同。对照两组的预测，检查是否把电流方向看反。';
    }
    if (changed.length === 1) {
      switch (changed[0]) {
        case 'capacitance':
          return '只改变电容。电容越大，时间常数 RC 越大，充放电越慢。同样电压下储存的电荷量越大。';
        case 'initial':
          return '初始电压不同。把时间拉回 0 s，再比较充电起点和电阻两端的压差。';
        case 'resistance':
          return '只改变电阻。电阻越大，时间常数 RC 越大，充放电越慢。同样压差下电流越小。';
      }
    }
  } else if (!changed.length) {
    const end = left.at(-1);
    const other = right.at(-1);
    if (
      end &&
      other &&
      end.time === other.time &&
      sameSteps(left.slice(0, -1), right.slice(0, -1)) &&
      [end.mode, other.mode].includes('open') &&
      [end.mode, other.mode].includes('drain')
    ) {
      if (!sample(a, end.time).voltage) {
        return '拨挡时电容器未带电，断开与放电都没有电流。先给电容器充电再比较。';
      }
      return '拨挡瞬间两组电压相同。断开后电压保持，接通放电回路后电流流出正极板，电压逐渐下降。';
    }
    return '两组拨挡过程不同。找到第一个不同的挡位，比较切换前后的电压与电流。';
  }
  return '两组同时改变了多项条件。恢复一组记录，每次只改一个条件再测。';
}
