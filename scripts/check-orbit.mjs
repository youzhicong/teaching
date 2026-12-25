import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

import { chromium } from 'playwright';

const browser = await chromium.launch({
  channel: 'chrome',
  args: ['--disable-webgl'],
});
const errors = [];
async function check(offline) {
  const p = await browser.newPage({
    offline,
    viewport: offline
      ? { width: 1024, height: 768 }
      : { width: 1280, height: 720 },
  });
  p.setDefaultTimeout(10000);
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('request', (r) => {
    if (offline && /^https?:/.test(r.url())) {
      errors.push(r.url());
    }
  });
  const base = offline
    ? pathToFileURL('课件/高中互动课堂.html').href
    : 'http://127.0.0.1:5666/high-school.html';
  const button = (name) => p.getByRole('button', { name, exact: true });
  const click = (name) => button(name).click();

  const bench = p.locator('.orbit-bench');
  const field = (name) => bench.getByLabel(name, { exact: true });
  const rig = bench.locator('.orbit-rig');

  const wall = field('拖动上沿探测板');
  const mark = field('预测撞点坐标');
  const radius = field('预测半径');
  const count = (cls) => rig.locator(cls).count();
  const state = () => bench.locator('.scene .state').innerText();
  const fits = async () => {
    const overflow = await bench
      .locator('article,aside,header,.state,.timeline,.choices button')
      .evaluateAll((els) =>
        els
          .filter(
            (el) =>
              el.scrollWidth > el.clientWidth + 1 ||
              el.scrollHeight > el.clientHeight + 1,
          )
          .map((el) => el.className || el.tagName),
      );
    assert.deepEqual(overflow, []);
  };

  const drag = async (x, y, endX, endY) => {
    const [px, py, qx, qy] = await rig.evaluate(
      (el, [a, b, c, d]) => {
        const m = el.getScreenCTM();
        const u = new DOMPoint(a, b).matrixTransform(m);
        const v = new DOMPoint(c, d).matrixTransform(m);
        return [u.x, u.y, v.x, v.y];
      },
      [x, y, endX, endY],
    );
    await p.mouse.move(px, py);
    await p.mouse.down();
    await p.mouse.move(qx, qy, { steps: 8 });
    await p.mouse.up();
  };
  const moveTime = async (t) =>
    field('飞行时间').evaluate((el, value) => {
      el.value = String(value);
      el.dispatchEvent(new Event('input', { bubbles: true }));
    }, t);
  await p.goto(base + '#magpath');
  await click('磁轨实操');
  await rig.waitFor();
  await p.evaluate(() => document.fonts.ready);
  await fits();
  assert.match(await state(), /下沿 x = -20.88 cm · r = 10.44 cm/);
  await click('画半径');
  await click('速度与力');
  assert.equal(await count('.radius,.vectors,.chord'), 3);
  await moveTime((Math.PI * 10.44) / 8);
  assert.match(await state(), /x = -10.44 cm · y = 10.44 cm/);
  await click('入口');
  assert.equal(await count('.orbit-line'), 0);
  await click('慢放发射');
  await button('暂停').waitFor();
  await click('暂停');
  assert.ok(Number(await field('飞行时间').inputValue()) < 8);
  await click('看终点');
  await drag(446, 126, 446, 204);
  assert.equal(await wall.getAttribute('aria-valuenow'), '10');
  assert.match(await state(), /上沿 x/);
  await wall.press('End');
  assert.equal(await wall.getAttribute('aria-valuenow'), '22');
  await wall.press('ArrowDown');
  assert.equal(await wall.getAttribute('aria-valuenow'), '21');
  await click('磁场反向');
  assert.equal(await count('.outward'), 1);
  assert.match(await state(), /下沿 x = \+20.88/);
  await field('磁感应强度').press('Home');
  assert.match(await state(), /右壁 y/);
  await field('入射速率').press('End');
  assert.match(await state(), /上沿 x/);
  await click('标准');
  await click('暂不揭晓');
  assert.equal(await count('.orbit-line,.hit,.radius,.vectors'), 0);
  assert.equal(await field('飞行时间').count(), 0);
  const group = await field('磁轨实验小组').inputValue();
  await drag(300, 364, 446 - 13 * 20.88, 364);
  assert.ok(Math.abs(Number(await mark.inputValue()) + 20.88) < 0.2);
  assert.equal(await count('.target'), 1);
  await radius.fill('20.88');
  await mark.fill('-25');
  assert.ok(await bench.locator('form button.focus').isDisabled());
  await mark.fill('-20.88');
  await field('质子预测理由').fill('把间距当成半径');
  await click('记录预测');
  await click('下一组接手 →');
  assert.notEqual(await field('磁轨实验小组').inputValue(), group);
  assert.equal(await mark.inputValue(), '');
  assert.equal(await radius.inputValue(), '');
  await click('低速');
  await mark.fill('-10.44');
  await radius.fill('5.22');
  await field('质子预测理由').fill('初速减半，半径减半');
  await click('记录预测');
  await click('分组对照 · 2');
  assert.equal(await count('.target'), 2);
  assert.equal(await count('.orbit-line,.hit'), 0);
  assert.equal(await bench.locator('.replies .note').count(), 0);
  assert.equal(await button('叠加轨迹').count(), 0);
  await click('揭晓轨迹');
  assert.equal(await count('.hit'), 2);
  assert.match(await bench.innerText(), /你填的是直径/);
  assert.match(await bench.innerText(), /半个回旋周期/);
  assert.equal(await bench.locator('.replies .retry').count(), 1);
  await fits();
  await click('叠加轨迹');
  assert.equal(await rig.count(), 1);
  assert.equal(await count('.orbit-line'), 2);
  await moveTime(4.1);
  assert.equal(await count('.hit'), 0);
  await click('看终点');
  assert.equal(await count('.hit'), 2);
  await fits();
  await click('框选截图');
  await p.locator('.crop-box').waitFor();
  await p.keyboard.press('Enter');
  await p.waitForFunction(
    () => document.querySelector('.picture-canvas')?.width > 200,
  );
  await click('返回课堂');

  await click('并排查看');
  await button('恢复条件').first().click();
  assert.equal(await field('磁轨实验小组').inputValue(), group);
  assert.equal(await radius.inputValue(), '20.88');
  assert.equal(await field('入射速率').inputValue(), '4');
  await click('弱场');
  assert.match(await state(), /左壁 y = \+9.60 cm/);
  await drag(134, 320, 134, 364 - 9.6 * 13);
  assert.ok(Math.abs(Number(await mark.inputValue()) - 9.6) < 0.2);
  await radius.fill('12.92');
  await click('核对并记录');
  assert.match(await bench.innerText(), /你算的是弦长的一半/);
  await click('画半径');
  assert.match(await bench.innerText(), /弦长的一半 12.92 cm · 半径 13.92 cm/);
  await fits();
  await click('调到 3.5 mT 复测半圆');
  assert.match(await state(), /下沿 x/);
  await click('更弱场');
  assert.match(await state(), /上沿 x = -7.46/);
  await click('关闭磁场');
  assert.equal(await count('.inward,.outward'), 0);
  assert.match(await state(), /上沿 x = 0.00 cm · 直线运动/);
  await click('上沿');
  await mark.fill('0');
  await click('直线运动');
  await click('核对并记录');
  assert.match(await bench.innerText(), /预测相符/);
  await p.reload();
  await click('磁轨实操');
  await click('分组对照 · 4');
  await moveTime(5);
  assert.equal(await count('.hit'), 1);
  const dl = p.waitForEvent('download');
  await click('导出实验');
  const html = await readFile(await (await dl).path(), 'utf8');
  for (const t of [
    '双组轨迹对照',
    '把间距当成半径',
    '初速减半，半径减半',
    '你填的是直径',
    '左壁 y = +9.60 cm',
    '8.20 μs',
    '直线运动',
  ]) {
    assert.ok(html.includes(t), t);
  }
  await click('清空磁轨记录');
  await click('确认清空');
  assert.ok(await button('分组对照 · 0').isDisabled());
  await p.close();
  console.log(
    offline ? '断网' : '联网',
    '磁轨实操通过，含探测板和靶标拖动、反向、断场、隐答、双组慢放、截图、弦长纠错、复测及导出。',
  );
}
try {
  await check(false);
  await check(true);
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
