import { access, readdir, writeFile } from 'node:fs/promises';

import { lessonList } from './lesson-list.mjs';

// 仅将公开课例写入 Vite 产物，缺少入口或封面时中止本次发布。
const lessons = (await lessonList())
  .map((row) => ({ ...row, lessonId: Number(row.lessonId) }))
  .sort((a, b) => a.lessonId - b.lessonId);

await access('dist/index.html');
await access('dist/high-school.html');
const covers = new Set(await readdir('dist/models'));
for (const { scene } of lessons) {
  if (!covers.has(scene + '.webp')) {
    throw new Error('课例缺少封面 ' + scene);
  }
}
if ((await readdir('dist')).some((file) => file.startsWith('_app-config'))) {
  throw new Error('学生版不能包含管理端配置');
}
await writeFile(
  'dist/lessons.json',
  JSON.stringify({ code: 200, data: lessons }),
);
console.log('已生成只读课堂目录，共 ' + lessons.length + ' 节课');
