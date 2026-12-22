import { readFile } from 'node:fs/promises';

// 内置目录供备课索引、断网课件和自动化检查共用，不包含教师端的修改。
export async function lessonList() {
  const catalog = [];
  for (const name of ['teaching', 'teaching_slice', 'teaching_topics']) {
    const sql = await readFile('backend/script/sql/' + name + '.sql', 'utf8');
    const rows = sql.matchAll(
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
    ] of rows) {
      catalog.push({
        lessonId,
        scene,
        subject,
        stage,
        title,
        book,
        summary,
        published: true,
      });
    }
  }
  if (
    catalog.length !== 300 ||
    ['scene', 'lessonId'].some(
      (key) => new Set(catalog.map((row) => row[key])).size !== catalog.length,
    )
  ) {
    throw new Error('初始课例有缺失或重复，请检查教学脚本。');
  }
  return catalog;
}
