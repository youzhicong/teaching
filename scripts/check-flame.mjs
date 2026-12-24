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

  const bench = p.locator('.flame-bench');
  const stage = bench.locator('.flame-apparatus');
  const handle = bench.getByLabel('钴玻璃位置', { exact: true });
  const setting = () => handle.getAttribute('aria-valuenow');
  const log = () => bench.locator('.log').textContent();
  const name = () => bench.locator('.state strong').textContent();
  const reason = bench.getByLabel('焰色判断理由');
  const sample = (label) =>
    bench
      .locator('header')
      .getByRole('button', { name: label, exact: true })
      .click();
  const submit = async (label, text, hidden = false) => {
    await bench
      .locator('.options')
      .getByRole('button', { name: label, exact: true })
      .click();
    await reason.fill(text);
    await click(hidden ? '记录判断' : '核对并记录');
  };
  const view = () =>
    bench
      .locator('.flame-glass')
      .evaluateAll((nodes) => nodes.map((n) => n.getAttribute('transform')));
  const checkPair = async () => {
    const clicks = await bench.locator('.replies .feedback').count();
    assert.equal(clicks, 0);
    await click('揭晓判断');
    assert.equal(await bench.locator('.replies .feedback').count(), 2);
  };
  const point = (x) =>
    stage.evaluate((svg, n) => {
      const pt = new DOMPoint(n, 275).matrixTransform(svg.getScreenCTM());
      return [pt.x, pt.y];
    }, x);
  const drag = async (a, b) => {
    await p.mouse.move(...(await point(a)));
    await p.mouse.down();
    await p.mouse.move(...(await point(b)), { steps: 8 });
    await p.mouse.up();
  };
  await p.goto(base + '#flame');
  await click('焰色实操');
  await handle.waitFor();
  assert.equal(await name(), '钠钾混样');
  await click('定格焰光');
  await drag(160, 280);
  assert.equal(await setting(), '50');
  assert.ok(await button('请对准玻璃').isDisabled());
  await drag(280, 400);
  assert.equal(await setting(), '100');
  await handle.press('Shift+ArrowLeft');
  assert.equal(await setting(), '90');
  await handle.press('Home');
  await bench.getByLabel('铂丝入焰').press('Enter');
  assert.ok(await button('记录直视').isDisabled());
  await click('放入火焰');
  await click('记录直视');
  assert.match(await log(), /亮黄色/);
  await submit('钠盐', '只凭直视时的黄焰判断');
  assert.match(await bench.locator('.note.retry').textContent(), /证据不足/);
  await click('加钴玻璃复测');
  assert.equal(await setting(), '100');
  await click('记录滤光');
  assert.match(await log(), /可见紫色/);
  await submit('钠钾混样', '透过钴玻璃发现紫色');
  assert.match(await bench.locator('.note').textContent(), /判断正确/);
  await sample('钾盐');
  await click('模拟残钠');
  await click('检验空白');
  assert.match(await log(), /亮黄色，异常/);
  await click('蘸样入焰');
  await click('记录直视');
  await submit('钠盐', '铂丝没有洗净');
  assert.match(await bench.locator('.note.retry').textContent(), /残留/);
  await click('换丝验空白');
  assert.match(await log(), /无特征色/);
  await click('蘸样入焰');
  await click('记录直视');
  assert.match(await log(), /浅紫色/);
  await submit('钾盐', '排除铂丝干扰后复测');
  await sample('铜盐');
  await click('记录直视');
  assert.match(await log(), /蓝绿色/);

  await click('双样挑战');
  const answers = [];
  for (const number of ['01', '02']) {
    assert.equal(await name(), '盲样 ' + number);
    assert.equal(await reason.inputValue(), '');
    assert.match(await log(), /未检验/);
    await click('检验空白');
    await click('蘸样入焰');
    await click('记录直视');
    assert.match(await log(), /亮黄色/);
    await click('加钴玻璃');
    await click('记录滤光');
    const potassium = (await log()).includes('可见紫色');
    const answer = potassium ? '钠钾混样' : '钠盐';
    answers.push(answer);
    await submit(answer, potassium ? '滤光可见紫色' : '滤光未见紫色', true);
    await click('盲样 ' + number);
    await click('移开玻璃');
    await click('移出火焰');
    assert.ok(await button('已记录 · 修改后可再答').isDisabled());
    assert.doesNotMatch(
      await bench.locator('.note').textContent(),
      /判断正确|再想一想/,
    );
    if (number === '01') {
      await click('下一组接手 →');
    }
  }
  assert.equal(new Set(answers).size, 2);
  await click('分组对照 · 6');
  await checkPair();
  assert.equal(await bench.locator('.replies .retry').count(), 0);
  const replies = await bench.locator('.replies').textContent();
  await click('同时直视');
  assert.deepEqual(await view(), ['translate(40 0)', 'translate(40 0)']);
  await click('同时滤光');
  assert.deepEqual(await view(), ['translate(280 0)', 'translate(280 0)']);
  assert.equal(await bench.locator('.replies').textContent(), replies);
  await click('放大焰色');
  await click('框选截图');
  await p.locator('.crop-box').waitFor();
  await p.keyboard.press('Enter');
  await p.waitForFunction(
    () => document.querySelector('.picture-canvas')?.width > 200,
  );
  await click('返回课堂');
  await click('显示作答');
  await click('同时直视');
  await button('恢复条件').first().click();
  assert.equal(await setting(), '100');
  assert.equal(await name(), '盲样 01');
  await click('退出双样');
  await click('抽取盲样');
  assert.equal(await name(), '盲样 03');
  await click('蘸样入焰');
  await click('记录直视');
  await submit('证据不足', '没有检验空白', true);
  await click('揭晓判断');
  assert.match(await bench.locator('.note').textContent(), /还没检验空白/);
  await click('补做空白检验');
  assert.match(await log(), /无特征色/);
  await p.reload();
  await click('焰色实操');
  await click('分组对照 · 7');
  const dl = p.waitForEvent('download');
  await click('导出实验');
  const html = await readFile(await (await dl).path(), 'utf8');
  for (const text of [
    '只凭直视时的黄焰判断',
    '铂丝没有洗净',
    '排除铂丝干扰后复测',
    '盲样 01',
    '盲样 02',
    '滤光可见紫色',
    '滤光未见紫色',
    '没有检验空白',
  ]) {
    assert.ok(html.includes(text));
  }
  await click('清空焰色记录');
  await click('确认清空');
  assert.ok(await button('分组对照 · 0').isDisabled());
  await p.close();
  console.log(
    offline ? '断网' : '联网',
    '焰色实操通过，含拖动、空白干扰、证据判读、双盲样换组、同步滤光、恢复、截图与导出。',
  );
}
try {
  await check(false);
  await check(true);
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
