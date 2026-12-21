export interface Arm {
  distance: number;
  count: number;
}

export const tasks = [
  { left: { distance: 2, count: 2 }, right: { distance: 2, count: 1 } },
  { left: { distance: 4, count: 3 }, right: { distance: 3, count: 2 } },
  { left: { distance: 6, count: 2 }, right: { distance: 5, count: 3 } },
];

export function balance(left: Arm, right: Arm) {
  const a = left.count * left.distance;
  const b = right.count * right.distance;
  const difference = a - b;
  const angle = 0.24 * Math.tanh(difference * 0.55);
  let message = '两边一样重吗？比较一下它们到支点的距离。';
  if (difference > 0) {
    message = '左端下沉。想让右边更有力，试着让右边的钩码远离支点。';
  } else if (difference < 0) {
    message = '右端下沉。试着把右边的钩码移近支点，或者增加左边的钩码。';
  }
  return { a, b, angle, difference, message };
}
