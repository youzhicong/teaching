import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

import { chromium } from 'playwright';

const browser = await chromium.launch({
  channel: 'chrome',
  args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'],
});
const errors = [];

async function rounds(offline) {
  const page = await browser.newPage({
    offline,
    viewport: { width: 1440, height: 825 },
  });
  page.setDefaultTimeout(8500);
  page.on('pageerror', (e) => errors.push(e.message.slice(0, 150)));
  page.on('request', (r) => {
    if (offline && /^https?:/.test(r.url())) {
      errors.push('断网课堂尝试联网');
    }
  });
  const click = (name) =>
    page.getByRole('button', { name, exact: true }).click();
  const field = (name) => page.getByLabel(name, { exact: true });
  async function enter(scene, title) {
    if (offline) {
      await page.goto(pathToFileURL('课件/七科互动课堂.html').href);
      await page.getByText(title, { exact: true }).click();
    } else {
      await page.goto('http://127.0.0.1:5666/#' + scene);
    }
    await page.locator('.pc-head h1').filter({ hasText: title }).waitFor();
  }
  async function reload(title) {
    await page.reload();
    if (offline) {
      await page.getByText(title, { exact: true }).click();
    }
  }
  async function annotate() {
    await click('板书');
    const box = await page.locator('.chalkboard').boundingBox();
    assert.ok(box);
    const x = box.x + box.width * 0.5;
    const y = box.y + box.height * 0.38;
    await page.mouse.move(x + 35, y);
    await page.mouse.down();
    for (let i = 1; i <= 40; i++) {
      const angle = (i * Math.PI) / 20;
      await page.mouse.move(x + 35 * Math.cos(angle), y + 25 * Math.sin(angle));
    }
    await page.mouse.up();
    await click('结束板书');
  }
  const title = '正方体截面与外接球';
  await enter('slice', title);
  const question = '沿同一方向切，切面从顶角移到中心，截面有什么变化？';
  await field('老师提问').fill(question);
  await click('猜想墙 · 0/6');
  for (const [group, text] of [
    ['青松组', '刚切到角时会出现三角形。'],
    ['银河组', '越靠近中心，截面的边越多。'],
    ['飞鸟组', '可能先是四边形，再变成六边形。'],
    ['向日葵组', '截面积会越来越大。'],
  ]) {
    await field('上台小组').fill(group);
    await field('先猜一猜').fill(text);
    await field('先猜一猜').press('Enter');
    assert.equal(await field('先猜一猜').inputValue(), '');
  }
  await click('盖住卡片');
  assert.equal(
    await field('先猜一猜').evaluate(
      (el) => getComputedStyle(el).webkitTextSecurity,
    ),
    'disc',
  );
  assert.ok(!(await page.locator('.cards').innerText()).includes('三角形'));
  await click('展示猜想');
  await click('选择青松组');
  await field('实验观察与解释').fill('截面经过三个相邻的面。');
  await click('换一道题');
  assert.equal(await field('实验观察与解释').inputValue(), '');
  await field('先猜一猜').fill('<b>另一道题</b>');
  await field('回看问题').selectOption({ label: question });
  assert.equal(
    await field('先猜一猜').inputValue(),
    '刚切到角时会出现三角形。',
  );
  await reload(title);
  assert.equal(await field('上台小组').inputValue(), '青松组');
  assert.equal(
    await field('实验观察与解释').inputValue(),
    '截面经过三个相邻的面。',
  );
  await click('猜想墙 · 4/6');
  await page.screenshot({ path: '.runtime/rounds-wall.png' });
  await click('带入实验台，动手验证');
  await field('偏移百分比').fill('55');
  await annotate();
  await click('记录本次实验');
  await click('去点评');
  await field('老师点评').fill('沿着橙色边界，数一数有几个交点。');
  await click('下一组上台');
  await click('回中心');
  await field('实验观察与解释').fill('经过中心时，截面恰好是正六边形。');
  await click('记录本次实验');
  await click('去点评');
  await click('双组同屏');
  assert.equal(await page.locator('.photo img').count(), 2);
  assert.match(await page.locator('.values').first().innerText(), /三角形/);
  assert.match(await page.locator('.values').last().innerText(), /正六边形/);
  assert.equal(await page.locator('.delta').count(), 6);
  await click('隐藏读数');
  assert.equal(await page.locator('.values').count(), 0);
  await click('揭晓读数');
  await page.screenshot({ path: '.runtime/rounds-pair.png' });
  await page.locator('.paired .side').first().getByRole('button').click();
  assert.equal(await page.locator('.chalkboard polyline').count(), 1);
  assert.equal(await field('偏移百分比').inputValue(), '55');
  const download = page.waitForEvent('download');
  await click('本课报告 ↓');
  const report = await readFile(await (await download).path(), 'utf8');
  const preview = await browser.newPage({ offline: true });
  await preview.setContent(report);
  assert.equal(await preview.locator('script,table b').count(), 0);
  assert.equal(await preview.locator('img').count(), 2);
  assert.ok(
    await preview
      .locator('img')
      .evaluateAll((imgs) => imgs.every((i) => i.naturalWidth > 600)),
  );
  assert.match(await preview.locator('body').innerText(), /沿着橙色边界/);
  assert.match(await preview.locator('body').innerText(), /<b>另一道题<\/b>/);
  assert.match(await preview.locator('body').innerText(), /飞鸟组/);
  assert.ok((await preview.pdf({ format: 'A4' })).length > 10000);
  await preview.close();
  await click('清空记录');
  await click('确认清空');
  await reload(title);
  await click('猜想墙 · 0/6');
  assert.equal(await field('上台小组').inputValue(), '第 1 组');
  assert.equal(await page.locator('.cards .answered').count(), 0);
  await click('实验大厅');
  await enter('water', '水分子的空间结构');
  await page.locator('.bench .atom').filter({ hasText: '+' }).click();
  await click('3D 观察');
  const model = page.locator('.model canvas');
  await model.hover();
  await page.mouse.wheel(0, -240);
  await annotate();
  await click('记录本次实验');
  await click('去点评');
  await click('下一组上台');
  await click('上台操作');
  await click('记录本次实验');
  await click('去点评');
  await click('双组同屏');
  await page.waitForFunction(
    () => document.querySelectorAll('.photo img').length === 2,
  );
  await page.screenshot({ path: '.runtime/rounds-water.png' });
  await page.locator('.paired .side').first().getByRole('button').click();
  await model.waitFor();
  assert.equal(await page.locator('.chalkboard polyline').count(), 1);
  const camera = await page.evaluate(
    () => JSON.parse(sessionStorage.getItem('ganxue-podium-water'))[0].camera,
  );
  assert.ok(camera.zoom > 1);
  await page.close();
  console.log(
    offline ? '断网' : '在线',
    '轮答、回看、截面对照、板书、3D 复现和打印报告通过',
  );
}

try {
  await rounds(false);
  await rounds(true);
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
