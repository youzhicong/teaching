import type { Board } from './board';
import type { Estimate } from './reading';

import { shown } from '../course/topic';
import { goals, wireName } from './board';
import { readingNote } from './reading';
import { solve } from './solve';

export const circuitColumns = [
  '接线任务',
  '电源与电阻',
  '电路状态',
  '表头读数',
];
export function circuitData(b: Board) {
  const m = solve(b);
  let amps = m.ammeter === null ? '— A' : shown(m.ammeter, 'A');
  if (m.ammeter !== null && Math.abs(m.ammeter) > 1.50000001) {
    amps = '电流超量程';
  }
  return [
    goals[b.goal][0] + ' · ' + b.wires.length + ' 根导线',
    b.volts + ' V · 乙 ' + b.second + ' Ω · 滑片 ' + b.rheostat + ' Ω',
    m.status + ' · 干路 ' + shown(m.total, 'A'),
    amps + ' / ' + (m.voltmeter === null ? '— V' : shown(m.voltmeter, 'V')),
  ];
}
export function circuitDetails(b: Board, estimate?: Estimate) {
  const m = solve(b);
  return [
    b.closed ? '合闸指令' : '断开指令',
    '甲灯 ' + shown(m.first, 'A') + '、' + shown(m.power, 'W'),
    '乙灯 ' + shown(m.second, 'A') + '、' + shown(m.otherPower, 'W'),
    b.wires.map(wireName).join('，'),
    readingNote(m, estimate),
    m.tip,
  ]
    .filter(Boolean)
    .join(' · ');
}
