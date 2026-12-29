import { balance } from '../workshop/balance';
import { kit } from './kits';

export const torqueParts = kit('lever');
export const holes = [-6, -5, -4, -3, -2, -1, 1, 2, 3, 4, 5, 6];
export const stackLimit = 4;
export interface Torque {
  parts: string[];
  loads: number[];
}

export function torqueSetup(distance = 4): Torque {
  const right =
    Number.isInteger(distance) && distance >= 1 && distance <= 6 ? distance : 4;
  return {
    parts: [...torqueParts],
    loads: holes.map((h) => Number(h === -2) * 2 + Number(h === right)),
  };
}
export function holeName(hole: number) {
  return (hole < 0 ? '左' : '右') + Math.abs(hole) + ' 格';
}
export function torqueLink(s: Torque) {
  const mask = torqueParts
    .map((name) => Number(s.parts.includes(name)))
    .join('');
  return ['#diy/torque', mask, s.loads.join('')].join('/');
}
export function torqueFromShelf(picked: string[]) {
  if (!picked.some((name) => ['平衡螺母', '支点轴', '杠杆'].includes(name))) {
    return;
  }
  return torqueLink({
    parts: torqueParts.filter((name) => picked.includes(name)),
    loads: holes.map(() => 0),
  });
}
export function torqueFromLesson(distance: number) {
  return torqueLink(torqueSetup(distance));
}
export function parseTorque(route: string): Torque {
  const [section, bench, mask = '', code = '', ...extra] = route.split('/');
  if (
    section !== 'diy' ||
    bench !== 'torque' ||
    extra.length ||
    mask.length !== torqueParts.length ||
    !/^[01]+$/.test(mask) ||
    code.length !== holes.length ||
    !/^[0-4]+$/.test(code)
  ) {
    return torqueSetup();
  }
  return {
    parts: torqueParts.filter((_, i) => mask[i] === '1'),
    loads: [...code].map(Number),
  };
}

export function validTorqueLink(url: string) {
  const s = parseTorque(url.slice(1));
  return url === torqueLink(s) && torqueModel(s).recordable;
}

export function shiftLoad(s: Torque, from: number, to: number) {
  const count = s.loads[from];
  const other = s.loads[to];
  if (
    !count ||
    other === undefined ||
    from === to ||
    count + other > stackLimit
  ) {
    return s;
  }
  const loads = [...s.loads];
  loads[from] = 0;
  loads[to] = count + other;
  return { ...s, loads };
}
export function setLoad(s: Torque, index: number, n: number) {
  if (
    !Number.isInteger(n) ||
    n < 0 ||
    n > stackLimit ||
    s.loads[index] === undefined ||
    s.loads[index] === n
  ) {
    return s;
  }
  const loads = [...s.loads];
  loads[index] = n;
  return { ...s, loads };
}

function sideMoment(s: Torque, left: boolean) {
  const terms: string[] = [];
  let sum = 0;
  let count = 0;
  holes.forEach((h, i) => {
    const n = s.loads[i] ?? 0;
    if (n && h < 0 === left) {
      const d = Math.abs(h);
      sum += d * n;
      count += n;
      terms.push(n + ' × ' + d);
    }
  });
  return { sum, count, expression: terms.join(' + ') || '0' };
}

export function torqueModel(s: Torque) {
  const missing = torqueParts.filter(
    (p) => p !== '刻度尺' && !s.parts.includes(p),
  );
  const ready = !missing.length;
  const left = sideMoment(s, true);
  const right = sideMoment(s, false);
  // 每个挂点重力竖直，水平位置的力矩相加后等效为距轴 1 cm 处的集中载荷。
  const { angle, difference } = balance(
    { distance: 1, count: left.sum },
    { distance: 1, count: right.sum },
  );
  const loaded = left.count + right.count > 0;
  let state = '水平平衡';
  let advice = '试着把一侧的钩码分挂到两处，保持这一侧的力矩总和不变。';
  if (!ready) {
    state = '等待装配';
    advice = '还需' + missing.join('、') + '。装上后再操作钩码。';
  } else if (!loaded) {
    state = '空杆调平';
    advice = '点选杠杆上的挂孔添加钩码，再换到另一侧试一试。';
  } else if (difference !== 0) {
    state = difference > 0 ? '左端下沉' : '右端下沉';
    const side = difference > 0 ? '右' : '左';
    advice =
      side +
      '侧还差 ' +
      Math.abs(difference) +
      ' N·cm。试着向外移动这一侧的钩码，或增加一枚。';
  }
  const result =
    '水平时力矩 · 左 ' +
    left.sum +
    ' N·cm · 右 ' +
    right.sum +
    ' N·cm · ' +
    state;
  const condition = holes
    .map((h, i) => (s.loads[i] ? holeName(h) + '挂 ' + s.loads[i] + ' 枚' : ''))
    .filter(Boolean)
    .join('，');
  return {
    missing,
    ready,
    left,
    right,
    angle: ready ? angle : 0,
    difference,
    state,
    advice,
    condition,
    result,
    recordable: ready && loaded,
  };
}

export function compareTorque(first: Torque, second: Torque) {
  const a = torqueModel(first);
  const b = torqueModel(second);
  if (!a.recordable || !b.recordable) {
    return '';
  }
  const sameLoad =
    a.left.count === b.left.count && a.right.count === b.right.count;
  const origin = sameLoad
    ? '两侧各自的钩码总重没变。'
    : '两次的钩码分配重量不同。';
  const gap = (v: number) => Math.abs(v) + ' N·cm';
  return (
    origin +
    '左右力矩差的绝对值从 ' +
    gap(a.difference) +
    ' 变为 ' +
    gap(b.difference) +
    '。'
  );
}
