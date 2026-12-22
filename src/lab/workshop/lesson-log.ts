import type { Demonstration } from '../mistakes/case';
import type { Batch } from '../salt/model';
import type { Board } from '../wiring/board';
import type { Estimate } from '../wiring/reading';
import type { Apparatus } from './apparatus';
import type { Experiment } from './experiment';
import type { Inquiry } from './inquiry';

import { triggerDownload } from '../../utils/download';
import {
  diagnosisNote,
  mistakeColumns,
  mistakeData,
} from '../mistakes/catalog';
import { saltColumns, saltData, saltDetails } from '../salt/record';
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
  if (trial.batch) {
    return saltColumns;
  }
  if (trial.wiring) {
    return circuitColumns;
  }
  return trial.demo ? mistakeColumns : columns;
}
export function entryData(trial: Trial) {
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
  const includeDemo = trials.some((t) => t.demo);
  const includeWiring = trials.some((t) => t.wiring);
  const includeSalt = trials.some((t) => t.batch);
  const rows = trials.map((t) => {
    let data = entryData(t);
    if (!geometry && !t.inquiry) {
      const a = measure(t.rig.left);
      const b = measure(t.rig.right);
      data = [
        ...[a.force, a.distance, b.force, b.distance].map(String),
        ...data.slice(2),
      ];
    }
    const extra: string[] = [];
    if (includeSalt) {
      if (t.batch) {
        extra.push(...saltData(t.batch), saltDetails(t.batch));
        data = fields.map(() => '');
      } else {
        extra.push(...saltColumns.map(() => ''), '');
      }
    }
    if (includeWiring) {
      if (t.wiring) {
        extra.push(
          ...circuitData(t.wiring),
          circuitDetails(t.wiring, t.estimate),
        );
        data = fields.map(() => '');
      } else {
        extra.push(...circuitColumns.map(() => ''), '');
      }
    }
    if (includeDemo) {
      if (t.demo) {
        extra.push(...mistakeData(t.demo), diagnosisNote(t.demo) ?? '');
        data = fields.map(() => '');
      } else {
        extra.push(...mistakeColumns.map(() => ''), '');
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
      ...(includeSalt ? [...saltColumns, '提纯过程与作答'] : []),
      ...(includeWiring ? [...circuitColumns, '接线与观察'] : []),
      ...(includeDemo ? [...mistakeColumns, '错因'] : []),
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
