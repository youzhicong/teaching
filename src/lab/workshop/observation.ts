import type { Experiment } from './experiment';

import { balance } from './balance';
import { cut, directions } from './section';

export const directionLabels = {
  diagonal: '对角切',
  oblique: '自由斜切',
  horizontal: '水平切',
};
export function measuredSection(
  state: Pick<Experiment, 'direction' | 'length' | 'position' | 'slope'>,
) {
  const n = directions[state.direction].clone();
  if (state.direction === 'oblique') {
    n.x = (-state.slope / 100) * n.y;
  }
  return cut(n, state.position, state.length);
}
export function describeModel(state: Experiment) {
  if (state.geometry) {
    const section = measuredSection(state);
    return {
      label: section.name,
      setting:
        directionLabels[state.direction] + ' · 偏移 ' + state.position + '%',
      result: '面积 ' + section.area.toFixed(2) + ' cm²',
    };
  }
  const { a, b, difference } = balance(state.left, state.right);
  let label = '水平平衡';
  if (difference) {
    label = difference > 0 ? '左端下沉' : '右端下沉';
  }
  return {
    label,
    setting:
      '左 ' + state.left.distance + ' 格 · 右 ' + state.right.distance + ' 格',
    result:
      '水平时力矩 ' +
      a +
      ' ' +
      ['<', '=', '>'][Math.sign(difference) + 1] +
      ' ' +
      b +
      ' N·cm',
  };
}
export function moveModel(model: Experiment, value: number) {
  if (model.geometry) {
    const position = Math.max(-92, Math.min(92, Math.round(value)));
    return { ...model, position, split: model.split && position === 0 };
  }
  const distance = Math.max(1, Math.min(6, Math.round(value)));
  return { ...model, right: { ...model.right, distance } };
}
