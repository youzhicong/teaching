import type { Component } from 'vue';

import Beam from '../beam/bench.vue';
import Capacitor from '../capacitor/bench.vue';
import Capillary from '../capillary/bench.vue';
import Carbon from '../carbon/bench.vue';
import Conductivity from '../conductivity/bench.vue';
import Dilution from '../dilution/bench.vue';
import Dipole from '../dipole/bench.vue';
import Equilibrium from '../equilibrium/bench.vue';
import Film from '../film/bench.vue';
import Flame from '../flame/bench.vue';
import Fringe from '../fringes/bench.vue';
import Gas from '../gas/bench.vue';
import Induction from '../induction/bench.vue';
import Isomers from '../isomers/bench.vue';
import Lattice from '../lattice/bench.vue';
import Orbit from '../orbit/bench.vue';
import Photoelectric from '../photoelectric/bench.vue';
import Polarization from '../polarization/bench.vue';
import Potential from '../potential/bench.vue';
import Precipitation from '../precipitation/bench.vue';
import Ruler from '../ruler/bench.vue';
import Transformer from '../transformer/bench.vue';
import Tyndall from '../tyndall/bench.vue';
import Measurement from './measurement.vue';

// 复用课堂实操仪器，独立于参数对照，避免把理想值填入手动测量记录。
export const instruments: Record<string, [string, Component]> = {
  boyle: ['密闭气筒', Gas],
  charles: ['定容气室', Gas],
  idealvolume: ['密闭气筒', Gas],
  capacitor: ['电容器', Capacitor],
  capillary: ['毛细管', Capillary],
  chemicalbalance: ['反应容器', Equilibrium],
  equilibriumconstant: ['反应容器', Equilibrium],
  crystal: ['晶胞模型', Lattice],
  dissociation: ['弱电解质模型', Dilution],
  electrolyte: ['电导仪', Conductivity],
  electron: ['电子束模型', Beam],
  equipotential: ['电势探针', Potential],
  faraday: ['线圈', Induction],
  film: ['油膜图', Film],
  flame: ['焰色图谱', Flame],
  interference: ['双缝片', Fringe],
  slit: ['单缝片', Fringe],
  isomers: ['碳原子球', Isomers],
  magpath: ['磁场线圈', Orbit],
  organic: ['键杆', Carbon],
  photoelectric: ['光电管', Photoelectric],
  polarity: ['分子模型', Dipole],
  polarization: ['偏振片', Polarization],
  precipitate: ['试管', Precipitation],
  ruler: ['刻度尺', Ruler],
  transformer: ['铁芯', Transformer],
  tyndall: ['光源', Tyndall],
  lens: ['光具座', Measurement],
  titration: ['滴定管', Measurement],
};
