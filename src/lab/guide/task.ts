import {
  chemistry,
  electricity,
  fieldMissions,
  lightMissions,
  measurements,
  motion,
  opticsAndElectricity,
  preset,
  reactions,
  vibrations,
} from './missions';
import { noteKey, pairLink, parsePair, validNoteLink } from './notebook';

export interface Task {
  urls: string[];
  question: string;
}

export const labels = ['A', 'B', 'C', 'D', 'E', 'F'];
export const questionLimit = 100;
export const draftKey = 'ganxue-diy-tasks-1';
export const draftLimit = 8;

export const measuringTasks = measurements.map(preset);
export const chemistryTasks = chemistry.map(preset);
export const waveTasks = opticsAndElectricity.map(preset);
export const motionTasks = motion.map(preset);
export const electricTasks = electricity.map(preset);
export const reactionTasks = reactions.map(preset);
export const vibrationTasks = vibrations.map(preset);
export const fieldTasks = fieldMissions.map(preset);
export const lightTasks = lightMissions.map(preset);
const presets = [
  ...fieldTasks,
  ...lightTasks,
  ...vibrationTasks,
  ...reactionTasks,
  ...electricTasks,
  ...motionTasks,
  ...waveTasks,
  ...chemistryTasks,
  ...measuringTasks,
];

function normalize(text: string) {
  return text.trim().replace(/\s+/gu, ' ');
}

function compatible(urls: string[]) {
  const first = urls[0];
  return (
    first &&
    urls.length >= 2 &&
    urls.length <= labels.length &&
    new Set(urls).size === urls.length &&
    urls.every((url) => noteKey(url) === noteKey(first) && validNoteLink(url))
  );
}

// 沿用两组旧链接。新链接只编码教师指定的顺序、条件和公开问题。
export function taskLink(urls: string[], prompt = '') {
  const question = normalize(prompt);
  if (!compatible(urls) || question.length > questionLimit) {
    return '';
  }
  const [a, b] = urls;
  if (a && b && urls.length === 2 && !question) {
    return pairLink([a, b]);
  }
  const setups = urls.map((url) => url.slice('#diy/'.length)).join('~');
  const query = question
    ? '?' + new URLSearchParams({ q: question }).toString()
    : '';
  return '#diy/task/' + setups + query;
}

export function parseTask(route: string): Task | undefined {
  if (route.startsWith('diy/compare/')) {
    const urls = parsePair(route);
    if (urls) {
      return { urls, question: '' };
    }
    return;
  }
  const prefix = 'diy/task/';
  if (!route.startsWith(prefix) || route.length > 5000) {
    return;
  }
  const preset = presets.find((row) => row.url === '#' + route);
  if (preset && compatible(preset.urls)) {
    return { urls: [...preset.urls], question: preset.question };
  }
  const [setups = '', query = '', ...extra] = route
    .slice(prefix.length)
    .split('?');
  if (extra.length) {
    return;
  }
  const urls = setups.split('~').map((part) => '#diy/' + part);
  const question = new URLSearchParams(query).get('q') ?? '';
  if (taskLink(urls, question) === '#' + route) {
    return { urls, question };
  }
}

export function taskAddress(task: Task, base: string) {
  const preset = presets.find(
    (row) =>
      row.question === task.question &&
      row.urls.length === task.urls.length &&
      row.urls.every((url, i) => url === task.urls[i]),
  );
  const hash = preset?.url ?? taskLink(task.urls, task.question);
  if (!hash) {
    return '';
  }
  const address = new URL(hash, base);
  address.search = '';
  return address.href;
}

export async function copyTask(address: string) {
  try {
    await navigator.clipboard.writeText(address);
    return true;
  } catch {
    return false;
  }
}

export interface Progress {
  active: number;
  team?: string;
  prediction: string;
  explanation: string;
  results: string[];
}

export function freshProgress(task: Task): Progress {
  return {
    active: 0,
    prediction: '',
    explanation: '',
    results: task.urls.map(() => ''),
  };
}

function historyRows(scope: string): unknown[] {
  const raw = sessionStorage.getItem(draftKey + scope);
  if (raw) {
    try {
      const rows: unknown = JSON.parse(raw);
      if (Array.isArray(rows)) {
        return rows.slice(0, draftLimit);
      }
    } catch {
      // 单个标签页的历史损坏时允许重新实验。
    }
  }
  return [];
}

export interface SavedProgress {
  id: string;
  progress: Progress;
}
export function isSaved(row: unknown): row is SavedProgress {
  if (
    !row ||
    typeof row !== 'object' ||
    !('id' in row) ||
    !('progress' in row)
  ) {
    return false;
  }
  const p = row.progress as null | Partial<Progress>;
  return (
    typeof row.id === 'string' &&
    row.id.length <= 5001 &&
    !!p &&
    (p.team === undefined ||
      (typeof p.team === 'string' && /^(?:[1-9]\d?)?$/.test(p.team))) &&
    typeof p.prediction === 'string' &&
    p.prediction.length <= 300 &&
    typeof p.explanation === 'string' &&
    p.explanation.length <= 500 &&
    Array.isArray(p.results) &&
    p.results.length >= 2 &&
    p.results.length <= labels.length &&
    p.results.every((v) => typeof v === 'string' && v.length <= 2000) &&
    typeof p.active === 'number' &&
    Number.isInteger(p.active) &&
    p.active >= 0 &&
    p.active < p.results.length
  );
}

// 按完整任务区分草稿，即使装置相同，换题或调换顺序也不会复用已有作答。
export function restoreProgress(task: Task, scope = ''): Progress | undefined {
  const id = taskLink(task.urls, task.question);
  try {
    const saved = historyRows(scope)
      .filter(isSaved)
      .find((row) => row.id === id);
    if (saved && saved.progress.results.length === task.urls.length) {
      return saved.progress;
    }
  } catch {
    // 禁用存储时仍可在当前页面完成任务。
  }
}

function storeProgress(rows: SavedProgress[], scope: string) {
  sessionStorage.setItem(
    draftKey + scope,
    JSON.stringify(rows.slice(0, draftLimit)),
  );
}

// 同一组的多站恢复只写一次，存储失败时不留下部分站点。
export function includeProgress(scope: string, additions: SavedProgress[]) {
  try {
    const prior = historyRows(scope).filter(isSaved);
    const keep = prior.filter(
      (row) => !additions.some((item) => item.id === row.id),
    );
    if (!scope || additions.length + keep.length > draftLimit) {
      return false;
    }
    storeProgress([...additions, ...keep], scope);
    return true;
  } catch {
    return false;
  }
}

export function saveProgress(task: Task, progress: Progress, scope = '') {
  try {
    const id = taskLink(task.urls, task.question);
    if (!id) {
      return false;
    }
    const rows = historyRows(scope)
      .filter(isSaved)
      .filter((row) => row.id !== id);
    if (
      progress.prediction ||
      progress.explanation ||
      progress.results.some(Boolean) ||
      progress.active
    ) {
      rows.unshift({ id, progress });
    }
    storeProgress(rows, scope);
    return true;
  } catch {
    return false;
  }
}
