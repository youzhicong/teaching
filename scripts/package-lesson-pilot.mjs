import { createWriteStream } from 'node:fs';
import { access, readdir, rename } from 'node:fs/promises';
import { finished } from 'node:stream/promises';

import { ZipArchive } from 'archiver';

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
const temp = '课件/七科电脑课堂包.zip.tmp';
const stream = createWriteStream(temp);
const archive = new ZipArchive({ zlib: { level: 6 } });
archive.on('warning', (e) => stream.destroy(e));
archive.on('error', (e) => stream.destroy(e));
archive.pipe(stream);
for (const name of files) {
  archive.file('课件/' + name, { name });
}
await Promise.all([finished(stream), archive.finalize()]);
await rename(temp, '课件/七科电脑课堂包.zip');
console.log('课件/七科电脑课堂包.zip 已写入 ' + files.length + ' 个文件。');
