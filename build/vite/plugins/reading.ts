import type { Experiment } from '../../../src/lab/workshop/experiment';

// 只传递课堂实验参数。学生提交的角度、尺寸和刻度必须落在模型可用范围内。
export function reading(
  value: unknown,
  base?: Experiment,
  task = 0,
): Experiment | undefined {
  if (!value || typeof value !== 'object') {
    return;
  }
  const item = value as Partial<Experiment>;
  const bounded = (n: unknown, min: number, max: number): n is number =>
    typeof n === 'number' && Number.isFinite(n) && n >= min && n <= max;
  const arm = (v: unknown): v is Experiment['left'] => {
    if (!v || typeof v !== 'object') {
      return false;
    }
    const { count, distance } = v as Partial<Experiment['left']>;
    return (
      bounded(count, 1, 4) &&
      Number.isInteger(count) &&
      bounded(distance, 1, 6) &&
      Number.isInteger(distance)
    );
  };
  const {
    geometry,
    direction,
    length,
    position,
    slope,
    yaw,
    pitch,
    zoom,
    left,
    right,
  } = item;
  if (
    typeof geometry !== 'boolean' ||
    !direction ||
    !['diagonal', 'horizontal', 'oblique'].includes(direction) ||
    !bounded(length, 1, 6) ||
    !bounded(slope, -100, 100) ||
    !bounded(position, -92, 92) ||
    !bounded(yaw, -Math.PI, Math.PI) ||
    !bounded(pitch, -1.4, 1.4) ||
    !bounded(zoom, 0.62, 1.55) ||
    !arm(left) ||
    !arm(right)
  ) {
    return;
  }
  if (
    base &&
    (base.geometry !== geometry ||
      base.length !== length ||
      base.slope !== slope ||
      base.left.count !== left.count ||
      base.right.count !== right.count ||
      (task > 0 &&
        (base.direction !== direction || base.left.distance !== left.distance)))
  ) {
    return;
  }
  const open = item.open === true;
  return {
    geometry,
    direction,
    length,
    position,
    slope,
    yaw,
    pitch,
    zoom,
    left: { count: left.count, distance: left.distance },
    right: { count: right.count, distance: right.distance },
    labels: item.labels === true,
    arrows: item.arrows === true,
    open,
    split:
      !open &&
      item.split === true &&
      direction === 'diagonal' &&
      position === 0,
    sphere: !open && item.sphere === true,
  };
}
