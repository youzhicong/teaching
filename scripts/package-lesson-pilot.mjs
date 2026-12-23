import { createWriteStream } from 'node:fs';
import { access, readdir, readFile, rename, writeFile } from 'node:fs/promises';
import { finished } from 'node:stream/promises';

import { ZipArchive } from 'archiver';
import { Window } from 'happy-dom';

// 只打包初始教材、课件和教师试课入口，排除教师可能保存在同目录的班级记录。
const sheets = await readdir('课件/随堂练习');
const files = ['教师试课入口.html', '七科互动课堂.html', '随堂练习/目录.html'];
for (const stage of ['初中', '高中']) {
  for (const subject of [
    '数学',
    '物理',
    '化学',
    '生物',
    '语文',
    '历史',
    '政治',
  ]) {
    for (const edition of ['学生版', '教师版']) {
      const name = stage + subject + '-' + edition + '.pdf';
      if (!sheets.includes(name)) {
        throw new Error('缺少 ' + name + '，请先生成随堂练习。');
      }
      files.push('随堂练习/' + name);
    }
  }
}
await Promise.all(files.map((name) => access('课件/' + name)));
const seniorIndex = '随堂练习/高中目录.html';
const window = new Window({ settings: { disableJavaScriptEvaluation: true } });
try {
  const doc = new window.DOMParser().parseFromString(
    await readFile('课件/随堂练习/目录.html', 'utf8'),
    'text/html',
  );
  const [lower, upper] = doc.querySelectorAll('h2');
  for (const node of doc.body.querySelectorAll('meta,title,style')) {
    doc.head.append(node);
  }
  if (!lower || !upper || upper.textContent !== '高中') {
    throw new Error('请先更新随堂练习目录');
  }
  for (const part of doc.querySelectorAll('details')) {
    if (!part.querySelector('a')?.getAttribute('href')?.startsWith('高中')) {
      part.remove();
    }
  }
  lower.remove();
  const title = doc.querySelector('h1');
  if (title) {
    title.textContent = '赣学实验室 · 高中七科随堂练习';
    doc.title = title.textContent;
  }
  if (
    doc.querySelectorAll('details').length !== 7 ||
    doc.querySelectorAll('li').length !== 140
  ) {
    throw new Error('高中随堂练习目录不完整，请先更新打印资料。');
  }
  await writeFile(
    '课件/' + seniorIndex,
    '<!doctype html>' + doc.documentElement.outerHTML,
  );
} finally {
  await window.happyDOM.close();
}
const senior = [
  '高中互动课堂.html',
  seniorIndex,
  ...files.filter((f) => f.startsWith('随堂练习/高中')),
];
await access('课件/高中互动课堂.html');
async function pack(name, items) {
  const path = '课件/' + name + '.zip';
  const temp = path + '.tmp';
  const stream = createWriteStream(temp);
  const archive = new ZipArchive({ zlib: { level: 6 } });
  archive.on('warning', (e) => stream.destroy(e));
  archive.on('error', (e) => stream.destroy(e));
  archive.pipe(stream);
  for (const name of items) {
    archive.file('课件/' + name, { name });
  }
  await Promise.all([finished(stream), archive.finalize()]);
  await rename(temp, path);
  console.log(path + ' 已写入 ' + items.length + ' 个文件。');
}
await pack('七科电脑课堂包', files);
await pack('高中七科课堂包', senior);
