import type { Lesson } from '@/api/teaching/model';

import type { Entry, Setup } from './model';

import { signed } from '../impact/model';
import { bracket } from './measurement';
import { compare, evaluate, isSetup, observe, phases } from './model';

export function apparatus(r: Setup): Setup {
  const { frequency, intensity, work, voltage, shutter } = r;
  return { frequency, intensity, work, voltage, shutter };
}

function valid(value: unknown): value is Entry {
  if (!value || typeof value !== 'object') {
    return false;
  }
  const r = value as Entry;
  return (
    isSetup(r) &&
    typeof r.group === 'string' &&
    !!r.group.trim() &&
    typeof r.reason === 'string' &&
    r.reason.length <= 300 &&
    typeof r.prediction === 'string' &&
    Object.hasOwn(phases, r.prediction) &&
    Number.isFinite(r.answer) &&
    r.answer >= 0
  );
}

export function restore(text: null | string): Entry[] {
  try {
    const raw: unknown = JSON.parse(text ?? '[]');
    if (Array.isArray(raw)) {
      return raw.filter(valid).map((r) => ({
        ...apparatus(r),
        group: r.group,
        reason: r.reason,
        prediction: r.prediction,
        answer: r.answer,
        ...savedPoints(r),
      }));
    }
  } catch {
    // 暂存损坏时允许从空台开始，读数与判断始终由实验条件重算。
  }
  return [];
}

function savedPoints(row: Entry) {
  if (!Array.isArray(row.points) || row.points.length > 2) {
    return {};
  }
  const { points } = bracket(row, row.points);
  return points.length ? { points } : {};
}

export function measurements(row: Entry) {
  const { points, interval } = bracket(row, row.points ?? []);
  const readings = points.map((voltage) => {
    const value = current({ ...row, voltage });
    return (
      signed(voltage) +
      ' V 时 I ' +
      (value.startsWith('<') ? value : '= ' + value)
    );
  });
  if (interval) {
    readings.push(interval);
  }
  return readings.join('，');
}

export const approximation =
  '采用单光子模型，假设量子效率恒定、初始法向动能均匀分布。电流用相对值，曲线形状与粒子轨迹仅作示意。';

export function settings(s: Setup) {
  return [
    s.frequency + ' THz',
    '光强 ' + s.intensity,
    '逸出功 ' + s.work.toFixed(1) + ' eV',
    'U ' + signed(s.voltage) + ' V',
    s.shutter ? '已挡光' : '通光',
  ].join(' · ');
}

export function reading(s: Setup) {
  const r = observe(s);
  if (r.phase === 'dark') {
    return '光被挡住，阴极未受照，没有光电子逸出。';
  }
  const photon = 'hν = ' + r.photon.toFixed(4) + ' eV';
  if (r.phase === 'below') {
    return photon + ' < ' + s.work.toFixed(1) + ' eV，未达到截止频率。';
  }
  const k = r.kinetic.toFixed(4);
  return photon + '，最大初动能 ' + k + ' eV，遏止电压大小 ' + k + ' V。';
}

export function current(s: Setup) {
  const { current } = observe(s);
  if (current > 0 && current < 0.001) {
    return '< 0.001';
  }
  return current.toFixed(3);
}

export function report(lesson: Lesson, rows: Entry[], pair: Entry[]) {
  const title = lesson.title + ' · 光电实操';
  const doc = document.implementation.createHTMLDocument(title);
  doc.documentElement.lang = 'zh-CN';
  function add(parent: HTMLElement, tag: string, text = '') {
    const el = doc.createElement(tag);
    el.textContent = text;
    parent.append(el);
    return el;
  }
  add(doc.head, 'meta').setAttribute('charset', 'utf-8');
  add(
    doc.head,
    'style',
    [
      'body{max-width:880px;margin:2em auto;font:16px/1.6 "Microsoft YaHei",sans-serif;overflow-wrap:anywhere}',
      'p{white-space:pre-wrap;margin:.3em 0}article{break-inside:avoid;padding:1em 0;border-top:1px solid rgb(151 169 158)}',
      'h2{font-size:1.18em;margin:0;color:rgb(6 103 88)}h1{font-size:1.5em}',
      '@media print{body{margin:0;font-size:11pt}}@page{size:A4;margin:16mm}',
    ].join('\n'),
  );
  add(doc.body, 'h1', title);
  add(
    doc.body,
    'p',
    [lesson.stage + lesson.subject, lesson.book, rows.length + ' 次操作'].join(
      ' · ',
    ),
  );
  add(
    doc.body,
    'p',
    '电压为阳极相对阴极的电势差。无电子逸出时初动能一栏约定填 0。' +
      approximation,
  );
  const [a, b] = pair;
  if (a && b) {
    const box = add(doc.body, 'article');
    add(box, 'h2', '分组对照');
    add(box, 'p', 'A　' + a.group + '　' + settings(a));
    add(box, 'p', 'B　' + b.group + '　' + settings(b));
    add(box, 'p', compare(a, b));
  }
  for (const [i, row] of rows.entries()) {
    const box = add(doc.body, 'article');
    const result = evaluate(row);
    const r = observe(row);
    add(
      box,
      'h2',
      i +
        1 +
        ' · ' +
        row.group +
        ' · ' +
        (result.correct ? '两项正确' : '建议复测'),
    );
    add(box, 'p', settings(row));
    if (row.points?.length) {
      add(box, 'p', '自主测压　' + measurements(row));
    }
    add(
      box,
      'p',
      '预测　' +
        phases[row.prediction] +
        '，初动能填写 ' +
        row.answer +
        ' eV。',
    );
    if (row.reason) {
      add(box, 'p', '理由　' + row.reason);
    }
    add(
      box,
      'p',
      '观察　' +
        phases[r.phase] +
        '，相对电流 ' +
        current(row) +
        '。截止频率 ' +
        r.threshold.toFixed(2) +
        ' THz。',
    );
    add(box, 'p', reading(row));
    add(box, 'p', result.feedback);
  }
  return '<!doctype html>' + doc.documentElement.outerHTML;
}
