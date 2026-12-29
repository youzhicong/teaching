import type { Board, Goal, Pin } from '../wiring/board';
import type { Measurement } from '../wiring/solve';

import { goals, layout, pins, sameWire } from '../wiring/board';

// 分享链接只包含设备标记、面板设置和接线柱编号。测量结果在打开时重新求解。
const terminals = Object.keys(pins) as Pin[];
const materials = [
  '直流电源',
  '小灯泡',
  '灯座',
  '电流表',
  '电压表',
  '滑动变阻器',
  '开关',
  '导线',
];
const maxLength = terminals.length * (terminals.length - 1);

function recommended(items: string[]): Goal {
  if (items.includes('滑动变阻器')) {
    return 'adjust';
  }
  if (items.includes('电压表')) {
    return items.includes('电流表') ? 'lamp' : 'divider';
  }
  return 'series';
}

export function wiringFromShelf(picked: string[]) {
  if (!materials.slice(0, 6).some((item) => picked.includes(item))) {
    return;
  }
  const bits = materials.map((item) => Number(picked.includes(item))).join('');
  return `#diy/wiring/${recommended(picked)}/kit/${bits}`;
}

export function wiringLink(board: Board) {
  const code = board.wires
    .flat()
    .map((pin) => terminals.indexOf(pin).toString(16))
    .join('');
  return [
    '#diy/wiring',
    board.goal,
    'v1',
    board.volts,
    board.second,
    board.rheostat,
    Number(board.closed),
    code || '-',
  ].join('/');
}

function restore(goal: Goal, settings: string[]): Board | undefined {
  const [source, lamp, slider, closed, code = ''] = settings;
  if (
    settings.length !== 5 ||
    !['1.5', '3', '4.5', '6'].includes(source ?? '') ||
    !['5', '10', '15', '20', '30'].includes(lamp ?? '') ||
    !/^([1-9]|[1-3]\d|40)$/.test(slider ?? '') ||
    !['0', '1'].includes(closed ?? '') ||
    code.length > maxLength ||
    (code !== '-' && !/^([0-9a-d]{2})+$/.test(code))
  ) {
    return;
  }
  const wires: Board['wires'] = [];
  for (let i = 0; i + 1 < code.length; i += 2) {
    const from = terminals[Number.parseInt(code.charAt(i), 16)];
    const to = terminals[Number.parseInt(code.charAt(i + 1), 16)];
    if (
      !from ||
      !to ||
      from === to ||
      wires.some((w) => sameWire(w, [from, to]))
    ) {
      return;
    }
    wires.push([from, to]);
  }
  return {
    goal,
    volts: Number(source),
    second: Number(lamp),
    rheostat: Number(slider),
    closed: closed === '1',
    wires,
  };
}

export function parseWiring(route: string) {
  const [section, bench, target = 'series', mode, ...settings] =
    route.split('/');
  const fallback = {
    board: layout('series', 'diy'),
    picked: [],
    invalid: true,
  };
  if (
    section !== 'diy' ||
    bench !== 'wiring' ||
    !Object.hasOwn(goals, target)
  ) {
    return fallback;
  }
  const goal = target as Goal;
  if (mode === undefined) {
    return { board: layout(goal, 'diy'), picked: [], invalid: false };
  }
  const bits = settings[0] ?? '';
  if (mode === 'kit' && settings.length === 1 && /^[01]{8}$/.test(bits)) {
    const picked = materials.filter((_, i) => bits[i] === '1');
    if (wiringFromShelf(picked) === '#' + route) {
      return { board: layout(goal, 'diy'), picked, invalid: false };
    }
  }
  if (mode === 'v1') {
    const board = restore(goal, settings);
    if (board) {
      return { board, picked: [], invalid: false };
    }
  }
  return fallback;
}

export function wiringItems(board: Board, picked: string[]) {
  const connected = new Set(board.wires.flat().map((pin) => pin.charAt(0)));
  const lamps = Number(connected.has('K')) + Number(connected.has('L'));
  const counts: Record<string, number> = {
    直流电源: Number(connected.has('P')),
    小灯泡: lamps,
    灯座: lamps,
    电流表: Number(connected.has('A')),
    电压表: Number(connected.has('V')),
    滑动变阻器: Number(connected.has('R')),
    开关: Number(connected.has('S')),
    导线: board.wires.length,
  };
  const used: string[] = [];
  const extra: string[] = [];
  for (const [name, count] of Object.entries(counts)) {
    if (count > 0) {
      const target = picked.includes(name) ? used : extra;
      target.push(count === 1 ? name : `${name} × ${count}`);
    }
  }
  return { used, extra };
}

export function distribution(board: Board, reading: Measurement) {
  const watts = board.volts * reading.total;
  const loads = [
    { name: '甲灯', amps: reading.first, watts: reading.power },
    { name: '乙灯', amps: reading.second, watts: reading.otherPower },
    {
      name: '变阻器',
      amps: reading.rheostat,
      watts: reading.rheostat ** 2 * board.rheostat,
    },
  ];
  return {
    watts,
    loads: loads.map((load) => ({
      ...load,
      percent: watts > 1e-8 ? (100 * load.watts) / watts : 0,
    })),
  };
}
