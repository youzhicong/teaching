import type { LineFit } from './line-fit';

import { numberText, shown } from '../course/topic';
import { goals } from '../wiring/board';
import { solve } from '../wiring/solve';
import { analyzerSample } from './analyzer';
import { cartModel, parseCarts } from './carts';
import { cellMeterSample } from './cell-meter';
import { displacementSample } from './displacement';
import { equilibriumSample } from './equilibrium';
import { experiment, readPlan } from './experiment';
import { extensionSample } from './extension';
import { flightSample } from './flight';
import { fluxSample } from './flux';
import { freeDropSample } from './free-drop';
import { fringeSample } from './fringe';
import { parseGas, readGas } from './gas';
import { heatCupSample } from './heat-cup';
import { ionCupSample } from './ion-cup';
import { lightModel, parseLight } from './light';
import {
  inverseSpeedAxis,
  isBeamSpeed,
  isRateTime,
  plotNumber,
} from './line-fit';
import { faces, parseManometer, readManometer } from './manometer';
import { observe, parseMixture } from './mixture';
import { noteKey, validNoteLink } from './notebook';
import { physicsSample } from './physics-bench';
import { rateCellSample } from './rate-cell';
import { rcCircuitSample } from './rc-circuit';
import { parseRefraction, readRefraction } from './refraction';
import { parseRig, rigModel } from './rig';
import { scopeSample } from './scope';
import { parseSlope, slopeModel } from './slope';
import { tapeSample } from './tape';
import { titrateSample } from './titrate';
import { holes, parseTorque, torqueModel } from './torque';
import { volumetricSample } from './volumetric';
import { wireGaugeSample } from './wire-gauge';
import { parseWiring } from './wiring';

interface Quantity {
  name: string;
  unit: string;
  value: number;
  digits?: number;
}
interface Sample {
  fixed: string;
  inputs: Quantity[];
  outputs: Quantity[];
}
export interface PlotPoint {
  url: string;
  x: number;
  y: number;
}
export interface PlotLine {
  family: string;
  fixed: string;
  x: string;
  y: string;
  points: PlotPoint[];
}
function field(name: string, unit: string, value: number): Quantity {
  return { name, unit, value };
}
function label(q: Quantity) {
  return q.unit ? q.name + '（' + q.unit + '）' : q.name;
}
function gasSample(route: string): Sample {
  const s = parseGas(route);
  const r = readGas(s);
  const molar = s.scene === 'idealvolume';
  const inputs = [field(molar ? '外压' : '初压', 'kPa', s.pressure)];
  const outputs = [
    field('压强', 'kPa', molar ? r.p : Number(r.p.toFixed(2))),
    field('气体温度', 'K', molar ? r.temp : Number(r.temp.toFixed(2))),
  ];
  const fixed = [s.parts.join('、')];
  if (s.scene === 'boyle') {
    fixed.push(s.fast ? '快速调节' : '缓慢调节');
  } else if (s.scene === 'charles') {
    fixed.push(s.locked ? '锁定活塞' : '松开活塞');
  }
  if (s.scene === 'boyle') {
    fixed.push('改变体积');
    inputs.unshift(field('目标体积', 'mL', s.volume));
  } else {
    fixed.push(molar ? '摩尔体积' : '改变温度');
    inputs.unshift(field('目标温度', 'K', s.target));
  }
  if (molar) {
    inputs.push(field('物质的量', 'mol', s.amount));
    outputs.unshift(field('摩尔体积', 'L/mol', r.vm));
  }
  outputs.push(
    field('气体体积', molar ? 'L' : 'mL', molar ? r.v : Number(r.v.toFixed(2))),
  );
  if (s.time === null) {
    fixed.push('稳定后');
  } else {
    inputs.push(field('取样时间', 's', s.time));
  }
  return { fixed: fixed.join(' · '), inputs, outputs };
}

function mixtureSample(route: string): Sample {
  const s = parseMixture(route);
  const r = observe(s);
  const fixed = [s.tools.join('、')];
  const inputs: Quantity[] = [];
  const outputs = [
    field('液体密度', 'g/cm³', r.density),
    field('溶液体积', 'mL', r.volume),
  ];
  if (s.tools.includes('水')) {
    inputs.push(field('水', 'g', r.water));
  }
  if (s.tools.includes('食盐')) {
    inputs.push(field('食盐', 'g', r.salt));
    outputs.push(
      field('已溶食盐', 'g', r.dissolved),
      field('未溶食盐', 'g', r.residue),
      field('盐质量分数', '%', r.percent),
    );
  }
  if (s.tools.includes('指示剂')) {
    fixed.push(s.dye);
  }
  if (s.tools.includes('酸碱样品')) {
    inputs.push(field('酸液', '滴', r.acid), field('碱液', '滴', r.base));
  }
  if (s.tools.includes('pH计') && r.ph !== undefined) {
    outputs.push(field('pH', '', Number(r.ph.toFixed(2))));
  }
  if (r.block) {
    inputs.push(field('方柱质量', 'g', s.mass));
    outputs.push(
      field('排开体积', 'mL', r.displaced),
      field('浮力', 'N', r.buoyancy),
    );
    if (r.spring) {
      inputs.push(field('目标浸入', '%', s.depth));
      outputs.push(field('拉力', 'N', r.tension));
    }
  }
  if (s.tools.includes('电子天平')) {
    outputs.push(field('去皮示值', 'g', r.load));
  }
  if (s.rod) {
    fixed.push('玻璃棒');
  }
  if (s.clock) {
    inputs.push(field('演示时间', 's', s.clock.elapsed / 10));
    if (s.clock.stirred === s.clock.elapsed && s.rod) {
      fixed.push('全程搅拌');
    } else {
      inputs.push(field('搅拌时间', 's', s.clock.stirred / 10));
    }
  }
  return { fixed: fixed.join(' · '), inputs, outputs };
}

function torqueSample(route: string): Sample {
  const s = parseTorque(route);
  const r = torqueModel(s);
  const inputs: Quantity[] = [];
  for (const sign of [-1, 1]) {
    const side = sign === -1 ? '左' : '右';
    const loads = holes.flatMap((h, i) => {
      const n = s.loads[i];
      return n && Math.sign(h) === sign ? [{ h, n }] : [];
    });
    loads.forEach(({ h, n }, i) => {
      const name = side + (loads.length > 1 ? '第' + (i + 1) + '处' : '侧');
      inputs.push(
        field(name + '挂点', 'cm', Math.abs(h)),
        field(name + '钩码', '枚', n),
      );
    });
  }
  return {
    fixed: s.parts.join('、'),
    inputs,
    outputs: [
      field('左力矩', 'N·cm', r.left.sum),
      field('右力矩', 'N·cm', r.right.sum),
      field('力矩差（左减右）', 'N·cm', r.difference),
    ],
  };
}

// 只从可复现的装置和课例模型取数，避免解析显示文字或把备注当作测量值。
export function sampleFromNote(url: string): Sample | undefined {
  if (!validNoteLink(url)) {
    return;
  }
  const route = url.slice(1);
  switch (noteKey(url)) {
    case 'analyzer':
      return analyzerSample(url);
    case 'carts': {
      const s = parseCarts(route);
      const r = cartModel(s);
      return {
        fixed: s.parts.join('、'),
        inputs: [
          field('甲车质量', 'kg', s.a),
          field('乙车质量', 'kg', s.b),
          field('入射速度', 'm/s', s.speed),
          field('恢复系数', '', r.e),
          field('车头间距', 'm', s.gap),
        ],
        outputs: [
          field('碰后甲车速度', 'm/s', r.va),
          field('碰后乙车速度', 'm/s', r.vb),
          field('碰后总动量', 'kg·m/s', r.momentumAfter),
          field('动能损失', 'J', r.loss),
        ],
      };
    }
    case 'cell-meter':
      return cellMeterSample(url);
    case 'deflector':
    case 'field-probe':
    case 'grating-screen':
    case 'phototube':
    case 'proton-orbit':
    case 'resonator':
    case 'slit-screen':
    case 'sound-cart':
    case 'wave-rope':
      return physicsSample(url);
    case 'displacement':
      return displacementSample(url);
    case 'eq-cell':
      return equilibriumSample(url);
    case 'extension':
      return extensionSample(url);
    case 'flight':
      return flightSample(url);
    case 'flux':
      return fluxSample(url);
    case 'free-drop':
      return freeDropSample(url);
    case 'fringe':
      return fringeSample(url);
    case 'gas-law':
      return gasSample(route);
    case 'heat-cup':
      return heatCupSample(url);
    case 'ion-cup':
      return ionCupSample(url);
    case 'light': {
      const s = parseLight(route);
      const i = lightModel(s).image;
      if (!i || i.v === null) {
        return;
      }
      const inputs = [field('物距', 'cm', i.u), field('焦距', 'cm', i.rail.f)];
      if (s.parts.includes('光屏')) {
        inputs.push(field('屏距', 'cm', i.rail.screen - i.rail.lens));
      }
      return {
        fixed: s.parts.join('、'),
        inputs,
        outputs: [field('像距', 'cm', Number(i.v.toFixed(2)))],
      };
    }
    case 'manometer': {
      const s = parseManometer(route);
      const r = readManometer(s);
      if (r.pressure === undefined) {
        return;
      }
      return {
        fixed: '膜面' + faces[s.face],
        inputs: [
          field('深度', 'cm', s.depth),
          field('液体密度', 'kg/m³', s.density),
        ],
        outputs: [
          field('液体压强', 'Pa', r.pressure),
          field('液面差', 'cm', r.difference),
        ],
      };
    }
    case 'mix':
      return mixtureSample(route);
    case 'optical-disc': {
      const s = parseRefraction(route);
      const r = readRefraction(s);
      const inputs = r.mirror
        ? [field('光源角', '°', s.angle), field('镜面转角', '°', s.turn)]
        : [
            field('入射角', '°', s.angle),
            field('入射介质折射率', '', s.n1),
            field('另一介质折射率', '', s.n2),
          ];
      const outputs: Quantity[] = [];
      if (r.refracted !== undefined) {
        outputs.push(field('折射角', '°', Number(r.refracted.toFixed(2))));
      }
      if (r.critical !== undefined) {
        outputs.push(field('临界角', '°', Number(r.critical.toFixed(2))));
      }
      if (r.hasReflection) {
        outputs.push(field('反射角', '°', Number(r.reflected.toFixed(2))));
      }
      return { fixed: s.parts.join('、'), inputs, outputs };
    }
    case 'rate-cell':
      return rateCellSample(url);
    case 'rc-circuit':
      return rcCircuitSample(url);
    case 'rig': {
      const s = parseRig(route);
      const r = rigModel(s);
      const inputs = [field('小球质量', 'g', s.grams)];
      const outputs: Quantity[] = [];
      if (s.parts.includes('弹簧')) {
        inputs.push(field('劲度系数', 'N/m', s.k));
        if (s.parts.includes('刻度尺')) {
          outputs.push(field('平衡伸长', 'cm', r.stretch * 100));
        }
      } else {
        inputs.push(field(r.cyclic ? '摆长' : '下落高度', 'cm', s.length));
        if (r.cyclic) {
          inputs.push(field('摆角', '°', s.angle));
        }
      }
      if (s.parts.includes('秒表')) {
        outputs.push(field(r.cyclic ? '周期' : '下落时间', 's', r.duration));
      }
      return { fixed: r.title + ' · ' + s.parts.join('、'), inputs, outputs };
    }
    case 'scope':
      return scopeSample(url);
    case 'slope': {
      const s = parseSlope(route);
      const r = slopeModel(s);
      const outputs = [
        field('沿面加速度（向上为正）', 'm/s²', r.acceleration),
        field('末速', 'm/s', r.endSpeed),
      ];
      if (!r.held && s.parts.includes('秒表')) {
        outputs.push(field('用时', 's', r.duration));
      }
      return {
        fixed: r.face.name + ' · ' + s.parts.join('、'),
        inputs: [
          field('倾角', '°', s.angle),
          field('质量', 'kg', s.mass),
          field('拉力', 'N', r.tension),
          field('起点', 'cm', s.start),
        ],
        outputs,
      };
    }
    case 'tape':
      return tapeSample(url);
    case 'titrate':
      return titrateSample(url);
    case 'torque':
      return torqueSample(route);
    case 'volumetric':
      return volumetricSample(url);
    case 'wire-gauge':
      return wireGaugeSample(url);
    case 'wiring': {
      const { board: b } = parseWiring(route);
      const r = solve(b);
      const wires = b.wires.map((pair) => pair.toSorted().join('–')).toSorted();
      const fixed = [
        goals[b.goal][0],
        b.closed ? '合闸' : '断开',
        wires.join('、'),
      ].join(' · ');
      return {
        fixed,
        inputs: [
          field('电源电压', 'V', b.volts),
          field('乙灯电阻', 'Ω', b.second),
          field('滑片电阻', 'Ω', b.rheostat),
        ],
        outputs: [
          field('干路电流', 'A', r.total),
          field('甲灯功率', 'W', r.power),
          field('乙灯功率', 'W', r.otherPower),
        ],
      };
    }
    default: {
      const plan = readPlan(route);
      const p = plan?.point;
      if (!plan || p?.value === undefined) {
        return;
      }
      const { x, y, options, output, unit } = experiment(plan.scene);
      if (!output || options) {
        return;
      }
      const inputs = [field(x[0], x[1], p.a)];
      if (y) {
        inputs.push(field(y[0], y[1], p.b));
      }
      return { fixed: '', inputs, outputs: [field(output, unit, p.value)] };
    }
  }
}

// 以装置、未改变的条件及其原始数值分组。横坐标相同的点只保留最新一次。
export function plotLines(urls: string[]) {
  const groups = new Map<string, PlotLine>();
  for (const url of urls) {
    const sample = sampleFromNote(url);
    if (!sample) {
      continue;
    }
    const family = noteKey(url);
    for (const input of sample.inputs) {
      const rest = sample.inputs.filter((q) => q !== input);
      const fixed = [
        sample.fixed,
        ...rest.map((q) => q.name + ' ' + shown(q.value, q.unit)),
      ]
        .filter(Boolean)
        .join(' · ');
      for (const output of sample.outputs) {
        if (!Number.isFinite(input.value) || !Number.isFinite(output.value)) {
          continue;
        }
        const x = label(input);
        const y = label(output);
        const key = JSON.stringify([family, x, y, sample.fixed, rest]);
        let line = groups.get(key);
        if (!line) {
          line = { family, fixed, x, y, points: [] };
          groups.set(key, line);
        }
        if (!line.points.some((p) => p.x === input.value)) {
          line.points.push({
            url,
            x: input.value,
            y: Number(
              output.digits === undefined
                ? numberText(output.value)
                : output.value.toFixed(output.digits),
            ),
          });
        }
      }
    }
  }
  const lines = [...groups.values()].filter((l) => l.points.length >= 2);
  for (const line of lines) {
    line.points.sort((a, b) => a.x - b.x);
  }
  return lines.sort((a, b) => b.points.length - a.points.length);
}

export function scaleFor(values: number[], zero: boolean) {
  const minimum = values.length ? Math.min(...values) : 0;
  const maximum = values.length ? Math.max(...values) : 1;
  let start = zero ? Math.min(minimum, 0) : minimum;
  let end = zero ? Math.max(maximum, 0) : maximum;
  if (start === end) {
    const padding = Math.abs(start) * 0.1 || 1;
    start -= padding;
    end += padding;
  }
  const raw = (end - start) / 4;
  const base = 10 ** Math.floor(Math.log10(raw));
  const step = ([1, 2, 2.5, 5, 10].find((n) => n * base >= raw) ?? 10) * base;
  const lo = Math.floor(start / step);
  const hi = Math.ceil(end / step);
  const ticks = Array.from({ length: hi - lo + 1 }, (_, i) =>
    Number(((lo + i) * step).toPrecision(12)),
  );
  return { ticks, ratio: (v: number) => (v / step - lo) / (hi - lo) };
}

// 保留原始读数和链接，倒数坐标与平方坐标只改变图表和当前导出列。
export function transformLine(
  line: PlotLine,
  inverse: boolean,
  square: boolean,
  squareX = false,
  logConcentration = false,
  inverseSquare = false,
): PlotLine {
  const log =
    logConcentration && isRateTime(line) && line.points.every((p) => p.y > 0);
  const positive = line.points.every((p) => p.x > 0);
  const beam = inverseSquare && isBeamSpeed(line) && positive;
  const reciprocal = inverse && positive;
  const squared = !reciprocal && squareX && line.points.every((p) => p.x >= 0);
  let axis = line.x;
  if (beam) {
    axis = inverseSpeedAxis;
  } else if (reciprocal) {
    axis = '1 / ' + axis;
  } else if (squared) {
    axis = '(' + axis + ')²';
  }
  function transformX(n: number) {
    if (beam) {
      return 1 / (n * n);
    }
    if (reciprocal) {
      return 1 / n;
    }
    return squared ? n * n : n;
  }
  const transformY = (n: number) => {
    if (log) {
      return Math.log(n);
    }
    return square ? n * n : n;
  };
  let output = line.y;
  if (log) {
    output = 'ln(c/c₀)';
  } else if (square) {
    output = '(' + output + ')²';
  }
  const points = line.points
    .map((p) => ({
      ...p,
      x: transformX(p.x),
      y: transformY(p.y),
    }))
    .sort((a, b) => a.x - b.x);
  return {
    ...line,
    points,
    x: axis,
    y: output,
  };
}
export function trendOf(points: PlotPoint[]) {
  const slopes = points
    .slice(1)
    .map((p, i) => Math.sign(p.y - (points[i]?.y ?? p.y)));
  if (slopes.every((n) => !n)) {
    return '按当前读数精度，各点的纵轴读数相同。';
  }
  if (points.length === 2) {
    return '两点只能比较这两次读数。再测一个中间值，看看变化是否均匀。';
  }
  if (slopes.every((n) => n > 0)) {
    return '随着横轴数值增大，已记录的纵轴读数逐次增大。';
  }
  if (slopes.every((n) => n < 0)) {
    return '随着横轴数值增大，已记录的纵轴读数逐次减小。';
  }
  if (slopes.includes(0)) {
    return '相邻测点有相同读数。可以在这段范围内缩小间隔再测。';
  }
  return '读数的变化方向发生了改变。试着在转折处补测。';
}

export function plotCsv(line: PlotLine, fit?: LineFit) {
  // 只导出模型生成的列名、条件和数值，用户笔记不进入表格。
  const quote = (s: string) => '"' + s.replaceAll('"', '""') + '"';
  return [
    [
      quote(line.x),
      quote(line.y),
      ...(fit ? ['拟合值', '残差（读数减拟合值）'] : []),
      '控制条件',
      '复现实验路径',
    ].join(','),
    ...line.points.map((p) =>
      [
        p.x,
        p.y,
        ...(fit
          ? [plotNumber(fit.predict(p.x)), plotNumber(fit.residual(p))]
          : []),
        quote(line.fixed),
        quote(p.url),
      ].join(','),
    ),
  ].join('\r\n');
}
