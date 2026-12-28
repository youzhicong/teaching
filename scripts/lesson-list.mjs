import { readFile } from 'node:fs/promises';

// 内置目录供备课索引、断网课件和自动化检查共用，不包含教师端的修改。
export async function lessonList() {
  const catalog = [];
  for (const name of ['teaching', 'teaching_slice', 'teaching_topics']) {
    const sql = await readFile('backend/script/sql/' + name + '.sql', 'utf8');
    // 自动发布只读教学表的内置课例，不能把同文件中的菜单等数据当作公开内容。
    const blocks = sql.matchAll(
      /INSERT IGNORE INTO edu_lesson\b[^;]*?\bVALUES\s*([^;]+);/gi,
    );
    const start = catalog.length;
    for (const [, values] of blocks) {
      for (const line of values.trim().split(/\r?\n/)) {
        const row = line
          .trim()
          .match(
            /^\((\d+),\s*'([\w-]+)',\s*'([^']+)',\s*'(初中|高中)',\s*'([^']+)',\s*'([^']+)',\s*'([^']+)'\),?$/,
          );
        if (!row) {
          throw new Error(name + '.sql 中存在格式异常的课例，请检查后再发布。');
        }
        const [, lessonId, scene, subject, stage, title, book, summary] = row;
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
    if (catalog.length === start) {
      throw new Error(name + '.sql 中缺少内置课例');
    }
  }
  if (
    catalog.length < 300 ||
    ['scene', 'lessonId'].some(
      (key) => new Set(catalog.map((row) => row[key])).size !== catalog.length,
    )
  ) {
    throw new Error('初始课例有缺失或重复，请检查教学脚本。');
  }
  return catalog;
}
