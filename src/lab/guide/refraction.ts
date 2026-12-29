import type { Kind } from '../ray/model';

import { topics } from '../course/catalog';
import { degree } from '../ray/model';

export const discParts = [
  '光源',
  '光学转盘',
  '量角器',
  '半圆光学块',
  '平面镜',
  '光屏',
] as const;
export type DiscPart = (typeof discParts)[number];

export interface Disc {
  parts: DiscPart[];
  angle: number;
  n1: number;
  n2: number;
  turn: number;
}

export function discSetup(mirror = false): Disc {
  return {
    parts: discParts.filter((p) => p !== (mirror ? '半圆光学块' : '平面镜')),
    angle: 45,
    n1: 1,
    n2: mirror ? 1 : 1.5,
    turn: 0,
  };
}
export function discAngle(value: number) {
  return Math.max(0, Math.min(85, Math.round(value * 10) / 10));
}

function criticalAngle(n1: number, n2: number) {
  if (n1 > n2) {
    return topics.totalreflection?.read(n1, n2);
  }
}

export function selectDiscPart(s: Disc, p: DiscPart) {
  const adding = !s.parts.includes(p);
  const parts = discParts.filter((item) => {
    if (item === p) {
      return adding;
    }
    if (
      adding &&
      ['半圆光学块', '平面镜'].includes(p) &&
      ['半圆光学块', '平面镜'].includes(item)
    ) {
      return false;
    }
    return s.parts.includes(item);
  });
  if (parts.includes('平面镜') && !s.parts.includes('平面镜')) {
    return { ...discSetup(true), parts, angle: discAngle(s.angle) };
  }
  if (!parts.includes('平面镜') && s.parts.includes('平面镜')) {
    return { ...discSetup(), parts, angle: s.angle };
  }
  return { ...s, parts };
}

export function refractionLink(s: Disc) {
  const bits = discParts.map((p) => Number(s.parts.includes(p))).join('');
  // 用代号保留临界状态，避免显示舍入造成临界点落到另一侧。
  const source = s.angle === criticalAngle(s.n1, s.n2) ? 'C' : s.angle;
  return ['#diy/optical-disc', bits, source, s.n1, s.n2, s.turn].join('/');
}

export function refractionFromShelf(picked: string[]) {
  if (
    !picked.some((name) => ['光学转盘', '半圆光学块', '平面镜'].includes(name))
  ) {
    return;
  }
  const surface = picked.findLast((p) => ['半圆光学块', '平面镜'].includes(p));
  const s = discSetup(surface === '平面镜');
  const parts = s.parts.filter((p) => picked.includes(p));
  if (surface === '半圆光学块') {
    if (picked.includes('水')) {
      s.n2 = 1.33;
    } else {
      s.n1 = 1.5;
      s.n2 = 1;
    }
  }
  return refractionLink({ ...s, parts });
}

export function refractionFromLesson(
  scene: string,
  a: number,
  b: number,
): string {
  switch (scene) {
    case 'reflection':
      return refractionLink({ ...discSetup(true), angle: a, turn: b });
    case 'refraction':
      return refractionLink({ ...discSetup(), angle: a, n2: b });
    case 'totalreflection': {
      const angle = criticalAngle(a, b);
      if (angle !== undefined) {
        return refractionLink({ ...discSetup(), n1: a, n2: b, angle });
      }
    }
  }
  return '';
}

function decode(route: string): Disc | undefined {
  const [page, id, bits = '', source = '', ...args] = route.split('/');
  if (
    page !== 'diy' ||
    id !== 'optical-disc' ||
    !/^[01]{6}$/.test(bits) ||
    args.length !== 3 ||
    !args.every((v) => /^\d{1,2}(?:\.\d{1,2})?$/.test(v))
  ) {
    return;
  }
  const parts = discParts.filter((_, i) => bits[i] === '1');
  const [n1 = 0, n2 = 0, turn = 0] = args.map(Number);
  const mirror = parts.includes('平面镜');
  if (
    ![n1, n2].every((n) => n >= 1 && n <= 2) ||
    !Number.isInteger(turn) ||
    turn > 15 ||
    (mirror && (parts.includes('半圆光学块') || n1 !== 1 || n2 !== 1)) ||
    (!mirror && turn !== 0)
  ) {
    return;
  }
  let angle = Number(source);
  if (source === 'C') {
    angle = criticalAngle(n1, n2) ?? NaN;
  } else if (!/^\d{1,2}(?:\.\d)?$/.test(source)) {
    return;
  }
  if (!Number.isFinite(angle) || angle < 0 || angle > 85) {
    return;
  }
  const s = { angle, n1, n2, turn, parts };
  if (refractionLink(s) === '#' + route) {
    return s;
  }
}
export function parseRefraction(route: string) {
  return decode(route) ?? discSetup();
}
export function validRefractionLink(url: string) {
  if (!url.startsWith('#diy/optical-disc/')) {
    return false;
  }
  const s = decode(url.slice(1));
  return !!s && readRefraction(s).ready;
}

function condition(s: Disc) {
  const screen = s.parts.includes('光屏') ? '有光屏' : '无光屏';
  if (s.parts.includes('平面镜')) {
    return [
      '平面镜',
      '光源位置 ' + degree(s.angle),
      '镜面转角 ' + degree(s.turn),
      screen,
    ].join(' · ');
  }
  return [
    '入射角 ' + degree(s.angle),
    '折射率 ' + s.n1 + ' → ' + s.n2,
    screen,
  ].join(' · ');
}
export function refractionCondition(url: string) {
  const setup = decode(url.slice(1));
  return setup ? condition(setup) : '';
}

export function readRefraction(s: Disc) {
  const has = (p: DiscPart) => s.parts.includes(p);
  const mirror = has('平面镜');
  const missing: string[] = ['光源', '光学转盘', '量角器'].filter(
    (p) => !has(p as DiscPart),
  );
  if (!mirror && !has('半圆光学块')) {
    missing.push('半圆光学块或平面镜');
  }
  const ready = !missing.length;
  const visible = missing.every((name) => name === '量角器');
  const incident = mirror ? Math.abs(s.angle - s.turn) : s.angle;
  const critical = criticalAngle(s.n1, s.n2);
  let kind: Kind = 'pass';
  let refracted: number | undefined;
  if (mirror) {
    kind = 'mirror';
  } else if (critical !== undefined && Math.abs(incident - critical) < 1e-10) {
    kind = 'edge';
    refracted = 90;
  } else if (critical !== undefined && incident > critical) {
    kind = 'total';
  } else {
    // 课例公式采用相对折射率 n2 / n1，只有存在透射光时才计算。
    refracted = topics.refraction?.read(incident, s.n2 / s.n1);
  }
  const reflected = incident;
  const hasReflection = mirror || s.n1 !== s.n2;
  const result = ['入射角 ' + degree(incident)];
  if (hasReflection) {
    result.push('反射角 ' + degree(reflected));
  }
  if (critical !== undefined) {
    result.push('临界角 ' + degree(critical));
  }
  if (refracted !== undefined) {
    result.push('折射角 ' + degree(refracted));
  }
  if (kind === 'total') {
    result.push('全反射，无折射光');
  } else if (kind === 'edge') {
    result.push('临界状态');
  } else if (mirror) {
    result.push('反射光转过 ' + degree(2 * s.turn));
  } else if (!hasReflection) {
    result.push('同折射率，光直行');
  }
  return {
    ready,
    visible,
    missing,
    mirror,
    incident,
    reflected,
    hasReflection,
    refracted,
    critical,
    kind,
    condition: condition(s),
    result: ready ? result.join(' · ') : '',
  };
}
