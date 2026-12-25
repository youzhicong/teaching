export interface Setup {
  primary: number;
  secondary: number;
  ac: boolean;
  closed: boolean;
  reversed: boolean;
}

export interface Entry extends Setup {
  time: number;
  group: string;
  voltage: number;
  current: number;
  reason: string;
}

export const presets = {
  降压: {
    primary: 100,
    secondary: 50,
    ac: true,
    closed: true,
    reversed: false,
  },
  升压: {
    primary: 50,
    secondary: 100,
    ac: true,
    closed: true,
    reversed: false,
  },
  电表错挡: {
    primary: 100,
    secondary: 50,
    ac: false,
    closed: true,
    reversed: false,
  },
  负载断开: {
    primary: 100,
    secondary: 50,
    ac: true,
    closed: false,
    reversed: false,
  },
  副边反接: {
    primary: 100,
    secondary: 50,
    ac: true,
    closed: true,
    reversed: true,
  },
} satisfies Record<string, Setup>;

export function setup(s: Setup): Setup {
  const { primary, secondary, ac, closed, reversed } = s;
  return { primary, secondary, ac, closed, reversed };
}

// 与课程入口一致，输入 6 V 为有效值。理想交流表测有效值，直流表只取整周期平均值。
// 副边电压表跨接输出端，不受负载开关控制。反接交换的是线圈与外电路的两根引线。
export const input = 6;
export const resistance = 60;
export function readings(s: Setup) {
  const rms = (input * s.secondary) / s.primary;
  const amps = s.closed ? rms / resistance : 0;
  const watts = rms * amps;
  return {
    rms,
    meter: s.ac ? rms : 0,
    current: amps * 1000,
    primaryCurrent: (watts / input) * 1000,
    watts,
  };
}
export function sample(s: Setup, ms: number) {
  const { rms, current } = readings(s);
  const wave = ms % 10 === 0 ? 0 : Math.SQRT2 * Math.sin((Math.PI * ms) / 10);
  const sign = s.reversed ? -1 : 1;
  return {
    source: input * wave,
    output: sign * rms * wave || 0,
    load: sign * current * wave || 0,
  };
}
export function settings(s: Setup) {
  return [
    s.primary + ' → ' + s.secondary + ' 匝',
    s.ac ? '交流挡' : '直流挡',
    s.closed ? '闭合' : '断开',
    s.reversed ? '反接' : '正接',
  ].join(' · ');
}
export function evidence(s: Setup) {
  const { rms, meter, current } = readings(s);
  return (
    '表显 ' +
    meter.toFixed(2) +
    ' V · U₂ ' +
    rms.toFixed(2) +
    ' V · I₂ ' +
    current.toFixed(2) +
    ' mA'
  );
}
function close(value: number, target: number) {
  return Math.abs(value - target) <= 0.005 + 1e-10;
}
export function evaluate(row: Entry) {
  const { rms, meter, current } = readings(row);
  const voltageOK = row.voltage >= 0 && close(row.voltage, meter);
  const currentOK = row.current >= 0 && close(row.current, current);
  const hints: string[] = [];
  if (row.current < 0 || row.voltage < 0) {
    hints.push('负号表示瞬时方向。有效值不取负，直流挡在本实验中读零。');
  }
  if (!row.ac) {
    hints.push(
      '直流挡读整周期平均值，正负抵消为零。副边仍有交流电压，换交流挡复测。',
    );
  } else if (!voltageOK && row.voltage >= 0) {
    if (close(row.voltage, (input * row.primary) / row.secondary)) {
      hints.push('匝数比写反了。用 6 V 乘副边匝数，再除以原边匝数。');
    } else if (close(row.voltage, rms * Math.SQRT2)) {
      hints.push('填入的是峰值。交流表读有效值，峰值要除以 √2。');
    } else if (close(row.voltage, sample(row, row.time).output)) {
      hints.push('波形给出的是瞬时值，交流表示数不随取样时刻变化。');
    } else if (row.closed) {
      hints.push('交流表读有效值，按 U₂ = 6 × N₂/N₁ 计算。');
    }
  }
  if (!row.closed) {
    hints.push('开关只断开负载支路。副边仍有感应电压，负载电流为零。');
  } else if (!currentOK && row.current >= 0) {
    hints.push('负载按副边实际有效值计算。I₂ = U₂ ÷ 60，再乘 1000 换成 mA。');
  }
  if (!hints.length) {
    hints.push(
      row.reversed
        ? '调换副边引线后，同一时刻电压和负载电流都反向，有效值和功率不变。'
        : '电压与匝数成正比。负载不变时，电压减半，电流减半，功率变为四分之一。',
    );
  }
  return {
    correct: voltageOK && currentOK,
    voltageOK,
    currentOK,
    feedback: hints.join(''),
  };
}
export function compare(a: Entry, b: Entry) {
  const keys = ['primary', 'secondary', 'ac', 'closed', 'reversed'] as const;
  const changed = keys.filter((k) => a[k] !== b[k]);
  if (!changed.length) {
    return '两组接线与挡位相同。拖动取样线，比较瞬时值和保持不变的表读数。';
  }
  if (changed.every((k) => ['primary', 'secondary'].includes(k))) {
    if (a.primary * b.secondary === b.primary * a.secondary) {
      return '匝数同时改变，但副边与原边的匝数比相同。两组输出电压有效值相同。';
    }
    return '比较副边与原边的匝数比。比值越大，输出电压有效值越大，频率仍为 50 Hz。';
  }
  if (changed.length > 1) {
    return '两组改变了多项条件。恢复一组接线，只改变其中一项再比。';
  }
  switch (changed[0]) {
    case 'ac':
      return '两组输出波形相同。直流挡显示平均值，交流挡显示有效值。';
    case 'closed':
      return '断开负载只让电流归零。两组电压波形相同，切到负载电流观察。';
    default:
      return '副边引线互换，两组输出电压相位相差半个周期。两组的有效值相同。';
  }
}
