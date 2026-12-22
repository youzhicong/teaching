import type { Group } from 'three';

import type { Topic } from './topic';

import { apparatus } from './apparatus';
import { chemModels } from './chem-models';
import { construct } from './constructions';
import { culture } from './culture';
import { fields } from './fields';
import { figures } from './figures';
import { tools } from './graphics';
import { nature } from './nature';
import { observations } from './observations';
import { projections } from './projections';
import { reactions } from './reactions';
import { sensors } from './sensors';
import { structures } from './structures';

export function courseModel(t: Topic, g: Group, a: number, b = t.y[4]) {
  const pen = tools(g);
  if (
    !construct(t, pen, a, b) &&
    !observations(t, pen, a, b) &&
    !structures(t, pen, a, b) &&
    !sensors(t, pen, a, b) &&
    !fields(t, pen, a, b) &&
    !reactions(t, pen, a, b) &&
    !projections(t, pen, a, b) &&
    !apparatus(t, pen, a, b) &&
    !figures(t, pen, a, b) &&
    !chemModels(t, pen, a, b) &&
    !nature(t, pen, a, b) &&
    !culture(t, pen, a)
  ) {
    throw new Error('缺少模型 ' + t.scene);
  }
}
