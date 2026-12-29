import { shown } from '../course/topic';

export const slopeParts = [
  '斜面',
  '滑块',
  '量角器',
  '刻度尺',
  '秒表',
  '细绳',
  '测力计',
] as const;
export type SlopePart = (typeof slopeParts)[number];

export const surfaces = [
  { name: '光滑面', hold: 0, slide: 0 },
  { name: '木板', hold: 0.4, slide: 0.3 },
  { name: '棉布', hold: 0.6, slide: 0.45 },
  { name: '毛巾', hold: 0.85, slide: 0.65 },
] as const;
export interface Slope {
  parts: SlopePart[];
  angle: number;
  mass: number;
  surface: number;
  pull: number;
  // 释放位置按厘米记，低端为零。
  start: number;
}

export const trackCm = 120;
export function slopeSetup(angle = 30, mass = 2): Slope {
  return {
    parts: [...slopeParts],
    angle,
    mass,
    surface: 0,
    pull: 0,
    start: 100,
  };
}

export function slopeFromShelf(picked: string[]): Slope | undefined {
  if (!picked.some((name) => ['斜面', '木块', '滑块'].includes(name))) {
    return;
  }
  const selected = new Set(picked);
  if (selected.has('木块')) {
    selected.add('滑块');
  }
  if (selected.has('弹簧测力计')) {
    selected.add('测力计');
  }
  const fabric = picked.findLast((name) => ['棉布', '毛巾'].includes(name));
  const surface = surfaces.findIndex((row) => row.name === fabric);
  return {
    ...slopeSetup(),
    surface: Math.max(0, surface),
    parts: slopeParts.filter((name) => selected.has(name)),
  };
}

export function slopeLink(s: Slope) {
  const mask = slopeParts
    .map((name) => Number(s.parts.includes(name)))
    .join('');
  return ['#diy/slope', mask, s.angle, s.mass, s.surface, s.pull, s.start].join(
    '/',
  );
}

export function parseSlope(route: string): Slope {
  const [section, bench, mask = '', ...values] = route.split('/');
  const [angle = 0, mass = 0, surface = 0, pull = 0, start = 0] =
    values.map(Number);
  if (
    section !== 'diy' ||
    bench !== 'slope' ||
    !/^[01]{7}$/.test(mask) ||
    values.length !== 5 ||
    !values.every((v) => /^(?:0|[1-9]\d{0,2})(?:\.5)?$/.test(v)) ||
    !Number.isInteger(angle) ||
    angle > 85 ||
    mass < 1 ||
    mass > 10 ||
    !surfaces[surface] ||
    pull > 20 ||
    start < 10 ||
    start > 110 ||
    start % 5 !== 0
  ) {
    return slopeSetup();
  }
  return {
    angle,
    mass,
    surface,
    pull,
    start,
    parts: slopeParts.filter((_, i) => mask[i] === '1'),
  };
}

// 沿斜面向上为正。静止释放，恒定拉力与斜面平行，不含碰撞后的运动。
export function slopeModel(s: Slope) {
  const has = (name: SlopePart) => s.parts.includes(name);
  const ready = has('斜面') && has('滑块');
  const connected = ready && has('测力计') && has('细绳');
  const tension = connected ? s.pull : 0;
  const face = surfaces[s.surface] ?? surfaces[0];
  const radians = (s.angle * Math.PI) / 180;
  const weight = 9.8 * s.mass;
  const normal = weight * Math.cos(radians);
  const downhill = weight * Math.sin(radians);
  const drive = tension - downhill;
  const limit = face.hold * normal;
  const held = Math.abs(drive) <= limit + 1e-10;
  const friction = held ? -drive : -Math.sign(drive) * face.slide * normal;
  const acceleration = (drive + friction) / s.mass;
  const direction = Math.sign(acceleration);
  const distance = (direction > 0 ? trackCm - s.start : s.start) / 100;
  const duration =
    !ready || held ? 0 : Math.sqrt((2 * distance) / Math.abs(acceleration));
  const endSpeed = Math.abs(acceleration) * duration;
  let state = '保持静止';
  if (!ready) {
    state = '等待装配';
  } else if (!held) {
    state = direction > 0 ? '沿斜面上滑' : '沿斜面下滑';
  }
  function at(t: number) {
    const time = Number.isNaN(t) ? 0 : Math.max(0, Math.min(t, duration));
    const delta = (acceleration * time * time) / 2;
    return {
      time,
      position: s.start + 100 * delta,
      speed: Math.abs(acceleration * time),
      delta,
      heat: Math.abs(friction * delta),
    };
  }
  return {
    ready,
    connected,
    tension,
    face,
    weight,
    normal,
    downhill,
    limit,
    drive,
    held,
    friction,
    acceleration,
    duration,
    endSpeed,
    state,
    at,
  };
}

export function slopeCondition(s: Slope, m = slopeModel(s)) {
  return [
    m.face.name,
    s.angle + '°',
    shown(s.mass, 'kg'),
    '起点 ' + shown(s.start, 'cm'),
    '拉力 ' + shown(m.tension, 'N'),
  ].join(' · ');
}

export function describeSlope(s: Slope) {
  const m = slopeModel(s);
  const parts = [slopeCondition(s, m), m.state];
  if (m.ready && !m.held && s.parts.includes('秒表')) {
    parts.push('用时 ' + shown(m.duration, 's'));
  }
  return parts.join(' · ');
}
