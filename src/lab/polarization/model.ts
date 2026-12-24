import { topics } from '../course/catalog';
import { numberText } from '../course/topic';

export type Placement = 'after' | 'between' | 'out';
export type Axis = 'angle' | 'middle';
export interface Setup {
  angle: number;
  middle: number;
  placement: Placement;
  source: number;
  natural: boolean;
}
export const predictions = ['熄灭', '减弱', '不变'] as const;
export type Prediction = (typeof predictions)[number];
export interface Entry extends Setup {
  group: string;
  answer: number;
  prediction: Prediction;
  reason: string;
}
export const placements: { key: Placement; name: string }[] = [
  { key: 'out', name: '取下附加片' },
  { key: 'between', name: '插在中间' },
  { key: 'after', name: '移到最后' },
];
export function fresh(): Setup {
  return { angle: 90, middle: 45, placement: 'out', source: 8, natural: false };
}
// 复用原课例的马吕斯定律。理想偏振片正交时精确消光，平行时光强不变。
function transmit(input: number, angle: number) {
  const gap = Math.abs(angle) % 180;
  if (gap === 90 || !input) {
    return 0;
  }
  if (!gap) {
    return input;
  }
  return (
    topics.polarization?.read(gap, input) ??
    input * Math.cos((Math.PI * gap) / 180) ** 2
  );
}
export function levels(s: Setup): [number, number, number, number] {
  const first = s.natural ? s.source / 2 : s.source;
  const secondAngle = s.placement === 'between' ? s.middle : s.angle;
  const second = transmit(first, secondAngle);
  if (s.placement === 'out') {
    return [s.source, first, first, second];
  }
  return [s.source, first, second, transmit(second, s.middle - s.angle)];
}
export function output(s: Setup) {
  return levels(s)[3];
}
export function brightness(s: Setup): Prediction {
  const [, first, , final] = levels(s);
  if (!final) {
    return '熄灭';
  }
  return final === first ? '不变' : '减弱';
}
export function show(value: number) {
  return numberText(value);
}
export function gaps(s: Setup) {
  if (s.placement === 'out') {
    return [s.angle];
  }
  return [
    s.placement === 'between' ? s.middle : s.angle,
    Math.abs(s.angle - s.middle),
  ];
}
export function equation(s: Setup) {
  const factors = [String(s.source)];
  if (s.natural) {
    factors.push('½');
  }
  for (const gap of gaps(s)) {
    factors.push('cos²(' + gap + '°)');
  }
  return 'I = ' + factors.join(' × ') + ' ≈ ' + show(output(s));
}
export function settings(s: Setup) {
  const source = s.natural ? '自然光' : '水平线偏振光';
  const analyser = '检偏片 ' + s.angle + '°';
  const extra = '附加片 ' + s.middle + '°';
  const path = [source + ' ' + s.source, '起偏片 0°'];
  if (s.placement === 'between') {
    path.push(extra);
  }
  path.push(analyser);
  if (s.placement === 'after') {
    path.push(extra);
  }
  return path.join(' → ');
}
export function describe(s: Setup) {
  const [, first, second, final] = levels(s);
  const initial = s.natural ? '起偏后减半为 ' + show(first) + '。' : '';
  if (!final) {
    if (s.placement === 'after' && s.angle === 90) {
      return (
        initial +
        '光先被正交的检偏片挡住，后面的附加片收不到光。把附加片移到中间，调成 45° 再试。'
      );
    }
    if (s.placement === 'out') {
      return (
        initial +
        '两片透振轴正交，理想情况下完全消光。试着在中间插入 45° 的附加片。'
      );
    }
    if (!second) {
      return initial + '前两片透振轴正交，第二片后已没有透射光。';
    }
    return initial + '最后两片透振轴正交，最后一片挡住了透射光。';
  }
  if (s.placement === 'between' && s.angle === 90) {
    return (
      initial +
      '附加片改变了透射光的偏振方向。两次都能透过一部分光，最终强度为 ' +
      show(final) +
      '。'
    );
  }
  if (final === first) {
    return initial + '各片透振轴平行，起偏后的光强保持不变。';
  }
  return (
    initial +
    '逐片计算相邻透振轴夹角，每经过一片都要用上一片的出射强度乘以 cos²θ。'
  );
}
function close(a: number, b: number) {
  return Math.abs(a - b) <= 0.005000001;
}
export function evaluate(s: Setup, answer: number, prediction: Prediction) {
  const [, first, second, final] = levels(s);
  const amountOK =
    Number.isFinite(answer) &&
    answer >= 0 &&
    answer <= first &&
    close(answer, final);
  const predictionOK = prediction === brightness(s);
  let hint = '';
  if (!amountOK) {
    if (s.natural && close(answer, final * 2)) {
      hint = '自然光经过第一片时，强度先减半。';
    } else if (
      s.placement !== 'out' &&
      close(answer, transmit(first, s.angle))
    ) {
      hint = '检查附加片的位置，不能只看最初两片的夹角。';
    } else if (s.placement !== 'out' && close(answer, second)) {
      hint = '你读到的是第二处的光强，还要考虑最后一片。';
    } else if (
      s.placement === 'out' &&
      close(answer, Math.sqrt(final * first))
    ) {
      hint = '投影得到的是振幅比例，计算强度要把余弦平方。';
    } else if (answer > first) {
      hint = '理想偏振片不会增加入射光的强度。';
    }
  }
  if (final > 0 && final < 0.005) {
    hint += '保留两位会写成 0.00，但仍有微弱透射光。';
  }
  return {
    amountOK,
    predictionOK,
    pass: amountOK && predictionOK,
    message: hint + describe(s),
  };
}
export function compare(a: Setup, b: Setup) {
  const factors: string[] = [];
  if (a.natural !== b.natural) {
    factors.push('natural');
  }
  if (a.source !== b.source) {
    factors.push('source');
  }
  if (a.angle !== b.angle) {
    factors.push('angle');
  }
  if (a.placement !== b.placement) {
    factors.push('placement');
  }
  if (a.placement !== 'out' && b.placement !== 'out' && a.middle !== b.middle) {
    factors.push('middle');
  }
  if (!factors.length) {
    return '两组装置条件相同。对照学生的预测与计算，找到分歧所在。';
  }
  if (factors.length > 1) {
    return '两组改变了多个条件。恢复一组摆法，每次只改一个条件，再比较亮度。';
  }
  const same = Math.abs(output(a) - output(b)) < 1e-10;
  switch (factors[0]) {
    case 'natural':
      return same
        ? '两组都有正交的相邻透振轴，换光源后仍然消光。'
        : '保持光源强度与各片角度相同，自然光通过第一片后强度减半，屏上强度也减半。';
    case 'placement':
      if (a.angle === 90 && !same) {
        return '保持起偏片与检偏片正交。只有把附加片放在两者之间，才有机会让光透过检偏片。';
      }
      return same
        ? '摆放方式不同，屏上强度相同。比较每一片后的读数，找出原因。'
        : '相邻透振轴的夹角改变了。沿光路逐片比较，找出从哪一步开始不同。';
    case 'source':
      return same
        ? '两组都消光，增加光源强度也无法使光穿过正交的两片。'
        : '光路不变，屏上强度与光源强度成正比。';
    default:
      return same
        ? '两个角度得到相同的屏上强度。比较两条曲线上的标记，检查相邻夹角。'
        : '只改变一片的角度。沿光路观察它和相邻偏振片的夹角。';
  }
}
export function series(s: Setup, axis: Axis) {
  return Array.from({ length: 181 }, (_, i) => output({ ...s, [axis]: i }));
}
