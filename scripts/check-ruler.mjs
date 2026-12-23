import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

import { chromium } from 'playwright';

const browser = await chromium.launch({
  channel: 'chrome',
  args: ['--disable-webgl'],
});
const url = pathToFileURL('课件/七科互动课堂.html').href;
const errors = [];
function watch(page, offline) {
  page.setDefaultTimeout(10000);
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('request', (req) => {
    if (offline && /^https?:/.test(req.url())) {
      errors.push(req.url());
    }
  });
}
async function check(offline) {
  const p = await browser.newPage({
    offline,
    viewport: { width: 1280, height: 720 },
  });
  watch(p, offline);
  const click = (name) => p.getByRole('button', { name, exact: true }).click();
  const field = (name) => p.getByLabel(name, { exact: true });
  const board = p.locator('.ruler-bench');
  const verdict = () => board.locator('.diagnosis').innerText();
  const history = () => board.locator('.history').click();
  const submit = async (a, b, c, note = '') => {
    for (const [label, text] of [
      ['起点读数', a],
      ['终点读数', b],
      ['算出的长度', c],
      ['读尺理由', note],
    ]) {
      await field(label).fill(text);
    }
    await click('核对并记录');
  };
  await p.goto((offline ? url : 'http://127.0.0.1:5666/') + '#ruler');
  await click('实物读尺');
  for (const [width, height] of [
    [1024, 768],
    [1280, 720],
    [1366, 768],
    [1440, 850],
    [1920, 1080],
  ]) {
    await p.setViewportSize({ width, height });
    const clipped = await p.evaluate(() =>
      [
        '.pc-head',
        '.ruler-bench',
        '.ruler-bench main',
        '.ruler-bench aside',
      ].filter((sel) => {
        const el = document.querySelector(sel);
        return (
          el.scrollWidth > el.clientWidth + 1 ||
          el.scrollHeight > el.clientHeight + 1
        );
      }),
    );
    assert.deepEqual(clipped, [], width + ' × ' + height);
  }
  await p.setViewportSize({ width: 1280, height: 720 });
  const rod = p.locator('.rod');
  const bounds = await rod.boundingBox();
  await p.mouse.move(bounds.x + 25, bounds.y + 10);
  await p.mouse.down();
  await p.mouse.move(bounds.x + 117, bounds.y + 10, { steps: 5 });
  await p.mouse.up();
  assert.ok((await rod.boundingBox()).x > bounds.x + 85);
  await p.locator('.ruler-bench svg.ruler').press('Home');
  await click('零刻线磨损');
  assert.ok(await field('起点读数').isDisabled());
  await click('记录刻线不可读');
  assert.match(await verdict(), /起点刻线已磨损/);
  await click('移到 1 cm');
  await submit('1.00', '7.34', '7.34', '<script>抄了终点</script>');
  assert.match(await verdict(), /多计 1.00 cm/);
  await click('下一组接手');
  assert.equal(await field('起点读数').inputValue(), '');
  await click('移到 2 cm');
  await submit('2.00', '8.34', '6.34', '应该扣掉起点');
  assert.match(await verdict(), /读数和计算一致/);
  await history();
  assert.match(await board.locator('.summary').innerText(), /漏读/);
  assert.match(await board.locator('.pair').innerText(), /第 2 组/);
  await board
    .locator('tbody tr')
    .nth(1)
    .getByRole('button', { name: '恢复摆法' })
    .click();
  await click('起点眼在左侧');
  await submit('1.12', '7.34', '6.22');
  assert.match(await verdict(), /偏小 0.12 cm/);
  await click('终点眼在左侧');
  await submit('1.12', '7.46', '6.34');
  assert.match(await verdict(), /碰巧不变/);
  await click('两端正视');
  await field('选择样条').selectOption('1');
  await submit('1.00', '5.80', '4.80');
  assert.match(await verdict(), /读数和计算一致/);
  await click('返回实验');
  await click('随堂练习');
  await click('返回实验');
  await click('实物读尺');
  await history();
  assert.equal(await board.locator('tbody tr').count(), 6);
  const file = p.waitForEvent('download');
  await click('导出记录');
  const report = await readFile(await (await file).path(), 'utf8');
  assert.match(report, /应该扣掉起点/);
  assert.match(report, /&lt;script&gt;抄了终点/);
  assert.doesNotMatch(report, /<script>/);
  await p.reload();
  await click('实物读尺');
  await history();
  assert.equal(await board.locator('tbody tr').count(), 6);
  await click('清空读尺记录');
  await click('确认清空读尺记录');
  await history();
  assert.equal(await board.locator('tbody tr').count(), 0);
  if (offline) {
    await p.locator('.pc-back').click();
    await p.locator('.library').waitFor();
    assert.equal(await p.locator('.lesson').count(), 300);
  }
  await p.close();
  console.log(
    offline ? '断网' : '联网',
    '拖尺、视差、错误读数、组间比较、复现与导出通过',
  );
}
async function pilot() {
  const p = await browser.newPage({
    offline: true,
    viewport: { width: 1280, height: 720 },
  });
  watch(p, true);
  await p.goto(pathToFileURL('课件/教师试课入口.html').href);
  const open = async (locator) => {
    const next = p.context().waitForEvent('page');
    await locator.click();
    const tab = await next;
    watch(tab, true);
    return tab;
  };
  for (const [i, label] of ['实物读尺', '量筒实操', '声波实操'].entries()) {
    const tab = await open(p.locator('article a').nth(i));
    const click = (name) =>
      tab.getByRole('button', { name, exact: true }).click();
    await click(label);
    if (i === 1) {
      await click('俯视');
      await click('按视线量取');
      await click('平视');
      await click('读数分析');
      await tab
        .locator('.cylinder-result')
        .filter({ hasText: '平视读 29 mL' })
        .waitFor();
    }
    if (i === 2) {
      assert.equal(
        await tab.getByLabel('反射墙距离', { exact: true }).inputValue(),
        '85',
      );
      await click('2 s');
      await click('捕获回声');
      await click('声波分析');
      await tab
        .locator('.acoustics-result')
        .filter({ hasText: '0.50' })
        .waitFor();
    }
    await tab.close();
  }
  const index = await open(p.locator('nav a').last());
  await index.locator('details').first().waitFor();
  assert.equal(await index.locator('details').count(), 14);
  await index.close();
  await p.locator('[name=prep]').fill('8');
  await p.locator('[name=total]').fill('4');
  await p.locator('[name=success]').fill('5');
  assert.ok(
    await p.locator('[name=success]').evaluate((el) => !el.validity.valid),
  );
  await p.locator('[name=success]').fill('3');
  await p.locator('[name=again]').selectOption({ label: '愿意' });
  const file = p.waitForEvent('download');
  await p.getByRole('button', { name: '保存本次试课记录' }).click();
  const note = await readFile(await (await file).path(), 'utf8');
  assert.match(note, /75.0%/);
  await p.close();
  console.log('离线试课入口、三课直达、教师反馈表与打印目录通过');
}
try {
  await check(false);
  await check(true);
  await pilot();
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
