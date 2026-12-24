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

  const bench = p.locator('.eq-bench');
  const field = (name) => bench.getByLabel(name, { exact: true });
  const curve = bench.locator('.eq-curve');
  const text = async () =>
    (await curve.getAttribute('aria-valuetext'))?.replaceAll(/\s+/g, ' ');
  const entry = async (direction, answer, reason) => {
    await click(direction);
    await field('预测新平衡浓度').fill(answer);
    await field('平衡实验理由').fill(reason);
    await click('记录预测');
  };
  const hidden = async () => {
    assert.equal(await curve.getAttribute('role'), 'img');
    assert.equal(await curve.getAttribute('aria-valuenow'), null);
    assert.equal(
      await bench.locator('.eq-rates,.replies .feedback').count(),
      0,
    );
    assert.doesNotMatch(
      await bench.locator('.evidence').textContent(),
      /1\.400|0\.909|3\.200|净反应正向|净反应逆向/,
    );
  };
  await p.goto(base + '#chemicalbalance');
  await click('平衡实操');
  await curve.waitFor();
  assert.equal(await field('平衡常数 K').inputValue(), '2');
  await click('暂不揭晓');
  await click('只加 A');
  await hidden();
  await click('正向移动');
  await field('预测新平衡浓度').fill('-1');
  assert.ok(await button('记录预测').isDisabled());
  await entry('正向移动', '1.40', '加 A 使 Q 减小');
  await click('下一组接手 →');
  assert.equal(await field('预测新平衡浓度').inputValue(), '');
  assert.equal(await field('平衡实验理由').inputValue(), '');
  await click('只加 B');
  await entry('正向移动', '1.60', 'B 比原来多，所以正向');
  await click('分组对照 · 2');
  await hidden();
  await click('揭晓结果');
  assert.match(await bench.locator('.summary').textContent(), /方向相反/);
  assert.equal(await bench.locator('.retry').count(), 1);
  assert.match(await text(), /① B 1\.000.*② B 1\.600/);
  await click('放大装置');
  assert.equal(await bench.locator('.replies').count(), 0);
  await click('t = 1');
  assert.match(await text(), /① B 1\.180.*② B 1\.510/);
  await click('新平衡');
  assert.match(await text(), /① B 1\.400.*② B 1\.400/);
  await click('定格粒子');
  const point = async (t) =>
    curve.evaluate((el, v) => {
      const d = new DOMPoint(145 + v * 45, 84).matrixTransform(
        el.getScreenCTM(),
      );
      return [d.x, d.y];
    }, t);
  await p.mouse.move(...(await point(0)));
  await p.mouse.down();
  await p.mouse.move(...(await point(2)), { steps: 7 });
  await p.mouse.up();
  assert.equal(await curve.getAttribute('aria-valuenow'), '2');
  await curve.press('ArrowRight');
  assert.equal(await curve.getAttribute('aria-valuenow'), '2.1');
  await curve.press('Home');
  assert.match(await text(), /① B 1\.000.*② B 1\.000/);
  await click('开始演示');
  await p.waitForFunction(
    () =>
      Number(
        document.querySelector('.eq-curve')?.getAttribute('aria-valuenow'),
      ) > 0.2,
  );
  await click('暂停演示');
  const paused = await text();
  await p.waitForTimeout(140);
  assert.equal(await text(), paused);
  await click('框选截图');
  await p.locator('.crop-box').waitFor();
  await p.keyboard.press('Enter');
  await p.waitForFunction(
    () => document.querySelector('.picture-canvas')?.width > 200,
  );
  await click('返回课堂');
  assert.equal(await text(), paused);
  await click('显示作答');
  await button('恢复条件').last().click();
  assert.equal(await field('加入 B 的量').inputValue(), '0.6');
  assert.equal(await field('平衡实验理由').inputValue(), '');
  await click('逆向移动');
  await field('预测新平衡浓度').fill('1.40');
  await click('核对并记录');
  assert.match(
    await bench.locator('aside .feedback').textContent(),
    /两项正确/,
  );
  await click('互换 A、B 加入量复测');
  assert.equal(await field('加入 A 的量').inputValue(), '0.6');
  await click('加入催化剂');
  await click('t = 1');
  assert.match(await text(), /B 1\.334/);
  await click('新平衡');
  assert.match(await text(), /B 1\.400/);
  await click('加水稀释');
  assert.match(await text(), /A 0\.250.*B 0\.500/);
  await click('新平衡');
  assert.match(await text(), /A 0\.250.*B 0\.500/);
  await click('只加催化剂');
  assert.match(await text(), /A 0\.500.*B 1\.000/);
  await field('平衡常数 K').selectOption('4');
  assert.match(await text(), /A 0\.300.*B 1\.200/);
  await p.reload();
  await click('平衡实操');
  await click('分组对照 · 3');
  const dl = p.waitForEvent('download');
  await click('导出实验');
  const html = await readFile(await (await dl).path(), 'utf8');
  assert.match(html, /加 A 使 Q 减小/);
  assert.match(html, /B 比原来多，所以正向/);
  assert.match(html, /1.4000/);
  assert.match(html, /操作瞬间/);
  await p.goto(base + '#equilibriumconstant');
  await click('平衡实操');
  assert.equal(await field('平衡常数 K').inputValue(), '1');
  assert.ok(await button('分组对照 · 0').isDisabled());
  await click('只加 B');
  await click('新平衡');
  assert.match(await text(), /A 1\.050.*B 1\.050/);
  await p.goto(base + '#chemicalbalance');
  await click('平衡实操');
  await click('分组对照 · 3');
  await click('清空平衡记录');
  await click('确认清空');
  assert.ok(await button('分组对照 · 0').isDisabled());
  await p.close();
  console.log(
    offline ? '断网' : '联网',
    '两课平衡实操通过，含遮挡、两组错例、同步拖动、加水与催化、截图、报告和记录隔离。',
  );
}
try {
  await check(false);
  await check(true);
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
