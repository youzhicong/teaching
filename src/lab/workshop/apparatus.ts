import type { Arm } from './balance';

export interface Apparatus {
  mounted: boolean;
  trim: number;
  left: Arm;
  right: Arm;
}
export type Side = 'left' | 'right';
export interface Motion {
  angle: number;
  speed: number;
}
export const spacing = 2;
export const gravity = 10;
export const weight = 0.05 * gravity;
export const marks = 10;
export const stopAngle = 0.195;
const mass = 0.16;
const restoring = mass * gravity * 0.009;

export function initialBench(empty = false): Apparatus {
  return {
    mounted: !empty,
    trim: empty ? -2 : 0,
    left: { count: empty ? 0 : 2, distance: 3 },
    right: { count: empty ? 0 : 1, distance: 4 },
  };
}
export function measure(arm: Arm) {
  const force = arm.count * weight;
  const distance = arm.distance * spacing;
  return { force, distance, moment: force * distance };
}
export function readings(rig: Apparatus) {
  const left = measure(rig.left);
  const right = measure(rig.right);
  const difference = left.moment - right.moment;
  const drive = difference / 100 - rig.trim * 0.00092;
  const limit = Math.max(
    -stopAngle,
    Math.min(stopAngle, Math.atan2(drive, restoring)),
  );
  return {
    left,
    right,
    loaded: Boolean(left.force && right.force),
    level: rig.trim === 0 && left.moment === right.moment,
    difference,
    drive,
    limit,
  };
}
export function atRest(rig: Apparatus, motion: Motion) {
  // 摆动途中速度也可能过零，碰到反向限位后仍需继续运动。
  return (
    !rig.mounted || (motion.speed === 0 && motion.angle === readings(rig).limit)
  );
}
// 以支点为原点，逆时针为正。距离换为米，质量用千克。
// 匀质杆和钩码的转动惯量、重心低于支点的复位力矩、轴阻尼和限位碰撞。
export function advance(
  rig: Apparatus,
  previous: Motion,
  seconds: number,
): Motion {
  if (!rig.mounted) {
    return { angle: 0, speed: 0 };
  }
  let { angle, speed } = previous;
  const { left, right, drive, limit } = readings(rig);
  const inertia =
    (mass * 0.44 ** 2) / 12 +
    (left.force * (left.distance / 100) ** 2 +
      right.force * (right.distance / 100) ** 2) /
      gravity;
  // 采用近似恒定的阻尼比，重载时也能在可观察的时间内稳定。
  const damping = 1.25 * Math.sqrt(restoring * inertia);
  let duration = seconds;
  while (duration > 0) {
    if (angle === limit && speed === 0) {
      break;
    }
    const dt = Math.min(1 / 180, duration);
    const torque =
      drive * Math.cos(angle) - restoring * Math.sin(angle) - damping * speed;
    speed += (dt * torque) / inertia;
    angle += dt * speed;
    if (Math.abs(angle) >= stopAngle) {
      angle = Math.sign(angle) * stopAngle;
      speed =
        Math.abs(speed) < 0.19 + Math.abs((dt * torque) / inertia)
          ? 0
          : -0.12 * speed;
    }
    duration -= dt;
  }
  if (Math.abs(speed) < 0.008 && Math.abs(angle - limit) < 0.002) {
    return { angle: limit, speed: 0 };
  }
  return { angle, speed };
}
export function hang(rig: Apparatus, side: Side, index: number, move = false) {
  const arm = rig[side];
  if (
    !rig.mounted ||
    rig.trim ||
    !Number.isInteger(index) ||
    index < 1 ||
    index > marks
  ) {
    return rig;
  }
  let count = arm.count;
  if (!count || (!move && index === arm.distance)) {
    count = Math.min(4, count + 1);
  }
  return { ...rig, [side]: { distance: index, count } };
}
export function detach(rig: Apparatus, side: Side) {
  return {
    ...rig,
    [side]: { ...rig[side], count: Math.max(0, rig[side].count - 1) },
  };
}
