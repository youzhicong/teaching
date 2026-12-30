import type { Action, Flask } from '../flask/model';
import type { LabNote } from './notebook';

import { topics } from '../course/catalog';
import {
  capacity,
  drop,
  fixed,
  operate,
  positions,
  prepare,
  read,
  sight,
} from '../flask/model';
import { kit } from './kits';

export const volumetricParts = kit('molar');
const topic = topics.molar;
if (!topic) {
  throw new Error('缺少定容与物质的量浓度课例');
}
export const amountAxis = topic.x;
export const volumeAxis = topic.y;
const concentrationOf = topic.read;
const initialAmount = read(prepare()).residue;
export interface Volumetric {
  amount: number;
  volume: number;
  parts: string[];
}
export function volumetricSetup(): Volumetric {
  return {
    amount: amountAxis[4],
    volume: volumeAxis[4],
    parts: [...volumetricParts],
  };
}
export function volumetricLink(s: Volumetric) {
  const mask = volumetricParts.map((p) => Number(s.parts.includes(p))).join('');
  return ['#diy/volumetric', mask, s.amount, s.volume].join('/');
}
function supported(amount: number, volume: number) {
  return (
    Number.isInteger(amount) &&
    amount >= amountAxis[2] &&
    amount <= amountAxis[3] &&
    Number.isInteger(volume) &&
    volume >= volumeAxis[2] &&
    volume <= volumeAxis[3] &&
    (volume - volumeAxis[2]) % (volumeAxis[5] ?? 1) === 0
  );
}
export function volumetricFromLesson(scene: string, a: number, b: number) {
  if (scene !== 'molar' || !supported(a, b)) {
    return '';
  }
  return volumetricLink({ ...volumetricSetup(), amount: a, volume: b });
}
export function volumetricFromShelf(picked: string[]) {
  if (
    !picked.includes('容量瓶') &&
    !(picked.includes('溶质卡') && picked.includes('烧杯'))
  ) {
    return;
  }
  return volumetricLink({
    ...volumetricSetup(),
    parts: volumetricParts.filter((p) => picked.includes(p)),
  });
}
function decode(route: string): undefined | Volumetric {
  const [, , mask = '', n, v] = route.split('/');
  const amount = Number(n);
  const volume = Number(v);
  if (!supported(amount, volume)) {
    return;
  }
  const s = {
    amount,
    volume,
    parts: volumetricParts.filter((_, i) => mask[i] === '1'),
  };
  if (volumetricLink(s) === '#' + route) {
    return s;
  }
}
export function parseVolumetric(route: string) {
  return decode(route) ?? volumetricSetup();
}
export function validVolumetricLink(url: string) {
  return (
    url.startsWith('#diy/volumetric/') &&
    decode(url.slice(1))?.parts.length === volumetricParts.length
  );
}
export function volumetricCondition(url: string) {
  const s = decode(url.slice(1));
  return s ? '溶质 ' + s.amount + ' mmol · 定容至 ' + s.volume + ' mL' : '';
}
export function volumetricSample(url: string) {
  const s = parseVolumetric(url.slice(1));
  return {
    fixed: '完全转移 · 平视定容 · 混匀',
    inputs: [
      { name: amountAxis[0], unit: amountAxis[1], value: s.amount },
      { name: volumeAxis[0], unit: volumeAxis[1], value: s.volume },
    ],
    outputs: [
      {
        name: '物质的量浓度',
        unit: 'mol/L',
        digits: 5,
        value: concentrationOf(s.amount, s.volume),
      },
    ],
  };
}

export type DosingAction = Exclude<Action, { kind: 'add' }>;
// 沿用原课例容量瓶的杯壁挂液模型。进入瓶颈后，按相对刻线的滴数换算实际体积。
export function atNeck(f: Flask) {
  return f.volume >= capacity - 1;
}
export function dose(f: Flask, action: DosingAction): Flask {
  if (f.removed || (action.kind === 'remove' && f.eye)) {
    return f;
  }
  if (!atNeck(f) && ['align', 'drop', 'mix', 'remove'].includes(action.kind)) {
    return f;
  }
  if (action.kind === 'drop' && f.volume >= capacity + 1) {
    return f;
  }
  return operate(f, action);
}
export function readVolumetric(s: Volumetric, f: Flask) {
  const r = read(f);
  const volume = atNeck(f)
    ? s.volume + r.drops * drop
    : (s.volume * f.volume) / capacity;
  const residue = (s.amount * r.residue) / initialAmount;
  const transferred = s.amount - residue;
  // 摇匀后吸走的是等浓度溶液，带走的溶质与吸走的体积成正比。
  const loss = f.removed
    ? (transferred * f.removed) / (s.volume + f.removed)
    : 0;
  const amount = transferred - loss;
  const concentration = volume ? concentrationOf(amount, volume) : 0;
  const delta = concentration - concentrationOf(s.amount, s.volume);
  let bias = '与目标相同';
  if (Math.abs(delta) > 1e-10) {
    bias = delta > 0 ? '偏高' : '偏低';
  }
  return {
    volume,
    amount,
    residue,
    loss,
    concentration,
    bias,
    apparent: positions[r.apparent],
    canAlign: r.apparent === 0,
    drops: r.drops,
    ready: r.ok && !f.eye && s.parts.length === volumetricParts.length,
  };
}

export function checkVolumetric(
  s: Volumetric,
  f: Flask,
  answer: number | string,
): { hint: string; note?: LabNote } {
  const r = readVolumetric(s, f);
  if (s.parts.length !== volumetricParts.length) {
    return { hint: '先补齐器材，再开始转移。' };
  }
  if (f.cup === 'full') {
    return { hint: '样液已在烧杯中溶解、冷却。用玻璃棒引流转移，观察烧杯壁。' };
  }
  if (!atNeck(f)) {
    return {
      hint:
        f.cup === 'film'
          ? '杯壁还挂着少量溶液。洗涤烧杯和玻璃棒，把洗液一起转入瓶中。'
          : '洗液已全部转入。用洗瓶加水至接近刻线，改用滴管微调。',
    };
  }
  if (f.removed) {
    return {
      hint:
        '吸回刻线带走了 ' +
        fixed(r.loss, 5) +
        ' mmol 溶质。浓度保持不变，需要重新配制。',
    };
  }
  if (f.eye) {
    return {
      hint:
        sight(f.eye) +
        '时看起来' +
        r.apparent +
        '。切回平视，检查凹液面最低点。',
    };
  }
  if (r.drops > 0) {
    return {
      hint: f.mixed
        ? '已超过刻线。模拟吸出混合液，看能否挽回浓度，或直接重新配制。'
        : '已超出刻线 ' +
          r.drops +
          ' 滴。可以摇匀观察误差，正确做法是重新配制。',
    };
  }
  if (r.drops < 0) {
    return { hint: '液面低于刻线。逐滴加水，或按当前视线对线，再塞紧摇匀。' };
  }
  if (!f.mixed) {
    return { hint: '凹液面最低点与刻线相切。塞紧瓶塞，倒转摇匀。' };
  }
  if (f.cup === 'film') {
    return {
      hint:
        '漏洗使 ' +
        fixed(r.residue, 4) +
        ' mmol 溶质留在烧杯和玻璃棒上。请重新配制。',
    };
  }
  if (!String(answer).trim()) {
    return { hint: '用瓶中溶质的物质的量除以溶液总体积，计算物质的量浓度。' };
  }
  if (
    !Number.isFinite(Number(answer)) ||
    Math.abs(Number(answer) - r.concentration) > 0.00000501
  ) {
    return {
      hint: '检查单位换算，mmol ÷ mL 与 mol ÷ L 数值相同。结果至少保留五位小数或填准确值。',
    };
  }
  const url = volumetricLink(s);
  return {
    hint: '浓度正确。固定溶质的物质的量，换一只不同容积的瓶子试试。',
    note: {
      url,
      condition: volumetricCondition(url),
      result:
        '完全转移 · 平视定容 · 混匀 · 浓度 ' +
        Number(fixed(r.concentration, 5)) +
        ' mol/L',
    },
  };
}
