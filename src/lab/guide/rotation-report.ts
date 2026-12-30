import type { Report } from './reports';
import type { Rotation } from './rotation';

import { preset } from './missions';
import {
  fileLimit,
  maxReports,
  readReport,
  readSubmission,
  reportText,
  sameSubmission,
} from './reports';
import {
  itinerary,
  maxStops,
  readRotation,
  rotationHash,
  stopIndex,
} from './rotation';
import { taskLink } from './task';

const heading = '赣学实验室 · 小组轮换报告';
const separator = '\n\n———— 分站记录 ————\n\n';
export const bundleLimit = maxStops * fileLimit;

export function groupReport(plan: Rotation, team: number, base: string) {
  const pages: string[] = [];
  for (const visit of itinerary(plan, team)) {
    const p = visit.progress;
    if (p && visit.count === visit.task.urls.length) {
      pages.push(
        reportText(visit.mission.name, visit.task, p, String(team), base),
      );
    }
  }
  if (!pages.length) {
    return '';
  }
  return [heading + '\n' + rotationHash(plan, team), ...pages].join(separator);
}

function stationKeys(plan: Rotation) {
  return plan.stops.map((m) => {
    const task = preset(m);
    return taskLink(task.urls, task.question);
  });
}
export function rotationContains(hash: string, team: string, key: string) {
  const route = readRotation(hash.slice(1));
  if (
    !route ||
    hash !== rotationHash(route.plan) ||
    !team ||
    Number(team) > route.plan.groups
  ) {
    return false;
  }
  return stationKeys(route.plan).includes(key);
}

// 只把本站生成的任务与对应小组关联。全部段落都能核对后才接纳整份文件。
export function parseGroupReport(text: string) {
  if (text.length > bundleLimit) {
    return;
  }
  const [intro = '', ...pages] = text
    .replace(/^\uFEFF/, '')
    .replaceAll('\r\n', '\n')
    .trimEnd()
    .split(separator);
  const hash = intro.slice(heading.length + 1);
  const route = readRotation(hash.slice(1));
  if (
    !route?.team ||
    route.round ||
    intro !== heading + '\n' + rotationHash(route.plan, route.team) ||
    !pages.length ||
    pages.length > route.plan.stops.length
  ) {
    return;
  }
  const { team, plan } = route;
  const rotation = rotationHash(plan);
  const keys = stationKeys(plan);
  const order = keys.map((_, i) => keys[stopIndex(plan, team, i + 1)]);
  let last = -1;
  const entries = [];
  for (const page of pages) {
    const submission = readReport(page);
    if (!submission || submission.team !== String(team)) {
      return;
    }
    const key = taskLink(submission.task.urls, submission.task.question);
    const index = order.indexOf(key);
    if (index <= last) {
      return;
    }
    last = index;
    entries.push({ ...submission, key, rotation });
  }
  return entries;
}

export async function readReportFile(
  file: File,
  previous: Report[],
  start: number,
): Promise<{ error?: string; rows: Report[]; skipped: number }> {
  const fail = (error: string) => ({ error, rows: [], skipped: 0 });
  if (
    !/\.txt$/i.test(file.name) ||
    file.size > bundleLimit ||
    file.name.length > 512
  ) {
    return fail('请选择完整的 TXT 对照报告或小组轮换报告');
  }
  try {
    const prefix = (await file.slice(0, 100).text()).replace(/^\uFEFF/, '');
    if (!prefix.startsWith(heading)) {
      const result = await readSubmission(file, previous, start);
      if (!result.report) {
        return fail(result.error);
      }
      if (previous.length >= maxReports) {
        return fail('本页报告已达上限');
      }
      return { rows: [result.report], skipped: 0 };
    }
    const entries = parseGroupReport(await file.text());
    if (!entries) {
      return fail('轮换站点、顺序或组号不匹配，请重新下载合并报告');
    }
    const rows: Report[] = [];
    for (const entry of entries) {
      if (
        previous.some(
          (r) =>
            r.rotation === entry.rotation &&
            sameSubmission(r, entry, entry.key),
        )
      ) {
        continue;
      }
      rows.push({
        ...entry,
        id: start + rows.length,
        file: file.name,
        checked: false,
        feedback: '',
      });
    }
    if (previous.length + rows.length > maxReports) {
      return fail('导入整组会超出本页容量，这个文件尚未导入');
    }
    return { rows, skipped: entries.length - rows.length };
  } catch {
    return fail('文件读取失败，请重新选择');
  }
}

export function receipt(plan: Rotation, reports: Report[]) {
  const hash = rotationHash(plan);
  const selected = reports.filter((r) => r.rotation === hash);
  const keys = stationKeys(plan);
  const teams = Array.from({ length: plan.groups }, (_, i) => {
    const team = String(i + 1);
    const slots = keys.map((key, index) => {
      const rows = selected.filter(
        (row) => row.team === team && row.key === key,
      );
      let status = '未交';
      if (rows.length > 1) {
        status = '多份待核';
      } else if (rows.length) {
        status = rows[0]?.checked ? '已阅' : '待阅';
      }
      return { key, index, rows, status };
    });
    const received = slots.filter((slot) => slot.rows.length).length;
    return { team, slots, received };
  });
  const slots = teams.flatMap((t) => t.slots);
  return {
    teams,
    total: slots.length,
    received: slots.filter((s) => s.rows.length).length,
    complete: teams.filter((t) => t.received === keys.length).length,
    duplicates: slots.filter((s) => s.rows.length > 1).length,
    checked: slots.filter((s) => s.status === '已阅').length,
  };
}
