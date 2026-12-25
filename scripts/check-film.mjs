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

  const bench = p.locator('.oil-bench');
  const field = (name) => bench.getByLabel(name, { exact: true });
  const tray = bench.locator('.oil-tray');
  const count = (cls) => tray.locator(cls).count();
  const submit = async (v, d, r, masked = false) => {
    await field('纯油体积').fill(v);
    await field('估算厚度').fill(d);
    await field('油膜估算理由').fill(r);
    await click(masked ? '记录估算' : '核对并记录');
  };
  const move = async (x, y = 2) => {
    const xy = await tray.first().evaluate(
      (el, [a, b]) => {
        const pt = new DOMPoint(a, b).matrixTransform(el.getScreenCTM());
        return [pt.x, pt.y];
      },
      [x, y],
    );
    await p.mouse.move(...xy);
  };
  const fits = async () => {
    const overflow = await bench
      .locator('article,aside,header,.state')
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
  await p.goto(base + '#film');
  await click('油膜实操');
  await tray.waitFor();
  await p.evaluate(() => document.fonts.ready);
  await fits();
  await move(2);
  await p.mouse.down();
  await move(14);
  await p.mouse.up();
  assert.equal(await count('.checked'), 4);
  await p.mouse.down();
  await move(2);
  await p.mouse.up();
  assert.equal(await count('.checked'), 0);
  await click('撤销');
  assert.equal(await count('.checked'), 4);
  await tray.press('Home');
  await tray.press('Space');
  assert.equal(await count('.checked'), 3);
  await tray.press('ArrowDown');
  await tray.press('Enter');
  assert.equal(await count('.checked'), 4);
  await click('清除标记');
  await click('暂不揭晓');
  const firstGroup = await field('油膜实验小组').inputValue();
  await click('只数整格');
  assert.equal(await count('.checked'), 18);
  await submit('50', '1.74', '只计完全覆盖的整格', true);
  assert.equal(await count('.missing'), 0);
  assert.ok(!(await bench.innerText()).includes('500.00'));
  await click('下一组接手 →');
  assert.notEqual(await field('油膜实验小组').inputValue(), firstGroup);
  assert.equal(await count('.checked'), 0);
  assert.equal(await field('纯油体积').inputValue(), '');
  await click('沾边全算');
  await submit('50', '0.65', '把轮廓经过的格子都算进去', true);
  await click('分组对照 · 2');
  assert.equal(await count('.missing,.extra'), 0);
  await move(30, 6);
  assert.equal(await count('.probe'), 2);
  for (const t of await tray.allTextContents()) {
    assert.ok(t.includes('B8'));
    assert.ok(!t.includes('%'));
  }
  await click('揭晓结果');
  await move(30, 6);
  for (const t of await tray.allTextContents()) {
    assert.match(t, /B8.*覆盖.*%/);
  }
  assert.equal(await tray.first().locator('.missing').count(), 11);
  assert.equal(await tray.last().locator('.extra').count(), 19);
  assert.equal(await bench.locator('.replies .retry').count(), 2);
  assert.match(await bench.innerText(), /厚度偏大[\s\S]*厚度偏小/);
  await fits();
  await click('放大格纸');
  await click('框选截图');
  await p.locator('.crop-box').waitFor();
  await p.keyboard.press('Enter');
  await p.waitForFunction(
    () => document.querySelector('.picture-canvas')?.width > 200,
  );
  await click('返回课堂');
  await click('显示作答');
  await button('恢复标格').first().click();
  assert.equal(await field('油膜实验小组').inputValue(), firstGroup);
  assert.equal(await count('.checked'), 18);
  await submit('20000', '1.74', '没有考虑稀释');
  assert.match(await bench.innerText(), /一滴溶液的体积/);
  await click('按半格规则修正');
  assert.equal(await count('.checked'), 29);
  await submit('50', '1.08', '改用半格规则');
  assert.match(await bench.innerText(), /核对通过[\s\S]*模型面积 500.00/);
  await fits();
  await click('撤销');
  assert.equal(await count('.missing'), 11);
  await click('2 cm 格纸');
  assert.equal(await count('.checked'), 0);
  await click('只数整格');
  await submit('50', '1.28', '细格纸');
  await click('按半格规则修正');
  assert.equal(await count('.checked'), 123);
  await submit('50', '1.02', '细格纸复测');
  assert.match(await bench.innerText(), /核对通过[\s\S]*492 cm²/);
  await click('提前描边');
  await click('只数整格');
  await submit('50', '2', '油膜还在扩展');
  assert.match(await bench.innerText(), /不能当作分子直径/);
  await click('等铺开后重测');
  await p.waitForFunction(() =>
    document
      .querySelector('.oil-bench .state')
      ?.textContent.includes('充分铺展'),
  );
  assert.equal(await count('.checked'), 0);
  await field('每毫升滴数').selectOption('80');
  await field('纯油体积分数').selectOption('625');
  await click('4 cm 格纸');
  await click('沾边全算');
  await submit('20', '1', '改变标定');
  assert.match(await bench.innerText(), /模型面积 200.00/);
  await p.reload();
  await click('油膜实操');
  await click('分组对照 · 8');
  assert.match(await bench.innerText(), /先固定这两项/);
  const dl = p.waitForEvent('download');
  await click('导出实验');
  const html = await readFile(await (await dl).path(), 'utf8');
  assert.equal(html.match(/<svg/g)?.length, 8);
  for (const text of [
    '只计完全覆盖的整格',
    '多计 19 格',
    '漏计 11 格',
    '细格纸复测',
    '不能当作分子直径',
    '492 cm²',
    '改变标定',
  ]) {
    assert.ok(html.includes(text), text);
  }
  await click('清空油膜记录');
  await click('确认清空');
  assert.ok(await button('分组对照 · 0').isDisabled());
  await p.close();
  console.log(
    offline ? '断网' : '联网',
    '油膜实操通过，含拖选擦除、键盘、换组、联动错格、粗细格复测、提前描边、标定、截图和报告。',
  );
}
try {
  await check(false);
  await check(true);
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
