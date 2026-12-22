import { mkdir, readFile, writeFile } from 'node:fs/promises';

import { classroomPage } from './classroom-page.mjs';

const desk = await readFile('public/models/desk.png', 'base64');
const html = await classroomPage(
  'src/lab/workshop/standalone.ts',
  '赣学实验室 · 互动课堂',
  desk,
);
await mkdir('课件', { recursive: true });
await writeFile('课件/数学与物理互动课堂.html', html);
