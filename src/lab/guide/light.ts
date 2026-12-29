import type { Rail } from '../optics/model';

import {
  cm,
  explain,
  initialRail,
  maximum,
  observe,
  separation,
} from '../optics/model';

export const lightParts = [
  '光具座',
  '发光字母',
  '凸透镜',
  '凹透镜',
  '光屏',
] as const;
export type LightPart = (typeof lightParts)[number];
export interface LightSetup {
  parts: LightPart[];
  // 滑座保留上次刻度。焦距在滑块上按绝对值选择，计算时由镜片决定符号。
  rail: Rail;
}
export const lightPresets = {
  focus: '自由调焦',
  equal: '等大实像',
  virtual: '放大镜',
  diverge: '凹透镜',
};
export type LightPreset = keyof typeof lightPresets;
const lenses = ['凸透镜', '凹透镜'];

export function lightSetup(id: LightPreset = 'focus'): LightSetup {
  const rail = initialRail();
  switch (id) {
    case 'diverge':
      rail.screen = 65;
      break;
    case 'equal':
      rail.source = 30;
      rail.screen = 70;
      break;
    case 'virtual':
      rail.source = 42;
      break;
  }
  return {
    rail,
    parts: [
      '光具座',
      '发光字母',
      id === 'diverge' ? '凹透镜' : '凸透镜',
      '光屏',
    ],
  };
}

export function toggleLight(setup: LightSetup, name: LightPart): LightSetup {
  const selected = new Set(setup.parts);
  if (!selected.delete(name)) {
    if (lenses.includes(name)) {
      selected.delete('凸透镜');
      selected.delete('凹透镜');
    }
    selected.add(name);
  }
  return { ...setup, parts: lightParts.filter((item) => selected.has(item)) };
}

export function lightFromShelf(picked: string[]): LightSetup | undefined {
  if (!lightParts.some((name) => picked.includes(name))) {
    return;
  }
  const lens = picked.findLast((name) => lenses.includes(name));
  const parts = lightParts.filter((name) => {
    if (lenses.includes(name)) {
      return name === lens;
    }
    return (
      picked.includes(name) || (name === '发光字母' && picked.includes('光源'))
    );
  });
  return { parts, rail: initialRail() };
}

export function lightLink({ parts, rail }: LightSetup) {
  const bits = lightParts.map((name) => Number(parts.includes(name))).join('');
  return ['#diy/light', bits, rail.source, rail.lens, rail.screen, rail.f].join(
    '/',
  );
}

export function parseLight(route: string): LightSetup {
  const [section, bench, key = '', ...args] = route.split('/');
  if (section !== 'diy' || bench !== 'light') {
    return lightSetup();
  }
  if (!args.length && Object.hasOwn(lightPresets, key)) {
    return lightSetup(key as LightPreset);
  }
  const [source = -1, lens = -1, screen = -1, f = -1] = args.map(Number);
  if (
    !/^[01]{5}$/.test(key) ||
    key.slice(2, 4) === '11' ||
    args.length !== 4 ||
    !args.every((n) => /^(?:0|[1-9]\d{0,2})(?:\.5)?$/.test(n)) ||
    source + separation > lens ||
    lens + separation > screen ||
    screen > maximum ||
    !Number.isInteger(f) ||
    f < 4 ||
    f > 20
  ) {
    return lightSetup();
  }
  return {
    parts: lightParts.filter((_, i) => key[i] === '1'),
    rail: { ...initialRail(), source, lens, screen, f },
  };
}

export function lightModel({ parts, rail }: LightSetup) {
  const concave = parts.includes('凹透镜');
  const lens = concave || parts.includes('凸透镜');
  const screen = parts.includes('光屏');
  const missing: string[] = [];
  if (!parts.includes('光具座')) {
    missing.push('光具座');
  }
  if (!parts.includes('发光字母')) {
    missing.push('发光字母');
  }
  if (!lens) {
    missing.push('一片透镜');
  }
  if (missing.length) {
    return {
      title: '等待装配',
      hint: '请装上' + missing.join('、') + '。光屏只用来接收实像。',
      state: '光路未搭好',
      image: null,
    };
  }

  const signed = { ...rail, f: concave ? -rail.f : rail.f };
  const result = observe(signed);
  const virtual = result.v !== null && result.v < 0;
  // 原观察台只装凸透镜，凹透镜的虚像总是缩小，不能沿用凸透镜的放大结论。
  const title = concave ? '正立缩小虚像' : result.nature;
  let state = result.state;
  let hint = explain(signed);
  if (virtual) {
    state = '无法在屏上成清晰像';
  }
  if (!screen) {
    state = '未安装光屏';
    if (result.v !== null && result.v > 0 && !result.out) {
      hint =
        '出射光会聚在 ' +
        cm(rail.lens + result.v) +
        ' 刻度。加上光屏，到这里接住实像。';
    }
  }
  if (result.v !== null && result.v > 0 && result.v < separation - 0.25) {
    if (screen) {
      state = '成像位置在滑座间隙内';
    }
    hint =
      '理论像距只有 ' +
      cm(result.v) +
      '，两滑座最少间隔 ' +
      cm(separation) +
      '。请增大焦距或缩短物距再调焦。';
  }
  return {
    title,
    state,
    hint,
    image: {
      rail: signed,
      virtual,
      focused: screen && result.focused,
      u: result.u,
      v: result.v,
      m: result.m,
    },
  };
}
