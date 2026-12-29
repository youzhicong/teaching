import { topics } from '../course/catalog';
import { shown } from '../course/topic';

export const manometerParts = [
  '压强计',
  '橡皮膜探头',
  '密封导管',
  '烧杯',
  '刻度尺',
  '液体样品',
] as const;
export type PressurePart = (typeof manometerParts)[number];
export const faces = ['向右', '向下', '向左', '向上'] as const;
export interface Manometer {
  parts: PressurePart[];
  depth: number;
  density: number;
  face: number;
  leak: boolean;
}

export function pressureSetup(): Manometer {
  return {
    parts: [...manometerParts],
    depth: 30,
    density: 1000,
    face: 0,
    leak: false,
  };
}

export function manometerLink(s: Manometer) {
  const code = manometerParts.map((p) => Number(s.parts.includes(p))).join('');
  return [
    '#diy/manometer',
    code,
    s.depth,
    s.density,
    s.face,
    Number(s.leak),
  ].join('/');
}

export function manometerFromShelf(picked: string[]) {
  if (!picked.some((name) => ['压强计', '橡皮膜探头'].includes(name))) {
    return;
  }
  const items = new Set(picked);
  if (items.has('水槽')) {
    items.add('烧杯');
  }
  if (items.has('水') || items.has('蒸馏水')) {
    items.add('液体样品');
  }
  return manometerLink({
    ...pressureSetup(),
    parts: manometerParts.filter((p) => items.has(p)),
  });
}
export function manometerFromLesson(depth: number, density: number) {
  return manometerLink({ ...pressureSetup(), depth, density });
}

export function parseManometer(route: string): Manometer {
  const [page, lab, bits = '', ...params] = route.split('/');
  const [depth = -1, density = 0, face = -1, leak = 0] = params.map(Number);
  if (
    page !== 'diy' ||
    lab !== 'manometer' ||
    !/^[01]{6}$/.test(bits) ||
    params.length !== 4 ||
    !params.every((v) => /^(?:0|[1-9]\d{0,3})$/.test(v)) ||
    depth > 60 ||
    density < 800 ||
    density > 1300 ||
    density % 50 ||
    !faces[face] ||
    leak > 1
  ) {
    return pressureSetup();
  }
  return {
    parts: manometerParts.filter((_, i) => bits[i] === '1'),
    depth,
    density,
    face,
    leak: !!leak,
  };
}

export function readManometer(s: Manometer) {
  const missing = manometerParts.filter((p) => !s.parts.includes(p));
  const connected = missing.every((p) => p === '刻度尺');
  const sealed = connected && !s.leak;
  const ready = sealed && !missing.length;
  // hydro 取 g = 10 N/kg，U 形管两侧等截面、测压液密度固定为 1000 kg/m³。
  const hydro = topics.hydro;
  if (!hydro) {
    throw new Error('缺少液体压强课例');
  }
  const pressure = hydro.read(s.depth, s.density);
  const difference = sealed ? pressure / hydro.read(1, 1000) : 0;
  const half = difference / 2;
  const condition = [
    '深度 ' + shown(s.depth, 'cm'),
    '密度 ' + shown(s.density, 'kg/m³'),
    '膜面' + faces[s.face],
  ].join(' · ');
  const result = ready
    ? '液面差 ' +
      shown(difference, 'cm') +
      ' · 液体压强 ' +
      shown(pressure, 'Pa')
    : '';
  return {
    missing,
    connected,
    ready,
    half,
    difference,
    pressure: ready ? pressure : undefined,
    condition,
    result,
  };
}

export function validManometerLink(url: string) {
  if (!url.startsWith('#diy/manometer/')) {
    return false;
  }
  const s = parseManometer(url.slice(1));
  return manometerLink(s) === url && readManometer(s).ready;
}

export function compareManometers(a: Manometer, b: Manometer) {
  const before = readManometer(a);
  const after = readManometer(b);
  if (!before.ready || !after.ready) {
    return '';
  }
  const changes = (['depth', 'density', 'face'] as const).filter(
    (k) => a[k] !== b[k],
  );
  if (changes.length === 0) {
    return '已记录当前条件。单独改变深度、密度或膜面方向，再做一次。';
  }
  if (changes.length > 1) {
    return '同时改变了多项条件。点上一条记录复现，再只改变一项试试。';
  }
  if (changes[0] === 'face') {
    return '深度、密度相同，转动膜面后液面差不变。静止液体中同一点向各个方向的压强相等。';
  }
  if (after.difference === before.difference) {
    return '探头仍在液面处。把探头下移后，再改变液体密度。';
  }
  const what = changes[0] === 'depth' ? '深度' : '密度';
  return (
    '只改变了' +
    what +
    '，液面差由 ' +
    shown(before.difference, 'cm') +
    ' 变为 ' +
    shown(after.difference, 'cm') +
    '。'
  );
}
