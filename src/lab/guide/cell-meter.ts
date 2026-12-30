import type { LabNote } from './notebook';

import { topics } from '../course/catalog';
import { shown } from '../course/topic';
import { snap } from './experiment';
import { kit } from './kits';

const topic = topics.emf;
if (!topic) {
  throw new Error('缺少测量电源电动势与内阻课例');
}
export const currentAxis = topic.x;
export const resistanceAxis = topic.y;
export const cellParts = kit('emf');
const read = topic.read;
export const openVoltage = read(0, resistanceAxis[4]);
const fixed = '理想电表 · 同一电动势';

export interface CellMeterSetup {
  parts: string[];
  current: number;
  resistance: number;
}

export function cellMeterSetup(): CellMeterSetup {
  return {
    parts: [...cellParts],
    current: currentAxis[4],
    resistance: resistanceAxis[4],
  };
}

export function cellMeterLink(s: CellMeterSetup) {
  const mask = cellParts.map((p) => Number(s.parts.includes(p))).join('');
  return ['#diy/cell-meter', mask, s.current, s.resistance].join('/');
}

function onScale(current: number, resistance: number) {
  return (
    current === snap(currentAxis, current) &&
    resistance === snap(resistanceAxis, resistance)
  );
}

function decode(url: string) {
  const [, , mask = '', i, r] = url.split('/');
  const s = {
    parts: cellParts.filter((_, index) => mask[index] === '1'),
    current: Number(i),
    resistance: Number(r),
  };
  if (onScale(s.current, s.resistance) && cellMeterLink(s) === url) {
    return s;
  }
}
export function parseCellMeter(route: string) {
  return decode('#' + route) ?? cellMeterSetup();
}
export function validCellMeterLink(url: string) {
  return decode(url)?.parts.length === cellParts.length;
}
export function cellMeterFromLesson(
  scene: string,
  current: number,
  resistance: number,
) {
  if (scene !== 'emf' || !onScale(current, resistance)) {
    return '';
  }
  return cellMeterLink({ parts: cellParts, current, resistance });
}
export function cellMeterFromShelf(picked: string[]) {
  if (
    !picked.includes('电池盒') &&
    !picked.includes('滑动变阻器') &&
    !(
      picked.includes('电池') &&
      picked.includes('电流表') &&
      picked.includes('电压表')
    )
  ) {
    return;
  }
  return cellMeterLink({
    ...cellMeterSetup(),
    parts: cellParts.filter((p) => picked.includes(p)),
  });
}

// 课例以外电流标定每个滑片挡位。电流为零时外电路断开，不把开路解释成有限阻值。
export function cellMeterReading(s: CellMeterSetup, closed = true) {
  const current = closed ? s.current : 0;
  const voltage = read(current, s.resistance);
  return {
    current,
    voltage,
    drop: current * s.resistance,
    load: current ? voltage / current : undefined,
  };
}

export function cellMeterCondition(url: string) {
  const s = decode(url);
  if (!s) {
    return '';
  }
  return (
    '外电流 ' +
    shown(s.current, 'A') +
    ' · 内阻 ' +
    shown(s.resistance, 'Ω') +
    ' · 理想电表'
  );
}
export function cellMeterSample(url: string) {
  const s = decode(url) ?? cellMeterSetup();
  const data = cellMeterReading(s);
  return {
    fixed,
    inputs: [
      { name: currentAxis[0], unit: currentAxis[1], value: s.current },
      { name: resistanceAxis[0], unit: resistanceAxis[1], value: s.resistance },
    ],
    outputs: validCellMeterLink(url)
      ? [
          { name: '路端电压', unit: 'V', value: data.voltage, digits: 3 },
          { name: '内阻分压', unit: 'V', value: data.drop, digits: 3 },
        ]
      : [],
  };
}

function matches(text: string, reading: number) {
  return (
    /^(?:\d+\.?\d*|\.\d+)$/.test(text.trim()) &&
    Number(text) === Number(reading.toFixed(3))
  );
}
export function checkCellMeter(
  s: CellMeterSetup,
  current: string,
  voltage: string,
): { hint: string; note?: LabNote } {
  const url = cellMeterLink(s);
  if (!validCellMeterLink(url)) {
    return { hint: '请补齐全部器材并检查量程。' };
  }
  const data = cellMeterReading(s);
  if (!current.trim() || !voltage.trim()) {
    return { hint: '读出 A 表的电流和 V 表的电压，按数字窗填写。' };
  }
  if (!matches(current, data.current)) {
    return { hint: '核对右边的电流表，单位为 A。' };
  }
  if (!matches(voltage, data.voltage)) {
    if (data.current && matches(voltage, openVoltage)) {
      return {
        hint: '你填的是开路电压。闭合后内阻分去一部分电压，再读左边的 V 表。',
      };
    }
    return { hint: '电压表并联在电源两端。读左边的 V 表，注意最后一位毫伏。' };
  }
  const result =
    '电流 ' +
    shown(data.current, 'A') +
    ' · 路端电压 ' +
    shown(data.voltage, 'V') +
    ' · 内阻分压 ' +
    shown(data.drop, 'V');
  return {
    hint: '两表读数正确，可以记录。',
    note: { url, condition: cellMeterCondition(url), result },
  };
}
