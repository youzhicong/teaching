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
  const field = (name) =>
    p.locator('.photoelectric').getByLabel(name, { exact: true });
  const reading = p.locator('.photo-tube .reading');
  const blocked = p.locator('[data-electron="return"]');
  const arriving = p.locator('[data-electron="collect"]');
  const curve = p.locator('.photo-curve');
  const guess = field('预测最大初动能');
  const reason = field('光电实验理由');
  const voltage = field('阳极电压');
  const level = async (label, value) =>
    field(label).evaluate((el, v) => {
      el.value = v;
      el.dispatchEvent(new Event('input', { bubbles: true }));
    }, value);
  await p.goto(base + '#photoelectric');
  await click('光电实操');
  await reading.waitFor();
  assert.equal(await reading.textContent(), '0.000');
  assert.ok(await button('自动扫反压').isDisabled());
  await click('低频强光');
  assert.equal(await field('相对光强').inputValue(), '10');
  assert.equal((await arriving.count()) + (await blocked.count()), 0);
  await click('暂不揭晓');
  const hidden = async () => {
    assert.equal(
      await p
        .locator('.reading,.needle,[data-electron],.verdict,.measure')
        .count(),
      0,
    );
    assert.doesNotMatch(await curve.textContent(), /遏止点|无逸出|0\.000/);
  };
  await hidden();
  await click('有光电流');
  await guess.fill('-1');
  assert.ok(await button('记录预测').isDisabled());
  await guess.fill('1.86');
  await reason.fill('误判光强可以补足能量');
  await click('记录预测');
  await click('下一组接手 →');
  assert.equal(await reason.inputValue(), '');
  assert.equal(await guess.inputValue(), '');
  await click('高频反压');
  await hidden();
  await click('电子逸出后被遏止');
  await guess.fill('1.31');
  await click('记录预测');
  await click('分组对照 · 2');
  await hidden();
  await click('揭晓结果');
  assert.deepEqual(await reading.allTextContents(), ['0.000', '0.000']);
  assert.match(
    await p.locator('.comparison').textContent(),
    /A 组没有电子逸出，B 组有电子逸出/,
  );
  assert.ok((await blocked.count()) > 0);
  assert.equal(await arriving.count(), 0);
  assert.equal(await p.locator('.verdict.retry').count(), 1);
  assert.equal(await curve.getAttribute('role'), 'img');
  await button('恢复条件').first().click();
  await click('光子能量不足');
  await guess.fill('0');
  await click('核对并记录');
  await click('只提高频率至 800 THz');
  assert.equal(await field('频率').inputValue(), '800');
  assert.equal(await voltage.inputValue(), '1');
  assert.equal(await reading.textContent(), '5.000');
  await click('插入挡板');
  assert.equal(await reading.textContent(), '0.000');
  await click('移开挡板');
  assert.equal(await reading.textContent(), '5.000');
  assert.ok((await arriving.count()) > 0);
  await click('定格粒子');
  const position = () =>
    p
      .locator('[data-electron]')
      .first()
      .evaluate((el) => el.outerHTML);
  const still = await position();
  await p.waitForTimeout(145);
  assert.equal(await position(), still);
  await click('继续粒子运动');
  // 以 SVG 坐标拖动，兼容投影仪缩放和留白。
  const at = async (v) =>
    curve.evaluate((el, n) => {
      const point = new DOMPoint(508 + n * 113, 76).matrixTransform(
        el.getScreenCTM(),
      );
      return [point.x, point.y];
    }, v);
  await p.mouse.move(...(await at(0)));
  await p.mouse.down();
  await p.mouse.move(...(await at(-1)), { steps: 5 });
  await p.mouse.up();
  assert.ok(Math.abs(Number(await voltage.inputValue()) + 1) < 0.03);
  assert.ok((await arriving.count()) > 0 && (await blocked.count()) > 0);
  await click('自动扫反压');
  await button('自动扫反压').waitFor();
  assert.equal(await voltage.inputValue(), '-1.31');
  assert.equal(await reading.textContent(), '0.000');
  await curve.press('ArrowRight');
  assert.equal(await voltage.inputValue(), '-1.3');
  assert.equal(await reading.textContent(), '0.034');
  await click('自主测压');
  assert.equal(await curve.count(), 0);
  await click('记读数');
  await click('−0.01 V');
  await click('记读数');
  assert.match(
    await p.locator('.measure').textContent(),
    /1.30 V < 遏止电压大小 ≤ 1.31 V/,
  );
  await click('电子逸出后被遏止');
  await guess.fill('1.31');
  await reason.fill('逐步回调复测');
  await click('核对并记录');
  await click('暂不揭晓');
  await hidden();
  await click('揭晓结果');
  await click('只把电压调回 0 V');
  assert.equal(await reading.textContent(), '5.000');
  await click('记读数');
  await level('逸出功', 3.4);
  assert.ok(await button('清除取点').isDisabled());
  assert.ok(await button('记读数').isDisabled());
  await click('显示曲线');
  await click('高频正压');
  await click('框选截图');
  await p.locator('.crop-box').waitFor();
  await p.keyboard.press('Enter');
  await p.waitForFunction(
    () => document.querySelector('.picture-canvas')?.width > 100,
  );
  await click('返回课堂');
  assert.equal(await reading.textContent(), '5.000');
  await p.reload();
  await click('光电实操');
  await click('分组对照 · 4');
  assert.match(await p.locator('.pair').textContent(), /逐步回调复测/);
  const file = p.waitForEvent('download');
  await click('导出实验');
  const html = await readFile(await (await file).path(), 'utf8');
  assert.match(html, /误判光强可以补足能量/);
  assert.match(html, /逐步回调复测/);
  assert.match(html, /1.30 V &lt; 遏止电压大小 ≤ 1.31 V/);
  assert.match(html, /1.3088 eV/);
  await click('清空光电记录');
  await click('确认清空');
  assert.ok(await button('分组对照 · 0').isDisabled());
  await p.close();
  console.log(
    offline ? '断网' : '联网',
    '光电实操通过，含零电流辨因、遮挡、换组、拖动、扫描、取点、截图、恢复和报告。',
  );
}
try {
  await check(false);
  await check(true);
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
