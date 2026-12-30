import type { PhysicsBench } from './physics-bench';

import { prepare, speed } from '../acoustics/model';
export const oscillators = [
  {
    key: 'wave-rope',
    scene: 'wave',
    task: '追波峰，测波长',
    matches: ['波动绳', '振动器'],
    change: 'x',
    digits: 3,
    model: '均匀绳 · 忽略反射',
    observe: '盯住绳上的标记点，再看一个波峰。哪个在向右传播？',
    tip: '读相邻两个波峰的水平间距，注意标尺单位。',
    next: '保持波速不变，把频率加倍，试试能否将波长减半。',
    presets: [2, 4, 8],
    names: ['2 Hz', '4 Hz', '8 Hz'],
  },
  {
    key: 'resonator',
    scene: 'resonance',
    task: '调节驱动，寻找峰值',
    matches: ['驱动器'],
    change: 'x',
    digits: 3,
    model: '阻尼比 0.1 · 稳态响应',
    observe: '改变驱动频率，比较振幅和峰顶的位置。相对振幅以静态位移为单位。',
    tip: '读稳态相对振幅，留意它与瞬时位移的区别。',
    next: '试着在峰顶附近每隔 0.1 Hz 测一次。峰值频率和固有频率有差别吗？',
    presets: [3, 5, 7],
    names: ['3 Hz', '5 Hz', '7 Hz'],
  },
  {
    key: 'sound-cart',
    scene: 'doppler',
    task: '听原声和接收音',
    matches: ['声源', '接收器', '频率计'],
    change: 'x',
    digits: 2,
    model: '声速 340 m/s · 听者静止',
    observe:
      '接收器在右侧。正速度表示靠近，负速度表示远离。比较右侧波面间距和音调。',
    tip: '看右侧接收器的频率计。小车运动时，接收频率与发声频率有差别。',
    next: '把声源速度改成相反数，看看接收频率的改变量是否对称。',
    presets: [-60, 0, 60],
    names: ['远离', '静止', '靠近'],
  },
] as const;
export function phaseLag(a: number, b: number) {
  const ratio = a / b;
  return Math.atan2(0.2 * ratio, 1 - ratio ** 2);
}
export function waveReading({ key, a, b }: PhysicsBench) {
  if (key === 'wave-rope') {
    return { name: '周期', unit: 's', value: 1 / a, digits: 4 };
  }
  if (key === 'resonator' && a) {
    return {
      name: '相位滞后',
      unit: '°',
      value: (phaseLag(a, b) * 180) / Math.PI,
      digits: 2,
    };
  }
  if (key === 'sound-cart') {
    return {
      name: '右侧波面间距',
      unit: 'm',
      value: (speed - a) / b,
      digits: 4,
    };
  }
}
// 试听沿用声学课的短纯音和音量包络，动画慢放不改变真实音高。
export function toneSetup(s: PhysicsBench, receiver: boolean) {
  return { ...prepare(2), frequency: s.b, velocity: receiver ? s.a : 0 };
}
