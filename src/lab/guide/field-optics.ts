import { plate } from '../beam/model';
import { fresh, observe } from '../photoelectric/model';

export const fields = [
  {
    key: 'field-probe',
    scene: 'equipotential',
    task: '沿圆移动探针',
    matches: ['电场模型', '电势探针'],
    model: '正点电荷 · 无穷远电势为零',
    observe: '保持与电荷的距离不变，让探针沿圆周移动。对比电势读数和电场方向。',
    tip: '读探针上的电势，单位是伏。场强的单位是伏每米。',
    next: '试把半径加倍，对比电势和场强各变为原来的几分之一。',
    presets: [10, 20, 40],
    names: ['10 cm', '20 cm', '40 cm'],
    change: 'x',
    digits: 3,
  },
  {
    key: 'deflector',
    scene: 'electron',
    task: '追踪电子离开极板的位置',
    matches: ['电子束模型', '偏转板'],
    model: '极板长和间距均为 4 cm · 忽略边缘效应',
    observe:
      '电子从两板正中水平入射。看它偏向哪一极，再读出离开极板时的竖直偏移。',
    tip: '填写出口处偏移的大小，单位为毫米。飞行时间以纳秒计。',
    next: '将入射速度加倍，对比飞行时间和离开极板时的偏移。',
    presets: [10, 20, 30],
    names: ['10 × 10⁶', '20 × 10⁶', '30 × 10⁶'],
    change: 'y',
    digits: 3,
  },
  {
    key: 'proton-orbit',
    scene: 'magpath',
    task: '比较质子轨道半径',
    matches: ['粒子束模型', '磁场线圈'],
    model: '质子垂直进入匀强磁场',
    observe: '观察速度和洛伦兹力的方向。比较相同速率下，不同磁场中的轨道半径。',
    tip: '读出半径，留意直径是半径的两倍，单位用厘米。',
    next: '保持磁场不变，只调速率，看看半径和回旋周期是否一起改变。',
    presets: [2, 4, 8],
    names: ['2 mT', '4 mT', '8 mT'],
    change: 'y',
    digits: 3,
  },
] as const;
export const lightAndMatter = [
  {
    key: 'grating-screen',
    scene: 'grating',
    task: '测一级亮纹的衍射角',
    matches: ['光栅片'],
    model: '单色光垂直入射 · 取一级亮纹',
    observe:
      '观察中央亮纹和两侧的一级亮纹，调整波长，比较一级亮纹相对中央的角度。',
    tip: '从中央方向量到任一侧的一级亮纹，注意两侧夹角是一级衍射角的两倍。',
    next: '试将一级角的正弦对波长作图，利用斜率反求光栅常数。',
    presets: [450, 550, 650],
    names: ['450 nm', '550 nm', '650 nm'],
    change: 'x',
    digits: 3,
  },
  {
    key: 'slit-screen',
    scene: 'slit',
    task: '量中央亮纹的全宽',
    matches: ['单缝片'],
    model: '屏距 1 m · 小角度近似',
    observe:
      '找到中央两侧最近的暗纹，测量它们之间的距离。缩小狭缝时亮纹宽度如何变化？',
    tip: '读两侧第一暗纹之间的全宽，单侧到中心的距离只有一半。',
    next: '保持波长不变，试着用缝宽倒数作横轴，检查图线是否接近直线。',
    presets: [0.1, 0.2, 0.4],
    names: ['0.1 mm', '0.2 mm', '0.4 mm'],
    change: 'x',
    digits: 3,
  },
  {
    key: 'phototube',
    scene: 'photoelectric',
    task: '观察光电子能否逸出',
    matches: ['光电管', '微电流计'],
    model: '单色光 · 理想光电管',
    observe:
      '将光子能量与逸出功比较。低于截止频率时没有光电子逸出，此时图表按约定记 0。',
    tip: '填最大初动能，单位为 eV。光子能量还要减去逸出功，未逸出时填 0。',
    next: '在出现光电子的频率附近逐档测量，缩小截止频率的范围。',
    presets: [400, 600, 800],
    names: ['400 THz', '600 THz', '800 THz'],
    change: 'x',
    digits: 3,
  },
] as const;

// 模型以万米每秒和厘米为单位，换算后周期的单位为微秒。
export function orbitPeriod(radius: number, speed: number) {
  return (2 * Math.PI * radius) / speed;
}
export function photonReading(frequency: number, work: number) {
  return observe({ ...fresh(), frequency, work });
}

export function fieldReading(key: string, a: number, b: number, value: number) {
  switch (key) {
    case 'deflector':
      return { name: '飞行时间', unit: 'ns', value: plate / b, digits: 4 };
    case 'field-probe':
      return {
        name: '场强大小',
        unit: 'V/m',
        value: (value * 100) / a,
        digits: 3,
      };
    case 'grating-screen':
      return {
        name: '一级角正弦',
        unit: '',
        value: Math.sin((value * Math.PI) / 180),
        digits: 6,
      };
    case 'phototube':
      return {
        name: '光子能量',
        unit: 'eV',
        value: photonReading(a, b).photon,
        digits: 5,
      };
    case 'proton-orbit':
      return {
        name: '回旋周期',
        unit: 'μs',
        value: orbitPeriod(value, a),
        digits: 4,
      };
    case 'slit-screen':
      return {
        name: '第一暗纹到中心',
        unit: 'mm',
        value: value / 2,
        digits: 4,
      };
  }
}

export function fieldProgress(
  key: string,
  a: number,
  b: number,
  value: number,
  fraction: number,
) {
  switch (key) {
    case 'deflector':
      return '飞行 ' + ((plate * fraction) / b).toFixed(3) + ' ns';
    case 'field-probe':
      return '绕行 ' + (360 * fraction).toFixed(1) + '°';
    case 'proton-orbit':
      return (
        '回旋 ' +
        (360 * fraction).toFixed(1) +
        '° · ' +
        (fraction * orbitPeriod(value, a)).toFixed(3) +
        ' μs'
      );
    default:
      return '观察进度 ' + Math.round(fraction * 100) + '%';
  }
}
