import type { Setup } from './model';

import { isSetup, observe } from './model';

// 只存两次真实读表的电压。按是否还有电流分开，各留离分界最近的一点。
export function bracket(s: Setup, samples: readonly number[]) {
  let passing: number | undefined;
  let stopped: number | undefined;
  for (const voltage of samples) {
    const level = { ...s, voltage };
    if (voltage > 0 || !isSetup(level)) {
      continue;
    }
    const phase = observe(level).phase;
    if (phase === 'flow' && (passing === undefined || voltage < passing)) {
      passing = voltage;
    }
    if (phase === 'stopped' && (stopped === undefined || voltage > stopped)) {
      stopped = voltage;
    }
  }
  const points = [passing, stopped].filter((n): n is number => n !== undefined);
  let interval = '';
  let adjacent = false;
  if (passing !== undefined && stopped !== undefined) {
    interval =
      Math.abs(passing).toFixed(2) +
      ' V < 遏止电压大小 ≤ ' +
      Math.abs(stopped).toFixed(2) +
      ' V';
    adjacent = Math.round((passing - stopped) * 100) === 1;
  }
  return { passing, stopped, points, interval, adjacent };
}
