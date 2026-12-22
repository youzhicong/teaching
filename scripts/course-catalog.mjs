import { Buffer } from 'node:buffer';
import { readFile, writeFile } from 'node:fs/promises';

import { chromium } from 'playwright';

// 从正在运行的讲台读取模型和课程定义，生成可重复导入的增量目录和相应封面。
const browser = await chromium.launch({
  channel: 'chrome',
  args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'],
});
try {
  const page = await browser.newPage();
  await page.goto('http://127.0.0.1:5666/loading.html');
  const rows = await page.evaluate(async () => {
    const T = await import('/node_modules/three/build/three.module.js');
    const { topics } = await import('/src/lab/course/catalog.ts');
    const { courseModel } = await import('/src/lab/course/model.ts');
    const { release } = await import('/src/lab/geometry.ts');
    const renderer = new T.WebGLRenderer({ alpha: true, antialias: true });
    renderer.setSize(520, 288);
    const camera = new T.OrthographicCamera(-5.85, 5.85, 3.24, -3.24, 0.1, 100);
    camera.position.z = 18;
    const world = new T.Scene();
    const sun = new T.DirectionalLight(0xfffbef, 2.05);
    sun.position.set(-4, 7, 5);
    world.add(sun, new T.HemisphereLight(0xf1f7ff, 0xb7c5e9, 1.85));
    const lessons = [];
    for (const t of Object.values(topics)) {
      const group = new T.Group();
      courseModel(t, group, t.x[4]);
      world.add(group);
      renderer.render(world, camera);
      const photo = renderer.domElement
        .toDataURL('image/webp', 0.9)
        .split(',')[1];
      lessons.push({
        scene: t.scene,
        subject: t.subject,
        stage: t.stage,
        title: t.title,
        theme: t.theme,
        question: t.question,
        photo,
      });
      world.remove(group);
      release(group);
    }
    renderer.dispose();
    return lessons;
  });
  const file = 'backend/script/sql/teaching_topics.sql';
  const old = await readFile(file, 'utf8').catch((error) => {
    if (error.code !== 'ENOENT') {
      throw error;
    }
    return '';
  });
  const keys = new Map(
    [...old.matchAll(/\((\d+),'(\w+)'/g)].map((m) => [m[2], Number(m[1])]),
  );
  let id = Math.max(1000, ...keys.values());
  const sql = [];
  const quote = (x) => "'" + x.replaceAll("'", "''") + "'";
  for (const row of rows) {
    const { scene, subject, stage, title, theme, question, photo } = row;
    if (!/^[a-z]+$/.test(scene) || !photo || photo.length < 600) {
      throw new Error('课例或封面无效 ' + scene);
    }
    const number = keys.get(scene) ?? ++id;
    const book = stage + subject + ' · ' + theme;
    sql.push(
      '(' +
        number +
        ',' +
        [scene, subject, stage, title, book, question].map(quote).join(',') +
        ')',
    );
    await writeFile(
      'public/models/' + scene + '.webp',
      Buffer.from(photo, 'base64'),
    );
  }
  const head =
    '-- 课标主题课例。保留教师已修改的标题、教材参考、导学语和发布状态。\nINSERT IGNORE INTO edu_lesson (lesson_id, scene, subject, stage, title, book, summary) VALUES\n';
  await writeFile(file, head + sql.join(',\n') + ';\n');
  console.log('已生成 ' + rows.length + ' 节课的目录与模型封面');
} finally {
  await browser.close();
}
