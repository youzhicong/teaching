import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';

import { chromium } from 'playwright';

const browser = await chromium.launch({
  channel: 'chrome',
  args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'],
});
try {
  for (const offline of [false, true]) {
    const page = await browser.newPage({
      offline,
      viewport: { width: 1440, height: 825 },
    });
    page.setDefaultTimeout(14000);
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message.slice(0, 120)));
    const button = (name) => page.getByRole('button', { name, exact: true });
    const click = (name) => button(name).click();
    const field = (name) => page.getByLabel(name, { exact: true });
    const number = (name) =>
      page.getByRole('spinbutton', { name: '输入' + name, exact: true });
    await page.goto(
      offline
        ? pathToFileURL('课件/七科互动课堂.html').href
        : 'http://127.0.0.1:5666/',
    );
    await click('初中');
    await click('物理');
    await page.getByRole('searchbox').fill('光控路灯');
    const card = page.locator(offline ? '.library .lesson' : 'article a');
    assert.equal(await card.count(), 1);
    await card.click();
    await field('老师提问').fill('当照度刚好等于阈值时，灯会亮吗？');
    await field('上台小组').fill('晨光组');
    await field('先猜一猜').fill('低于阈值时会亮。');
    const sheet = page.locator('.study-sheet');
    const box = await sheet.boundingBox();
    assert.ok(box);
    const cy = box.y + box.height * 0.51;
    await page.mouse.move(box.x + box.width * 0.72, cy);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width * 0.9, cy, { steps: 6 });
    await page.mouse.up();
    assert.ok(Number(await number('环境照度').inputValue()) > 300);
    await number('点亮阈值').fill('100');
    await number('环境照度').fill('95');
    await field('实验观察与解释').fill('95 lx 时，灯泡亮起。');
    await click('记录本次实验');
    await click('去点评');
    await click('下一组上台');
    await field('上台小组').fill('晚霞组');
    await field('先猜一猜').fill('等于阈值时会熄灭。');
    await number('环境照度').fill('100');
    await field('实验观察与解释').fill('等于阈值时，开关断开。');
    await click('记录本次实验');
    await click('去点评');
    await click('双组同屏');
    assert.equal(await page.locator('.photo img').count(), 2);
    assert.match(await page.locator('.values').first().innerText(), /12 W/);
    assert.match(await page.locator('.values').last().innerText(), /0 W/);
    await page.screenshot({ path: '.runtime/course-pair.png' });
    await page.locator('.paired .side').first().getByRole('button').click();
    assert.equal(await number('环境照度').inputValue(), '95');
    await click('师生互动');
    assert.equal(await field('上台小组').inputValue(), '晨光组');
    await page.locator('.pc-back').click();
    await card.first().waitFor();
    assert.equal(await card.count(), 1);
    assert.deepEqual(errors, []);
    console.log(
      offline ? '断网' : '在线',
      '光控路灯图上拖动、键盘输入、轮答、对照和复现通过',
    );
    await page.close();
  }
} finally {
  await browser.close();
}
