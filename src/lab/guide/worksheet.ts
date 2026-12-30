import type { LineFit } from './line-fit';
import type { PlotLine } from './plot';
import type { Report } from './reports';
import type { Task } from './task';

import { packing } from './kits';
import { fitSummary, motionHint, plotNumber } from './line-fit';
import { noteCondition } from './notebook';
import { identifier, organize } from './reports';
import { labels, taskAddress } from './task';

const style = `
:root{--ink:rgb(20 52 52);--accent:rgb(0 104 90);--line:rgb(143 170 162)}
body{color:var(--ink);font:16px/1.5 "Microsoft YaHei",sans-serif;max-width:860px;margin:24px auto;padding:12px;overflow-wrap:anywhere}
header{display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap;color:var(--accent);border-bottom:2px solid var(--accent);padding-bottom:6px}
a{color:inherit}h1{font-size:1.55em;margin:.4em 0}h2{font-size:1.08em;color:var(--accent);margin:.88em 0 .3em}
p{margin:.32em 0}table{border-collapse:collapse;width:100%;table-layout:fixed}
th,td{border:1px solid var(--line);text-align:left;padding:4px 7px}
th:first-child{width:9%}th:nth-child(2){width:37%}
td{height:12mm}tr,section{break-inside:avoid}
article+article{break-before:page;margin-top:2rem}
article p{white-space:pre-wrap}
article td{height:8mm}
div{border-bottom:1px dotted var(--line);height:8mm}
footer{font-size:.84em;color:var(--accent);margin-top:5mm}
@page{size:A4;margin:13mm}
@media print{body{font-size:10.5pt;padding:0;margin:auto}a{display:none}}
`;
// 页面与打印版共用同一份文本，导入内容一律按纯文本写入。
function printable(name: string) {
  const doc = document.implementation.createHTMLDocument(name);
  doc.documentElement.lang = 'zh-CN';
  function append(parent: HTMLElement, tag: string, text = '') {
    const node = doc.createElement(tag);
    node.textContent = text;
    parent.append(node);
    return node;
  }
  append(doc.head, 'meta').setAttribute('charset', 'utf-8');
  const scale = append(doc.head, 'meta');
  scale.setAttribute('name', 'viewport');
  scale.setAttribute('content', 'width=device-width,initial-scale=1');
  append(doc.head, 'style', style);
  return { doc, append };
}
export function worksheet(
  scene: string,
  title: string,
  task: Task,
  base: string,
) {
  const { doc, append } = printable('课堂实验单 · ' + title);
  const body = doc.body;
  const header = append(body, 'header', '赣学实验室　/　课堂实验单');
  const address = taskAddress(task, base);
  if (address && /^https?:\/\//.test(address)) {
    append(header, 'a', '打开在线任务 ↗').setAttribute('href', address);
  }
  append(body, 'h1', title);
  append(
    body,
    'p',
    '班级 __________　姓名 __________　小组 ______　日期 __________',
  );
  append(body, 'h2', '01　探究问题');
  append(
    body,
    'p',
    task.question || '比较各组实验条件与观察结果，你有什么发现？',
  );
  append(body, 'p', '模拟器材与材料　' + packing(scene).join('、'));
  append(body, 'h2', '02　我的预测');
  append(body, 'div');
  append(body, 'div');
  append(body, 'h2', '03　实验记录');
  const table = append(body, 'table');
  const head = append(append(table, 'thead'), 'tr');
  for (const title of ['组别', '实验条件', '观察与读数（标明单位）']) {
    append(head, 'th', title);
  }
  const rows = append(table, 'tbody');
  for (const [index, url] of task.urls.entries()) {
    const row = append(rows, 'tr');
    append(row, 'td', labels[index]);
    append(row, 'td', noteCondition(url));
    append(row, 'td');
  }
  const section = append(body, 'section');
  append(section, 'h2', '04　解释与结论');
  append(section, 'p', '引用至少两组观察或读数，说明它们是否支持你的预测。');
  for (let i = 0; i < 3; i++) {
    append(section, 'div');
  }
  append(
    section,
    'footer',
    '本单用于课堂模拟探究。完成后核对各组条件，记录可能影响判断的因素。',
  );
  return '<!doctype html>' + doc.documentElement.outerHTML;
}

export function reviewSheet(reports: Report[], title: (url: string) => string) {
  const name = reports.length === 1 ? '实验反馈单' : '课堂报告汇总';
  const { doc, append } = printable('赣学实验室 · ' + name);
  for (const group of organize(reports)) {
    const page = append(doc.body, 'article');
    append(page, 'header', '赣学实验室　/　' + name);
    append(page, 'h1', title(group.task.urls[0] ?? '') || '对照探究');
    if (group.task.question) {
      append(page, 'p', '探究问题　' + group.task.question);
    }
    if (group.rows.length > 1) {
      append(
        page,
        'p',
        '共 ' +
          group.rows.length +
          ' 份　已写预测 ' +
          group.predictions +
          ' 份　已写结论 ' +
          group.explanations +
          ' 份　已阅 ' +
          group.checked +
          ' 份',
      );
    }
    for (const row of group.rows) {
      const block = append(page, 'section');
      append(
        block,
        'h2',
        identifier(row) + (group.duplicates.has(row.team) ? ' · 同组多份' : ''),
      );
      append(block, 'p', '预测　' + (row.prediction || '未填写'));
      const grid = append(block, 'table');
      const head = append(grid, 'tr');
      for (const column of ['组别', '实验条件', '报告中的观察和读数']) {
        append(head, 'th', column);
      }
      for (const [index, result] of row.results.entries()) {
        const tr = append(grid, 'tr');
        append(tr, 'td', labels[index]);
        append(tr, 'td', group.conditions[index]);
        append(tr, 'td', result);
      }
      append(block, 'p', '结论　' + (row.explanation || '未填写'));
      append(block, 'p', '教师反馈　' + (row.feedback.trim() || '未填写'));
      append(block, 'footer', row.checked ? '已阅' : '待阅');
    }
  }
  return '<!doctype html>' + doc.documentElement.outerHTML;
}

export function plotSheet(
  picture: SVGSVGElement,
  title: string,
  line: PlotLine,
  fit?: LineFit,
) {
  const { doc, append } = printable('赣学实验室 · ' + title + '关系图');
  const { body } = doc;
  append(
    doc.head,
    'style',
    `
    figure{break-inside:avoid;margin:12px auto;text-align:center}
    svg{display:block;width:100%;max-height:87mm;margin:auto;overflow:visible}
    text{font-size:12px;fill:var(--ink)}
    .grid line{stroke:var(--line);stroke-opacity:.55}
    .axis,.trace,.regression{stroke:var(--ink);stroke-width:1.5;fill:none}
    .trace{stroke-dasharray:5 4;stroke:var(--line)}
    .regression{stroke:var(--accent);stroke-width:2.5}
    .pin{fill:var(--ink);stroke:white;stroke-width:1.5}
    table th:first-child,table th:nth-child(2){width:auto}
    td{height:auto;font-variant-numeric:tabular-nums}
    @media print{figure{max-width:172mm}}
  `,
  );
  append(body, 'header', '赣学实验室　/　模拟测量记录');
  append(body, 'h1', title + ' · 关系图');
  append(
    body,
    'p',
    '班级 __________　姓名 __________　小组 ______　日期 __________',
  );
  if (line.fixed) {
    append(body, 'p', '控制条件　' + line.fixed);
  }
  const graph = append(body, 'figure');
  append(graph, 'figcaption', '纵轴　' + line.y);
  const svg = picture.cloneNode(true) as SVGSVGElement;
  for (const guide of svg.querySelectorAll('.mark,.residual')) {
    guide.remove();
  }
  for (const dot of svg.querySelectorAll('.dot')) {
    dot.removeAttribute('tabindex');
    dot.removeAttribute('aria-pressed');
    dot.removeAttribute('role');
    dot.querySelector('.pin')?.setAttribute('r', '5');
  }
  graph.append(svg);
  append(graph, 'b', '横轴　' + line.x);
  if (fit) {
    append(graph, 'p', '最小二乘直线　' + fitSummary(fit));
    const hint = motionHint(line, fit);
    if (hint) {
      append(graph, 'p', hint);
    }
  }
  const table = append(body, 'table');
  const head = append(append(table, 'thead'), 'tr');
  for (const field of [line.x, line.y, ...(fit ? ['拟合值', '残差'] : [])]) {
    append(head, 'th', field);
  }
  const rows = append(table, 'tbody');
  for (const point of line.points) {
    const row = append(rows, 'tr');
    for (const value of [
      point.x,
      point.y,
      ...(fit ? [fit.predict(point.x), fit.residual(point)] : []),
    ]) {
      append(row, 'td', plotNumber(value));
    }
  }
  const section = append(body, 'section');
  if (fit) {
    append(
      section,
      'footer',
      '拟合以图中的坐标为准。残差 = 纵轴读数 − 拟合值。拟合值和残差采用纵轴单位。',
    );
  }
  append(section, 'h2', '根据图中的测点，你能得出什么结论？');
  append(section, 'div');
  append(section, 'div');
  return '<!doctype html>' + doc.documentElement.outerHTML;
}
