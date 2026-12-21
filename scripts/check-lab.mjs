import assert from 'node:assert/strict';

import { chromium } from 'playwright';

// 在专用无头浏览器中验证正在运行的本地演示，不改动课例库。
const browser = await chromium.launch({
  channel: 'chrome',
  args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'],
});
try {
  const page = await browser.newPage({
    viewport: { width: 1366, height: 900 },
  });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (event) => {
    if (event.type() === 'error') {
      errors.push(event.text());
    }
  });
  page.setDefaultTimeout(12000);
  await page.goto('http://127.0.0.1:5666/');
  await page.locator('article').first().waitFor();
  const cards = page.locator('article');
  const ids = await cards
    .locator('a')
    .evaluateAll((as) => as.map((a) => a.hash));
  assert.ok(ids.length > 0);
  assert.equal(await page.locator('.subjects svg').count(), 8);
  for (const stage of ['初中', '高中']) {
    await page.getByRole('button', { name: stage, exact: true }).click();
    for (const title of [
      '数学',
      '物理',
      '化学',
      '语文',
      '政治',
      '历史',
      '生物',
    ]) {
      await page.getByRole('button', { name: title, exact: true }).click();
      assert.ok((await cards.count()) > 0, stage + title);
    }
  }
  await page.getByText('实验大厅', { exact: true }).click();
  await page.locator('.heart').first().click();
  await page.getByRole('button', { name: '我的收藏' }).click();
  assert.equal(await cards.count(), 1);
  await page.getByRole('button', { name: '实验大厅' }).click();
  await page.getByRole('searchbox').fill('DNA');
  assert.ok((await cards.count()) > 0);
  await page.getByRole('searchbox').clear();
  for (const id of ids) {
    await page.locator('article a[href="' + id + '"]').click();
    const canvas = page.locator('.viewport canvas');
    await canvas.waitFor();
    const slider = page.locator('input[type=range]');
    await slider.press('End');
    await slider.press('Home');
    await page.getByTitle('旋转模型').click();
    await page.getByTitle('放大').click();
    await page.getByTitle('重置实验').click();
    await page.locator('.answers button').first().click();
    await page.getByRole('status').waitFor();
    await page.locator('.back button').first().click();
    await cards.first().waitFor();
  }
  await page.getByRole('button', { name: '浏览记录' }).click();
  assert.equal(await cards.count(), ids.length);
  for (const width of [375, 768, 1440]) {
    await page.setViewportSize({ width, height: 850 });
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
  }
  assert.deepEqual(errors, []);
  console.log(
    '通过：学段、学科、收藏、搜索、历史、适配、WebGL、参数和自测，共 ' +
      ids.length +
      ' 个课例。',
  );
} finally {
  await browser.close();
}
