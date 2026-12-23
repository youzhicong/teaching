import { mkdir, readFile, writeFile } from 'node:fs/promises';

import { classroomPage } from './classroom-page.mjs';
import { lessonList } from './lesson-list.mjs';

const desk = await readFile('public/models/desk.png', 'base64');
const html = await classroomPage(
  'src/lab/workshop/standalone.ts',
  '赣学实验室 · 互动课堂',
  desk,
);
await mkdir('课件', { recursive: true });

const catalog = [];
for (const row of await lessonList()) {
  const buffer = await readFile('public/models/' + row.scene + '.webp');
  if (buffer.toString('ascii', 8, 12) !== 'WEBP') {
    throw new Error('课例封面格式无效 ' + row.scene);
  }
  catalog.push({
    ...row,
    preview: 'data:image/webp;base64,' + buffer.toString('base64'),
  });
}
async function saveLessons(name, lessons) {
  const data = JSON.stringify(lessons).replaceAll('<', '\\u003c');
  const tag =
    '<script type="application/json" id="lesson-list">' + data + '</script>';
  await writeFile(
    '课件/' + name + '.html',
    html.replace('</head>', () => tag + '</head>'),
  );
}
await saveLessons('七科互动课堂', catalog);
await saveLessons(
  '高中互动课堂',
  catalog.filter((row) => row.stage === '高中'),
);
await saveLessons(
  '数学与物理互动课堂',
  catalog.filter((row) => ['lever', 'slice'].includes(row.scene)),
);
