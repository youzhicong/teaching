import { displacementFromLesson } from './displacement';
import { extensionFromLesson } from './extension';
import { noteKey, pairLink, parsePair, validNoteLink } from './notebook';
import { wireGaugeFromLesson } from './wire-gauge';

export interface Task {
  urls: string[];
  question: string;
}

export const labels = ['A', 'B', 'C', 'D', 'E', 'F'];
export const questionLimit = 100;
export const draftKey = 'ganxue-diy-tasks-1';
export const draftLimit = 8;

export const measuringTasks = [
  {
    name: '挂重和伸长量',
    url: '#diy/task/spring',
    urls: [2, 4, 6].map((x) => extensionFromLesson('hooke', x, 50)),
    question: '换上不同质量的钩码，挂重与伸长量有什么关系？',
  },
  {
    name: '同长度的金属丝',
    url: '#diy/task/wire',
    urls: [0.2, 0.4, 0.8].map((area) =>
      wireGaugeFromLesson('resistivity', 8, area),
    ),
    question: '材料和长度不变时，横截面积加倍，电阻怎样变化？',
  },
  {
    name: '相同体积的样品',
    url: '#diy/task/density',
    urls: [54, 78, 89].map((mass) =>
      displacementFromLesson('density', mass, 10),
    ),
    question: '三件样品排开的水一样多。它们的密度相同吗？请用读数解释。',
  },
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
  const preset = measuringTasks.find((row) => row.url === '#' + route);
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
  const preset = measuringTasks.find(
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

function historyRows(): unknown[] {
  const raw = sessionStorage.getItem(draftKey);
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

function isSaved(row: unknown): row is { id: string; progress: Progress } {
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
export function restoreProgress(task: Task): Progress | undefined {
  const id = taskLink(task.urls, task.question);
  try {
    const saved = historyRows()
      .filter(isSaved)
      .find((row) => row.id === id);
    if (saved && saved.progress.results.length === task.urls.length) {
      return saved.progress;
    }
  } catch {
    // 禁用存储时仍可在当前页面完成任务。
  }
}

export function saveProgress(task: Task, progress: Progress) {
  try {
    const id = taskLink(task.urls, task.question);
    if (!id) {
      return false;
    }
    const rows = historyRows()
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
    sessionStorage.setItem(draftKey, JSON.stringify(rows.slice(0, draftLimit)));
    return true;
  } catch {
    return false;
  }
}
