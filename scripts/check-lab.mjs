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
    if (['#lever', '#slice'].includes(id)) {
      await page.getByRole('button', { name: '自由探索与挑战' }).click();
      const canvas = page.locator('.board canvas');
      await canvas.waitFor();
      await page.waitForTimeout(550);
      const rect = await canvas.boundingBox();
      assert.ok(rect);
      const cx = rect.x + rect.width / 2;
      const cy = rect.y + rect.height / 2;
      const s = Math.min(rect.width / 15.4, rect.height / 7.25);
      const geometry = id === '#slice';
      if (geometry) {
        await page.mouse.move(cx, cy);
      } else {
        await page.mouse.move(cx + s * 2.9, cy - s * 0.35);
      }
      await page.mouse.down();
      await page.mouse.move(
        geometry ? cx - 115 : cx + 4 * s,
        geometry ? cy - 90 : cy,
        { steps: 8 },
      );
      await page.mouse.up();
      assert.equal(
        await page.locator('.badge').innerText(),
        geometry ? '正三角形' : '水平平衡',
      );
      if (geometry) {
        await page.getByText('回中心').click();
        await page.getByText('分开看').click();
        await page.waitForTimeout(950);
        const spread = Math.min(rect.width / 7.2, (rect.height - 54) / 3.7);
        for (const sign of [-1, 1]) {
          const x = cx + 1.58 * sign * spread;
          await page.mouse.move(x, cy);
          await page.mouse.down();
          await page.mouse.move(x - spread, cy - spread * 0.6, { steps: 6 });
          await page.mouse.up();
          assert.equal(await page.locator('.badge').innerText(), '正三角形');
          await page.getByText('回中心').click();
          await page.waitForTimeout(100);
        }
        await page.getByRole('button', { name: '合起来' }).click();
        await page.getByText('播放讲解').click();
        await page.getByText('暂停讲解').click();
        const stopped = await page.locator('#cut').inputValue();
        await page.waitForTimeout(250);
        assert.equal(await page.locator('#cut').inputValue(), stopped);
        await page.getByText('拆分求积').first().click();
        await page
          .locator('.paper line')
          .first()
          .waitFor({ state: 'attached' });
        await page.getByText('套上球面').first().click();
        await page
          .locator('.chalk strong')
          .filter({ hasText: 'R =' })
          .waitFor();
        await page.getByText('水平切').click();
        assert.equal(await page.locator('.badge').innerText(), '正方形');
      }
      await page.getByText('动手挑战').click();
      for (const [index, target] of (geometry
        ? [70, 20, 0]
        : [4, 6, 4]
      ).entries()) {
        await page.locator('.predictions button').last().click();
        await page.getByRole('button', { name: '提交猜想，动手验证' }).click();
        const slider = page.locator(geometry ? '#cut' : '#arm');
        if (index === 0) {
          await slider.fill(geometry ? '10' : '1');
          await page.getByText('验证结果').click();
          assert.equal(await page.locator('.correct').count(), 0);
        }
        await slider.fill(String(target));
        await page.getByText('验证结果').click();
        await page.locator('.correct').waitFor();
        if (index < 2) {
          await page.getByText('下一关').click();
        }
      }
      await page.getByText('完成三关，继续探索').click();
      await page.locator('.return').click();
      await cards.first().waitFor();
      continue;
    }
    await page.getByRole('button', { name: '自由探索与挑战' }).click();
    await page
      .locator('.experiment .stage, .study .viewport')
      .first()
      .waitFor();
    if (
      id === '#pendulum' &&
      (await page.locator('.experiment .stage').count())
    ) {
      await page.locator('.stage canvas').waitFor();
      await page.getByText('双组对照').click();
      await page.getByText('单组实验').click();
      await page.locator('.back button').first().click();
      await cards.first().waitFor();
      continue;
    }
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
