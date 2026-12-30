import type { Design } from './design';

import { controls, designPreview } from './design';
import { kit } from './kits';
import { labels, questionLimit } from './task';

export const designsKey = 'ganxue-diy-designs-1';
export const designLimit = 30;
export interface SavedDesign {
  name: string;
  draft: Design;
}

export function snapshot(d: Design): Design {
  return {
    scene: d.scene,
    handsOn: d.handsOn,
    change: d.change,
    values: [...d.values],
    fixed: d.fixed,
    question: d.question,
  };
}

function restore(row: unknown): SavedDesign | undefined {
  if (
    !row ||
    typeof row !== 'object' ||
    !('name' in row) ||
    !('draft' in row)
  ) {
    return;
  }
  const { name } = row;
  const d = row.draft as Design | null;
  if (
    typeof name !== 'string' ||
    !name.trim() ||
    name.length > 36 ||
    !d ||
    typeof d.scene !== 'string' ||
    !kit(d.scene).length ||
    typeof d.handsOn !== 'boolean' ||
    !['x', 'y'].includes(d.change) ||
    typeof d.question !== 'string' ||
    d.question.length > questionLimit ||
    typeof d.fixed !== 'string' ||
    d.fixed.length > 32 ||
    !Array.isArray(d.values) ||
    d.values.length > labels.length ||
    !d.values.every((v) => typeof v === 'string' && v.length <= 32)
  ) {
    return;
  }
  const options = controls(d);
  if (
    d.handsOn !== !!options.mission ||
    (!options.y && d.change === 'y') ||
    !designPreview(d).task
  ) {
    return;
  }
  return { name, draft: snapshot(d) };
}

// 同一浏览器可切换学段。保存时保留当前学段以外的任务，只在显示时筛选。
export function readDesigns(raw: string): SavedDesign[] {
  const list: SavedDesign[] = [];
  try {
    const rows: unknown = JSON.parse(raw);
    if (Array.isArray(rows)) {
      for (const row of rows.slice(0, designLimit)) {
        const saved = restore(row);
        if (saved && !list.some((r) => r.name === saved.name)) {
          list.push(saved);
        }
      }
    }
  } catch {
    // 旧数据解析失败不影响打开课堂。
  }
  return list;
}
