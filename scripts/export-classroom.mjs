import { mkdir, readFile, writeFile } from 'node:fs/promises';

import { classroomPage } from './classroom-page.mjs';

const desk = await readFile('public/models/desk.png', 'base64');
const html = await classroomPage(
  'src/lab/workshop/standalone.ts',
  '赣学实验室 · 互动课堂',
  desk,
);
await mkdir('课件', { recursive: true });

// 读取随项目分发的初始课例。导出时不依赖正在运行的数据库，也不带出老师修改的数据。
const catalog = [];
for (const name of ['teaching', 'teaching_slice']) {
  const sql = await readFile('backend/script/sql/' + name + '.sql', 'utf8');
  const matches = sql.matchAll(
    /\((\d+),\s*'(\w+)',\s*'([^']+)',\s*'([^']+)',\s*'([^']+)',\s*'([^']+)',\s*'([^']+)'\)/g,
  );
  for (const [
    ,
    lessonId,
    scene,
    subject,
    stage,
    title,
    book,
    summary,
  ] of matches) {
    const image = await readFile('public/models/' + scene + '.webp', 'base64');
    catalog.push({
      lessonId,
      scene,
      subject,
      stage,
      title,
      book,
      summary,
      published: true,
      preview: 'data:image/webp;base64,' + image,
    });
  }
}
if (new Set(catalog.map((row) => row.scene)).size !== 15) {
  throw new Error('初始课例数量异常，请检查教学脚本。');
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
  '数学与物理互动课堂',
  catalog.filter((row) => ['lever', 'slice'].includes(row.scene)),
);
