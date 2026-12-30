import type { PlotLine, PlotPoint } from './plot';

// 带截距的最小二乘直线。每组至少取三个不同的横坐标，避免用两点评价拟合效果。
export function linearFit(points: PlotPoint[]) {
  if (new Set(points.map((p) => p.x)).size < 3) {
    return;
  }
  const n = points.length;
  const meanX = points.reduce((sum, p) => sum + p.x, 0) / n;
  const meanY = points.reduce((sum, p) => sum + p.y, 0) / n;
  let xx = 0;
  let xy = 0;
  let yy = 0;
  for (const p of points) {
    const x = p.x - meanX;
    const y = p.y - meanY;
    xx += x * x;
    xy += x * y;
    yy += y * y;
  }
  const constant = points.every((p) => p.y === points[0]?.y);
  const slope = constant ? 0 : xy / xx;
  const center = constant ? (points[0]?.y ?? meanY) : meanY;
  const intercept = center - slope * meanX;
  if (
    !Number.isFinite(slope) ||
    !Number.isFinite(intercept) ||
    !Number.isFinite(yy) ||
    !Number.isFinite(xx) ||
    xx <= 0
  ) {
    return;
  }
  const predict = (x: number) => center + slope * (x - meanX);
  const residual = (p: PlotPoint) => p.y - predict(p.x);
  const error = points.reduce((sum, p) => sum + residual(p) ** 2, 0);
  if (!Number.isFinite(error)) {
    return;
  }
  const r2 = constant || !yy ? undefined : Math.max(0, 1 - error / yy);
  return { slope, intercept, r2, predict, residual };
}

export type LineFit = NonNullable<ReturnType<typeof linearFit>>;

export function plotNumber(n: number) {
  if (Math.abs(n) < 1e-12) {
    return '0';
  }
  return String(Number(n.toPrecision(6)));
}

export function fitSummary(fit: LineFit) {
  const { slope, intercept, r2 } = fit;
  let score = 'R² 不适用（纵轴读数相同）';
  if (r2 !== undefined) {
    score = r2 < 1 && r2 > 0.99999 ? 'R² > 0.99999' : 'R² = ' + plotNumber(r2);
  }
  const b = plotNumber(intercept);
  const equation = 'y = ' + plotNumber(slope) + 'x';
  const sign = intercept < 0 ? ' − ' : ' + ';
  return (
    (b === '0' ? equation : equation + sign + plotNumber(Math.abs(intercept))) +
    '　·　' +
    score
  );
}

export function isRateTime({ family, x, y }: PlotLine) {
  return (
    family === 'rate-cell' && x === '反应时间（s）' && y === '剩余浓度（mol/L）'
  );
}

export function isScopeTime({ family, x, y }: PlotLine) {
  return family === 'scope' && x === '时间（ms）' && y === '瞬时电流（A）';
}

// 仅在横纵轴和单位都匹配时解释斜率，换了控制变量后不能沿用这个结论。
export function plotHint(line: PlotLine, fit?: LineFit) {
  if (line.points.length < 3) {
    return '';
  }
  const { family, x, y } = line;
  if (family === 'wave-rope' && y === '波长（m）') {
    if (x === '频率（Hz）') {
      return '试试“横轴取倒数”，把波长对周期作图。';
    }
    if (x === '1 / 频率（Hz）') {
      if (!fit) {
        return '横坐标是周期，勾选“拟合直线”，看看每秒传播多远。';
      }
      return (
        '由 λ = vT，直线的斜率给出波速 v ≈ ' + plotNumber(fit.slope) + ' m/s。'
      );
    }
  }
  if (family === 'resonator' && x === '驱动频率（Hz）' && y === '相对振幅') {
    return '测得的最大值可能偏离峰顶。在峰顶附近缩小频率间隔再测，不宜用一条直线表示整个响应。';
  }
  if (family === 'sound-cart' && x === '声源速度（m/s）') {
    if (y === '接收频率（Hz）') {
      return '比较等速靠近和远离时的频移，再将纵轴切换到右侧波面间距。';
    }
    if (y === '右侧波面间距（m）' && fit && fit.slope < 0) {
      return (
        '由 λ = (c − u) / f₀，可用截距除以斜率的相反数估算声速 c ≈ ' +
        plotNumber(-fit.intercept / fit.slope) +
        ' m/s。'
      );
    }
  }
  if (isRateTime(line)) {
    return '试试“浓度取对数”，把 ln(c/c₀) 对时间作图。初始浓度 c₀ = 1 mol/L。';
  }
  if (family === 'rate-cell' && x === '反应时间（s）' && y === 'ln(c/c₀)') {
    if (!fit || fit.slope >= 0) {
      return '勾选“拟合直线”，观察斜率的正负和大小。';
    }
    const k = -fit.slope;
    return (
      '一级反应中 ln(c/c₀) = −kt。由斜率估算 k ≈ ' +
      plotNumber(k) +
      ' s⁻¹，半衰期 ln 2 / k ≈ ' +
      plotNumber(Math.LN2 / k) +
      ' s。'
    );
  }
  if (
    family === 'ion-cup' &&
    y === '沉淀理论量（mmol）' &&
    ['氯离子（mmol）', '银离子（mmol）'].includes(x)
  ) {
    return '检查沉淀量是否出现平台。比较未配对的离子，判断哪种离子限制了沉淀量。';
  }
  if (
    family === 'eq-cell' &&
    x === '平衡常数' &&
    y === '平衡产物浓度（mol/L）'
  ) {
    return '切换纵轴查看平衡反应物浓度。用同一组的 c(B) 除以 c(A)，再和 K 比较。';
  }
  if (isScopeTime(line)) {
    return '正弦电流的少数采样点也可能恰好共线。回看完整波形，在相邻测点之间补测，检验直线预测。';
  }
  if (family === 'cell-meter' && x === '外电流（A）' && y === '路端电压（V）') {
    if (!fit) {
      return '勾选“拟合直线”，用纵轴截距和斜率估算电源参数。';
    }
    return (
      '由 U = E − Ir，截距给出电动势 E ≈ ' +
      plotNumber(fit.intercept) +
      ' V，斜率的相反数给出内阻 r ≈ ' +
      plotNumber(-fit.slope) +
      ' Ω。'
    );
  }
  if (
    fit &&
    family === 'flux' &&
    x === '磁通变化（mWb）' &&
    y === '平均电动势（V）'
  ) {
    return (
      '用时 0.1 s，每匝磁通量的变化以 mWb 表示。由 E = −NΔΦ/Δt，线圈匝数 N ≈ ' +
      plotNumber(-fit.slope * 100) +
      ' 匝。'
    );
  }
  const fall = family === 'free-drop' && y === '下落距离（m）';
  const flight = family === 'flight' && y === '竖直位移（m）';
  if (fall || flight) {
    const time = fall ? '下落时间（s）' : '飞行时间（s）';
    if (x === time) {
      return '试试“横轴平方”，比较变换前后各点到直线的距离。';
    }
    if (x === '(' + time + ')²') {
      if (!fit) {
        return '选中“拟合直线”，比较斜率与重力加速度的一半。';
      }
      return (
        '竖直初速度为零，h = gt²/2。由斜率估算 g ≈ ' +
        plotNumber(2 * fit.slope) +
        ' m/s²。'
      );
    }
  }
  if (
    fit &&
    family === 'flight' &&
    x === '飞行时间（s）' &&
    y === '水平位移（m）'
  ) {
    return (
      '由水平位移与时间的斜率估算水平初速度 v₀ ≈ ' +
      plotNumber(fit.slope) +
      ' m/s。'
    );
  }
  if (
    fit &&
    family === 'free-drop' &&
    x === '下落时间（s）' &&
    y === '下落速度（m/s）'
  ) {
    return (
      '由下落速度与时间的斜率估算 g ≈ ' + plotNumber(fit.slope) + ' m/s²。'
    );
  }
  if (
    fit &&
    family === 'tape' &&
    x === '速度增量（m/s）' &&
    y === '加速度（m/s²）' &&
    fit.slope > 0
  ) {
    return (
      '由 a = Δv/Δt，取斜率的倒数，估算每段用时 Δt ≈ ' +
      plotNumber(1 / fit.slope) +
      ' s。'
    );
  }
  return '';
}
