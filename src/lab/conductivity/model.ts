export const samples = ['solid', 'salt', 'dilute', 'sugar', 'water'] as const;
export type Sample = (typeof samples)[number];
export const names: Record<Sample, string> = {
  solid: '干燥食盐',
  salt: '食盐水',
  dilute: '极稀盐水',
  sugar: '蔗糖水',
  water: '纯水',
};
export const detail: Record<Sample, string> = {
  solid: '干盐专用干电极',
  salt: 'NaCl 10 mmol/L',
  dilute: 'NaCl 0.10 mmol/L',
  sugar: '蔗糖 10 mmol/L',
  water: '理想纯水 · 25 ℃',
};
const base: Record<Sample, number> = {
  solid: 0,
  salt: 10,
  dilute: 0.1,
  sugar: 0,
  water: 0,
};
export const answers = {
  ions: '有可移动的盐离子',
  fixed: '盐离子受晶格束缚',
  neutral: '蔗糖不电离',
  blank: '只有水的微弱电离',
  invalid: '证据不足，需复测',
};
export const lamps = ['不亮', '微亮', '明亮'] as const;
export type Lamp = (typeof lamps)[number];
export interface State {
  sample: Sample;
  closed: boolean;
  depth: number;
  gap: number;
  // 只追踪 NaCl。探头离开样品时携带的盐浓度和已进入本杯的残液浓度，单位 mmol/L。
  tip: null | number;
  carry: null | number;
}
export interface Entry extends State {
  slot: number;
  group: string;
  reason: string;
  answer: keyof typeof answers;
  prediction: Lamp;
}
export function snapshot(s: State): State {
  const { sample, closed, depth, gap, tip, carry } = s;
  return { sample, closed, depth, gap, tip, carry };
}
export function standard(sample: Sample): State {
  return { sample, closed: true, depth: 2, gap: 2, tip: null, carry: null };
}
export function concentration(s: State) {
  if (s.carry === null) {
    return base[s.sample];
  }
  // 每份新样仅在首次接触残液时混合。取残液占混合后体积的 2% 以便课堂观察。
  return base[s.sample] * 0.98 + 0.02 * s.carry;
}
export function lower(s: State, depth: number): State {
  if (!Number.isFinite(depth)) {
    return snapshot(s);
  }
  const next = snapshot(s);
  next.depth = Math.max(-1, Math.min(3, Math.round(depth * 2) / 2));
  if (s.sample === 'solid') {
    return next;
  }
  if (s.depth > 0 && next.depth <= 0) {
    next.tip = concentration(s);
  } else if (s.depth <= 0 && next.depth > 0) {
    if (s.tip !== null && s.tip !== concentration(s)) {
      next.carry = s.tip;
    }
    next.tip = null;
  }
  return next;
}
export function change(s: State, sample: Sample): State {
  const { closed, gap, tip } = lower(s, -1);
  return {
    ...standard(sample),
    closed,
    gap,
    depth: -1,
    tip: sample === 'solid' ? null : tip,
  };
}
export function wash(s: State): State {
  return { ...snapshot(s), depth: -1, tip: null };
}
export function align(s: State) {
  return { ...lower(s, 2), closed: true, gap: 2 };
}
export function observation(s: State) {
  const c = concentration(s);
  const contact = s.depth > 0 && s.closed;
  // 25 ℃ 理想平行板近似。κ 用 mS/cm，极板宽 1 cm，交流有效电压 2 V。
  // 稀 NaCl 取近似摩尔电导率 120 S·cm²/mol。纯水本底 0.055 μS/cm。
  const kappa = s.sample === 'solid' ? 0 : 0.12 * c + 0.000055;
  const current = contact ? (2 * kappa * s.depth) / s.gap : 0;
  let lamp: Lamp = '不亮';
  if (current >= 0.5) {
    lamp = '明亮';
  } else if (current >= 0.03) {
    lamp = '微亮';
  }
  const display = current.toFixed(3);
  return { c, current, display, lamp, contact, conducting: contact && c > 0 };
}
export function status(s: State) {
  if (s.sample === 'solid') {
    return '干电极';
  }
  if (s.carry !== null) {
    return '杯中已混入残液';
  }
  if (s.tip !== null) {
    return s.tip > 0 ? '探头带盐液' : '探头带液';
  }
  return s.depth > 0 ? '已浸入' : '探头洁净';
}
export function position(s: State) {
  if (s.depth < 0) {
    return '提起 ' + -s.depth + ' cm';
  }
  if (s.depth === 0) {
    return '刚触及表面';
  }
  return '插入 ' + s.depth + ' cm';
}
export function settings(s: State) {
  return [
    s.closed ? '闭合' : '断开',
    position(s),
    '板距 ' + s.gap + ' cm',
    status(s),
  ].join(' · ');
}
export function reading(s: State) {
  const v = observation(s);
  return v.display + ' mA · ' + v.lamp;
}
const conclusions: Record<Sample, keyof typeof answers> = {
  salt: 'ions',
  dilute: 'ions',
  solid: 'fixed',
  sugar: 'neutral',
  water: 'blank',
};
export function evaluate(row: Entry) {
  const actual = observation(row);
  const control = standard(row.sample);
  const predicted = observation(control).lamp;
  const issues: string[] = [];
  if (!row.closed) {
    issues.push('开关断开，先闭合回路。');
  }
  if (row.depth <= 0) {
    issues.push('两极没有有效接触面积，把探头下移到样品内。');
  }
  if (row.carry !== null) {
    issues.push(
      '残液改变了这杯的盐浓度。洗净探头不能去掉已混入杯中的离子，还要换新样。',
    );
  }
  const expected = issues.length ? 'invalid' : conclusions[row.sample];
  if (!issues.length) {
    if (row.sample === 'solid') {
      issues.push('干盐中有离子，但晶格限制了移动。用盐水对照。');
    } else if (row.sample === 'sugar') {
      issues.push(
        '蔗糖溶解后以分子存在。与纯水对照，本装置分辨不出水的微弱电流。',
      );
    } else if (row.sample === 'water') {
      issues.push('水有微弱的自电离，读数为零仅表示低于仪表分辨能力。');
    } else if (actual.lamp === '不亮') {
      issues.push('有电流但未达到亮灯阈值。灯灭不能证明没有可移动的离子。');
    } else {
      issues.push('电场下 Na⁺ 和 Cl⁻ 的定向运动方向相反，两者都参与导电。');
    }
    if (actual.conducting && (row.depth !== 2 || row.gap !== 2)) {
      issues.push('同种溶液中，浸入越深或极板越近，电流越大。');
    }
  }
  const correct = row.answer === expected && row.prediction === predicted;
  let verdict = '核对通过';
  if (!correct) {
    verdict = '判断和预测均需修正';
    if (row.answer === expected) {
      verdict = '复测预测需修正';
    }
    if (row.prediction === predicted) {
      verdict = '原样判断需修正';
    }
  }
  return {
    correct,
    expected,
    predicted,
    verdict,
    feedback: issues.join(''),
    control,
  };
}
export function compare(a: State, b: State) {
  if ([a, b].some((s) => !observation(s).contact)) {
    return '先检查开关和接触。用「统一接线与位置」排除断路及几何差异。';
  }
  if ([a, b].some((s) => s.carry !== null)) {
    return '残液已经混入样品。保持相同接线与位置，再换用洁净新样比较。';
  }
  if (a.depth !== b.depth || a.gap !== b.gap) {
    return '探头深度或板距不同。先统一位置，再比较两杯的电流。';
  }
  if (a.sample === b.sample) {
    return '两组条件一致。核对电流和指示灯，再比较各组的解释。';
  }
  const types = [a.sample, b.sample];
  if (types.includes('solid') && [a, b].some((s) => concentration(s) > 0)) {
    return '两者都含离子。比较干盐和盐水中离子能否自由移动。';
  }
  if (types.includes('dilute')) {
    return '重点比较电流数值。指示灯有启动阈值，微弱电流也可能无法点亮。';
  }
  return '相同装置下比较电流。单凭灯灭，无法区分晶格束缚、分子溶解和极微弱电离。';
}
export const limits =
  '25 ℃ 理想模型，交流有效值 2 V，极板宽 1 cm，忽略边缘效应。仅跟踪 NaCl，换样残液按混合后体积的 2% 示意。指示灯在 0.030 mA 起微亮，0.500 mA 起明亮。';
