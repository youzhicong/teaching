export type Scene = 'boyle' | 'charles' | 'idealvolume';

export interface Setup {
  scene: Scene;
  pressure: number;
  volume: number;
  target: number;
  amount: number;
  fast: boolean;
  locked: boolean;
}

export const changes = { lower: '降低', same: '不变', higher: '升高' };
export type Change = keyof typeof changes;
export interface Entry extends Setup {
  time: null | number;
  group: string;
  prediction: Change;
  answer: number;
  reason: string;
}

export function fresh(scene: string): Setup {
  const base = {
    pressure: 100,
    volume: 50,
    target: 300,
    amount: 1,
    fast: false,
    locked: true,
  };
  switch (scene) {
    case 'charles':
      return { ...base, scene, target: 450 };
    case 'idealvolume':
      return { ...base, scene };
    default:
      return { ...base, scene: 'boyle', fast: true, volume: 25 };
  }
}

function onScale(n: number, low: number, high: number, step = 1) {
  return (
    Number.isFinite(n) &&
    n >= low &&
    n <= high &&
    Number.isInteger((n - low) / step)
  );
}

export function isSetup(s: Setup) {
  if (typeof s?.fast !== 'boolean' || typeof s.locked !== 'boolean') {
    return false;
  }
  if (s.scene === 'idealvolume') {
    return (
      !s.fast &&
      s.locked &&
      s.volume === 50 &&
      onScale(s.amount, 0.5, 2, 0.25) &&
      (s.target === 273.15 || onScale(s.target, 250, 400, 5)) &&
      (s.pressure === 101.325 || onScale(s.pressure, 80, 200, 5))
    );
  }
  if (s.amount !== 1 || !onScale(s.pressure, 80, 120)) {
    return false;
  }
  switch (s.scene) {
    case 'boyle':
      return s.locked && s.target === 300 && onScale(s.volume, 20, 100);
    case 'charles':
      return !s.fast && s.volume === 50 && onScale(s.target, 200, 500, 5);
    default:
      return false;
  }
}

// 物理课初态为 300 K、50 mL，化学课在给定外压和 300 K 下开始。
// 快速调节按理想双原子气体的绝热过程近似。随后按 2 s 的时间常数换热。
// null 表示充分稳定的极限，不用有限时刻代替。
const R = 8.314;
export function sample(s: Setup, time: null | number) {
  const initial =
    s.scene === 'boyle' && s.fast ? 300 * (50 / s.volume) ** 0.4 : 300;
  const temp =
    time === null
      ? s.target
      : s.target + (initial - s.target) * Math.exp(-time / 2);
  let p = s.pressure;
  let v = s.volume;
  if (s.scene === 'boyle') {
    p = ((50 * p) / v) * (temp / 300);
  } else if (s.scene === 'charles') {
    if (s.locked) {
      p = (p * temp) / 300;
    } else {
      v = (50 * temp) / 300;
    }
  }
  // 物理课实际体积用 mL，化学课用 L，摩尔体积始终用 L/mol。
  const vm = (R * temp) / p;
  const chemistry = s.scene === 'idealvolume';
  return {
    p,
    v: chemistry ? s.amount * vm : v,
    temp,
    vm,
    value: chemistry ? vm : p,
  };
}

export function change(s: Setup, time: null | number): Change {
  const reference =
    s.scene === 'idealvolume' ? (R * 300) / s.pressure : s.pressure;
  const delta = sample(s, time).value - reference;
  if (Math.abs(delta) < 1e-10) {
    return 'same';
  }
  return delta > 0 ? 'higher' : 'lower';
}

function close(a: number, b: number) {
  return Math.abs(a - b) <= 0.005 + 1e-10;
}

function volumeFeedback(r: Entry, state: ReturnType<typeof sample>) {
  const { v, vm, temp } = state;
  if (!close(r.answer, vm)) {
    if (r.amount !== 1 && close(r.answer, v)) {
      return '你填的是总体积。用 V 除以物质的量 n，再写出每摩尔的体积。';
    }
    if (close(r.answer, 22.4)) {
      if (temp === 273.15 && r.pressure === 101.325) {
        return '22.4 L/mol 是一位小数的近似值。本题按 R = 8.314 保留两位，填 22.41。';
      }
      return '22.4 L/mol 是 273.15 K、101.325 kPa 下的近似值。本次请用实际温度和压强计算 RT/p。';
    }
    if (close(r.answer, (R * (temp - 273.15)) / r.pressure)) {
      return 'RT/p 中的 T 要用开尔文温度，不能直接代入摄氏温度。';
    }
  }
  if (temp !== r.target) {
    return '气体还没达到目标温度。用当前气温算 RT/p，再与充分稳定时的结果比较。';
  }
  return '同温同压时，摩尔体积 RT/p 不随用量改变。用量加倍，总体积才会加倍。';
}

function pressureFeedback(r: Entry, temp: number) {
  if (r.scene === 'boyle') {
    if (temp > 300) {
      return '快速压缩使气体升温，压强比等温值高。保持体积不变，等温度回到 300 K 再读数。';
    }
    if (temp < 300) {
      return '快速膨胀使气体降温，压强比等温值低。等气体回到 300 K 再核对 pV。';
    }
    return '气体已在 300 K。用初压乘 50 mL，再除以当前体积。';
  }
  if (!r.locked) {
    return '活塞未锁定，温度变化时体积随之改变，压强保持初压。锁定活塞再比较 p/T。';
  }
  if (
    close(r.answer, (r.pressure * (temp - 273.15)) / (300 - 273.15)) &&
    temp !== 300
  ) {
    return '等容时 p/T 不变。不能用摄氏温度作比，要用当前气温与 300 K 作比。';
  }
  if (temp !== r.target) {
    return '气体还没达到目标温度。锁定活塞时，用初压乘当前气温与 300 K 的比值。';
  }
  return '活塞锁定，体积不变。压强与热力学温度成正比，用开尔文温度作比。';
}

export function evaluate(r: Entry) {
  const state = sample(r, r.time);
  const direction = change(r, r.time);
  const trendOK = direction === r.prediction;
  const valueOK = close(r.answer, state.value);
  const explanation =
    r.scene === 'idealvolume'
      ? volumeFeedback(r, state)
      : pressureFeedback(r, state.temp);
  let hint = '';
  if (!trendOK) {
    hint =
      (valueOK ? '数值正确，' : '') + '方向应选“' + changes[direction] + '”。';
  } else if (!valueOK) {
    hint = '方向正确，请核对数值。';
  }
  return { correct: trendOK && valueOK, feedback: hint + explanation };
}

export function compare(a: Entry, b: Entry) {
  if (a.scene !== b.scene) {
    return '请选择同一课例的两次操作，统一初始条件再比较。';
  }
  const keys = [
    'fast',
    'locked',
    'target',
    'volume',
    'pressure',
    'amount',
  ] as const;
  const changed = keys.filter((k) => a[k] !== b[k]);
  if (a.time !== b.time) {
    return changed.length
      ? '取样时刻和实验条件都不同。先同步取样，再单独改变一项条件。'
      : '装置相同，取样时刻不同。沿曲线观察气温变化，再比较充分稳定后的读数。';
  }
  if (!changed.length) {
    return '实验条件与取样时刻相同。请比较两组预测的依据和计算步骤。';
  }
  if (changed.length > 1) {
    if (
      a.scene === 'idealvolume' &&
      changed.length === 2 &&
      changed.includes('pressure') &&
      changed.includes('target')
    ) {
      return '外压和目标温度都不同。用两组的实际温度和压强分别计算 RT/p，再固定一项复测。';
    }
    return '两组改变了多项条件。恢复一组设置，每次只改一项再读数。';
  }
  switch (changed[0]) {
    case 'amount':
      return '同温同压下，用量越大，总体积越大。两组的摩尔体积 V/n 相同。';
    case 'fast':
      return a.volume === 50
        ? '体积没有改变，快慢两种操作结果相同。先把体积调成 25 mL 再比较。'
        : '快速调节会改变气温，缓慢调节保持等温。充分稳定后，两组的压强相同。';
    case 'locked':
      return a.target === 300
        ? '目标温度与初温相同。改变温度，再观察活塞能否移动。'
        : '锁定时体积不变，压强随气温变化。松开时压强不变，体积随气温变化。';
    case 'pressure':
      return a.scene === 'idealvolume'
        ? '温度相同，外压越大，摩尔体积越小。'
        : '相同初温和初体积下，初压越大，气体物质的量越多，当前压强也越大。';
    case 'volume':
      return '初态相同，压缩到的体积越小，压强越大。待温度恢复后，比较两组的 pV。';
    default:
      if (a.scene === 'idealvolume') {
        return '外压相同，气温越高，摩尔体积越大。比较当前气温和目标温度。';
      }
      return a.locked
        ? '锁定活塞，气温越高，压强越大。比较两组的 p/T。'
        : '活塞松开，升温使体积增大，两组压强都保持初压。';
  }
}
