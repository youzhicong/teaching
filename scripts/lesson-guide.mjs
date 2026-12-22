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
      const { examples } = await import('/src/lab/mistakes/catalog.ts');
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
          mistakes: (examples[row.scene] ?? []).map(
            ({ title, correct, observed, why, fix }) => ({
              title,
              correct,
              observed,
              why,
              fix,
            }),
          ),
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
  const labs = lessons.filter((row) => row.mistakes.length > 0);
  const guide = [
    '# 理化错误演示 · 教师备课索引',
    '',
    '共 ' +
      labs.length +
      ' 节课，含 ' +
      labs.flatMap((x) => x.mistakes).length +
      ' 个可选示例。相近的仪器和操作可以共用同一个情境。以下内容包含答案，建议先在教师端查看。',
    '',
    '点击课名进入电脑讲台，在实验画面右上角点「错误演示」。选好情境，让学生输入猜想，再点「演示错误」。可以暂停或拖动进度条。左边是正确对照，右边是本次操作。点「揭晓结果」讨论错因，记录后点「改正重做」再记一次。可从「实验记录」打开「双组同屏」。',
    '',
    '仪器故障和反应现象用教学示意图表现，变量偏差使用课例的计算模型。读数或判断错误展示的是错误推算，并不表示装置本身一定发生相同变化。按「改正重做」会重新给出正确示例，不能据此认定真实反应可逆。',
    '',
    '只在虚拟课堂中讨论危险情境。模拟开路保护不代表实际仪器一定有保护。参考[电学实验仪表注意事项](https://sfzx.yangtzeu.edu.cn/__local/5/ED/E3/D55A1BBBC0995D4BDC11B420A0B_2DA10DE1_23F63.pdf?e=.pdf#page=2)和[滴定误差分析](https://courseweb.pku.edu.cn/course/UserFiles/File/2016/11/1478824706452.pdf#page=90)。',
    '',
    '## 导航',
    '',
    '[初中物理](#初中物理)　[高中物理](#高中物理)　[初中化学](#初中化学)　[高中化学](#高中化学)',
    '',
  ];
  for (const subject of ['物理', '化学']) {
    for (const stage of stages) {
      guide.push('## ' + stage + subject, '', '[返回导航](#导航)', '');
      for (const row of labs.filter(
        (x) => x.subject === subject && x.stage === stage,
      )) {
        guide.push(
          '### [' + row.title + '](http://127.0.0.1:5666/#' + row.scene + ')',
          '',
          '| 错误情境 | 正确对照 | 演示结果 | 讲解与改正 |',
          '| --- | --- | --- | --- |',
        );
        for (const item of row.mistakes) {
          guide.push(
            '| ' +
              [
                item.title,
                item.correct,
                item.observed,
                item.why + item.fix,
              ].join(' | ') +
              ' |',
          );
        }
        guide.push('');
      }
    }
  }
  doc.splice(
    doc.indexOf('## 选课'),
    0,
    '[理化错误演示 · 教师备课索引](./理化错误演示.md)',
    '',
  );
  await writeFile('docs/理化错误演示.md', guide.join('\n'));
  await writeFile('docs/七科备课目录.md', doc.join('\n'));
  console.log(doc.find((line) => line.startsWith('变量探究 ')));
} finally {
  await browser.close();
}
