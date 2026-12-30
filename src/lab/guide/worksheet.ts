import type { Task } from './task';

import { packing } from './kits';
import { noteCondition } from './notebook';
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
div{border-bottom:1px dotted var(--line);height:8mm}
footer{font-size:.84em;color:var(--accent);margin-top:5mm}
@page{size:A4;margin:13mm}
@media print{body{font-size:10.5pt;padding:0;margin:auto}a{display:none}}
`;
// 独立的空白任务单。所有自填文字均写为文本，链接只携带条件与问题。
export function worksheet(
  scene: string,
  title: string,
  task: Task,
  base: string,
) {
  const doc = document.implementation.createHTMLDocument(
    '课堂实验单 · ' + title,
  );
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
