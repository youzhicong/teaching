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

  const bench = p.locator('.capacitor');
  const field = (name) => bench.getByLabel(name, { exact: true });
  const chart = field('电容实验时间');
  const time = async () => Number(await chart.getAttribute('aria-valuenow'));
  const values = (sel) =>
    bench
      .locator(sel)
      .evaluateAll((els) => els.map((el) => Number.parseFloat(el.textContent)));
  const voltage = () => values('.rc-voltage');
  const current = () => values('.rc-current');
  const at = (t) =>
    chart.evaluate((el, x) => {
      const point = new DOMPoint(62 + x * 68, 94).matrixTransform(
        el.getScreenCTM(),
      );
      return [point.x, point.y];
    }, t);
  const drag = async (from, to) => {
    await p.mouse.move(...(await at(from)));
    await p.mouse.down();
    await p.mouse.move(...(await at(to)), { steps: 7 });
    await p.mouse.up();
    assert.equal(await time(), to);
  };
  const hidden = async () => {
    assert.equal(
      await bench
        .locator(
          '.rc-current,.rc-voltage,.rc-signs,.rc-flow,.rc-needle,.rc-trace,.replies .note',
        )
        .count(),
      0,
    );
    assert.doesNotMatch(
      await chart.getAttribute('aria-valuetext'),
      /3\.793|1\.395|mA/,
    );
  };
  const submit = async (v, reason) => {
    await click('流出正极板');
    await field('预测电容电压').fill(v);
    await field('充放电实验理由').fill(reason);
    await click('记录预测');
  };
  await p.goto(base + '#capacitor');
  await click('充放电实操');
  await chart.waitFor();
  assert.deepEqual(await voltage(), [3.793]);
  assert.deepEqual(await current(), [1.104]);
  await click('切到断开');
  assert.deepEqual(await current(), [0]);
  await drag(2, 4);
  assert.deepEqual(await voltage(), [3.793]);
  await click('切到放电');
  assert.deepEqual(await current(), [-1.896]);
  await chart.press('ArrowRight');
  assert.equal(await time(), 4.1);
  assert.deepEqual(await voltage(), [3.608]);
  await click('2.0 s 断开');
  await click('切到充电');
  assert.equal(await button('4.0 s 放电').count(), 1);
  await click('撤销切换');
  assert.deepEqual(await current(), [0]);
  await click('播放');
  await p.waitForFunction(
    () =>
      Number(
        document.querySelector('.rc-chart').getAttribute('aria-valuenow'),
      ) >= 2.3,
  );
  await click('暂停');
  const held = await time();
  await p.waitForTimeout(150);
  assert.equal(await time(), held);
  await click('带电起步');
  await chart.press('Home');
  assert.deepEqual(await voltage(), [3]);
  await field('电阻').selectOption('0.5');
  await field('电容').selectOption('500');
  await field('初始电压').selectOption('0');
  assert.deepEqual(await current(), [12]);
  await chart.press('End');
  assert.ok((await current())[0] > 0);
  await click('暂不揭晓');
  await click('2 s 断开');
  await hidden();
  await drag(4, 3);
  await drag(3, 4);
  await submit('0', '断开电源后电压归零');
  await click('下一组接手 →');
  assert.equal(await field('充放电实验理由').inputValue(), '');
  assert.equal(await field('预测电容电压').inputValue(), '');
  await click('2 s 放电');
  await submit('1.40', '放电支路接通，电流反向');
  await click('分组对照 · 2');
  await hidden();
  await click('揭晓结果');
  assert.deepEqual(await voltage(), [3.793, 1.395]);
  assert.deepEqual(await current(), [0, -0.698]);
  assert.equal(await bench.locator('.replies .retry').count(), 1);
  assert.match(await bench.locator('.summary').textContent(), /断开后电压保持/);
  await click('电流曲线');
  await click('放大电路');
  await drag(4, 2);
  assert.deepEqual(await voltage(), [3.793, 3.793]);
  assert.deepEqual(await current(), [0, -1.896]);
  const d = await bench.locator('.rc-trace').last().getAttribute('d');
  assert.match(d, /L198\.0 [\d.]+V/);
  await chart.press('ArrowLeft');
  assert.deepEqual(await current(), [1.16, 1.16]);
  await drag(1.9, 4);
  await click('框选截图');
  await p.locator('.crop-box').waitFor();
  await p.keyboard.press('Enter');
  await p.waitForFunction(
    () => document.querySelector('.picture-canvas')?.width > 200,
  );
  await click('返回课堂');
  assert.deepEqual(await voltage(), [3.793, 1.395]);
  await click('显示作答');
  await button('恢复电路').first().click();
  assert.equal(await time(), 4);
  await click('无电流');
  await field('预测电容电压').fill('3.79');
  await click('核对并记录');
  assert.match(await bench.locator('aside .note').textContent(), /两项正确/);
  await click('同一时刻改接放电支路');
  assert.deepEqual(await voltage(), [1.395]);
  await click('撤销切换');
  assert.equal(await time(), 4);
  assert.deepEqual(await voltage(), [3.793]);
  await p.reload();
  await click('充放电实操');
  await click('分组对照 · 3');
  const dl = p.waitForEvent('download');
  await click('导出实验');
  const html = await readFile(await (await dl).path(), 'utf8');
  assert.match(html, /断开电源后电压归零/);
  assert.match(html, /放电支路接通，电流反向/);
  assert.match(html, /2.0⁻/);
  assert.match(html, /\+1\.104/);
  assert.match(html, /-1\.896/);
  await click('清空充放电记录');
  await click('确认清空');
  assert.ok(await button('分组对照 · 0').isDisabled());
  await p.close();
  console.log(
    offline ? '断网' : '联网',
    '充放电实操通过，含拨挡、断开保压、残压、微电流、双组对照、纠错复测、截图与报告。',
  );
}
try {
  await check(false);
  await check(true);
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
