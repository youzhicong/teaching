import type { Trial } from './lesson-log';

import {
  acousticsDetails,
  pointColumns as acousticsHead,
  pointRows as acousticsRows,
  acousticsSummary,
} from '../acoustics/record';
import { recording } from '../acoustics/recording';
import { buretteDetails, buretteSummary } from '../burette/record';
import {
  calorimeterDetails,
  pointColumns as calorimeterHead,
  pointRows as calorimeterRows,
  calorimeterSummary,
} from '../calorimeter/record';
import {
  colorDetails,
  colorSummary,
  sampleColumns,
  sampleRows,
} from '../colorimetry/record';
import {
  corrosionDetails,
  corrosionSummary,
  dailyColumns,
  dailyRows,
} from '../corrosion/record';
import {
  axes,
  difference,
  reading,
  repeats,
  seriesFor,
  seriesLabel,
  sourceNames,
  summary,
} from '../course/plot/data';
import { graph } from '../course/plot/graph';
import {
  dropDetails,
  pointColumns as dropHead,
  pointRows as dropRows,
  dropSummary,
} from '../drop/record';
import {
  cellDetails,
  intervalColumns as cellHead,
  intervalRows as cellRows,
  cellSummary,
} from '../electrochem/record';
import { flaskDetails, flaskSummary } from '../flask/record';
import {
  impactDetails,
  pointColumns as impactHead,
  pointRows as impactRows,
  impactSummary,
} from '../impact/record';
import {
  kineticsDetails,
  pointColumns as kineticsHead,
  pointRows as kineticsRows,
  kineticsSummary,
} from '../kinetics/record';
import { diagnosisNote } from '../mistakes/catalog';
import { focalSummary, railDetails } from '../optics/record';
import { tankDetails, tankSummary } from '../overflow/record';
import {
  rayDetails,
  measurementColumns as rayHead,
  measurementRows as rayRows,
  raySummary,
} from '../ray/record';
import { saltDetails } from '../salt/record';
import {
  springDetails,
  pointColumns as springHead,
  pointRows as springRows,
  springSummary,
} from '../spring/record';
import {
  pointColumns,
  pointRows,
  probeDetails,
  probeSummary,
} from '../thermometer/record';
import {
  tapeDetails,
  pointColumns as tapeHead,
  pointRows as tapeRows,
  tapeSummary,
} from '../ticker/record';
import { scaleDetails, scaleSummary } from '../weigh/record';
import { circuitDetails } from '../wiring/record';
import { entryColumns, entryData } from './lesson-log';

type Answer = Pick<
  Trial,
  'group' | 'prediction' | 'question' | 'slot' | 'thought'
>;

const printStyle = [
  ':root{--ink:rgb(22 52 50);--accent:rgb(5 107 96);--line:rgb(209 221 213);--paper:rgb(246 248 241)}',
  'body{max-width:990px;margin:36px auto;padding:0 26px;color:var(--ink);font:17px/1.65 "Microsoft YaHei",sans-serif;overflow-wrap:anywhere}',
  'h1,h2,h3,p{margin:6px 0} h1{font-size:1.8em} h2{font-size:1.28em;border-top:3px solid var(--accent);padding:12px 0 4px;margin-top:25px}',
  'h3,b,small{color:var(--accent)} b{margin-right:12px} p{white-space:pre-wrap}',
  'table{width:100%;border-collapse:collapse;table-layout:fixed;margin:12px 0} th,td{border:1px solid var(--line);text-align:left;padding:7px 10px;white-space:pre-wrap}',
  'th:first-child{width:19%} th,img,dl{background:var(--paper)} article{padding:16px 0;border-bottom:1px solid var(--line)}',
  '.detail{display:grid;grid-template-columns:53% 1fr;gap:16px;align-items:center}img{display:block;width:100%;border-radius:10px}',
  'dl{margin:0;padding:10px 14px;border-radius:10px}dt{font-size:.85em;color:var(--accent)}dd{font-weight:700;margin:0 0 4px}',
  'figure{margin:14px 0;break-inside:avoid}figure svg{display:block;width:100%;height:auto}figcaption{font-weight:700;color:var(--accent)}',
  '.sounds{display:flex;gap:12px;margin-top:12px}.sounds figure{margin:0;min-width:0;flex:1}.sounds audio{width:100%;height:42px}@media print{.sounds{display:none}}',
  '@page{size:A4;margin:14mm} @media print{body{font-size:11pt;margin:0;padding:0}small{display:none}h2,h3{break-after:avoid}article,tr{break-inside:avoid}img{max-height:72mm;object-fit:contain}dl{border:1px solid var(--line)}}',
].join('\n');

// 正文只写文本节点。独立报告可断网阅读和打印，不携带课堂脚本或网络资源。
export function lessonReport(
  title: string,
  columns: string[],
  answers: Answer[],
  trials: Trial[],
  images: string[],
) {
  const date = new Date().toLocaleDateString('zh-CN');
  const doc = document.implementation.createHTMLDocument(title + ' · 本课报告');
  function add<K extends keyof HTMLElementTagNameMap>(
    parent: HTMLElement,
    tag: K,
    text = '',
  ) {
    const node = doc.createElement(tag);
    node.textContent = text;
    parent.append(node);
    return node;
  }
  add(doc.head, 'meta').setAttribute('charset', 'utf-8');
  add(doc.head, 'style', printStyle);
  const body = doc.body;
  add(body, 'small', '赣学实验室　/　同屏课堂　　按 Ctrl + P 打印或另存为 PDF');
  add(body, 'h1', title);
  const questions = [
    ...new Set([...answers, ...trials].map((row) => row.question)),
  ];
  add(
    body,
    'p',
    '导出于 ' +
      date +
      '　·　' +
      questions.length +
      ' 道问题　·　' +
      trials.length +
      ' 次实验',
  );
  for (const line of focalSummary(trials)) {
    add(body, 'p', line);
  }
  const collection = tankSummary(trials);
  if (collection) {
    add(body, 'p', collection);
  }
  const preparation = flaskSummary(trials);
  const temperatures = probeSummary(trials);
  const titration = buretteSummary(trials);
  const elastic = springSummary(trials);
  const colors = colorSummary(trials);
  const cell = cellSummary(trials);
  if (cell) {
    add(body, 'p', cell);
  }
  const impact = impactSummary(trials);
  if (impact) {
    add(body, 'p', impact);
  }
  const acoustics = acousticsSummary(trials);
  if (acoustics) {
    add(body, 'p', acoustics);
  }
  const calorimeter = calorimeterSummary(trials);
  if (calorimeter) {
    add(body, 'p', calorimeter);
  }
  const drop = dropSummary(trials);
  if (drop) {
    add(body, 'p', drop);
  }
  const kinetics = kineticsSummary(trials);
  if (kinetics) {
    add(body, 'p', kinetics);
  }
  const tape = tapeSummary(trials);
  if (tape) {
    add(body, 'p', tape);
  }
  const rust = corrosionSummary(trials);
  if (rust) {
    add(body, 'p', rust);
  }
  const rays = raySummary(trials);
  if (rays) {
    add(body, 'p', rays);
  }
  if (colors) {
    add(body, 'p', colors);
  }
  if (elastic) {
    add(body, 'p', elastic);
  }
  if (titration) {
    add(body, 'p', titration);
  }
  if (temperatures) {
    add(body, 'p', temperatures);
  }
  const weighing = scaleSummary(trials);
  if (weighing) {
    add(body, 'p', weighing);
  }
  if (preparation) {
    add(body, 'p', preparation);
  }
  const sets = seriesFor(trials);
  for (const [i, question] of questions.entries()) {
    add(body, 'h2', i + 1 + '. ' + question);
    const rows = answers
      .filter((row) => row.question === question)
      .sort((a, b) => (a.slot ?? 0) - (b.slot ?? 0));
    if (rows.length) {
      const table = add(body, 'table');
      const head = add(add(table, 'thead'), 'tr');
      for (const label of ['小组', '最新猜想', '观察与解释']) {
        add(head, 'th', label);
      }
      const list = add(table, 'tbody');
      for (const row of rows) {
        const tr = add(list, 'tr');
        for (const value of [row.group, row.prediction, row.thought]) {
          add(tr, 'td', value || '—');
        }
      }
    }
    for (const s of sets.filter(
      (item) =>
        item.question === question &&
        (item.source !== 'model' || item.points.length > 1),
    )) {
      const figure = add(body, 'figure');
      add(figure, 'figcaption', '分组数据图 · ' + seriesLabel(s));
      figure.append(graph(doc, s));
      add(figure, 'p', summary(s));
      for (const text of repeats(s).values()) {
        add(body, 'p', text);
      }
      const table = add(body, 'table');
      const head = add(add(table, 'thead'), 'tr');
      const { changing } = axes(s.topic, s.lock);
      const names = ['实验 / 小组', changing[0], s.topic.output + ' · 模型'];
      if (s.source !== 'model') {
        names.push(sourceNames[s.source] + '值', '输入减模型');
      }
      for (const name of names) {
        add(head, 'th', name);
      }
      const rows = add(table, 'tbody');
      for (const point of s.points) {
        const row = add(rows, 'tr');
        add(row, 'td', point.index + 1 + ' · ' + point.group);
        add(row, 'td', reading(point.x, changing[1]));
        add(row, 'td', reading(point.model, s.topic.unit));
        if (point.input !== undefined) {
          add(row, 'td', reading(point.input, s.topic.unit));
          add(row, 'td', difference(point.input, point.model, s.topic.unit));
        }
      }
    }
    for (const [index, trial] of trials.entries()) {
      if (trial.question !== question) {
        continue;
      }
      const card = add(body, 'article');
      add(card, 'h3', '实验 ' + (index + 1) + '　·　' + trial.group);
      const detail = add(card, 'div');
      const image = images[index];
      if (
        image &&
        /^data:image\/(?:webp|png);base64,[\d+/A-Za-z]+=*$/.test(image)
      ) {
        detail.className = 'detail';
        const photo = add(detail, 'img');
        photo.src = image;
        photo.alt = trial.group + '实验画面与板书';
      }
      const readings = add(detail, 'dl');
      function addObservations(headers: string[], data: string[][]) {
        const table = add(card, 'table');
        const head = add(add(table, 'thead'), 'tr');
        for (const title of headers) {
          add(head, 'th', title);
        }
        const bodyRows = add(table, 'tbody');
        for (const row of data) {
          const tr = add(bodyRows, 'tr');
          for (const value of row) {
            add(tr, 'td', value);
          }
        }
      }
      if (trial.cell) {
        addObservations(cellHead, cellRows(trial.cell));
      }
      if (trial.impact) {
        addObservations(impactHead, impactRows(trial.impact));
      }
      if (trial.acoustics) {
        const panel = add(card, 'div');
        panel.className = 'sounds';
        for (const [track, label] of [
          ['actual', '现场声'],
          ['estimate', '按记录推算'],
          ['student', '按学生作答'],
        ] as const) {
          const data = recording(trial.acoustics, track);
          if (data) {
            const figure = add(panel, 'figure');
            add(figure, 'figcaption', label);
            const player = add(figure, 'audio');
            player.setAttribute('aria-label', trial.group + ' · ' + label);
            player.setAttribute('controls', '');
            player.setAttribute('preload', 'none');
            player.setAttribute('src', data);
          }
        }
        addObservations(
          acousticsHead(trial.acoustics),
          acousticsRows(trial.acoustics),
        );
      }
      if (trial.calorimeter) {
        addObservations(calorimeterHead, calorimeterRows(trial.calorimeter));
      }
      if (trial.drop) {
        addObservations(dropHead(trial.drop), dropRows(trial.drop));
      }
      if (trial.kinetics) {
        addObservations(kineticsHead, kineticsRows(trial.kinetics));
      }
      if (trial.tape) {
        addObservations(tapeHead, tapeRows(trial.tape));
      }
      if (trial.corrosion) {
        addObservations(
          dailyColumns(trial.corrosion),
          dailyRows(trial.corrosion),
        );
      }
      if (trial.ray?.points.length) {
        addObservations(rayHead, rayRows(trial.ray));
      }
      if (trial.colorTest) {
        addObservations(sampleColumns, sampleRows(trial.colorTest));
      }
      if (trial.spring?.points.length) {
        addObservations(springHead(trial.spring), springRows(trial.spring));
      }
      if (trial.probe?.points.length) {
        addObservations(pointColumns, pointRows(trial.probe));
      }
      for (const [j, value] of entryData(trial).entries()) {
        add(readings, 'dt', entryColumns(trial, columns)[j]);
        add(readings, 'dd', value);
      }
      for (const [name, value] of [
        ['金属分析', trial.cell ? cellDetails(trial.cell) : undefined],
        ['碰撞分析', trial.impact ? impactDetails(trial.impact) : undefined],
        [
          '声波分析',
          trial.acoustics ? acousticsDetails(trial.acoustics) : undefined,
        ],
        [
          '量热分析',
          trial.calorimeter ? calorimeterDetails(trial.calorimeter) : undefined,
        ],
        ['落体分析', trial.drop ? dropDetails(trial.drop) : undefined],
        [
          '速率分析',
          trial.kinetics ? kineticsDetails(trial.kinetics) : undefined,
        ],
        ['纸带分析', trial.tape ? tapeDetails(trial.tape) : undefined],
        [
          '锈蚀分析',
          trial.corrosion ? corrosionDetails(trial.corrosion) : undefined,
        ],
        ['光路与测角', trial.ray ? rayDetails(trial.ray) : undefined],
        [
          '比色与核对',
          trial.colorTest ? colorDetails(trial.colorTest) : undefined,
        ],
        ['弹簧与核对', trial.spring ? springDetails(trial.spring) : undefined],
        ['温度计与核对', trial.probe ? probeDetails(trial.probe) : undefined],
        [
          '滴定与核对',
          trial.burette ? buretteDetails(trial.burette) : undefined,
        ],
        ['容量瓶与核对', trial.flask ? flaskDetails(trial.flask) : undefined],
        [
          trial.scale?.cylinder ? '量筒与核对' : '天平与核对',
          trial.scale ? scaleDetails(trial.scale) : undefined,
        ],
        ['溢水杯与核对', trial.tank ? tankDetails(trial.tank) : undefined],
        ['光具座与测量', trial.rail ? railDetails(trial.rail) : undefined],
        ['提纯过程与作答', trial.batch ? saltDetails(trial.batch) : undefined],
        [
          '接线与观察',
          trial.wiring
            ? circuitDetails(trial.wiring, trial.estimate)
            : undefined,
        ],
        [trial.demo?.attempt ? '操作核对' : '错因', diagnosisNote(trial.demo)],
        ['当时猜想', trial.prediction],
        ['实验观察', trial.thought],
        ['老师点评', trial.note],
      ]) {
        if (value) {
          const line = add(card, 'p');
          add(line, 'b', name);
          line.append(value);
        }
      }
    }
  }
  return '<!doctype html>\n' + doc.documentElement.outerHTML;
}
