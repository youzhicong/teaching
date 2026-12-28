import { MathUtils, Vector3 } from 'three';

export const shapes = { space: '不全共面', plane: '共面不共线', line: '共线' };
export const molecules = {
  ethane: {
    name: '乙烷',
    formula: 'C₂H₆',
    order: 1,
    shape: 'space',
    angle: 109.5,
  },
  ethene: {
    name: '乙烯',
    formula: 'C₂H₄',
    order: 2,
    shape: 'plane',
    angle: 120,
  },
  ethyne: {
    name: '乙炔',
    formula: 'C₂H₂',
    order: 3,
    shape: 'line',
    angle: 180,
  },
} as const;
export type Kind = keyof typeof molecules;
export type Shape = keyof typeof shapes;
export type Order = 1 | 2 | 3;
export interface Setup {
  kind: Kind;
  order: Order;
  left: number;
  right: number;
  twist: number;
}
export interface Entry extends Setup {
  angle: number;
  shape: Shape;
  slot: number;
  group: string;
  reason: string;
}

export const orders = { 1: '单键', 2: '双键', 3: '三键' };
export const byOrder = { 1: 'ethane', 2: 'ethene', 3: 'ethyne' } as const;

export function setup(s: Setup): Setup {
  const { kind, order, left, right, twist } = s;
  return { kind, order, left, right, twist: order === 1 ? twist : 0 };
}
export function fresh(kind: Kind): Setup {
  const { order } = molecules[kind];
  return {
    kind,
    order,
    left: 4 - order,
    right: 4 - order,
    twist: order === 1 ? 60 : 0,
  };
}
export function blank(kind: Kind): Setup {
  return { kind, order: 1, left: 0, right: 0, twist: 60 };
}
export function fill(s: Setup): Setup {
  return setup({ ...s, left: 4 - s.order, right: 4 - s.order });
}

export function inspect(s: Setup) {
  const left = s.order + s.left;
  const right = s.order + s.right;
  const balanced = left === 4 && right === 4;
  const matches = balanced && s.order === molecules[s.kind].order;
  return { left, right, balanced, matches };
}

// 左右碳位于 x 轴上。单键用正四面体精确夹角，双键两端在同一平面，三键沿轴线。
// 超出四价的氢只在结构草图中标记，避免伪造多配位碳的稳定空间结构。
export function hydrogens(s: Setup, side: -1 | 1) {
  const total = 4 - s.order;
  const count = Math.min(side < 0 ? s.left : s.right, total);
  const offset = side === 1 && s.order === 1 ? MathUtils.degToRad(s.twist) : 0;
  const x = side / total;
  const radius = Math.sqrt(1 - x * x);
  return Array.from({ length: count }, (_, i) => {
    const phase = offset + (2 * Math.PI * i) / total;
    return new Vector3(x, radius * Math.cos(phase), radius * Math.sin(phase));
  });
}
export function settings(s: Setup) {
  const twist = s.order === 1 ? ' · 扭转 ' + s.twist + '°' : '';
  return (
    molecules[s.kind].name +
    ' · ' +
    orders[s.order] +
    ' · 左右接氢 ' +
    s.left +
    ' / ' +
    s.right +
    twist
  );
}
export function evidence(s: Setup) {
  const info = inspect(s);
  if (!info.balanced) {
    return '成键数 ' + info.left + ' / ' + info.right + ' · 仅为草图';
  }
  const m = molecules[byOrder[s.order]];
  return (
    m.name + ' ' + m.formula + ' · ' + shapes[m.shape] + ' · ' + m.angle + '°'
  );
}
export function prediction(row: Entry) {
  return shapes[row.shape] + ' · H–C–C ' + row.angle + '°';
}
export function explain(s: Setup) {
  const { left, right, balanced, matches } = inspect(s);
  const target = molecules[s.kind];
  if (matches) {
    if (s.order === 1) {
      if (s.twist % 120 === 0) {
        return '沿碳轴看，前后氢的投影重合。转动右端，看看被遮住的氢。';
      }
      return '绕单键转动只改变两端的相对取向，每个碳周围仍是四面体取向。';
    }
    return s.order === 2
      ? '双键两端各有两个氢。六个原子共面，侧看会投影成一条线。'
      : '三键两端各剩一个位置接氢，四个原子在同一直线上。';
  }
  if (balanced) {
    return (
      '两个碳都满足四价，但搭出的是' +
      molecules[byOrder[s.order]].name +
      '。请保持目标' +
      target.formula +
      '的氢数再选键。'
    );
  }
  if (s.left + s.right === (4 - target.order) * 2 && s.left !== s.right) {
    return '氢的总数正确，左右分配不对。检查每个碳，不能只看分子式。';
  }
  if (s.left === 4 - target.order && s.right === s.left) {
    const word = s.order < target.order ? '少' : '多';
    return (
      '两个碳各' +
      word +
      '了 ' +
      Math.abs(s.order - target.order) +
      ' 个键。保持氢数不变，试着改成' +
      orders[target.order] +
      '。'
    );
  }
  function hint(n: number) {
    if (n === 4) {
      return '刚好四键';
    }
    const word = n < 4 ? '少' : '多';
    return word + Math.abs(n - 4) + '个键';
  }
  return (
    '左碳' +
    hint(left) +
    '，右碳' +
    hint(right) +
    '。双键按两个、三键按三个计入成键数。'
  );
}
export function evaluate(row: Entry) {
  const m = molecules[row.kind];
  const { matches } = inspect(row);
  const shapeOK = row.shape === m.shape;
  const angleOK = Math.abs(row.angle - m.angle) <= 1;
  const correct = matches && shapeOK && angleOK;
  const tips: string[] = [];
  if (!matches || correct) {
    tips.push(explain(row));
  }
  if (!shapeOK) {
    if (row.kind === 'ethene' && row.shape === 'line') {
      tips.push('侧看投影共线。转回正视，乙烯六个原子共面但不共线。');
    } else {
      tips.push(m.name + '的全部原子' + shapes[m.shape] + '。');
    }
  }
  if (!angleOK) {
    tips.push('目标 H–C–C 键角约 ' + m.angle + '°，在中间的碳处量角。');
  }
  return { matches, shapeOK, angleOK, correct, feedback: tips.join('') };
}
export function verdict(row: Entry) {
  const r = evaluate(row);
  if (!r.matches) {
    return '先检查搭建';
  }
  if (!r.shapeOK) {
    return '再看空间构型';
  }
  return r.correct ? '结构与判断正确' : '再看键角';
}
export function compare(a: Entry, b: Entry) {
  const x = inspect(a);
  const y = inspect(b);
  if (a.kind !== b.kind) {
    if (x.matches && y.matches) {
      return '碳碳键每增加一级，每个碳少接一个氢。把两个模型转到同一视角，比较 H–C–C 键角。';
    }
    return '两组目标不同，先分别按四价检查，再比较空间结构。';
  }
  if (a.left === b.left && a.right === b.right && a.order !== b.order) {
    return '接氢数相同，碳碳键级不同。每增加一根键，两个碳的成键数各加一。';
  }
  if (
    a.order === b.order &&
    a.left + a.right === b.left + b.right &&
    a.left !== b.left
  ) {
    return '氢的总数相同，分配不同。分别数两端碳的键，检查是否都为四价。';
  }
  if (!x.balanced || !y.balanced) {
    return '对照左右成键数，先改正欠键或超出四价的草图，再判断构型。';
  }
  if (!x.matches || !y.matches) {
    return '两个碳都满足四价，还要核对搭出的分子式是否与目标相符。';
  }
  if (a.twist !== b.twist) {
    return '绕碳碳单键转动改变相对取向，分子式、连接方式和 H–C–C 键角保持不变。';
  }
  return '两组搭建相同。从正面和侧面分别观察，核对投影与空间构型的区别。';
}
