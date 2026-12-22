import { mkdir, writeFile } from 'node:fs/promises';

import { chromium } from 'playwright';

import { lessonList } from './lesson-list.mjs';

const browser = await chromium.launch({ channel: 'chrome' });
try {
  const page = await browser.newPage();
  await page.goto('http://127.0.0.1:5666/loading.html');
  const lessons = await page.evaluate(
    async (rows) => {
      const { topics, modeOf, themeOf } =
        await import('/src/lab/course/catalog.ts');
      return rows.map((row) => {
        const t = topics[row.scene];
        let activity = row.summary;
        if (t) {
          activity = t.evidence
            ? t.evidence.names.join('、')
            : t.x[0] + '、' + t.y[0] + ' → ' + t.output;
        }
        return {
          ...row,
          theme: themeOf(row.scene),
          mode: modeOf(row.scene),
          activity,
        };
      });
    },
    await lessonList(),
  );
  const subjects = ['数学', '物理', '化学', '生物', '语文', '历史', '政治'];
  const stages = ['初中', '高中'];
  const modes = ['变量探究', '材料研判', '专项操作'];
  const total = (items, stage) => items.filter((x) => x.stage === stage).length;
  const doc = [
    '# 赣学实验室 · 七科备课目录',
    '',
    '本地服务运行时，点击课名直接进入电脑讲台。断网时双击「课件/七科互动课堂.html」，输入课名即可找到同一节课。',
    '',
    '按初高中通用课标主题编排。理科参考[教育部实验教学基本目录](https://jyt.hunan.gov.cn/sjyt/jyzbc/zbczcwj/syjx/202506/t20250605_33692362.html)，文科为课堂情境与材料讨论。这里列出内置课例，未逐条对应全部实验或各校各版教材。教师可在[课例管理](http://127.0.0.1:5666/teaching/lesson)中修改在线教材参考。',
    '',
    '## 选课',
    '',
    '| 学科 | 初中 | 高中 | 合计 |',
    '| --- | --- | --- | --- |',
  ];
  for (const sub of subjects) {
    const items = lessons.filter((x) => x.subject === sub);
    doc.push(
      '| ' +
        sub +
        ' | ' +
        stages
          .map(
            (stage) => '[' + total(items, stage) + ' 节](#' + stage + sub + ')',
          )
          .join(' | ') +
        ' | ' +
        items.length +
        ' |',
    );
  }
  doc.push(
    '| 合计 | ' +
      stages.map((stage) => total(lessons, stage)).join(' | ') +
      ' | ' +
      lessons.length +
      ' |',
    '',
  );
  doc.push(
    modes
      .map(
        (mode) =>
          mode +
          ' ' +
          lessons.filter((row) => row.mode === mode).length +
          ' 节',
      )
      .join('，') + '。',
    '',
    '变量探究可输入两个参数，也可拖动图上的竖线取值。材料研判要先选观察点，再选判断。专项操作包括装配、拖动、板演、投票等任务。不同课例会共用装置示意，数值按课堂模型计算。',
    '',
  );
  for (const subject of subjects) {
    for (const stage of stages) {
      const rows = lessons.filter(
        (row) => row.stage === stage && row.subject === subject,
      );
      doc.push('## ' + stage + subject, '', '[返回选课](#选课)', '');
      for (const theme of new Set(rows.map((x) => x.theme))) {
        doc.push(
          '### ' + theme,
          '',
          '| 课例 | 方式 | 参数、观察点或操作 |',
          '| --- | --- | --- |',
        );
        for (const item of rows.filter((r) => r.theme === theme)) {
          doc.push(
            '| [' +
              item.title +
              '](http://127.0.0.1:5666/#' +
              item.scene +
              ') | ' +
              item.mode +
              ' | ' +
              item.activity +
              ' |',
          );
        }
        doc.push('');
      }
    }
  }
  await mkdir('docs', { recursive: true });
  await writeFile('docs/七科备课目录.md', doc.join('\n'));
  console.log(doc.find((line) => line.startsWith('变量探究 ')));
} finally {
  await browser.close();
}
