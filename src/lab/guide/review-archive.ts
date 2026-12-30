import type { Report } from './reports';

import { maxReports } from './reports';
import { rotationContains } from './rotation-report';
import { parseTask, taskLink } from './task';

const format = 'ganxue-review-v1';
const maxBytes = 10 * 1024 * 1024;
export function saveArchive(reports: Report[], current: string) {
  return JSON.stringify({
    format,
    current,
    reports: reports.map(
      ({
        id,
        file,
        key,
        team,
        rotation,
        prediction,
        results,
        explanation,
        checked,
        feedback,
      }) => ({
        id,
        file,
        key,
        team,
        rotation,
        prediction,
        results,
        explanation,
        checked,
        feedback,
      }),
    ),
  });
}

function field(input: unknown, limit: number): input is string {
  return (
    typeof input === 'string' &&
    input.length <= limit &&
    !input.includes('\u0000')
  );
}
function restore(input: unknown): Report | undefined {
  if (!input || typeof input !== 'object') {
    return;
  }
  const data = input as Partial<Report>;
  const {
    id,
    file,
    key,
    team,
    rotation,
    prediction,
    results,
    explanation,
    checked,
    feedback,
  } = data;
  if (
    typeof id !== 'number' ||
    !Number.isSafeInteger(id) ||
    id < 1 ||
    id > 1_000_000 ||
    !field(file, 512) ||
    !file.toLowerCase().endsWith('.txt') ||
    !field(key, 5001) ||
    !field(team, 2) ||
    !/^(?:[1-9]\d?)?$/.test(team) ||
    (rotation !== undefined &&
      (!field(rotation, 180) || !rotationContains(rotation, team, key))) ||
    !field(prediction, 300) ||
    !field(explanation, 500) ||
    !field(feedback, 500) ||
    typeof checked !== 'boolean' ||
    !Array.isArray(results)
  ) {
    return;
  }
  const task = parseTask(key.slice(1));
  if (
    !task ||
    taskLink(task.urls, task.question) !== key ||
    results.length !== task.urls.length ||
    !results.every((r) => field(r, 2000) && r.trim())
  ) {
    return;
  }
  return {
    task,
    id,
    file,
    key,
    team,
    rotation,
    prediction,
    results,
    explanation,
    checked,
    feedback,
  };
}

// 存档仅保留任务路径和报告内容。恢复时重新校验每一条任务并拒绝有缺损的整份存档。
export async function openArchive(file: File) {
  if (!file.name.toLowerCase().endsWith('.json') || file.size > maxBytes) {
    return;
  }
  try {
    const input: unknown = JSON.parse(
      (await file.text()).replace(/^\uFEFF/, ''),
    );
    if (
      !input ||
      typeof input !== 'object' ||
      !('format' in input) ||
      input.format !== format ||
      !('current' in input) ||
      typeof input.current !== 'string' ||
      !('reports' in input) ||
      !Array.isArray(input.reports) ||
      !input.reports.length ||
      input.reports.length > maxReports
    ) {
      return;
    }
    const reports: Report[] = [];
    const ids = new Set<number>();
    for (const row of input.reports) {
      const report = restore(row);
      if (!report || ids.has(report.id)) {
        return;
      }
      ids.add(report.id);
      reports.push(report);
    }
    if (reports.some((r) => r.key === input.current)) {
      return { reports, current: input.current };
    }
  } catch {
    return;
  }
}
