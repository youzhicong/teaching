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
      const { taskFor } = await import('/src/lab/mistakes/tasks.ts');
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
          mistakes: (examples[row.scene] ?? []).map((example) => ({
            title: example.title,
            correct: example.correct,
            observed: example.observed,
            why: example.why,
            fix: example.fix,
            prompt: taskFor(example).prompt,
          })),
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
    '## 让学生上台排错',
    '',
    '点击课名进入电脑讲台，点画面右上角「动手排错」。请学生先填猜想，再调整条件。点「核对操作」或「换杯过滤」后，即使没有通过也可以记录。让另一组试不同的方法，再从「实验记录」打开「双组同屏」。每次换组都会恢复起始故障，分组猜想和已保存记录会保留。',
    '',
    '- [凸透镜成像](http://127.0.0.1:5666/#lens)可拖动物体和光屏。试一试物距、屏距分别为 30、15 cm 和 20、20 cm 的两组位置。模型采用[薄透镜公式](https://www.physicsclassroom.com/getattachment/Physics-Video-Tutorial/Refraction-and-Lenses/Mathematics-of-Lenses/Lecture-Notes/LessonNotes.pdf?lang=en-US#page=1)，焦距 10 cm，导轨步长 0.5 cm，判定容差为半步。',
    '- [电路排查](http://127.0.0.1:5666/#fault)可切换仪表接法、极性，或点图中的接点、总开关。改变仪表接法时模型自动断开，再发出闭合指令观察灯和指针。',
    '- [粗盐过滤](http://127.0.0.1:5666/#filter)可同时设置滤纸破损和液面过高。请学生先只修正一处，观察放大镜中的颗粒，再修正第二处。漏斗液位用相对刻度表示，纸边在第 7、8 格之间。',
    '- [量筒读数](http://127.0.0.1:5666/#meniscus)可上下拖动视线。让学生先记下看到的读数，再调整视角，检查读数是否也需要修改。视差数值只适用于此示意图。',
    '- [中和滴定](http://127.0.0.1:5666/#titration)模拟 25 ℃、等浓度的一元强酸和强碱。「动手排错」从读数差 19.50 mL 处继续，比较 20.00 mL 与再多加 0.05 mL 的情况。切回原实验，点[滴定实操](./滴定实操.md)，可按住旋塞连续滴加、点击锥形瓶振荡，还可排气后换样复测。对照[酚酞变色区间](https://chem.libretexts.org/Courses/Lubbock_Christian_University/LCU%3A_CHE_1305_-_Introductory_Chemistry/15%3A_Acids_and_Bases/15.3%3A_Acid_and_Base_Indicators)，讨论等量点和指示剂终点为何不同。颜色表示趋势，步长不代表实际每滴体积。',
    '',
    '其他任务可输入数值、拖动滑条或切换条件。复现基准条件时，即使两个不同输入产生相同结果，也要核对输入本身。概念题用模型对照，学生的文字解释由教师点评。',
    '',
    '## 教师演示',
    '',
    '在正常实验中点「错误演示」，或从「动手排错」点「教师演示」。选好情境，让学生输入猜想，再点「演示错误」。可以暂停或拖动进度条。左边是正确对照，右边是本次操作。点「揭晓结果」讨论错因，记录后点「改正重做」再记一次。',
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
          '| 错误情境 | 上台任务 | 正确对照 | 演示结果 | 讲解与改正 |',
          '| --- | --- | --- | --- | --- |',
        );
        for (const item of row.mistakes) {
          guide.push(
            '| ' +
              [
                item.title,
                item.prompt,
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
