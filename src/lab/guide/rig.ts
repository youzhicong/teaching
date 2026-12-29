import { shown } from '../course/topic';
import { period } from '../lessons';
import { springs } from '../spring/model';

export const parts = [
  '铁架台',
  '小球',
  '摆线',
  '弹簧',
  '刻度尺',
  '秒表',
  '轨迹相机',
] as const;
export type Part = (typeof parts)[number];
export interface Rig {
  parts: Part[];
  grams: number;
  length: number;
  k: number;
  angle: number;
}
export function assemble(): Rig {
  return {
    parts: ['铁架台', '小球', '摆线', '刻度尺', '秒表'],
    grams: 100,
    length: 75,
    k: 25,
    angle: 10,
  };
}

// 库中摆球、落球和弹簧下的挂重都以质点小球表示。两种悬挂件共用挂点。
export function rigFromShelf(picked: string[]): Rig | undefined {
  const hanger = picked.findLast((item) => ['弹簧', '摆线'].includes(item));
  const hasBall = picked.some((item) =>
    ['小球', '摆球', '落球'].includes(item),
  );
  if (!hanger && !hasBall) {
    return;
  }
  const selected = new Set(picked);
  if (hasBall || (hanger === '弹簧' && selected.has('钩码组'))) {
    selected.add('小球');
  }
  if (selected.has('数字计时器')) {
    selected.add('秒表');
  }
  if (selected.has('位移传感器')) {
    selected.add('轨迹相机');
  }
  return {
    ...assemble(),
    parts: parts.filter((item) => {
      if (['弹簧', '摆线'].includes(item)) {
        return item === hanger;
      }
      return selected.has(item);
    }),
  };
}

export function rigRange(selected: readonly Part[]) {
  return selected.includes('摆线')
    ? { max: 150, step: 1 }
    : { max: 100, step: 5 };
}

export function fitRig(r: Rig, selected: Part[]): Rig {
  const { max, step } = rigRange(selected);
  const length = Math.min(
    max,
    Math.max(25, Math.round(r.length / step) * step),
  );
  return { ...r, length, parts: selected };
}

export function togglePart(r: Rig, item: Part): Rig {
  if (r.parts.includes(item)) {
    return fitRig(
      r,
      r.parts.filter((i) => i !== item),
    );
  }
  const kept = r.parts.filter(
    (i) =>
      !(item === '摆线' && i === '弹簧') && !(item === '弹簧' && i === '摆线'),
  );
  return fitRig(r, [...kept, item]);
}
// 球心相对悬点的坐标（厘米），与滑块使用相同的步长和范围。
export function dragRelease(r: Rig, x: number, y: number): Rig {
  if (
    !r.parts.includes('小球') ||
    !r.parts.includes('铁架台') ||
    r.parts.includes('弹簧') ||
    !Number.isFinite(x) ||
    !Number.isFinite(y)
  ) {
    return r;
  }
  let angle = r.angle;
  let length = 100 - y;
  if (r.parts.includes('摆线')) {
    angle = Math.min(
      10,
      Math.max(1, Math.round((Math.atan2(x, Math.max(0, y)) * 180) / Math.PI)),
    );
    length = y / Math.cos((angle * Math.PI) / 180);
  }
  return fitRig({ ...r, angle, length }, r.parts);
}
export function rigLink(r: Rig) {
  const bits = parts.map((p) => Number(r.parts.includes(p))).join('');
  return ['#diy/rig', bits, r.grams, r.length, r.k, r.angle].join('/');
}
export function parseRig(route: string): Rig {
  const [section, bench, bits = '', ...params] = route.split('/');
  const [grams = 0, length = 0, k = 0, angle = 0] = params.map(Number);
  const pieces = parts.filter((_, i) => bits[i] === '1');
  const { max, step } = rigRange(pieces);
  if (
    section !== 'diy' ||
    bench !== 'rig' ||
    !/^[01]{7}$/.test(bits) ||
    params.length !== 4 ||
    !springs.includes(k) ||
    grams < 50 ||
    grams > 300 ||
    grams % 25 ||
    length < 25 ||
    length > max ||
    length % step ||
    angle < 1 ||
    angle > 10 ||
    !params.every((value) => /^[1-9]\d{0,2}$/.test(value))
  ) {
    return assemble();
  }
  if (pieces.includes('摆线') && pieces.includes('弹簧')) {
    return assemble();
  }
  return { parts: pieces, grams, length, k, angle };
}
export function rigModel(r: Rig) {
  const has = (p: Part) => r.parts.includes(p);
  const spring = has('弹簧');
  const pendulum = has('摆线');
  const length = r.length / 100;
  const mass = r.grams / 1000;
  const g = 9.8;
  const stretch = has('小球') ? (mass * g) / r.k : 0;
  const amplitude = Math.min(0.04, stretch * 0.8);
  const theta = (r.angle * Math.PI) / 180;
  let title = '自由落体';
  let name = '下落时间';
  let duration = Math.sqrt((2 * length) / g);
  let distance = '下落高度 ' + shown(r.length, 'cm');
  let guide = '小球从静止释放。更换质量，保持下落高度不变，比较落地时间。';
  if (spring) {
    title = '弹簧振子';
    duration = 2 * Math.PI * Math.sqrt(mass / r.k);
    name = '周期';
    distance = '平衡伸长 ' + shown(stretch * 100, 'cm');
    guide =
      '弹簧原长 50 cm。从平衡位置下方释放。试着换一根更硬的弹簧，比较平衡位置与周期。';
  } else if (pendulum) {
    title = '单摆';
    duration = period(length);
    name = '周期';
    distance = '摆长 ' + shown(r.length, 'cm');
    guide = '小角度近似。把摆线换成弹簧，再比较质量对周期的影响。';
  }
  if (!has('小球')) {
    guide = '放上小球作为运动物体。';
  } else if (!has('铁架台')) {
    guide = '加上铁架台，提供固定悬点或释放位置。';
  }
  const cyclic = pendulum || spring;
  const end = cyclic ? 5 * duration : duration;
  const ready = has('小球') && has('铁架台');
  function motion(time: number) {
    const t = Math.min(Math.max(time, 0), end);
    const omega = (2 * Math.PI) / duration;
    const wave = Math.cos(omega * t);
    const rate = -omega * Math.sin(omega * t);
    if (spring) {
      return {
        x: 0,
        y: 0.5 + stretch + amplitude * wave,
        vx: 0,
        vy: amplitude * rate,
        displacement: amplitude * wave,
      };
    }
    if (pendulum) {
      const phase = theta * wave;
      const x = length * Math.sin(phase);
      const y = length * Math.cos(phase);
      return {
        x,
        y,
        vx: y * theta * rate,
        vy: -x * theta * rate,
        displacement: x,
      };
    }
    const displacement = (g * t * t) / 2;
    return {
      x: 0,
      y: 1 - length + displacement,
      vx: 0,
      vy: g * t,
      displacement,
    };
  }
  function position(time: number) {
    const { x, y } = motion(time);
    return { x, y };
  }
  const measured = [
    has('刻度尺') ? distance : '',
    has('秒表') ? name + ' ' + shown(duration, 's') : '',
  ]
    .filter(Boolean)
    .join(' · ');
  let axis = '下落距离';
  let span = length;
  if (pendulum) {
    axis = '水平位移（向右为正）';
    span = length * Math.sin(theta);
  } else if (spring) {
    axis = '相对平衡点位移（向下为正）';
    span = amplitude;
  }
  return {
    title,
    duration,
    position,
    guide,
    ready,
    cyclic,
    end,
    measured,
    axis,
    span,
    motion,
    stretch,
  };
}

// 按固定帧率采集，慢放、拖动进度时旧标记保持原位。
export const cameraRate = 100;
export function captureRig(model: ReturnType<typeof rigModel>) {
  if (!model.ready) {
    return [];
  }
  return Array.from(
    { length: Math.floor(model.end * cameraRate) + 1 },
    (_, i) => model.motion(i / cameraRate),
  );
}

export function compareRigs(first: Rig, second: Rig) {
  const a = rigModel(first);
  const b = rigModel(second);
  if (!a.ready || !b.ready || a.title !== b.title) {
    return '请用相同类型的装置做对照。';
  }
  const changes: string[] = [];
  if (first.grams !== second.grams) {
    changes.push('质量');
  }
  if (first.parts.includes('弹簧')) {
    if (first.k !== second.k) {
      changes.push('劲度系数');
    }
  } else {
    if (first.length !== second.length) {
      changes.push(a.cyclic ? '摆长' : '释放高度');
    }
    if (a.cyclic && first.angle !== second.angle) {
      changes.push('释放角');
    }
  }
  if (changes.length === 0) {
    return '两次运动条件相同，可尝试改变一个参数。';
  }
  if (changes.length > 1) {
    return changes.join('、') + '同时变化，请只改一个参数再试。';
  }
  const results: string[] = [];
  function difference(label: string, value: number, unit: string) {
    if (Math.abs(value) < 1e-8) {
      return label + '不变';
    }
    return (
      label + (value > 0 ? '增加 ' : '减少 ') + shown(Math.abs(value), unit)
    );
  }
  if (first.parts.includes('秒表') && second.parts.includes('秒表')) {
    results.push(
      difference(a.cyclic ? '周期' : '下落时间', b.duration - a.duration, 's'),
    );
  }
  if (
    first.parts.includes('弹簧') &&
    first.parts.includes('刻度尺') &&
    second.parts.includes('刻度尺')
  ) {
    results.push(difference('平衡伸长', 100 * (b.stretch - a.stretch), 'cm'));
  }
  if (!results.length) {
    return '两次都装上秒表，就能比较用时。';
  }
  return '只改' + changes[0] + '，' + results.join('，') + '。';
}
