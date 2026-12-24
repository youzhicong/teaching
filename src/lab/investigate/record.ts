import type { Lesson } from '@/api/teaching/model';

import type { Trial } from './model';

import { archiveTasks, budgets } from './cases';
import { assess, challenge, describe, modes, ready } from './model';

export function restore(scene: string, text: null | string): Trial[] {
  try {
    const list: Trial[] = JSON.parse(text ?? '[]');
    if (!Array.isArray(list)) {
      return [];
    }
    const missions = [0, 1, 2].map((v) => challenge(scene, v));
    return list.filter((r) => {
      if (
        !r ||
        !Number.isInteger(r.version) ||
        !Number.isInteger(r.slot) ||
        r.slot < 0 ||
        r.slot > 12 ||
        ![r.a, r.b].every(Number.isFinite) ||
        ![r.answer, r.reason, r.group].every((t) => typeof t === 'string') ||
        !Array.isArray(r.marks) ||
        r.marks.length > 4 ||
        new Set(r.marks).size !== r.marks.length ||
        !r.marks.every((i) => Number.isInteger(i) && i >= 0 && i < 16)
      ) {
        return false;
      }
      const task = missions[r.version];
      const m = task?.m;
      if (!m || !ready(m, r) || r.answer.length > 26 || r.reason.length > 360) {
        return false;
      }
      const dimensions = m.topic;
      if (
        dimensions &&
        ['circle', 'equilibrium', 'target', 'vectors'].includes(m.kind)
      ) {
        if (
          r.a < dimensions.x[2] ||
          r.a > dimensions.x[3] ||
          r.b < dimensions.y[2] ||
          r.b > dimensions.y[3]
        ) {
          return false;
        }
      }
      if (
        m.kind === 'target' &&
        (r.b !== task.w.b || !m.plot?.some((p) => p.x === r.a))
      ) {
        return false;
      }
      if (
        m.kind === 'budget' &&
        ![r.a, r.b].every((n) => Number.isInteger(n) && n >= 0 && n <= 50)
      ) {
        return false;
      }
      const upper = {
        match: 3,
        verse: 6,
        archive: 4,
        field: 16,
        circle: 0,
        vectors: 0,
        budget: 0,
        equilibrium: 0,
        target: 0,
      };
      return r.marks.every((i) => i < upper[m.kind]);
    });
  } catch {
    return [];
  }
}
export function report(lesson: Lesson, rows: Trial[]) {
  const doc = document.implementation.createHTMLDocument(
    lesson.title + ' · 小组探究',
  );
  const meta = doc.createElement('meta');
  meta.setAttribute('charset', 'utf-8');
  doc.head.prepend(meta);
  function add(parent: HTMLElement, tag: string, value: string) {
    const el = doc.createElement(tag);
    el.textContent = value;
    parent.append(el);
    return el;
  }
  add(
    doc.head,
    'style',
    'body{max-width:860px;margin:24px auto;font:16px/1.6 "Microsoft YaHei",sans-serif;overflow-wrap:anywhere}h1,h2{color:rgb(5 107 96)}article{break-inside:avoid;border-top:1px solid currentColor}h2{font-size:1.15em}p{margin:.4em 0}@page{size:A4;margin:16mm}',
  );
  add(doc.body, 'h1', lesson.title + ' · 小组探究');
  add(
    doc.body,
    'p',
    lesson.stage +
      lesson.subject +
      ' · ' +
      lesson.book +
      ' · 共 ' +
      rows.length +
      ' 次记录',
  );
  const missions = [0, 1, 2].map((v) => challenge(lesson.scene, v).m);
  for (const [i, r] of rows.entries()) {
    const m = missions[r.version];
    if (!m) {
      continue;
    }
    const part = add(doc.body, 'article', '');
    add(
      part,
      'h2',
      i +
        1 +
        ' · ' +
        r.group +
        ' · ' +
        modes[m.kind] +
        ' · 任务 ' +
        (r.version + 1),
    );
    add(part, 'p', m.title);
    if (m.kind === 'archive') {
      const materials = archiveTasks[m.version]?.clues;
      add(part, 'p', '本轮为虚构教学材料。');
      for (const index of r.marks) {
        const excerpt = materials?.[index];
        if (excerpt) {
          add(part, 'p', excerpt.join(' · '));
        }
      }
    }
    if (m.kind === 'budget') {
      const limits = budgets[m.version];
      if (limits) {
        add(
          part,
          'p',
          `总额 80 万元，绿化、照明和维护分别至少需要 ${limits.green}、${limits.light}、${limits.reserve} 万元。`,
        );
      }
    }
    add(part, 'p', describe(m, r));
    if (m.input) {
      add(part, 'p', m.input + '　' + r.answer);
    }
    if (r.reason) {
      add(part, 'p', '学生表达　' + r.reason);
    }
    const result = assess(m, r);
    add(
      part,
      'p',
      (result.pass ? '任务条件满足　' : '需要再试　') + result.message,
    );
  }
  return '<!doctype html>' + doc.documentElement.outerHTML;
}
