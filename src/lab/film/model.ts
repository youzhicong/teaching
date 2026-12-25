// 俯视浅盘的坐标使用 cm。按同一条多边形轮廓绘图并裁剪，避免像素密度改变判定。
export const width = 56;
export const height = 32;
export const drops = [40, 50, 60, 80] as const;
export const dilutions = [400, 500, 625] as const;
export const sizes = [2, 4] as const;
export interface Setup {
  early: boolean;
  count: (typeof drops)[number];
  dilution: (typeof dilutions)[number];
  size: (typeof sizes)[number];
}
export interface Entry extends Setup {
  slot: number;
  marked: number[];
  volume: number;
  diameter: number;
  reason: string;
  group: string;
}
export const initial: Setup = {
  count: 50,
  dilution: 400,
  size: 4,
  early: false,
};
export function setup(s: Setup): Setup {
  const { count, dilution, size, early } = s;
  return { count, dilution, size, early };
}
export function sampleVolume(s: Setup) {
  return 1e6 / s.count / s.dilution;
}
export function diameter(nl: number, cm2: number) {
  return (10 * nl) / cm2;
}
export interface Point {
  x: number;
  y: number;
}
export function area(poly: Point[]) {
  let last = poly.at(-1);
  let twice = 0;
  for (const p of poly) {
    if (last) {
      twice += last.x * p.y - last.y * p.x;
    }
    last = p;
  }
  return Math.abs(twice) / 2;
}
// 用半平面依次截出格内轮廓。边的交点保留浮点精度，只有显示时舍入。
function clip(poly: Point[], axis: 'x' | 'y', offset: number, sign: number) {
  const result: Point[] = [];
  let a = poly.at(-1);
  if (!a) {
    return result;
  }
  for (const b of poly) {
    const inside = (b[axis] - offset) * sign >= 0;
    const previousInside = (a[axis] - offset) * sign >= 0;
    if (inside !== previousInside) {
      const t = (offset - a[axis]) / (b[axis] - a[axis]);
      result.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
    }
    if (inside) {
      result.push(b);
    }
    a = b;
  }
  return result;
}
export function coverage(poly: Point[], x: number, y: number, side: number) {
  let part = clip(poly, 'x', x, 1);
  part = clip(part, 'x', x + side, -1);
  part = clip(part, 'y', y, 1);
  part = clip(part, 'y', y + side, -1);
  const f = area(part) / (side * side);
  if (f < 1e-9) {
    return 0;
  }
  return f > 1 - 1e-9 ? 1 : f;
}
const template = Array.from({ length: 180 }, (_, i) => {
  const t = (i * Math.PI) / 90;
  const r =
    1 +
    0.095 * Math.sin(3 * t + 0.3) +
    0.054 * Math.cos(5 * t + 1.23) +
    0.028 * Math.sin(8 * t) +
    0.017 * Math.cos(13 * t);
  return { x: r * Math.cos(t) * 1.43, y: r * Math.sin(t) * 0.76 };
});
const unitArea = area(template);
export function outline(s: Setup) {
  // 教学样品的单层厚度设为 1 nm，所以目标面积（cm²）为纯油体积（nL）的 10 倍。
  // 提前描边的示例取最终面积的一半，此时只可估算平均厚度。
  const scale = Math.sqrt(
    (10 * sampleVolume(s) * (s.early ? 0.5 : 1)) / unitArea,
  );
  return template.map((p) => ({
    x: width / 2 + p.x * scale,
    y: height / 2 + p.y * scale,
  }));
}
export function pathOf(points: Point[]) {
  return (
    'M' +
    points.map((p) => p.x.toFixed(5) + ' ' + p.y.toFixed(5)).join('L') +
    'Z'
  );
}
export function grid(s: Setup) {
  const points = outline(s);
  const columns = width / s.size;
  const rows = height / s.size;
  const cells = Array.from({ length: columns * rows }, (_, i) => {
    const x = (i % columns) * s.size;
    const y = Math.floor(i / columns) * s.size;
    const ratio = coverage(points, x, y, s.size);
    return { x, y, i, ratio, include: ratio >= 0.5 - 1e-10 };
  });
  return {
    columns,
    rows,
    cells,
    points,
    reference: cells.filter((c) => c.include).map((c) => c.i),
  };
}
export type Sheet = ReturnType<typeof grid>;
export function settings(s: Setup) {
  return (
    (s.early ? '提前描边' : '充分铺展') +
    ' · ' +
    s.count +
    ' 滴/mL · 1/' +
    s.dilution +
    ' · 边长 ' +
    s.size +
    ' cm'
  );
}
export function tally(s: Setup, marked: number[], sheet: Sheet) {
  const selected = new Set(marked);
  const missing = sheet.reference.filter((i) => !selected.has(i));
  const extra = marked.filter((i) => !sheet.cells[i]?.include);
  const measured = selected.size * s.size * s.size;
  const volume = sampleVolume(s);
  const expected = sheet.reference.length * s.size * s.size;
  return {
    missing,
    extra,
    measured,
    modelArea: area(sheet.points),
    volume,
    expected,
    reference: diameter(volume, expected),
    estimate: measured ? diameter(volume, measured) : null,
  };
}
function close(a: number, b: number) {
  return Math.abs(a - b) <= 0.005 + 1e-10;
}
export function evaluate(row: Entry, sheet = grid(row)) {
  const counts = tally(row, row.marked, sheet);
  const { volume, measured, estimate, missing, extra } = counts;
  const volumeOK = close(row.volume, volume);
  const computedOK = estimate !== null && close(row.diameter, estimate);
  const gridOK = !missing.length && !extra.length;
  const hints: string[] = [];
  if (row.early) {
    hints.push(
      '提前描边时油膜还未铺成单层。V/S 只是平均厚度，不能当作分子直径。',
    );
  }
  if (!gridOK) {
    if (missing.length === extra.length) {
      hints.push('漏计和多计恰好抵消。格数相同也要逐格核对。');
    } else if (missing.length > extra.length) {
      hints.push('与半格规则相比，漏计更多，面积偏小，估算厚度偏大。');
    } else {
      hints.push('与半格规则相比，多计更多，面积偏大，估算厚度偏小。');
    }
  }
  if (!volumeOK) {
    if (close(row.volume, 1e6 / row.count)) {
      hints.push('填入的是一滴溶液的体积，还要乘纯油体积分数。');
    } else {
      hints.push('1 mL 等于 10⁶ nL，除以总滴数，再乘纯油体积分数。');
    }
  }
  if (!computedOK) {
    if (close(row.diameter, diameter(volume, row.marked.length))) {
      hints.push('格数要乘边长的平方才是面积。');
    } else if (
      !volumeOK &&
      close(row.diameter, diameter(row.volume, measured))
    ) {
      hints.push('代入方法正确，先订正纯油体积。');
    } else {
      hints.push('用所标面积计算，d（nm）= 10 × V（nL）÷ S（cm²）。');
    }
  }
  if (!hints.length) {
    hints.push(
      '标格和计算都正确。换一种网格再测，观察边界取舍带来的估算差异。',
    );
  }
  return {
    ...counts,
    volumeOK,
    computedOK,
    gridOK,
    correct: !row.early && gridOK && volumeOK && computedOK,
    feedback: hints.join(''),
  };
}
export function compare(a: Entry, b: Entry) {
  if (a.count !== b.count || a.dilution !== b.dilution) {
    return '两组用的滴数标定或体积分数不同。先固定这两项，再比较数格方法。';
  }
  if (a.early !== b.early) {
    return '相同油量下，未充分铺展的油膜面积较小，估算厚度偏大。用充分铺展的一组估算分子直径。';
  }
  if (a.size !== b.size) {
    return '两组是同一滴油。每格面积不同，先把格数换算成 cm²，再比较估算值。';
  }
  if (a.marked.length === b.marked.length) {
    return '两组格数相同。核对标记的位置，再比较体积与单位换算。';
  }
  return '同一滴油，面积算得越小，厚度就估得越大。比较两组在边缘的取舍。';
}
