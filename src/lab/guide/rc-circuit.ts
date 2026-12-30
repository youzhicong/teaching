import type { Mode, Setup } from '../capacitor/model';
import type { LabNote } from './notebook';

import {
  capacitances,
  fresh,
  initials,
  isTime,
  modes,
  sample,
  toggle,
} from '../capacitor/model';
import { showCurrent } from '../capacitor/record';
import { topics } from '../course/catalog';
import { kit } from './kits';

const topic = topics.capacitor;
if (!topic) {
  throw new Error('缺少电容器充电课例');
}
export const timeAxis = topic.x;
export const rcParts = kit('capacitor');
const tauAxis = topic.y;
const contacts: Mode[] = ['charge', 'open', 'drain'];

export interface RcSetup extends Setup {
  parts: string[];
  seconds: number;
}
export function rcSetup(): RcSetup {
  return { ...fresh(), seconds: timeAxis[4], parts: [...rcParts] };
}
export function rcCircuitLink(s: RcSetup) {
  const mask = rcParts.map((p) => Number(s.parts.includes(p))).join('');
  const steps = s.switches
    .map((step) => step.time * 10 + step.mode.charAt(0))
    .join('');
  return [
    '#diy/rc-circuit',
    mask,
    s.seconds,
    s.resistance,
    s.capacitance,
    s.initial,
    steps,
  ].join('/');
}

// 以 0.1 秒为一个刻度，充电、断开、放电分别以 c、o、d 标记。相邻相同挡位不改变模型。
export function switchAt(s: RcSetup, time: number, mode: Mode) {
  if (!isTime(time) || time > s.seconds) {
    return s;
  }
  const switches = toggle(s, time, mode).switches.filter(
    (step, i, all) => step.mode !== all[i - 1]?.mode,
  );
  return { ...s, switches };
}

function decode(route: string) {
  const [, , mask = '', at, r, c, initial, steps = ''] = route.split('/');
  const s: RcSetup = {
    parts: rcParts.filter((_, i) => mask[i] === '1'),
    seconds: Number(at),
    resistance: Number(r),
    capacitance: Number(c),
    initial: Number(initial),
    switches: [],
  };
  if (
    !isTime(s.seconds) ||
    !capacitances.includes(s.capacitance) ||
    !initials.includes(s.initial) ||
    s.resistance < tauAxis[2] ||
    s.resistance > tauAxis[3] ||
    !Number.isInteger(s.resistance * 2) ||
    !/^(?:\d{1,3}[cod]){1,101}$/.test(steps)
  ) {
    return;
  }
  for (const match of steps.matchAll(/(\d+)([cod])/g)) {
    const mode = contacts.find((m) => m[0] === match[2]);
    const time = Number(match[1]) / 10;
    const prev = s.switches.at(-1);
    if (
      !mode ||
      time > s.seconds ||
      (!prev && time !== 0) ||
      (prev && (prev.time >= time || prev.mode === mode))
    ) {
      return;
    }
    s.switches.push({ time, mode });
  }
  if (rcCircuitLink(s) === '#' + route) {
    return s;
  }
}
export function parseRcCircuit(route: string) {
  return decode(route) ?? rcSetup();
}
export function validRcCircuitLink(url: string) {
  return (
    url.startsWith('#diy/rc-circuit/') &&
    decode(url.slice(1))?.parts.length === rcParts.length
  );
}
export function rcCircuitFromLesson(scene: string, a: number, b: number) {
  if (
    scene !== 'capacitor' ||
    !isTime(a) ||
    b < tauAxis[2] ||
    b > tauAxis[3] ||
    !Number.isInteger(b * 2)
  ) {
    return '';
  }
  // 课例固定 1000 μF，电阻的千欧数等于时间常数的秒数。
  return rcCircuitLink({ ...rcSetup(), seconds: a, resistance: b });
}
export function rcCircuitFromShelf(picked: string[]) {
  if (!picked.includes('电容器') && !picked.includes('双掷开关')) {
    return;
  }
  return rcCircuitLink({
    ...rcSetup(),
    parts: rcParts.filter((p) => picked.includes(p)),
  });
}
export function schedule(s: RcSetup) {
  return s.switches
    .map((step) => step.time + ' s ' + modes[step.mode])
    .join(' → ');
}
export function rcCircuitCondition(url: string) {
  const s = decode(url.slice(1));
  if (!s) {
    return '';
  }
  return [
    'R ' + s.resistance + ' kΩ',
    'C ' + s.capacitance + ' μF',
    'τ ' + sample(s, 0).tau + ' s',
    '初压 ' + s.initial + ' V',
    schedule(s),
    s.seconds + ' s 读数',
  ].join(' · ');
}
export function rcCircuitSample(url: string) {
  const s = parseRcCircuit(url.slice(1));
  const r = sample(s, s.seconds);
  return {
    fixed: '6 V 电源 · 电容 ' + s.capacitance + ' μF · ' + schedule(s),
    inputs: [
      { name: '取样时间', unit: 's', value: s.seconds },
      { name: '时间常数', unit: 's', value: r.tau },
      { name: '初压', unit: 'V', value: s.initial },
    ],
    outputs: validRcCircuitLink(url)
      ? [
          { name: '端电压', unit: 'V', value: r.voltage, digits: 2 },
          { name: '正极板电荷量', unit: 'mC', value: r.charge, digits: 3 },
          { name: '电流', unit: 'mA', value: r.current },
        ]
      : [],
  };
}

export function checkRc(
  s: RcSetup,
  answer: string,
): { hint: string; note?: LabNote } {
  const url = rcCircuitLink(s);
  if (!validRcCircuitLink(url)) {
    return { hint: '请先补齐电路器材。' };
  }
  const r = sample(s, s.seconds);
  if (!answer.trim()) {
    return { hint: '观察电压表，填入目标时刻电容器两端的电压。' };
  }
  const reading = Number(answer);
  if (
    !Number.isFinite(reading) ||
    reading < 0 ||
    reading > 6 ||
    Math.abs(reading - r.voltage) > 0.005000001
  ) {
    return { hint: '检查电压表读数，注意区分端电压和电源电压。单位为 V。' };
  }
  const result = [
    '端电压 ' + r.voltage.toFixed(2) + ' V',
    '正极板电荷量 ' + r.charge.toFixed(3) + ' mC',
    '电流 ' + showCurrent(r.current) + ' mA',
  ].join(' · ');
  return {
    hint: '读数正确。换一个取样时刻，比较相同时间内电压的变化量。',
    note: { url, condition: rcCircuitCondition(url), result },
  };
}
