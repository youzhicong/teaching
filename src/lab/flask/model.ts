import { topics } from '../course/catalog';

export const capacity = 250;
export const drop = 0.05;
export const limit = 253;
export const tasks = [
  [
    '完整配制',
    '把 25.00 mmol 溶质全部转入，配成 250 mL 溶液。怎样保证溶质不损失？',
  ],
  ['烧杯残留', '烧杯壁还留有溶液。如果直接加水至刻线，配出的浓度会怎样？'],
  ['视线偏差', '仰视或俯视时看似对准刻线，改成平视后，液面会在哪里？'],
  ['过线补救', '先加 2.00 mL 水，摇匀后吸回刻线。体积恢复了，溶质也都在吗？'],
] as const;
export const positions = ['低于刻线', '恰在刻线', '高于刻线'] as const;
export type Eye = -1 | 0 | 1;
export type Answer =
  { amount: number; concentration: number } | { drops: number; side: number };
export interface Flask {
  task: number;
  basic: boolean;
  eye: Eye;
  aligned?: Eye;
  cup: 'empty' | 'film' | 'full';
  volume: number;
  mixed: boolean;
  removed: number;
  loss: number;
  answer?: Answer;
}
export type Action =
  | { eye: Eye; kind: 'eye' }
  | { kind: 'add'; ml: number }
  | {
      kind: 'align' | 'drop' | 'fill' | 'mix' | 'remove' | 'transfer' | 'wash';
    };
export function prepare(task = 0, basic = false): Flask {
  const f: Flask = {
    task,
    basic,
    eye: 0,
    cup: 'full',
    volume: 0,
    mixed: false,
    removed: 0,
    loss: 0,
  };
  if (task === 1) {
    return { ...f, cup: 'film', volume: 122.5 };
  }
  if (task >= 2) {
    return { ...f, cup: 'empty', volume: 249, eye: task === 2 ? -1 : 0 };
  }
  return f;
}
export function sight(eye: Eye) {
  if (eye > 0) {
    return '俯视';
  }
  return eye < 0 ? '仰视' : '平视';
}
export function fixed(value: number, digits = 2) {
  return value.toFixed(digits);
}
// 视差放大示意。俯视时视线在靠近观察者的瓶壁上交于较高处。
export function target(eye: Eye) {
  return capacity - eye * 0.5;
}
export function read(f: Flask) {
  let residue = 0;
  if (f.cup === 'full') {
    residue = 25;
  } else if (f.cup === 'film') {
    residue = 0.5;
  }
  const amount = 25 - residue - f.loss;
  const volume = f.volume;
  const concentration = volume
    ? (topics.molar?.read(amount, volume) ?? amount / volume)
    : 0;
  const drops = Math.round((volume - capacity) / drop);
  const side = Math.sign(drops) + 1;
  const apparent = Math.sign(volume - target(f.eye)) + 1;
  const ok = !drops && !residue && !f.loss && f.mixed;
  return { residue, amount, volume, concentration, drops, side, apparent, ok };
}
export function addWater(f: Flask, ml: number) {
  const units = Math.round(ml / drop);
  if (
    !Number.isFinite(ml) ||
    units <= 0 ||
    Math.abs(ml - units * drop) > 1e-8 ||
    !f.volume
  ) {
    return f;
  }
  const volume = Number((f.volume + ml).toFixed(2));
  if (volume > limit) {
    return f;
  }
  return { ...f, volume, mixed: false, answer: undefined };
}
export function operate(f: Flask, a: Action): Flask {
  switch (a.kind) {
    case 'add':
      return addWater(f, a.ml);
    case 'align': {
      if (f.volume < 247) {
        return f;
      }
      const next = addWater(f, target(f.eye) - f.volume);
      return next === f ? f : { ...next, aligned: f.eye };
    }
    case 'drop':
      return addWater(f, drop);
    case 'eye': {
      if (![-1, 0, 1].includes(a.eye) || a.eye === f.eye) {
        return f;
      }
      return { ...f, eye: a.eye };
    }
    case 'fill':
      return addWater(f, 249 - f.volume);
    case 'mix':
      return !f.volume || f.mixed ? f : { ...f, mixed: true };
    case 'remove': {
      if (!f.mixed || f.volume <= capacity) {
        return f;
      }
      const removed = f.volume - capacity;
      return {
        ...f,
        volume: capacity,
        removed: Number((f.removed + removed).toFixed(2)),
        loss: f.loss + removed * read(f).concentration,
        answer: undefined,
      };
    }
    case 'transfer': {
      if (f.cup !== 'full') {
        return f;
      }
      // 125 mL 均匀样液中有 25 mmol 溶质。示意杯壁挂液 2.5 mL。
      return { ...f, cup: 'film', volume: 122.5, answer: undefined };
    }
    case 'wash': {
      if (f.cup !== 'film' || f.volume + 17.5 > limit) {
        return f;
      }
      // 合并多次洗液的理想化结果，15 mL 水带回 2.5 mL 挂液。
      return {
        ...f,
        cup: 'empty',
        volume: f.volume + 17.5,
        mixed: false,
        answer: undefined,
      };
    }
  }
}
export function response(f: Flask) {
  const a = f.answer;
  if (!a) {
    return '';
  }
  const t = read(f);
  if ('side' in a) {
    if (a.side !== t.side) {
      return '切回平视，比较凹液面最低点和刻线。';
    }
    if (a.drops !== Math.abs(t.drops)) {
      return '每滴按 0.05 mL 算，注意相差的滴数取绝对值。';
    }
    return (
      '判断正确 · 平视时' + positions[t.side] + '，相差 ' + a.drops + ' 滴'
    );
  }
  if (Math.abs(a.amount - t.amount) > 0.000501) {
    return '再算溶质，扣掉杯壁残留和吸出液中的溶质。';
  }
  if (Math.abs(a.concentration - t.concentration) > 0.00000501) {
    return '再算浓度，用瓶中 mmol 数除以溶液实际 mL 数。';
  }
  return '两项正确 · ' + bias(f);
}
export function bias(f: Flask) {
  if (!f.volume) {
    return '尚未转移';
  }
  const delta = read(f).concentration - 0.1;
  if (Math.abs(delta) < 1e-10) {
    return '浓度与目标相同';
  }
  return delta < 0 ? '浓度偏低' : '浓度偏高';
}
export function advice(f: Flask, show = true) {
  const t = read(f);
  if (!f.volume) {
    return '点「转入样液」，观察烧杯壁上是否有残留。';
  }
  if (f.removed) {
    if (f.basic) {
      return '吸出的是溶液，里面也有溶质。即使液面回到刻线，仍需重新配制。';
    }
    if (!show) {
      return (
        '累计吸出 ' +
        fixed(f.removed) +
        ' mL 混合液。瓶中还剩多少溶质？浓度会变吗？'
      );
    }
    return (
      '吸出 ' +
      fixed(f.removed) +
      ' mL 混合液，带走 ' +
      fixed(f.loss, 4) +
      ' mmol 溶质。每次吸出前后浓度不变，需重新配制。'
    );
  }
  if (f.cup === 'film') {
    if (f.volume + 17.5 > limit) {
      return '杯壁仍有 0.50 mmol 溶质，已经没有足够空间合并洗液。复位后先洗涤再补水。';
    }
    return '原杯还留有 2.50 mL 样液。可以先洗涤，也可以直接加水，比较两种做法。';
  }
  if (f.eye && t.apparent === 1) {
    return (
      sight(f.eye) +
      '时看似对线。拖动眼睛回到平视，看看液面是否真的与刻线相切。'
    );
  }
  if (t.drops > 0) {
    return f.mixed
      ? '已超过刻线。试着吸回刻线，看看能否恢复原来的溶质总量。'
      : '已超过刻线。先摇匀再模拟吸出，观察为什么需要重新配制。';
  }
  if (t.drops < 0) {
    if (f.task === 3 && f.volume === 249) {
      return '先加 2.00 mL 水，观察过线后能否用吸管补救。';
    }
    return f.volume < 247
      ? '先加至接近刻线，再在右侧放大区观察凹液面。'
      : '可上下拖动眼睛。按当前视线定容，或用滴管逐滴微调。';
  }
  if (!f.mixed) {
    return '液面已到刻线。盖上瓶塞并摇匀，使各处的浓度一致。';
  }
  return '液面、溶质总量和混匀状态都符合要求。换一种视线再比较。';
}
