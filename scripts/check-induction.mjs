import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

import { chromium } from 'playwright';

const browser = await chromium.launch({
  channel: 'chrome',
  args: ['--disable-webgl'],
});
const failures = [];
const base = 'http://127.0.0.1:5666/high-school.html';
const local = pathToFileURL('课件/高中互动课堂.html').href;

async function exercise(offline) {
  const p = await browser.newPage({
    offline,
    viewport: offline
      ? { width: 1024, height: 768 }
      : { width: 1280, height: 720 },
  });
  p.setDefaultTimeout(9000);
  p.on('pageerror', (e) => failures.push(e.message));
  p.on('request', (r) => {
    if (offline && /^https?:/.test(r.url())) {
      failures.push(r.url());
    }
  });
  const desk = p.locator('.induction');
  const click = (name) =>
    desk.getByRole('button', { name, exact: true }).click();
  const field = (name) => desk.getByLabel(name, { exact: true });
  const slide = (name, value) =>
    field(name).evaluate((el, n) => {
      el.value = String(n);
      el.dispatchEvent(new Event('input', { bubbles: true }));
    }, value);
  const seek = (t) => slide('感应实验时间', t);
  const prediction = field('预测表针走向');
  const answer = field('预测平均电动势');
  const reason = field('感应实验理由');
  const read = () => desk.locator('.meters b').allTextContents();
  const open = () =>
    p.getByRole('button', { name: '感应实操', exact: true }).click();
  const enter = async (direction, value, text = '') => {
    await prediction.selectOption(direction);
    await answer.fill(String(value));
    await reason.fill(text);
  };
  const switcher = desk.locator('[data-switch=circuit]');
  const drag = async (selector, change) => {
    const el = desk.locator(selector);
    const target = await el.boundingBox();
    const scale = await el.evaluate((node) => node.getScreenCTM().a);
    const x = target.x + target.width / 2;
    const y = target.y + target.height / 2;
    await p.mouse.move(x, y);
    await p.mouse.down();
    await p.mouse.move(x + change * 2.2 * scale, y, { steps: 10 });
    await p.mouse.up();
  };
  await p.goto(offline ? local : base);
  await p.getByRole('button', { name: '物理', exact: true }).click();
  await p
    .locator('.picks article')
    .filter({ hasText: '磁铁穿过线圈' })
    .getByText('进入课堂 →')
    .click();
  assert.ok(p.url().endsWith('#faraday'));
  await open();
  await desk.waitFor();
  assert.ok(
    await desk.getByRole('button', { name: '核对并记录' }).isDisabled(),
  );
  await drag('[data-magnet=bar]', 150);
  assert.equal(await field('磁铁终点').inputValue(), '50');
  await drag('[data-handle=start]', 50);
  assert.equal(await field('磁铁起点').inputValue(), '-50');
  await desk.locator('[data-handle=end]').press('ArrowRight');
  assert.equal(await field('磁铁终点').inputValue(), '55');
  await click('复位装置');
  await click('开始演示');
  await p.waitForFunction(
    () =>
      Number(document.querySelector('[aria-label="感应实验时间"]').value) > 5,
  );
  await click('暂停演示');
  const frozen = await field('感应实验时间').inputValue();
  await p.waitForTimeout(120);
  assert.equal(await field('感应实验时间').inputValue(), frozen);
  await seek(50);
  assert.match((await read())[1], /-7.85 V/);
  assert.match((await read())[2], /-78.5 mA/);
  await seek(100);
  assert.match((await read())[1], / 0.00 V/);
  await click('暂不揭晓');
  await enter('向右偏', 5, '初值减末值 <错例>');
  await click('记录预测');
  assert.equal(await desk.locator('.verdict').count(), 0);
  await click('下一组接手 →');
  assert.equal(await prediction.inputValue(), '');
  assert.equal(await answer.inputValue(), '');
  assert.equal(await reason.inputValue(), '');
  await enter('向左偏', -5, '末值减初值');
  await click('记录预测');
  await click('分组对照 · 2');
  assert.equal(await desk.locator('.pair .verdict,.pair svg').count(), 0);
  await click('揭晓结果');
  const cards = desk.locator('.pair article');
  assert.equal(await cards.count(), 2);
  assert.equal(await cards.first().locator('.verdict.retry').count(), 1);
  assert.match(await cards.first().innerText(), /符号相反/);
  assert.equal(await cards.last().locator('.verdict.retry').count(), 0);
  await cards.last().getByText('恢复条件').click();
  assert.equal(await answer.inputValue(), '');
  await switcher.click();
  assert.equal(await switcher.getAttribute('aria-checked'), 'false');
  await seek(50);
  assert.match((await read())[1], /-7.85 V/);
  assert.match((await read())[2], / 0.0 mA/);
  await enter('不偏转', 0);
  await click('核对并记录');
  assert.match(await desk.locator('.verdict').innerText(), /磁通量仍在变化/);
  await answer.fill('-5');
  await click('核对并记录');
  assert.equal(await desk.locator('.verdict.retry').count(), 0);
  await click('闭合开关');
  await click('停在中心');
  await seek(50);
  assert.match((await read())[0], /5.00 mWb/);
  assert.match((await read())[2], / 0.0 mA/);
  await click('穿过');
  await seek(25);
  assert.match((await read())[2], /-157.1 mA/);
  await seek(50);
  assert.match((await read())[2], / 0.0 mA/);
  await seek(75);
  assert.match((await read())[2], /\+157.1 mA/);
  await click('翻转磁极');
  await seek(25);
  assert.match((await read())[2], /\+157.1 mA/);
  await enter('先右后左', 0);
  await click('核对并记录');
  assert.match(await desk.locator('.verdict').innerText(), /面积相消/);
  await field('运动用时').selectOption('200');
  await enter('先右后左', 0);
  await click('核对并记录');
  await click('分组对照 · 6');
  await seek(150);
  assert.match(
    await cards.first().locator('.induction-apparatus').textContent(),
    /0.00 mA/,
  );
  assert.match(
    await cards.last().locator('.induction-apparatus').textContent(),
    /-78.54 mA/,
  );
  assert.equal(
    await cards.first().locator('.induction-trace').textContent(),
    await cards.last().locator('.induction-trace').textContent(),
  );
  const download = p.waitForEvent('download');
  await click('导出实验');
  const html = await readFile(await (await download).path(), 'utf8');
  assert.match(html, /初值减末值 &lt;错例&gt;/);
  assert.match(html, /末值减初值/);
  assert.equal((html.match(/<article>/g) ?? []).length, 6);
  await p.reload();
  await open();
  await click('分组对照 · 6');
  await click('清空感应记录');
  await click('取消');
  await click('清空感应记录');
  await click('确认清空');
  assert.ok(await desk.locator('.compare').isDisabled());
  await p.getByRole('button', { name: '返回实验', exact: true }).click();
  await p.getByRole('button', { name: '小组探究', exact: true }).click();
  await p.locator('.investigation').waitFor();
  await p.close();
  console.log(
    offline ? '断网' : '联网',
    '感应实操通过，涵盖拖动、慢放、符号纠正、开路、静止、穿过、翻转、两组对照、导出及恢复。',
  );
}
try {
  await exercise(false);
  await exercise(true);
  assert.deepEqual(failures, []);
} finally {
  await browser.close();
}
