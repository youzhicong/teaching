import type { Progress, Task } from './task';

import { noteCondition } from './notebook';
import { labels, parseTask, taskAddress, taskLink } from './task';

export interface Submission {
  task: Task;
  team: string;
  results: string[];
  prediction: string;
  explanation: string;
}
export interface Report extends Submission {
  rotation?: string;
  id: number;
  file: string;
  key: string;
  feedback: string;
  checked: boolean;
}

const prefix = '赣学实验室 · ';
const suffix = ' · 对照探究';
const description = '以下为课堂模拟记录。';
const repeat = '重新做对照 ';
const group = '实验小组 ';
const empty = '未填写';
export const maxReports = 180;
export const fileLimit = 64 * 1024;

export function reportText(
  title: string,
  task: Task,
  p: Progress,
  team: string,
  base: string,
) {
  const page = new URL(base);
  page.search = '';
  const sections = [
    prefix + title + suffix,
    description,
    team ? group + team : '',
    task.question ? '探究问题 ' + task.question : '',
    '我的预测 ' + (p.prediction.trim() || empty),
    ...task.urls.map((url, i) =>
      [
        labels[i] + ' 组 · ' + noteCondition(url),
        '结果 ' + p.results[i],
        '复现 ' + new URL(url, page).href,
      ].join('\n'),
    ),
    '解释与结论 ' + (p.explanation.trim() || empty),
    repeat + taskAddress(task, page.href),
  ];
  return sections.filter(Boolean).join('\n\n');
}

// 文件里的地址只用于识别实验条件。复现或打印时始终从本页重新生成链接。
function hashOf(line: string | undefined, tag: string) {
  if (!line?.startsWith(tag)) {
    return '';
  }
  try {
    const link = new URL(line.slice(tag.length));
    if (['http:', 'https:'].includes(link.protocol)) {
      return link.hash;
    }
  } catch {
    return '';
  }
  return '';
}

function answer(line: string | undefined, start: string, limit: number) {
  if (
    !line?.startsWith(start) ||
    line.length > start.length + limit ||
    line.includes('\n')
  ) {
    return;
  }
  const text = line.slice(start.length).trim();
  return text === empty ? '' : text;
}

// 沿用早期下载的对照报告，组号可选。校验各组顺序和条件，读数和文字保留原样供教师判断。
export function readReport(raw: string): Submission | undefined {
  if (raw.length > fileLimit || raw.includes('\u0000')) {
    return;
  }
  const sections = raw
    .replace(/^\uFEFF/, '')
    .replaceAll('\r\n', '\n')
    .trimEnd()
    .split('\n\n');
  const heading = sections.shift();
  if (
    !heading?.startsWith(prefix) ||
    !heading.endsWith(suffix) ||
    heading.includes('\n') ||
    sections.shift() !== description
  ) {
    return;
  }
  const task = parseTask(hashOf(sections.pop(), repeat).slice(1));
  if (!task) {
    return;
  }
  let team = '';
  if (sections[0]?.startsWith(group)) {
    const value = sections.shift()?.slice(group.length) ?? '';
    if (!/^[1-9]\d?$/.test(value)) {
      return;
    }
    team = value;
  }
  if (task.question && sections.shift() !== '探究问题 ' + task.question) {
    return;
  }
  const prediction = answer(sections.shift(), '我的预测 ', 300);
  const explanation = answer(sections.pop(), '解释与结论 ', 500);
  if (
    prediction === undefined ||
    explanation === undefined ||
    sections.length !== task.urls.length
  ) {
    return;
  }
  const results: string[] = [];
  for (const [i, url] of task.urls.entries()) {
    const [condition, result, replay, ...extra] =
      sections[i]?.split('\n') ?? [];
    if (
      extra.length ||
      condition !== labels[i] + ' 组 · ' + noteCondition(url) ||
      !result?.startsWith('结果 ') ||
      !result.slice(3).trim() ||
      result.length > 2003 ||
      hashOf(replay, '复现 ') !== url
    ) {
      return;
    }
    results.push(result.slice(3));
  }
  return { task, team, prediction, explanation, results };
}

export function organize(reports: Report[]) {
  const byTask = new Map<string, [Report, ...Report[]]>();
  for (const row of reports) {
    const items = byTask.get(row.key);
    if (items) {
      items.push(row);
    } else {
      byTask.set(row.key, [row]);
    }
  }
  return Array.from(byTask, ([key, rows]) => {
    const seen = new Set<string>();
    const duplicates = new Set<string>();
    for (const row of rows) {
      if (row.team && seen.has(row.team)) {
        duplicates.add(row.team);
      }
      seen.add(row.team);
    }
    const task = rows[0].task;
    return {
      key,
      task,
      rows,
      duplicates,
      conditions: task.urls.map(noteCondition),
      predictions: rows.filter((r) => r.prediction).length,
      explanations: rows.filter((r) => r.explanation).length,
      checked: rows.filter((r) => r.checked).length,
    };
  });
}

export function sameSubmission(r: Report, parsed: Submission, key: string) {
  return (
    r.key === key &&
    r.team === parsed.team &&
    r.prediction === parsed.prediction &&
    r.explanation === parsed.explanation &&
    r.results.length === parsed.results.length &&
    r.results.every((text, i) => text === parsed.results[i])
  );
}

export async function readSubmission(
  file: File,
  previous: Report[],
  id: number,
) {
  if (!/\.txt$/i.test(file.name) || file.size > fileLimit) {
    return { error: '请选择不超过 64 KB 的 TXT 对照报告' };
  }
  try {
    const parsed = readReport(await file.text());
    if (!parsed) {
      return { error: '格式或实验条件不匹配，请使用完整的对照报告' };
    }
    const key = taskLink(parsed.task.urls, parsed.task.question);
    if (
      previous.some(
        (r) =>
          !r.rotation && r.file === file.name && sameSubmission(r, parsed, key),
      )
    ) {
      return { error: '同名同内容的报告已导入' };
    }
    const report: Report = {
      ...parsed,
      id,
      file: file.name,
      key,
      feedback: '',
      checked: false,
    };
    return { report };
  } catch {
    return { error: '文件读取失败，请重新选择' };
  }
}
export function identifier(row: Report) {
  return (
    (row.team ? '第 ' + row.team + ' 小组' : '未填组号') + ' · 报告 ' + row.id
  );
}
