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

  const bench = p.locator('.cap-bench');
  const field = (name) => bench.getByLabel(name, { exact: true });
  const rig = bench.locator('.cap-rig');

  const count = (cls) => rig.locator(cls).count();
  const state = () => bench.locator('.scene .state').innerText();
  const fits = async () => {
    const overflow = await bench
      .locator('article,aside,header,.state,.timeline,.controls,.aim')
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

  const outer = field('外标游标');
  const inner = field('内标游标');
  const estimate = field('预测高度差');
  const answer = field('实测高度差');
  const reason = field('毛细管预测理由');
  const value = async (el) => Number(await el.getAttribute('aria-valuenow'));
  const place = async (el, x, v) => {
    const y = (n) => 435 - 2.5 * n;
    await drag(x, y(await value(el)), x, y(v));
    const diff = v - (await value(el));
    assert.ok(Math.abs(diff) <= 1);
    for (let k = 0; k < Math.abs(diff) * 2; k++) {
      await el.press(diff > 0 ? 'ArrowUp' : 'ArrowDown');
    }
    assert.equal(await value(el), v);
  };
  await p.goto(base + '#capillary');
  await click('毛细管实操');
  await rig.waitFor();
  await p.evaluate(() => document.fonts.ready);
  await fits();
  assert.equal(await count('.tube'), 2);
  await field('B 管内半径').press('Home');
  await field('表面张力').press('End');
  await field('槽内液面').press('End');
  await click('双标同偏');
  assert.equal(await value(inner), 146.5);
  assert.equal(await value(outer), 65);
  await inner.press('Home');
  await inner.press('Shift+ArrowUp');
  assert.equal(await value(inner), 5);
  await inner.press('End');
  assert.equal(await value(inner), 150);
  await click('标准管');
  assert.match(await state(), /内径 1.0 mm/);
  await click('看接触角');
  assert.equal(await count('.lens'), 1);
  await click('遮住 B 管');
  assert.equal(await count('.tube'), 1);
  assert.equal(await count('.screen'), 1);
  assert.equal(await count('.proof,.lens'), 0);
  assert.equal(await answer.count(), 0);
  assert.ok(await button('双标同偏').isDisabled());
  const group = await field('毛细管实验小组').inputValue();
  await estimate.fill('151');
  assert.ok(await button('锁定预测并观察').isDisabled());
  await estimate.fill('14.69');
  await reason.fill('把内径当成了半径');
  await click('锁定预测并观察');
  await click('暂停');
  assert.equal(await estimate.isEditable(), false);
  assert.ok(await button('等液面稳定后再记录').isDisabled());
  await click('回到平衡');
  await place(outer, 84, 55);
  await place(inner, 818, 84.5);
  await answer.fill('29.5');
  await click('核对并记录');
  assert.match(await bench.innerText(), /检查是否把内径当成了半径/);
  assert.match(await state(), /上升 · h = \+29.39/);
  assert.equal(await count('.proof'), 1);
  await click('遮住液面重新预测');
  assert.equal(await estimate.inputValue(), '');
  await estimate.fill('29.39');
  await click('锁定预测并观察');
  await click('回到平衡');
  await click('双标同偏');
  assert.equal(await value(inner), 89.5);
  assert.equal(await value(outer), 60);
  await answer.fill('29.5');
  await click('核对并记录');
  assert.match(await bench.innerText(), /两线同向偏移/);
  await click('对齐两标再测');
  assert.equal(await answer.inputValue(), '');
  assert.equal(await value(inner), 84.5);
  assert.equal(await value(outer), 55);
  await answer.fill('29.5');
  await reason.fill('先对齐两个液面');
  await click('核对并记录');
  assert.match(await bench.innerText(), /预测与测量相符/);
  await click('下一组接手 →');
  assert.notEqual(await field('毛细管实验小组').inputValue(), group);
  assert.equal(await count('.screen'), 1);
  assert.equal(await reason.inputValue(), '');
  await click('疏水管');
  await estimate.fill('-14.69');
  await reason.fill('竖直分量改变方向');
  await click('锁定预测并观察');
  await click('回到平衡');
  assert.equal(await count('.lens'), 1);
  await place(outer, 84, 55);
  await place(inner, 818, 40.5);
  await answer.fill('14.5');
  await click('核对并记录');
  assert.match(await bench.innerText(), /检查正负号/);
  assert.match(await state(), /下降 · h = -14.69/);
  await fits();
  await click('分组对照 · 4');
  assert.equal(await rig.count(), 2);
  assert.equal(await count('.proof'), 2);
  assert.equal(await bench.locator('.replies .retry').count(), 1);
  assert.match(await bench.innerText(), /cos θ/);
  await click('慢放液面');
  await click('暂停');
  assert.equal(await count('.proof'), 0);
  await click('回到平衡');
  assert.equal(await count('.proof'), 2);
  await fits();
  await click('放大对照');
  await click('框选截图');
  await p.locator('.crop-box').waitFor();
  await p.keyboard.press('Enter');
  await p.waitForFunction(
    () => document.querySelector('.picture-canvas')?.width > 200,
  );
  await click('返回课堂');

  await click('显示作答');
  await button('恢复条件').first().click();
  assert.equal(await field('毛细管实验小组').inputValue(), group);
  assert.equal(await value(inner), 84.5);
  assert.equal(await answer.inputValue(), '29.5');
  assert.equal(await reason.inputValue(), '先对齐两个液面');
  await click('直角');
  await click('揭开 B 管');
  await click('回到平衡');
  await place(outer, 84, 55);
  await place(inner, 818, 55);
  await estimate.fill('0');
  await answer.fill('0');
  await click('核对并记录');
  assert.match(await state(), /持平/);
  await field('B 管接触角').press('End');
  assert.equal(await field('B 管接触角').inputValue(), '120');
  assert.equal(await count('.proof'), 0);
  await p.reload();
  await click('毛细管实操');
  await click('分组对照 · 5');
  const dl = p.waitForEvent('download');
  await click('导出实验');
  const html = await readFile(await (await dl).path(), 'utf8');
  for (const t of [
    '双组对照',
    '把内径当成了半径',
    '竖直分量改变方向',
    '84.5 − 外 55.0 = 29.5',
    '两线同向偏移',
    '-14.69 mm',
    '持平',
  ]) {
    assert.ok(html.includes(t), t);
  }
  await click('清空毛细管记录');
  await click('确认清空');
  assert.ok(await button('分组对照 · 0').isDisabled());
  await p.close();
  console.log(
    offline ? '断网' : '联网',
    '毛细管实操通过，含双标拖动、遮挡预测、弯月面放大、同偏纠错、复测、组间慢放、截图与导出。',
  );
}
try {
  await check(false);
  await check(true);
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
