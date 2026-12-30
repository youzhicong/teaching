import type { Rotation } from './rotation';
import type { Progress, SavedProgress } from './task';

import { itinerary, rotationHash } from './rotation';
import { freshProgress, includeProgress, isSaved, taskLink } from './task';

const format = 'ganxue-rotation-draft-v1';
const limit = 256 * 1024;
type Visit = ReturnType<typeof itinerary>[number];

function idOf({ task }: Visit) {
  return taskLink(task.urls, task.question);
}
function hasWork(p: Progress) {
  return p.prediction || p.explanation || p.results.some(Boolean);
}

export function rotationDraft(plan: Rotation, team: number) {
  const rows: SavedProgress[] = [];
  for (const visit of itinerary(plan, team)) {
    if (visit.progress && hasWork(visit.progress)) {
      rows.push({
        id: idOf(visit),
        progress: { ...visit.progress, team: String(team) },
      });
    }
  }
  return rows.length
    ? JSON.stringify({ format, scope: rotationHash(plan, team), rows })
    : '';
}

function clean(p: Progress, team: number, visit: Visit) {
  return (
    p.team === String(team) &&
    p.results.length === visit.task.urls.length &&
    !!hasWork(p) &&
    (!p.explanation || p.results.every(Boolean)) &&
    [p.prediction, p.explanation, ...p.results].every(
      (s) => !/[\r\n]/u.test(s) && !s.includes('\u0000'),
    ) &&
    p.results.every((s) => !s || !!s.trim())
  );
}

// 文件中仅采纳本次安排内的任务，实验链接、显示名称和排列顺序均由当前课堂生成。
export async function readDraft(plan: Rotation, team: number, file: File) {
  if (!file.name.toLowerCase().endsWith('.json') || file.size > limit) {
    return;
  }
  try {
    const data: unknown = JSON.parse(
      (await file.text()).replace(/^\uFEFF/, ''),
    );
    if (
      !data ||
      typeof data !== 'object' ||
      !('format' in data) ||
      data.format !== format ||
      !('scope' in data) ||
      data.scope !== rotationHash(plan, team) ||
      !('rows' in data) ||
      !Array.isArray(data.rows) ||
      !data.rows.length ||
      data.rows.length > plan.stops.length
    ) {
      return;
    }
    const visits = itinerary(plan, team);
    const rows = new Map<string, Progress>();
    for (const row of data.rows) {
      if (!isSaved(row) || rows.has(row.id)) {
        return;
      }
      const visit = visits.find((v) => idOf(v) === row.id);
      if (!visit || !clean(row.progress, team, visit)) {
        return;
      }
      rows.set(row.id, row.progress);
    }
    return rows;
  } catch {
    return;
  }
}

export function previewDraft(
  plan: Rotation,
  team: number,
  entries: Map<string, Progress>,
) {
  const pending: SavedProgress[] = [];
  const changes: { added: number; kept: number; name: string }[] = [];
  let total = 0;
  for (const visit of itinerary(plan, team)) {
    const id = idOf(visit);
    const incoming = entries.get(id);
    if (!incoming) {
      continue;
    }
    const local = visit.progress ?? freshProgress(visit.task);
    let added = 0;
    let kept = 0;
    function fill(current: string, next: string) {
      if (current && next && current !== next) {
        kept++;
      }
      if (!current && next) {
        added++;
      }
      return current || next;
    }
    // 读数有分歧时保留整站，防止把旧结论拼接到另一份实验上。
    const mismatch = local.results.some(
      (v, i) => v && incoming.results[i] && v !== incoming.results[i],
    );
    if (mismatch) {
      changes.push({
        name: visit.mission.name + '（读数冲突，整站跳过）',
        added: 0,
        kept: 0,
      });
      continue;
    }
    const progress: Progress = {
      active: visit.progress?.active ?? incoming.active,
      team: String(team),
      prediction: fill(local.prediction, incoming.prediction),
      explanation: fill(local.explanation, incoming.explanation),
      results: local.results.map((v, i) => fill(v, incoming.results[i] ?? '')),
    };
    if (added) {
      pending.push({ id, progress });
      total += added;
    }
    changes.push({ name: visit.mission.name, added, kept });
  }
  return { changes, total, pending };
}

export function restoreDraft(
  plan: Rotation,
  team: number,
  entries: Map<string, Progress>,
) {
  const { pending, total } = previewDraft(plan, team, entries);
  if (!total) {
    return 0;
  }
  if (includeProgress(rotationHash(plan, team), pending)) {
    return total;
  }
  return undefined;
}
