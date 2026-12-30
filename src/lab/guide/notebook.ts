import { dropSize, ml } from '../burette/model';
import { cm } from '../optics/model';
import { circuitData } from '../wiring/record';
import { solve } from '../wiring/solve';
import { analyzerCondition, validAnalyzerLink } from './analyzer';
import { cartNote, parseCarts, validCartsLink } from './carts';
import { cellMeterCondition, validCellMeterLink } from './cell-meter';
import { displacementCondition, validDisplacementLink } from './displacement';
import { equilibriumCondition, validEquilibriumLink } from './equilibrium';
import { readPlan } from './experiment';
import { extensionCondition, validExtensionLink } from './extension';
import { flightCondition, validFlightLink } from './flight';
import { fluxCondition, validFluxLink } from './flux';
import { freeDropCondition, validFreeDropLink } from './free-drop';
import { fringeCondition, validFringeLink } from './fringe';
import { gasCondition, validGasLink } from './gas';
import { heatCupCondition, validHeatCupLink } from './heat-cup';
import { ionCupCondition, validIonCupLink } from './ion-cup';
import { lightLink, lightModel, parseLight } from './light';
import { parseManometer, readManometer, validManometerLink } from './manometer';
import { mixtureLink, observe, parseMixture } from './mixture';
import { physicsCondition, validPhysicsLink } from './physics-bench';
import { rateCellCondition, validRateCellLink } from './rate-cell';
import { rcCircuitCondition, validRcCircuitLink } from './rc-circuit';
import { refractionCondition, validRefractionLink } from './refraction';
import { parseRig, rigLink, rigModel } from './rig';
import { scopeCondition, validScopeLink } from './scope';
import { parseSlope, slopeCondition, slopeLink, slopeModel } from './slope';
import { tapeCondition, validTapeLink } from './tape';
import { titrateCondition, validTitrateLink } from './titrate';
import { parseTorque, torqueModel, validTorqueLink } from './torque';
import { validVolumetricLink, volumetricCondition } from './volumetric';
import { validWireGaugeLink, wireGaugeCondition } from './wire-gauge';
import { parseWiring, wiringLink } from './wiring';

export interface LabNote {
  url: string;
  condition: string;
  result: string;
}
export interface Entry extends LabNote {
  reflection: string;
}
export type Pair = [string, string];
export const journalKey = 'ganxue-diy-notes-1';
export const noteLimit = 100;

export const benchTitles = {
  'field-probe': '等势面探测台',
  deflector: '电子束偏转台',
  'proton-orbit': '磁场轨迹台',
  'grating-screen': '光栅衍射台',
  'slit-screen': '单缝衍射台',
  phototube: '光电效应台',
  'wave-rope': '绳波实验台',
  resonator: '受迫共振台',
  'sound-cart': '多普勒实验台',
  fringe: '双缝干涉台',
  analyzer: '偏振光实验台',
  'rc-circuit': '电容充放电台',
  'free-drop': '自由落体台',
  flight: '平抛运动台',
  tape: '纸带测速台',
  'cell-meter': '电源内阻台',
  flux: '电磁感应台',
  scope: '交流示波台',
  'ion-cup': '离子沉淀台',
  'rate-cell': '反应速率台',
  'eq-cell': '动态平衡台',
  titrate: '酸碱滴定台',
  volumetric: '容量瓶定容台',
  'heat-cup': '量热实验台',
  extension: '弹簧测量台',
  'wire-gauge': '金属丝测量台',
  displacement: '排水测密度',
  'gas-law': '气体压强台',
  'optical-disc': '光学转盘',
  carts: '双车碰撞台',
  torque: '杠杆平衡台',
  manometer: '液体压强台',
  slope: '斜面实验台',
  light: '光路自由搭建',
  rig: '力学自由搭建',
  wiring: '自由接线',
  mix: '烧杯自由实验',
};
export function noteKey(url: string) {
  return url.split('/')[1] ?? '';
}

function mixtureCondition(route: string) {
  const m = parseMixture(route);
  const r = observe(m);
  const items: string[] = [];
  if (m.rod) {
    items.push('玻璃棒');
  }
  if (m.clock) {
    items.push(
      '演示 ' + m.clock.elapsed / 10 + ' s',
      '其中搅拌 ' + m.clock.stirred / 10 + ' s',
    );
  }
  if (m.tools.includes('水')) {
    items.push('水 ' + r.water + ' g');
  }
  if (m.tools.includes('食盐')) {
    items.push('食盐 ' + r.salt + ' g');
  }
  if (m.tools.includes('酸碱样品')) {
    items.push('酸 ' + ml(r.acid * dropSize), '碱 ' + ml(r.base * dropSize));
  }
  if (m.tools.includes('指示剂')) {
    items.push(m.dye);
  }
  if (r.block) {
    items.push('方柱 ' + m.mass + ' g');
  }
  if (r.spring) {
    items.push('目标浸入 ' + m.depth + '%');
  }
  return ['烧杯', ...m.tools].join('、') + ' ｜ ' + items.join(' · ');
}

// 从装置参数生成预测前可见的条件，不读取教师实验本中的笔记或测量结果。
export function noteCondition(url: string) {
  const route = url.slice(1);
  switch (noteKey(url)) {
    case 'analyzer':
      return analyzerCondition(url);
    case 'carts':
      return cartNote(parseCarts(route)).condition;
    case 'cell-meter':
      return cellMeterCondition(url);
    case 'deflector':
    case 'field-probe':
    case 'grating-screen':
    case 'phototube':
    case 'proton-orbit':
    case 'resonator':
    case 'slit-screen':
    case 'sound-cart':
    case 'wave-rope':
      return physicsCondition(url);
    case 'displacement':
      return displacementCondition(url);
    case 'eq-cell':
      return equilibriumCondition(url);
    case 'extension':
      return extensionCondition(url);
    case 'flight':
      return flightCondition(url);
    case 'flux':
      return fluxCondition(url);
    case 'free-drop':
      return freeDropCondition(url);
    case 'fringe':
      return fringeCondition(url);
    case 'gas-law':
      return gasCondition(url);
    case 'heat-cup':
      return heatCupCondition(url);
    case 'ion-cup':
      return ionCupCondition(url);
    case 'light': {
      const setup = parseLight(route);
      const i = lightModel(setup).image;
      if (!i) {
        return '';
      }
      const parts = [
        setup.parts.includes('凹透镜') ? '凹透镜' : '凸透镜',
        '焦距 ' + cm(i.rail.f),
        '物距 ' + cm(i.u),
      ];
      if (setup.parts.includes('光屏')) {
        parts.push('屏距 ' + cm(i.rail.screen - i.rail.lens));
      }
      return parts.join(' · ');
    }
    case 'manometer':
      return readManometer(parseManometer(route)).condition;
    case 'mix':
      return mixtureCondition(route);
    case 'optical-disc':
      return refractionCondition(url);
    case 'rate-cell':
      return rateCellCondition(url);
    case 'rc-circuit':
      return rcCircuitCondition(url);
    case 'rig': {
      const r = parseRig(route);
      const parts = [rigModel(r).title, r.grams + ' g'];
      parts.push(r.parts.includes('弹簧') ? r.k + ' N/m' : r.length + ' cm');
      if (r.parts.includes('摆线')) {
        parts.push(r.angle + '°');
      }
      return parts.join(' · ');
    }
    case 'scope':
      return scopeCondition(url);
    case 'slope':
      return slopeCondition(parseSlope(route));
    case 'tape':
      return tapeCondition(url);
    case 'titrate':
      return titrateCondition(url);
    case 'torque':
      return torqueModel(parseTorque(route)).condition;
    case 'volumetric':
      return volumetricCondition(url);
    case 'wire-gauge':
      return wireGaugeCondition(url);
    case 'wiring': {
      const { board } = parseWiring(route);
      const parts = circuitData(board).slice(0, 2);
      parts.push(board.closed ? '合闸' : '断开');
      return parts.join(' · ');
    }
    default:
      return readPlan(route)?.point?.condition ?? '';
  }
}

// 只允许能被相应实验台完整还原的参数，绝不把回退的默认装置当成原始记录。
export function validNoteLink(url: string) {
  if (
    url.length > 640 ||
    !/^#diy\/[a-z][a-z0-9-]*\/[a-zA-Z0-9./-]+$/.test(url)
  ) {
    return false;
  }
  const route = url.slice(1);
  switch (noteKey(url)) {
    case 'analyzer':
      return validAnalyzerLink(url);
    case 'carts':
      return validCartsLink(url);
    case 'cell-meter':
      return validCellMeterLink(url);
    case 'deflector':
    case 'field-probe':
    case 'grating-screen':
    case 'phototube':
    case 'proton-orbit':
    case 'resonator':
    case 'slit-screen':
    case 'sound-cart':
    case 'wave-rope':
      return validPhysicsLink(url);
    case 'displacement':
      return validDisplacementLink(url);
    case 'eq-cell':
      return validEquilibriumLink(url);
    case 'extension':
      return validExtensionLink(url);
    case 'flight':
      return validFlightLink(url);
    case 'flux':
      return validFluxLink(url);
    case 'free-drop':
      return validFreeDropLink(url);
    case 'fringe':
      return validFringeLink(url);
    case 'gas-law':
      return validGasLink(url);
    case 'heat-cup':
      return validHeatCupLink(url);
    case 'ion-cup':
      return validIonCupLink(url);
    case 'light': {
      const setup = parseLight(route);
      return lightLink(setup) === url && !!lightModel(setup).image;
    }
    case 'manometer':
      return validManometerLink(url);
    case 'mix': {
      const setup = parseMixture(route);
      return mixtureLink(setup) === url && observe(setup).wet;
    }
    case 'optical-disc':
      return validRefractionLink(url);
    case 'rate-cell':
      return validRateCellLink(url);
    case 'rc-circuit':
      return validRcCircuitLink(url);
    case 'rig': {
      const setup = parseRig(route);
      const result = rigModel(setup);
      return rigLink(setup) === url && result.ready && !!result.measured;
    }
    case 'scope':
      return validScopeLink(url);
    case 'slope': {
      const setup = parseSlope(route);
      return slopeLink(setup) === url && slopeModel(setup).ready;
    }
    case 'tape':
      return validTapeLink(url);
    case 'titrate':
      return validTitrateLink(url);
    case 'torque':
      return validTorqueLink(url);
    case 'volumetric':
      return validVolumetricLink(url);
    case 'wire-gauge':
      return validWireGaugeLink(url);
    case 'wiring': {
      const { board, invalid } = parseWiring(route);
      return !invalid && wiringLink(board) === url && !solve(board).short;
    }
    default: {
      const plan = readPlan(route);
      if (!plan?.point) {
        return false;
      }
      return (
        url === '#diy/' + [plan.scene, plan.point.a, plan.point.b].join('/')
      );
    }
  }
}
export function noteEntries(raw: string): Entry[] {
  try {
    const data: unknown = JSON.parse(raw);
    if (Array.isArray(data)) {
      const rows: Entry[] = [];
      const seen = new Set<string>();
      for (const row of data.slice(0, noteLimit)) {
        if (
          row &&
          typeof row.url === 'string' &&
          !seen.has(row.url) &&
          validNoteLink(row.url) &&
          typeof row.condition === 'string' &&
          row.condition.length <= 2000 &&
          typeof row.result === 'string' &&
          row.result.length <= 2000 &&
          typeof row.reflection === 'string' &&
          row.reflection.length <= 500
        ) {
          const { url, condition, result, reflection } = row;
          rows.push({ url, condition, result, reflection });
          seen.add(url);
        }
      }
      return rows;
    }
  } catch {
    // 旧版或无效的本机记录不阻塞上课。
  }
  return [];
}

export function pairLink([a, b]: Pair) {
  return '#diy/compare/' + a.slice(5) + '~' + b.slice(5);
}
export function parsePair(route: string): Pair | undefined {
  if (!route.startsWith('diy/compare/') || route.length > 1300) {
    return;
  }
  const [a, b, ...extra] = route.slice('diy/compare/'.length).split('~');
  if (!a || !b || a === b || extra.length) {
    return;
  }
  const pair: Pair = ['#diy/' + a, '#diy/' + b];
  if (noteKey(pair[0]) === noteKey(pair[1]) && pair.every(validNoteLink)) {
    return pair;
  }
}
export function noteReport(
  rows: Entry[],
  title: (url: string) => string,
  base: string,
) {
  return [
    '赣学实验室 · DIY 实验本',
    '以下为课堂模拟记录。',
    ...rows.map((row, i) =>
      [
        '第 ' + (i + 1) + ' 组 · ' + title(row.url),
        '条件 ' + row.condition,
        '结果 ' + row.result,
        '观察与解释 ' + (row.reflection || '____________________________'),
        '复现 ' + new URL(row.url, base).href,
      ].join('\n'),
    ),
  ].join('\n\n');
}
