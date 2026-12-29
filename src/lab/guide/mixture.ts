import { colorNames, litmus, paperColor, phenol } from '../colorimetry/colors';
import { bandOf, phFromNet } from '../colorimetry/model';
import { topics } from '../course/catalog';
import { shown } from '../course/topic';

// 链接按此顺序编码，后加的器材应追加到末尾。
export const tools = [
  '水',
  '食盐',
  '酸碱样品',
  '胶头滴管',
  '指示剂',
  'pH试纸',
  'pH计',
  '被测物',
  '弹簧测力计',
  '电子天平',
] as const;
export type Tool = (typeof tools)[number];
// 以 0.1 演示秒为一步，分别保留经过的时间和其中使用玻璃棒的时间。
export interface Dissolution {
  elapsed: number;
  stirred: number;
}
export interface Mixture {
  tools: Tool[];
  rod?: boolean;
  clock?: Dissolution;
  water: number;
  salt: number;
  // 酸碱体积存为滴数，一滴 0.05 mL，避免浮点误差跨过等量点。
  acid: number;
  base: number;
  mass: number;
  depth: number;
  dye: '石蕊' | '酚酞';
}
export const presets = {
  float: '盐水浮沉',
  stir: '搅拌与溶解',
  salt: '饱和与稀释',
  neutral: '指示剂变色',
  force: '称重测浮力',
  empty: '空烧杯',
};
export type Preset = keyof typeof presets;
export function setup(id: Preset = 'float'): Mixture {
  const initial: Mixture = {
    tools: ['水', '食盐', '被测物', '电子天平'],
    water: 100,
    salt: 0,
    acid: 400,
    base: 0,
    mass: 42,
    depth: 100,
    dye: '石蕊',
  };
  switch (id) {
    case 'empty':
      return { ...initial, tools: [], salt: 10 };
    case 'force':
      return {
        ...initial,
        tools: [...initial.tools, '弹簧测力计'],
        mass: 60,
        depth: 50,
        water: 150,
      };
    case 'neutral':
      return {
        ...initial,
        tools: ['酸碱样品', '胶头滴管', '指示剂', 'pH试纸', 'pH计'],
        base: 399,
      };
    case 'salt':
      return { ...initial, tools: ['水', '食盐', '电子天平'], salt: 45 };
    case 'stir':
      return {
        ...initial,
        salt: 45,
        mass: 44,
        rod: true,
        clock: { elapsed: 0, stirred: 0 },
      };
    default:
      return initial;
  }
}

const substitutes = new Map<string, Tool>([
  ['方块模型', '被测物'],
  ['木块', '被测物'],
  ['测力计', '弹簧测力计'],
  ['蒸馏水', '水'],
  ['电子秤', '电子天平'],
]);
export function fromShelf(picked: string[]) {
  const names = picked.map((p) => substitutes.get(p) ?? p);
  const selected = tools.filter((t) => names.includes(t));
  const rod = picked.some((name) => ['搅拌棒', '玻璃棒'].includes(name));
  if (!rod && !selected.length && !picked.includes('烧杯')) {
    return;
  }
  const mix = setup('empty');
  mix.tools = selected;
  if (rod) {
    mix.rod = true;
    if (canDissolve(mix)) {
      mix.clock = { elapsed: 0, stirred: 0 };
    }
  }
  if (picked.includes('木块') && !picked.includes('被测物')) {
    mix.mass = 28;
  }
  return mix;
}

export function mixtureLink(m: Mixture) {
  const bits = tools.map((t) => Number(m.tools.includes(t))).join('');
  const fields = [
    '#diy/mix',
    bits,
    m.water,
    m.salt,
    m.acid,
    m.base,
    m.mass,
    m.depth,
    Number(m.dye === '酚酞'),
  ];
  if (m.rod || m.clock) {
    fields.push(Number(!!m.rod));
    if (m.clock) {
      fields.push(m.clock.elapsed, m.clock.stirred);
    }
  }
  return fields.join('/');
}

export function parseMixture(route: string): Mixture {
  const [, , bits = '', ...params] = route.split('/');
  if (Object.hasOwn(presets, bits) && !params.length) {
    return setup(bits as Preset);
  }
  const [
    water = 0,
    salt = 0,
    acid = 0,
    base = 0,
    mass = 0,
    depth = 0,
    dye = 0,
    rod = 0,
    elapsed = 0,
    stirred = 0,
  ] = params.map(Number);
  if (
    bits.length !== tools.length ||
    /[^01]/.test(bits) ||
    ![7, 8, 10].includes(params.length) ||
    !params.every(
      (s, i) => /^\d{1,3}$/.test(s) || (i === 1 && /^\d{1,2}\.5$/.test(s)),
    ) ||
    water > 200 ||
    salt > 80 ||
    acid > 800 ||
    base > 800 ||
    mass < 24 ||
    mass > 68 ||
    depth > 100 ||
    dye > 1 ||
    rod > 1 ||
    stirred > elapsed ||
    elapsed > duration ||
    elapsed + 2 * stirred > duration + 2
  ) {
    return setup();
  }
  const mix: Mixture = {
    tools: tools.filter((_, i) => bits[i] === '1'),
    water,
    salt,
    acid,
    base,
    mass,
    depth,
    dye: dye ? '酚酞' : '石蕊',
  };
  if (rod) {
    mix.rod = true;
  }
  if (params.length === 10) {
    if (!canDissolve(mix)) {
      return setup();
    }
    mix.clock = { elapsed, stirred };
  }
  return mix;
}

// 仅演示恒温下的溶解快慢。搅拌时每步等效于静置三步，平衡极限共用课例模型。
const duration = 240;
export function canDissolve(m: Mixture) {
  return (
    m.tools.includes('水') &&
    m.tools.includes('食盐') &&
    !m.tools.includes('酸碱样品') &&
    m.water > 0 &&
    m.salt > 0
  );
}
export function dissolvedFraction(clock: Dissolution) {
  const progress = Math.min(1, (clock.elapsed + 2 * clock.stirred) / duration);
  return 1 - (1 - progress) ** 3;
}
export function advanceDissolution(m: Mixture, ticks = 1) {
  const clock = m.clock;
  if (!clock || !canDissolve(m) || !Number.isInteger(ticks) || ticks <= 0) {
    return;
  }
  const left = duration - clock.elapsed - 2 * clock.stirred;
  if (left > 0) {
    const next = Math.min(ticks, Math.ceil(left / (m.rod ? 3 : 1)));
    clock.elapsed += next;
    if (m.rod) {
      clock.stirred += next;
    }
  }
}

// 20 ℃ 盐水按 Ullmann《Sodium Chloride》表 1、2 线性插值，水取课堂近似值。
// https://www.fisme.science.uu.nl/toepassingen/28121/documents/ullmann_sodium_chloride.pdf#page=3
const densityTable = [
  1, 1.0268, 1.05589, 1.08566, 1.11621, 1.14779, 1.1804, 1.2,
];
function brineDensity(percent: number) {
  const i = Math.min(6, Math.floor(percent / 4));
  const low = densityTable[i] ?? 1;
  const high = densityTable[i + 1] ?? low;
  const upper = i === 6 ? (100 * 36) / 136 : 4 * (i + 1);
  return low + ((high - low) * (percent - 4 * i)) / (upper - 4 * i);
}

export const blockVolume = 40;
export function observe(m: Mixture) {
  const { solubility, solution, buoyancy: lift } = topics;
  if (!solubility || !solution || !lift) {
    throw new Error('缺少溶解度、质量分数或浮力课例模型');
  }
  const has = (name: Tool) => m.tools.includes(name);
  const water = has('水') ? m.water : 0;
  const salt = has('食盐') ? m.salt : 0;
  const acid = has('酸碱样品') ? m.acid : 0;
  const base = has('酸碱样品') ? m.base : 0;
  const solvent = water + (acid + base) / 20;
  const wet = solvent > 0;
  const limit = salt - solubility.read(salt, solvent);
  const fraction = m.clock && canDissolve(m) ? dissolvedFraction(m.clock) : 1;
  const dissolved = limit * fraction;
  const residue = salt - dissolved;
  const percent = wet ? solution.read(dissolved, solvent) : 0;
  const density = brineDensity(percent);
  const volume = (solvent + dissolved) / density;
  const ph = wet ? phFromNet((0.1 * (acid - base)) / (20 * volume)) : undefined;
  const dye = m.dye === '石蕊' ? litmus : phenol;
  const tint = has('指示剂') && ph !== undefined ? dye(ph) : undefined;
  const paper =
    has('pH试纸') && ph !== undefined
      ? {
          name: colorNames[bandOf(ph)],
          band: bandOf(ph),
          color: paperColor(ph),
        }
      : undefined;

  // 等截面方柱占杯截面的三分之一，浸没需要至少两倍柱体积的液体。
  // 绳子只能向上拉。遇到漂浮平衡或杯底时，继续放绳不会再增大排液量。
  const block = has('被测物');
  const spring = has('弹簧测力计') && block;
  const requested = blockVolume * (spring ? m.depth / 100 : 1);
  const displaced = block
    ? Math.min(requested, volume / 2, m.mass / density)
    : 0;
  const buoyancy = lift.read(displaced, density * 1000);
  const weight = block ? m.mass / 100 : 0;
  const tension = spring ? Math.max(0, weight - buoyancy) : 0;
  const load = solvent + salt + (weight - tension) * 100;
  const solidVolume = residue / 2.16;
  const level = solidVolume + volume + displaced;
  const grounded = !spring && weight - buoyancy > 1e-8;
  const suspended =
    !grounded && Math.abs(weight - buoyancy) < 1e-8 && displaced >= blockVolume;
  let motion = '';
  if (block) {
    if (tension > 1e-8) {
      motion = displaced > 0 ? '悬挂浸入' : '悬挂未浸入';
    } else if (volume / 2 < Math.min(blockVolume, m.mass / density)) {
      motion = wet ? '液层浅，触底' : '置于杯底';
    } else if (grounded) {
      motion = '沉底';
    } else {
      motion = suspended ? '悬浮' : '漂浮';
    }
  }
  return {
    wet,
    water,
    salt,
    acid,
    base,
    solvent,
    residue,
    dissolved,
    limit,
    fraction,
    percent,
    density,
    volume,
    ph,
    tint,
    paper,
    block,
    spring,
    displaced,
    buoyancy,
    weight,
    tension,
    load,
    grounded,
    suspended,
    solidVolume,
    level,
    motion,
  };
}
export type Observation = ReturnType<typeof observe>;

export function findings(m: Mixture, r: Observation) {
  const rows: string[] = [];
  if (r.block) {
    rows.push(r.motion, '物块密度 ' + shown(m.mass / blockVolume, 'g/cm³'));
    if (r.wet) {
      rows.push(
        '排开 ' + shown(r.displaced, 'mL'),
        '浮力 ' + shown(r.buoyancy, 'N'),
      );
    }
    if (r.spring) {
      rows.push('拉力 ' + shown(r.tension, 'N'));
    }
  }
  if (r.wet) {
    rows.push(
      '液体密度 ' + shown(r.density, 'g/cm³'),
      '溶液 ' + shown(r.volume, 'mL'),
    );
  }
  if (m.tools.includes('食盐')) {
    if (r.wet) {
      rows.push(
        '盐质量分数 ' + shown(r.percent, '%'),
        '溶解 ' + shown(r.dissolved, 'g'),
      );
    }
    rows.push('未溶 ' + shown(r.residue, 'g'));
  }
  if (r.tint) {
    rows.push(m.dye + '呈' + r.tint.name);
  }
  if (r.paper) {
    rows.push('试纸' + r.paper.name + '，约 ' + r.paper.band);
  }
  if (r.ph !== undefined && m.tools.includes('pH计')) {
    rows.push('pH ' + r.ph.toFixed(2));
  }
  if (m.tools.includes('电子天平')) {
    rows.push('去皮示值 ' + shown(r.load, 'g'));
  }
  return rows;
}
