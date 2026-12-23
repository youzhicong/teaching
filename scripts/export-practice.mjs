import { mkdir, writeFile } from 'node:fs/promises';

import { Window } from 'happy-dom';
import { chromium } from 'playwright';
import { runnerImport } from 'vite';

import { lessonList } from './lesson-list.mjs';

const lessons = await lessonList();
const {
  module: { printSet },
} = await runnerImport('./src/lab/practice/print.ts', { configFile: false });
const dom = new Window();
globalThis.document = dom.document;
const root = '课件/随堂练习';
await mkdir(root, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome' });
try {
  const page = await browser.newPage({ offline: true });
  const index = [
    '<!doctype html><html lang="zh-CN"><meta charset="utf-8"><title>赣学实验室 · 随堂练习</title><style>body{max-width:860px;margin:40px auto;font:17px/1.65 "Microsoft YaHei",sans-serif;color:rgb(22 52 50)} a{color:rgb(5 107 96);margin-right:22px}summary{cursor:pointer;padding:9px 0;font-weight:700}details{border-bottom:1px solid rgb(215 226 219)}span{color:rgb(91 106 101);display:inline-block;min-width:170px}li{padding:.2em 0}</style><h1>赣学实验室 · 七科随堂练习</h1><p>每课一页 A4，三道题。点击学科展开目录，选择课题可直接查看对应页。学生版供先答和复答，教师版附参考选项和依据。</p>',
  ];
  const subjects = ['数学', '物理', '化学', '生物', '语文', '历史', '政治'];
  let total = 0;
  for (const stage of ['初中', '高中']) {
    index.push('<h2>' + stage + '</h2>');
    for (const subject of subjects) {
      const list = lessons.filter(
        (l) => l.stage === stage && l.subject === subject,
      );
      const base = stage + subject;
      const names = ['学生版', '教师版'].map((s) => base + '-' + s + '.pdf');
      index.push(
        '<details><summary><span>' +
          subject +
          ' · ' +
          list.length +
          ' 节</span><a href="' +
          names[0] +
          '">学生版</a><a href="' +
          names[1] +
          '">教师版</a></summary><ol>',
      );
      for (const [i, l] of list.entries()) {
        const title = document.createElement('span');
        title.textContent = l.title;
        index.push(
          '<li><a href="' +
            names[0] +
            '#page=' +
            (i + 1) +
            '">' +
            title.innerHTML +
            '</a><a href="' +
            names[1] +
            '#page=' +
            (i + 1) +
            '">解析</a></li>',
        );
      }
      index.push('</ol></details>');
      for (const [i, file] of names.entries()) {
        await page.setContent(printSet(list, i === 1));
        const bytes = await page.pdf({ format: 'A4', preferCSSPageSize: true });
        const pages = (
          bytes.toString('latin1').match(/\/Type\s*\/Page\b/g) ?? []
        ).length;
        if (pages !== list.length) {
          throw new Error(
            file + ' 需要 ' + list.length + ' 页，实际 ' + pages + ' 页',
          );
        }
        await writeFile(root + '/' + file, bytes);
        total += pages;
      }
    }
  }
  index.push('</html>');
  await writeFile(root + '/目录.html', index.join('\n'));
  console.log(
    '已导出 ' + lessons.length + ' 节课的学生版和教师版，共 ' + total + ' 页。',
  );
} finally {
  await browser.close();
  await dom.happyDOM.close();
}
