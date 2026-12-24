import { numberText } from '../course/topic';

export interface Setup {
  frequency: number;
  work: number;
  intensity: number;
  voltage: number;
  shutter: boolean;
}
export type Phase = 'below' | 'dark' | 'flow' | 'stopped';
export const phases: Record<Phase, string> = {
  dark: '挡光，无电子逸出',
  below: '光子能量不足',
  stopped: '电子逸出后被遏止',
  flow: '有光电流',
};
export interface Entry extends Setup {
  group: string;
  prediction: Phase;
  answer: number;
  reason: string;
  points?: number[];
}

export function fresh(): Setup {
  return {
    frequency: 450,
    work: 2,
    intensity: 5,
    voltage: 1,
    shutter: false,
  };
}

const epsilon = 1e-12;
function onScale(value: number, min: number, max: number, scale: number) {
  return (
    Number.isFinite(value) &&
    value >= min &&
    value <= max &&
    Math.abs(value * scale - Math.round(value * scale)) < epsilon
  );
}
export function isSetup(s: Setup) {
  return (
    typeof s?.shutter === 'boolean' &&
    onScale(s.frequency, 400, 1000, 1) &&
    onScale(s.work, 1, 4, 10) &&
    onScale(s.intensity, 1, 10, 1) &&
    onScale(s.voltage, -4, 2, 100)
  );
}

// 与原课例共用同一近似值，用 THz 计算以 eV 为单位的光子能量。
const h = 0.004136;
export function observe(s: Setup) {
  const photon = h * s.frequency;
  const threshold = s.work / h;
  const kinetic = Math.max(0, photon - s.work);
  // 相同光强下，频率越高，入射光子数越少。以 400 THz、光强 1 为基准。
  const flux = (400 * s.intensity) / s.frequency;
  let phase: Phase;
  let fraction = 0;
  if (s.shutter) {
    phase = 'dark';
  } else if (photon < s.work - epsilon) {
    phase = 'below';
  } else if (kinetic + s.voltage <= epsilon) {
    // 电子已经离开阴极，但最快的电子也无法越过反向电场。
    phase = 'stopped';
  } else {
    phase = 'flow';
    // 初始法向动能在 0 到最大初动能间均匀分布，仅作曲线示意。
    fraction = s.voltage >= 0 ? 1 : 1 + s.voltage / kinetic;
  }
  return {
    phase,
    photon,
    threshold,
    kinetic,
    flux,
    fraction,
    current: fraction * flux,
  };
}

// 遮光时理论值仍可用于画参考曲线，但答题时没有光电子，约定记 0。
export function expected(s: Setup) {
  return s.shutter ? 0 : observe(s).kinetic;
}

function close(answer: number, value: number) {
  return Math.abs(answer - value) <= 0.005 + epsilon;
}
export function evaluate(row: Entry) {
  const { phase, photon, threshold, kinetic } = observe(row);
  const target = expected(row);
  const rightValue = row.answer >= 0 && close(row.answer, target);
  const correct = phase === row.prediction && rightValue;
  let feedback = '';
  switch (phase) {
    case 'below':
      feedback =
        '光子能量不足，增大光强只会增加光子数。把频率调到 ' +
        Math.ceil(threshold) +
        ' THz 或更高，再观察阴极。';
      break;
    case 'dark':
      feedback = '光被挡住，阴极没有受照，初动能栏记 0。打开挡板再测。';
      break;
    case 'flow':
      feedback =
        row.voltage < 0
          ? '反向电压还不够大，仍有部分快电子能到达阳极。'
          : '光子能量超过逸出功，阳极收集到光电子。';
      break;
    case 'stopped':
      feedback =
        '有电子逸出，反向电压使电流降到零。把电压调到 0 V 再测，初动能不变。';
      break;
  }
  if (phase === 'below' && !rightValue) {
    feedback += '无电子逸出时约定填 0。';
  } else if (target > 0 && !rightValue) {
    if (close(row.answer, photon)) {
      feedback += '你填的是光子能量，还要减去逸出功。';
    } else if (row.voltage && close(row.answer, kinetic + row.voltage)) {
      feedback += '初动能取电子刚逸出时的值，无需加上电场做的功。';
    } else {
      feedback += '最大初动能 hν − W ≈ ' + numberText(kinetic) + ' eV。';
    }
  } else if (target > 0 && target < 0.005) {
    feedback += '保留两位小数为 0.00，实际初动能仍大于零。';
  }
  return { correct, feedback };
}

export function compare(a: Entry, b: Entry) {
  const controls = [
    'frequency',
    'work',
    'intensity',
    'voltage',
    'shutter',
  ] as const;
  const changed = controls.filter((key) => a[key] !== b[key]);
  if (!changed.length) {
    return '两组条件相同。对照两组预测，分别判断电子有没有逸出、能否到达阳极。';
  }
  const left = observe(a);
  const right = observe(b);
  if (changed.length > 1) {
    const zero = [left.phase, right.phase];
    if (zero.includes('below') && zero.includes('stopped')) {
      const low = left.phase === 'below' ? 'A' : 'B';
      const blocked = low === 'A' ? 'B' : 'A';
      return (
        '两组电流都为零。' +
        low +
        ' 组没有电子逸出，' +
        blocked +
        ' 组有电子逸出却被反压挡回。两组改变了多个条件，可分别把电压调回 0 V 验证。'
      );
    }
    return '两组改变了多个条件。恢复其中一组，每次只改一个条件，再比较读数。';
  }
  if (changed[0] === 'shutter') {
    const open = a.shutter ? right : left;
    return '移开挡板后，' + phases[open.phase] + '。遮光时没有光子到达阴极。';
  }
  if (a.shutter) {
    return '两组都挡住了光。请先打开挡板，再比较阴极的变化。';
  }
  switch (changed[0]) {
    case 'intensity':
      if (left.phase === 'below') {
        return '频率低于截止频率。只提高光强，单个光子的能量仍不足以使电子逸出。';
      }
      if (left.phase === 'stopped') {
        return '光强越大，逸出的电子越多，但最大初动能不变，反向电压仍能遏止全部电子。';
      }
      return '只改变光强，光电流与光强成正比，最大初动能和遏止电压不变。';
    case 'voltage':
      if (left.phase === 'below') {
        return '两组都没有光电子逸出。提高阳极电压也无法补足光子的能量。';
      }
      if (left.phase !== right.phase) {
        return '两组都有电子逸出，最大初动能相同。反向电压达到遏止值时，光电流降到零。';
      }
      if (left.phase === 'stopped') {
        return '两次反向电压都足以遏止光电子。减小反向电压，直到电流重新出现。';
      }
      return left.fraction === right.fraction
        ? '两组都收集到全部光电子。达到饱和后继续升高电压，电流保持不变。'
        : '反向电压使一部分光电子折返。电流改变，最大初动能保持不变。';
    case 'work':
      return '频率相同，单个光子能量相同。逸出功越大，截止频率越高，越难逸出。';
    default:
      if (left.phase === 'below' && right.phase === 'below') {
        return '两个频率都低于截止频率。继续提高频率，观察何时开始有电子逸出。';
      }
      if ([left.phase, right.phase].includes('below')) {
        return '只有高频组跨过了截止频率。先看阴极有无电子逸出，再看电流表。';
      }
      return '光强相同，频率越高，最大初动能越大，但每秒入射的光子越少。';
  }
}
