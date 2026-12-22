import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

import { chromium } from 'playwright';

import { lessonList } from './lesson-list.mjs';

const lessons = await lessonList();
const browser = await chromium.launch({
  channel: 'chrome',
  args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'],
});
const errors = [];
const examples = [
  ['water', '水分子的空间结构', '组装完成'],
  ['methane', '甲烷的正四面体结构', '组装完成'],
  ['pendulum', '探究单摆的周期', '1.004 s'],
  ['dna', 'DNA 双螺旋结构', '匹配'],
  ['cell', '观察植物细胞', '细胞核'],
  ['square', '勾股定理的面积证明', '5 格'],
  ['cone', '圆锥的体积', '刚好装满'],
  ['bridge', '赵州桥的敞肩拱', '4 个'],
  ['green', '绿色生活与垃圾分类', '匹配'],
  ['peach', '桃花源记 · 寻访桃源', '匹配'],
  ['cliff', '赤壁赋 · 江上明月', '匹配'],
  ['print', '活字印刷的工序', '春风又绿江南'],
  ['council', '模拟社区民主协商', '最高票并列'],
];
async function check(offline) {
  const p = await browser.newPage({
    offline,
    viewport: { width: 1280, height: 720 },
  });
  const button = (name) => p.getByRole('button', { name, exact: true });
  const click = (name) => button(name).click();
  const set = (name, value) =>
    p.getByLabel(name, { exact: true }).fill(String(value));
  p.setDefaultTimeout(10000);
  p.on('pageerror', (e) => errors.push(e.message.slice(0, 128)));
  p.on('request', (r) => {
    if (offline && /^https?:/.test(r.url())) {
      errors.push('课件尝试联网');
    }
  });
  if (offline) {
    await p.goto(pathToFileURL('课件/七科互动课堂.html').href);
    assert.equal(await p.locator('.lesson').count(), lessons.length);
    for (const name of [
      '数学',
      '物理',
      '化学',
      '生物',
      '历史',
      '语文',
      '政治',
    ]) {
      await click(name);
      assert.ok((await p.locator('.lesson').count()) >= 2);
    }
    await click('全部');
  }
  for (const [scene, title, result] of examples) {
    if (offline) {
      await p.getByText(title, { exact: true }).click();
    } else {
      await p.goto('http://127.0.0.1:5666/#' + scene);
    }
    await p.locator('.pc-head h1').filter({ hasText: title }).waitFor();
    const background = await p
      .locator('.apparatus')
      .evaluate((el) => getComputedStyle(el).backgroundImage.slice(0, 23));
    if (offline) {
      assert.ok(background.includes('data:image/png'), scene + ' 背景未内嵌');
    }
    await set('上台小组', '山茶组');
    await set('先猜一猜', '本组猜想');
    await set('实验观察与解释', '观察结果');
    assert.equal(await p.getByText(/扫码|打开学生页/).count(), 0);
    switch (scene) {
      case 'bridge':
        await click('高水位');
        await click('实肩对照');
        await click('敞肩拱');
        break;
      case 'cell':
        await p.locator('.bench .hit text').filter({ hasText: '2' }).click();
        await click('细胞核');
        break;
      case 'cliff':
        await click('明月初升');
        await click('月出于东山之上');
        break;
      case 'cone':
        await click('倒入一杯');
        await click('倒入一杯');
        await click('倒入一杯');
        assert.ok(await button('倒入一杯').isDisabled());
        break;
      case 'council':
        await set('长椅票数', 12);
        await set('活动票数', 12);
        await set('共享票数', 1);
        break;
      case 'dna':
        await click('下一处');
        await click('T');
        break;
      case 'green':
        await click('苹果核');
        await p
          .locator('.illustration text')
          .filter({ hasText: '厨余垃圾' })
          .click();
        break;
      case 'methane':
        await click('全部取下');
        for (let n = 0; n < 4; n++) {
          await click('装入一个');
        }
        await click('转动 90°');
        break;
      case 'peach':
        await click('进入村落');
        await click('豁然开朗');
        break;
      case 'pendulum':
        await set('输入摆长', 0.25);
        await click('释放摆球');
        await p.waitForTimeout(350);
        await click('暂停摆动');
        assert.ok(await button('记录本次实验').isDisabled());
        await click('释放摆球');
        await p.getByText('5 / 5 次', { exact: true }).waitFor();
        break;
      case 'print':
        await set('排印内容', '春风又绿江南');
        await click('排版');
        await click('覆纸印刷');
        await click('揭纸取印');
        break;
      case 'square':
        await click('并排对照');
        break;
      case 'water':
        await p.locator('.bench .atom').filter({ hasText: '+' }).click();
        break;
    }
    await click('3D 观察');
    const canvas = p.locator('.apparatus .model canvas');
    await canvas.waitFor();
    assert.ok(await canvas.evaluate((el) => el.width > 0 && el.height > 0));
    await canvas.hover();
    await p.mouse.wheel(0, -20);
    await click('重置视角');
    await click('上台操作');
    await click('记录本次实验');
    const reading = await p.locator('.result').innerText();
    assert.ok(reading.includes(result), scene + ' 读数不符 ' + reading);
    await click('去点评');
    await p.waitForFunction(
      (name) =>
        sessionStorage.getItem('ganxue-podium-' + name + '-frames') !== null,
      scene,
    );
    const frame = await p.evaluate((name) => {
      const data = sessionStorage.getItem('ganxue-podium-' + name + '-frames');
      return JSON.parse(data ?? '[]')[0]?.length ?? 0;
    }, scene);
    assert.ok(frame > 2200, scene + ' 实验图没有保存');
    await set('老师点评', '比较下一组');
    await click('全班对照');
    const row = p.locator('tbody tr').first();
    assert.ok((await row.innerText()).includes(result));
    await row.locator('button').click();
    await click('师生互动');
    await p.locator('.controls').getByRole('button', { name: '重置' }).click();
    await click('实验记录 · 1');
    await p.locator('.log button').first().click();
    assert.equal(await p.getByLabel('老师点评').inputValue(), '比较下一组');
    if (scene === 'print') {
      const download = p.waitForEvent('download');
      await click('导出表格 ↓');
      const csv = await readFile(await (await download).path(), 'utf8');
      assert.match(csv, /春风又绿江南/);
      assert.match(csv, /比较下一组/);
      assert.ok(!csv.includes('力矩'));
    }
    await click('师生互动');
    assert.equal(
      await p.locator('.result').innerText(),
      reading,
      scene + ' 未正确复现',
    );
    if (offline) {
      await click('课堂自测');
      await p.locator('.quiz .line button').first().click();
      await p.locator('.quiz [role=status]').waitFor();
      await click('继续操作');
    }
    await click('实验大厅');
    console.log(offline ? '断网' : '在线', scene, '通过');
  }
  await p.close();
}
try {
  const limited = await browser.newPage({ offline: true });
  await limited.addInitScript(() => {
    const get = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type, ...args) {
      if (type.startsWith('webgl')) {
        return null;
      }
      return get.call(this, type, ...args);
    };
  });
  await limited.goto(pathToFileURL('课件/七科互动课堂.html').href);
  await limited.getByText('水分子的空间结构').click();
  await limited.getByRole('button', { name: '3D 观察' }).click();
  await limited
    .locator('.toast')
    .filter({ hasText: 'WebGL' })
    .waitFor({ timeout: 4000 });
  await limited.getByRole('button', { name: '装入一个' }).click();
  await limited.getByRole('button', { name: '记录本次实验' }).click();
  await limited
    .getByText(/组装完成/)
    .first()
    .waitFor({ timeout: 3000 });
  await limited.close();
  await check(true);
  await check(false);
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
