import type { Lesson } from '@/api/teaching/model';

import type { PracticeState } from './rounds';

import { letters, questionsFor } from './questions';
import { summary } from './rounds';

const css = `
:root{--ink:rgb(22 52 50);--accent:rgb(5 107 96);--line:rgb(161 184 179)}
body{font:16px/1.55 "Microsoft YaHei",sans-serif;margin:auto;max-width:850px;color:var(--ink);overflow-wrap:anywhere;padding:26px}
article{break-before:page;margin-bottom:48px}
article:first-child{break-before:auto}
header b{float:right}
article.short section{min-height:61mm}
article.short aside{min-height:17mm}
footer{margin-top:5mm;border-bottom:1px dashed var(--line);padding:0 0 8mm}
header, strong{color:var(--accent);font-weight:bold}
h1{font-size:1.45em;margin:.3em 0}
h2{font-size:1.1em;margin:.65em 0 .35em}
p{margin:.25em 0}
section{border-top:1px solid var(--accent);margin-top:.85em}
table{width:100%;border-collapse:collapse;text-align:center;margin:.35em auto}
th,td{border:1px solid var(--line);padding:3px 8px}
tr,h2{break-inside:avoid}
h2{break-after:avoid}
div{display:flex;flex-wrap:wrap;gap:.1em 1.6em;margin:.3em 0}
aside{border-bottom:1px dashed var(--line);padding:.4em 0 .7em}
@page{size:A4;margin:13mm 16mm}
@media print{body{font-size:11.5pt;padding:0}section{break-inside:avoid}article{margin:0}small{display:none}}
`;
export function printSet(
  lessons: Lesson[],
  teacher: boolean,
  state?: PracticeState,
) {
  const name = teacher ? '教师版 · 随堂练习' : '学生版 · 随堂练习';
  const doc = document.implementation.createHTMLDocument(name);
  const meta = doc.createElement('meta');
  meta.setAttribute('charset', 'utf-8');
  doc.head.prepend(meta);
  function add(parent: HTMLElement, tag: string, value = '') {
    const el = doc.createElement(tag);
    el.textContent = value;
    parent.append(el);
    return el;
  }
  function table(parent: HTMLElement, head: string[], rows: string[][]) {
    const grid = add(parent, 'table');
    for (const [i, row] of [head, ...rows].entries()) {
      const tr = add(grid, 'tr');
      for (const cell of row) {
        add(tr, i === 0 ? 'th' : 'td', cell);
      }
    }
  }
  add(doc.head, 'style', css);
  for (const [n, lesson] of lessons.entries()) {
    const page = add(doc.body, 'article');
    const questions = questionsFor(lesson.scene);
    if (
      !questions.some((q) => q.rows) &&
      !state?.rounds.some((r) => r.first.length)
    ) {
      page.className = 'short';
    }
    const header = add(
      page,
      'header',
      [
        name,
        lesson.stage + lesson.subject,
        state?.book.trim() || lesson.book,
      ].join('　/　'),
    );
    if (lessons.length > 1) {
      add(header, 'b', n + 1 + ' / ' + lessons.length);
    }
    add(page, 'h1', lesson.title);
    if (!teacher) {
      add(
        page,
        'p',
        '班级 __________　小组 __________　姓名 __________　日期 __________',
      );
    }
    for (const [i, q] of questions.entries()) {
      const part = add(page, 'section');
      add(part, 'h2', i + 1 + '. ' + q.kind + '　' + q.stem);
      if (q.material) {
        add(part, 'p', q.material);
      }
      if (q.headers && q.rows) {
        table(part, q.headers, q.rows);
      }
      const options = add(part, 'div');
      q.options.forEach((opt, k) =>
        add(options, 'span', letters[k] + '. ' + opt),
      );
      if (!teacher) {
        add(
          part,
          'aside',
          '首答（　　）　讨论后（　　）　我的依据 ___________________________________________',
        );
        continue;
      }
      add(
        part,
        'strong',
        '参考选项 ' + letters[q.correct] + '　' + q.options[q.correct],
      );
      add(part, 'p', q.explain);
      const round = state?.rounds[i];
      if (round) {
        add(part, 'p', summary(round, q.correct));
        if (round.first.length) {
          table(
            part,
            ['小组', '首答与理由', '复答与理由', '是否改选'],
            round.first.map((first) => {
              const again = round.again.find((v) => v.slot === first.slot);
              const changed = first.pick === again?.pick ? '未改' : '改选';
              return [
                first.slot + 1 + ' · ' + first.group,
                letters[first.pick] + ' ' + first.reason,
                again ? letters[again.pick] + ' ' + again.reason : '—',
                again ? changed : '—',
              ];
            }),
          );
        }
      }
    }
    if (!teacher) {
      add(page, 'footer', '讨论后，哪条证据让我坚持或改变了原来的判断？');
    }
    add(page, 'small', '赣学实验室　按 Ctrl + P 打印，纸张选 A4。');
  }
  return '<!doctype html>' + doc.documentElement.outerHTML;
}
