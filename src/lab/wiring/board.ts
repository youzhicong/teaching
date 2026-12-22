export const pins = {
  'P+': '电源正极',
  'P-': '电源负极',
  S1: '开关左端',
  S2: '开关右端',
  'A+': '电流表正端',
  'A-': '电流表负端',
  'V+': '电压表正端',
  'V-': '电压表负端',
  L1: '甲灯右端',
  L2: '甲灯左端',
  K1: '乙灯右端',
  K2: '乙灯左端',
  R1: '变阻器左端',
  R2: '变阻器滑片',
};
export type Pin = keyof typeof pins;
export type Wire = [Pin, Pin];
export interface Board {
  wires: Wire[];
  closed: boolean;
  volts: number;
  rheostat: number;
  second: number;
  goal: Goal;
}
export const goals = {
  series: ['双灯串联', '让开关控制两盏串联的灯，用电流表测量回路电流。'],
  parallel: ['双灯并联', '让开关控制两盏并联的灯，用电流表测量干路电流。'],
  lamp: ['伏安测量', '只点亮甲灯，用两只表分别测量它的电流和电压。'],
  divider: ['串联分压', '串联两盏灯，用电压表测甲灯两端电压。'],
  adjust: ['滑片调光', '把变阻器和甲灯串联，接入电流表，移动滑片观察变化。'],
} as const;
export type Goal = keyof typeof goals;
export const lessons: Partial<Record<string, Goal>> = {
  fault: 'series',
  series: 'series',
  parallel: 'parallel',
  voltmeter: 'divider',
  ohm: 'lamp',
  resistance: 'lamp',
  power: 'lamp',
  joule: 'lamp',
  rheostat: 'adjust',
};
export function wireName([a, b]: Wire) {
  return pins[a] + '—' + pins[b];
}
export function sameWire([a, b]: Wire, [x, y]: Wire) {
  return (a === x && b === y) || (a === y && b === x);
}
export function connect(board: Board, from: Pin, to: Pin): Board {
  if (from === to || board.wires.some((w) => sameWire(w, [from, to]))) {
    return board;
  }
  return { ...board, closed: false, wires: [...board.wires, [from, to]] };
}
export function removeWire(board: Board, index: number): Board {
  return {
    ...board,
    closed: false,
    wires: board.wires.filter((_, i) => i !== index),
  };
}
export function layout(goal: Goal, scene: string): Board {
  const wires: Wire[] = [
    ['P+', 'S1'],
    ['S2', 'A+'],
  ];
  switch (goal) {
    case 'adjust':
      wires.push(['A-', 'R1'], ['R2', 'L1']);
      break;
    case 'divider':
    case 'series':
      wires.push(['A-', 'K1'], ['K2', 'L1']);
      break;
    case 'lamp':
      wires.push(['A-', 'L1']);
      break;
    case 'parallel':
      wires.push(['A-', 'K1'], ['K1', 'L1'], ['K2', 'L2']);
      break;
  }
  wires.push(['L2', 'P-']);
  if (['adjust', 'divider', 'lamp'].includes(goal)) {
    wires.push(['L1', 'V+'], ['L2', 'V-']);
  }
  let second = 20;
  if (scene === 'voltmeter') {
    second = 5;
  } else if (scene === 'fault') {
    second = 10;
  }
  return { goal, wires, closed: false, volts: 6, rheostat: 10, second };
}
// 预置故障也通过改动真实导线生成，读数只来自求解器。
export function faultBoard(board: Board, kind: number): Board {
  const fresh = layout(board.goal, '');
  const next = {
    ...fresh,
    volts: board.volts,
    second: board.second,
    rheostat: board.rheostat,
  };
  if (kind === 0) {
    return removeWire(next, 2);
  }
  if (kind === 1) {
    return connect(next, 'L1', 'L2');
  }
  if (kind === 2) {
    const swap = (pin: Pin): Pin => {
      if (pin === 'A+') {
        return 'A-';
      }
      return pin === 'A-' ? 'A+' : pin;
    };
    return { ...next, wires: next.wires.map(([x, y]) => [swap(x), swap(y)]) };
  }
  const wires = next.wires.filter(
    (pair) => !pair.includes('V+') && !pair.includes('V-'),
  );
  wires.splice(1, 1, ['S2', 'V+'], ['V-', 'A+']);
  return { ...next, wires };
}
