import type { Acoustics } from '../acoustics/model';
import type { Burette } from '../burette/model';
import type { Calorimeter } from '../calorimeter/model';
import type { Desk as ColorTest } from '../colorimetry/model';
import type { Corrosion } from '../corrosion/model';
import type { Submission } from '../course/plot/data';
import type { Drop } from '../drop/model';
import type { Cell } from '../electrochem/model';
import type { Flask } from '../flask/model';
import type { Impact } from '../impact/model';
import type { Kinetics } from '../kinetics/model';
import type { Demonstration } from '../mistakes/case';
import type { Rail } from '../optics/model';
import type { Overflow } from '../overflow/model';
import type { Ray } from '../ray/model';
import type { Batch } from '../salt/model';
import type { Spring } from '../spring/model';
import type { Probe } from '../thermometer/model';
import type { Tape } from '../ticker/model';
import type { Weighing } from '../weigh/model';
import type { Board } from '../wiring/board';
import type { Estimate } from '../wiring/reading';
import type { Apparatus } from './apparatus';
import type { Experiment } from './experiment';
import type { Inquiry } from './inquiry';

import { triggerDownload } from '../../utils/download';
import {
  acousticsColumns,
  acousticsData,
  acousticsText,
} from '../acoustics/record';
import { buretteColumns, buretteData, buretteDetails } from '../burette/record';
import {
  calorimeterColumns,
  calorimeterData,
  calorimeterText,
} from '../calorimeter/record';
import {
  colorColumns,
  colorData,
  colorDetails,
  colorText,
} from '../colorimetry/record';
import {
  corrosionColumns,
  corrosionData,
  corrosionText,
} from '../corrosion/record';
import { topics } from '../course/catalog';
import { plotColumns, plotFields, plotRow } from '../course/plot/data';
import { dropColumns, dropData, dropText } from '../drop/record';
import { cellColumns, cellData, cellText } from '../electrochem/record';
import {
  basicColumns,
  flaskColumns,
  flaskData,
  flaskDetails,
} from '../flask/record';
import { impactColumns, impactData, impactText } from '../impact/record';
import {
  kineticsColumns,
  kineticsData,
  kineticsText,
} from '../kinetics/record';
import {
  diagnosisNote,
  mistakeColumns,
  mistakeData,
} from '../mistakes/catalog';
import { railColumns, railData, railDetails } from '../optics/record';
import { tankColumns, tankData, tankDetails } from '../overflow/record';
import { rayColumns, rayData, rayText } from '../ray/record';
import { saltColumns, saltData, saltDetails } from '../salt/record';
import {
  springColumns,
  springData,
  springDetails,
  pointText as springPoints,
} from '../spring/record';
import {
  pointText,
  probeColumns,
  probeData,
  probeDetails,
} from '../thermometer/record';
import { tapeColumns, tapeData, tapeText } from '../ticker/record';
import { measurementColumns, scaleData, scaleDetails } from '../weigh/record';
import { circuitColumns, circuitData, circuitDetails } from '../wiring/record';
import { measure, readings } from './apparatus';
import { inquiryData, plans } from './inquiry';
import { describeModel } from './observation';

export interface Stroke {
  ink: string;
  points: string;
}
export interface CameraView {
  position: [number, number, number];
  zoom: number;
}

export interface Trial {
  cell?: Cell;
  impact?: Impact;
  acoustics?: Acoustics;
  calorimeter?: Calorimeter;
  drop?: Drop;
  kinetics?: Kinetics;
  tape?: Tape;
  corrosion?: Corrosion;
  ray?: Ray;
  colorTest?: ColorTest;
  spring?: Spring;
  burette?: Burette;
  probe?: Probe;
  scale?: Weighing;
  plot?: Submission;
  flask?: Flask;
  tank?: Overflow;
  rail?: Rail;
  batch?: Batch;
  estimate?: Estimate;
  wiring?: Board;
  demo?: Demonstration;
  demoCameras?: CameraView[];
  camera?: CameraView;
  benchCamera?: CameraView;
  apparatusView?: { pitch: number; yaw: number };
  guides?: boolean;
  strokes?: Stroke[];
  slot?: number;
  group: string;
  question: string;
  prediction: string;
  thought: string;
  note: string;
  rig: Apparatus;
  model: Experiment;
  inquiry?: Inquiry;
}
export function entryColumns(trial: Trial, columns: string[]) {
  if (trial.cell) {
    return cellColumns;
  }
  if (trial.impact) {
    return impactColumns;
  }
  if (trial.acoustics) {
    return acousticsColumns;
  }
  if (trial.calorimeter) {
    return calorimeterColumns;
  }
  if (trial.drop) {
    return dropColumns;
  }
  if (trial.kinetics) {
    return kineticsColumns;
  }
  if (trial.tape) {
    return tapeColumns;
  }
  if (trial.corrosion) {
    return corrosionColumns;
  }
  if (trial.ray) {
    return rayColumns;
  }
  if (trial.colorTest) {
    return colorColumns;
  }
  if (trial.spring) {
    return springColumns;
  }
  if (trial.burette) {
    return buretteColumns;
  }
  if (trial.probe) {
    return probeColumns;
  }
  if (trial.scale) {
    return measurementColumns([trial]);
  }
  const t = trial.inquiry && topics[trial.inquiry.scene];
  if (trial.plot && t) {
    return plotColumns(t);
  }
  if (trial.flask) {
    return trial.flask.basic ? basicColumns : flaskColumns;
  }
  if (trial.tank) {
    return tankColumns;
  }
  if (trial.rail) {
    return railColumns;
  }
  if (trial.batch) {
    return saltColumns;
  }
  if (trial.wiring) {
    return circuitColumns;
  }
  return trial.demo ? mistakeColumns : columns;
}
export function entryData(trial: Trial) {
  if (trial.cell) {
    return cellData(trial.cell);
  }
  if (trial.impact) {
    return impactData(trial.impact);
  }
  if (trial.acoustics) {
    return acousticsData(trial.acoustics);
  }
  if (trial.calorimeter) {
    return calorimeterData(trial.calorimeter);
  }
  if (trial.drop) {
    return dropData(trial.drop);
  }
  if (trial.kinetics) {
    return kineticsData(trial.kinetics);
  }
  if (trial.tape) {
    return tapeData(trial.tape);
  }
  if (trial.corrosion) {
    return corrosionData(trial.corrosion);
  }
  if (trial.ray) {
    return rayData(trial.ray);
  }
  if (trial.colorTest) {
    return colorData(trial.colorTest);
  }
  if (trial.spring) {
    return springData(trial.spring);
  }
  if (trial.burette) {
    return buretteData(trial.burette);
  }
  if (trial.probe) {
    return probeData(trial.probe);
  }
  if (trial.scale) {
    return scaleData(trial.scale);
  }
  if (trial.flask) {
    return flaskData(trial.flask);
  }
  if (trial.tank) {
    return tankData(trial.tank);
  }
  if (trial.rail) {
    return railData(trial.rail);
  }
  if (trial.batch) {
    return saltData(trial.batch);
  }
  if (trial.wiring) {
    return circuitData(trial.wiring);
  }
  if (trial.demo) {
    return mistakeData(trial.demo);
  }
  if (trial.inquiry) {
    const t = topics[trial.inquiry.scene];
    if (t && trial.plot) {
      return plotRow(t, trial.inquiry, trial.plot);
    }
    return inquiryData(trial.inquiry);
  }
  if (trial.model.geometry) {
    const { label, setting, result } = describeModel(trial.model);
    const cut =
      trial.model.direction === 'oblique'
        ? setting + ' · 斜率 ' + trial.model.slope / 100
        : setting;
    return [cut, '棱长 ' + trial.model.length + ' cm', label, result];
  }
  const { left, right, difference } = readings(trial.rig);
  let label = '水平平衡';
  if (difference) {
    label = difference > 0 ? '左端下沉' : '右端下沉';
  }
  return [
    left.force + ' N × ' + left.distance + ' cm',
    right.force + ' N × ' + right.distance + ' cm',
    label,
    left.moment +
      ' ' +
      ['<', '=', '>'][Math.sign(difference) + 1] +
      ' ' +
      right.moment +
      ' N·cm',
  ];
}

function quoteCell(text: string) {
  const safe = /^\s*[=+@-]/.test(text) ? "'" + text : text;
  return '"' + safe.replaceAll('"', '""') + '"';
}
export function experimentTable(trials: Trial[], geometry: boolean) {
  const inquiry = trials[0]?.inquiry;
  const fields =
    (inquiry && plans[inquiry.scene]?.columns) ??
    (geometry
      ? ['切法和偏移', '棱长', '截面', '面积']
      : [
          '左侧力（N）',
          '左侧刻度（cm）',
          '右侧力（N）',
          '右侧刻度（cm）',
          '观察',
          '水平位置力矩对比',
        ]);
  // 只展开本节课实际用过的实验类型，混合记录按相同列序导出。
  const extensions = [
    {
      key: 'cell',
      headers: [...cellColumns, '金属分析与分段记录'],
      details: (t: Trial) => t.cell && cellText(t.cell),
    },
    {
      key: 'impact',
      headers: [...impactColumns, '碰撞分析与逐帧记录'],
      details: (t: Trial) => t.impact && impactText(t.impact),
    },
    {
      key: 'acoustics',
      headers: [...acousticsColumns, '声波分析与逐点记录'],
      details: (t: Trial) => t.acoustics && acousticsText(t.acoustics),
    },
    {
      key: 'calorimeter',
      headers: [...calorimeterColumns, '量热分析与逐点记录'],
      details: (t: Trial) => t.calorimeter && calorimeterText(t.calorimeter),
    },
    {
      key: 'drop',
      headers: [...dropColumns, '落体分析与逐点记录'],
      details: (t: Trial) => t.drop && dropText(t.drop),
    },
    {
      key: 'kinetics',
      headers: [...kineticsColumns, '速率分析与逐点记录'],
      details: (t: Trial) => t.kinetics && kineticsText(t.kinetics),
    },
    {
      key: 'tape',
      headers: [...tapeColumns, '纸带分析与逐点记录'],
      details: (t: Trial) => t.tape && tapeText(t.tape),
    },
    {
      key: 'corrosion',
      headers: [...corrosionColumns, '锈蚀过程与逐日记录'],
      details: (t: Trial) => t.corrosion && corrosionText(t.corrosion),
    },
    {
      key: 'ray',
      headers: [...rayColumns, '测角条件与测点'],
      details: (t: Trial) => t.ray && rayText(t.ray),
    },
    {
      key: 'colorTest',
      headers: [...colorColumns, '三杯观察与核对'],
      details: (t: Trial) =>
        t.colorTest &&
        [colorDetails(t.colorTest), colorText(t.colorTest)].join(' · '),
    },
    {
      key: 'spring',
      headers: [...springColumns, '弹簧与测点'],
      details: (t: Trial) =>
        t.spring &&
        [springDetails(t.spring), springPoints(t.spring)]
          .filter(Boolean)
          .join(' · '),
    },
    {
      key: 'burette',
      headers: [...buretteColumns, '滴定与核对'],
      details: (t: Trial) => t.burette && buretteDetails(t.burette),
    },
    {
      key: 'probe',
      headers: [...probeColumns, '测温与核对'],
      details: (t: Trial) =>
        t.probe &&
        [probeDetails(t.probe), pointText(t.probe)].filter(Boolean).join(' · '),
    },
    {
      key: 'scale',
      headers: [...measurementColumns(trials), '称量与量筒核对'],
      details: (t: Trial) => t.scale && scaleDetails(t.scale),
    },
    {
      key: 'flask',
      headers: [
        ...(trials.find((t) => t.flask)?.flask?.basic
          ? basicColumns
          : flaskColumns),
        '容量瓶与核对',
      ],
      details: (t: Trial) => t.flask && flaskDetails(t.flask),
    },
    {
      key: 'tank',
      headers: [...tankColumns, '溢水杯与核对'],
      details: (t: Trial) => t.tank && tankDetails(t.tank),
    },
    {
      key: 'rail',
      headers: [...railColumns, '光具座与测量'],
      details: (t: Trial) => t.rail && railDetails(t.rail),
    },
    {
      key: 'batch',
      headers: [...saltColumns, '提纯过程与作答'],
      details: (t: Trial) => t.batch && saltDetails(t.batch),
    },
    {
      key: 'wiring',
      headers: [...circuitColumns, '接线与观察'],
      details: (t: Trial) => t.wiring && circuitDetails(t.wiring, t.estimate),
    },
    {
      key: 'demo',
      headers: [...mistakeColumns, '错因'],
      details: (t: Trial) => diagnosisNote(t.demo),
    },
  ] as const;
  const used = extensions.filter(({ key }) => trials.some((t) => t[key]));
  const plotHeaders = trials.some((t) => t.plot)
    ? ['固定条件', '数值来源', '小组输入', '模型值', '差值（输入减模型）']
    : [];
  const rows = trials.map((t) => {
    let data = t.plot && t.inquiry ? inquiryData(t.inquiry) : entryData(t);
    if (!geometry && !t.inquiry) {
      const a = measure(t.rig.left);
      const b = measure(t.rig.right);
      data = [
        ...[a.force, a.distance, b.force, b.distance].map(String),
        ...data.slice(2),
      ];
    }
    const extra: string[] = [];
    const topic = t.inquiry && topics[t.inquiry.scene];
    if (t.plot && topic && t.inquiry) {
      extra.push(...plotFields(topic, t.inquiry, t.plot));
    } else {
      extra.push(...plotHeaders.map(() => ''));
    }
    for (const { key, headers, details } of used) {
      if (t[key]) {
        extra.push(...entryData(t), details(t) ?? '');
        data = fields.map(() => '');
      } else {
        extra.push(...headers.map(() => ''));
      }
    }
    return [
      t.group,
      t.question,
      t.prediction,
      ...data,
      ...extra,
      t.thought,
      t.note,
    ];
  });
  return [
    [
      '小组',
      '课堂问题',
      '猜想',
      ...fields,
      ...plotHeaders,
      ...used.flatMap((extension) => extension.headers),
      '学生解释',
      '老师点评',
    ],
    ...rows,
  ]
    .map((row) => row.map(quoteCell).join(','))
    .join('\r\n');
}
export function saveTable(trials: Trial[], title: string, geometry: boolean) {
  downloadLesson(
    title + '-课堂记录.csv',
    experimentTable(trials, geometry),
    'text/csv',
  );
}
export function downloadLesson(name: string, text: string, type: string) {
  const url = URL.createObjectURL(
    new Blob(['\uFEFF', text], { type: type + ';charset=utf-8' }),
  );
  triggerDownload(url, name, 1000);
}
