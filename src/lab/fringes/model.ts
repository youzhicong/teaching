export const lights = [
  { name: '蓝光', nm: 450, colour: 'rgb(70 115 255)' },
  { name: '绿光', nm: 550, colour: 'rgb(83 244 107)' },
  { name: '橙光', nm: 600, colour: 'rgb(255 171 55)' },
  { name: '红光', nm: 650, colour: 'rgb(255 66 58)' },
] as const;
export interface Setup {
  single: boolean;
  light: number;
  distance: number;
  slit: number;
  covered: boolean;
  left: number;
  right: number;
}
export interface Entry extends Setup {
  answer: number;
  count: number;
  reason: string;
  group: string;
}
export const extent = 12;
export const gapWidth = 0.02;
export function fresh(single: boolean): Setup {
  return {
    single,
    light: single ? 2 : 1,
    distance: 1,
    slit: single ? 0.2 : 0.5,
    covered: false,
    left: single ? -3 : -2.2,
    right: single ? 3 : 2.2,
  };
}
export function source(s: Setup) {
  return lights[s.light] ?? lights[0];
}
// 远场、小角度近似。横坐标和缝宽用 mm，屏距用 m，波长用 nm。
export function unit(s: Setup) {
  return (source(s).nm * s.distance) / 1000 / s.slit;
}
export function intensity(s: Setup, x: number) {
  const phase = (Math.PI * x) / unit(s);
  const beta = s.single ? phase : (phase * gapWidth) / s.slit;
  const envelope = beta === 0 ? 1 : (Math.sin(beta) / beta) ** 2;
  if (s.single) {
    return envelope;
  }
  // 以双缝全开时中央强度为 1，遮住一缝后场振幅减半。
  return envelope * (s.covered ? 0.25 : Math.cos(phase) ** 2);
}
export function move(s: Setup, side: 'left' | 'right', x: number) {
  const min = side === 'left' ? -extent : s.left + 0.01;
  const max = side === 'left' ? s.right - 0.01 : extent;
  s[side] = Number(Math.min(max, Math.max(min, x)).toFixed(2));
}
export function span(s: Setup) {
  return Number((s.right - s.left).toFixed(2));
}
export function inferred(s: Setup, count: number) {
  return (span(s) * 1000 * s.slit) / s.distance / (s.single ? 2 : count);
}
export function valid(s: Setup, answer: string, count: string) {
  if (!s.single && s.covered) {
    return true;
  }
  return (
    /^\d{1,5}(?:\.\d{1,3})?$/.test(answer) &&
    Number(answer) > 0 &&
    (s.single || /^[1-9]\d?$/.test(count))
  );
}
export function guide(s: Setup): [number, number] {
  const u = unit(s);
  const n = s.single ? 1 : 2;
  return [-n * u, n * u];
}
export function check(r: Entry) {
  const fail = (title: string, note: string) => ({ pass: false, title, note });
  const u = unit(r);
  const reference = source(r).nm;
  if (!r.single && r.covered) {
    return fail(
      '干涉条纹消失',
      '只剩一缝的衍射光，中央强度降到双缝全开的 1/4。打开被遮住的缝再量相邻亮纹。',
    );
  }
  const i = Math.round(r.left / u);
  const j = Math.round(r.right / u);
  if (r.single) {
    if (Math.abs(r.left + u) > 0.081 || Math.abs(r.right - u) > 0.081) {
      return fail(
        '中央亮纹要量全宽',
        '游标分别对准中央亮纹左右两侧的第一条暗纹。只量从中心到一侧的距离会漏掉一半。',
      );
    }
  } else {
    if (
      Math.abs(r.left - i * u) > Math.min(0.081, u * 0.2) ||
      Math.abs(r.right - j * u) > Math.min(0.081, u * 0.2) ||
      j <= i
    ) {
      return fail(
        '游标没有对准两条亮纹',
        '请把两条游标分别移到不同亮纹的中心。可以借助下方光强曲线找峰顶。',
      );
    }
    if (Math.max(Math.abs(i), Math.abs(j)) * gapWidth >= r.slit) {
      return fail(
        '游标越过了中央衍射包络',
        '外侧条纹可能缺级，请在中央较亮的范围内重新选择两条亮纹。',
      );
    }
    const gaps = j - i;
    if (r.count !== gaps) {
      const tip =
        r.count === gaps + 1 ? '把亮纹条数当成了间隔数' : '请重新数间隔';
      const result = r.count > gaps ? '偏小' : '偏大';
      return fail(
        tip,
        '两端在内共 ' +
          (gaps + 1) +
          ' 条亮纹，只有 ' +
          gaps +
          ' 个间隔。按你填的 ' +
          r.count +
          ' 个间隔计算，波长会' +
          result +
          '。',
      );
    }
  }
  const calc = inferred(r, r.count);
  if (!Number.isFinite(calc) || !Number.isFinite(r.answer) || r.answer <= 0) {
    return fail('请输入有效读数', '请填写正数波长和有效的间隔数。');
  }
  if (Math.abs(r.answer - calc) > 1.001) {
    if (r.single && Math.abs(r.answer - calc * 2) < 2) {
      return fail(
        '漏除了 2',
        '中央亮纹左右对称。用全宽 W 反算时，λ = aW / (2L)。',
      );
    }
    if (Math.abs(r.answer * 1000 - calc) <= 1) {
      return fail('注意波长单位', '你填的是微米数值，换成纳米需要再乘 1000。');
    }
    return fail(
      '代入读数再算一次',
      '按当前游标算得 ' +
        calc.toFixed(1) +
        ' nm。检查单位和公式，再用自己的读数计算。',
    );
  }
  const error = Math.abs(calc - reference) / reference;
  if (error > 0.03) {
    return fail(
      '计算正确，测量偏差超过 3%',
      '本次反算 ' +
        calc.toFixed(1) +
        ' nm。微调两个游标，或拉大测量跨度后再试。',
    );
  }
  return {
    pass: true,
    title: '测量与反算通过',
    note:
      '按读数反算 ' +
      calc.toFixed(1) +
      ' nm，光源设定 ' +
      reference +
      ' nm，相对偏差 ' +
      (error * 100).toFixed(2) +
      '%。',
  };
}
export function compare(a: Entry, b: Entry) {
  if (a.covered !== b.covered) {
    return '遮住一缝后干涉条纹消失，不能继续用双缝间距公式测量。';
  }
  if (a.covered) {
    return '两次都遮住了一缝，请打开双缝后再比较。';
  }
  const changes = [
    a.light !== b.light,
    a.distance !== b.distance,
    a.slit !== b.slit,
  ].filter(Boolean).length;
  if (changes > 1) {
    return '两次改变了多个条件。固定其余条件再比较，才能单独判断一个因素的影响。';
  }
  if (!changes) {
    return '光源、缝和屏距都相同，比较两组的游标位置、计算过程与读数。';
  }
  const factor = a.single ? 2 : 1;
  return (
    (a.single ? '中央亮纹宽度' : '相邻亮纹间距') +
    '的模型值从 ' +
    (unit(a) * factor).toFixed(2) +
    ' mm 变为 ' +
    (unit(b) * factor).toFixed(2) +
    ' mm。'
  );
}
