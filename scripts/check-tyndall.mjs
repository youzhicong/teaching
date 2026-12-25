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

  const bench = p.locator('.scatter-bench');
  const field = (name) => bench.getByLabel(name, { exact: true });
  const lamp = field('拖动光源');
  const height = async () => Number(await lamp.getAttribute('aria-valuenow'));
  const rig = bench.locator('.scatter-rig');
  const count = (cls) => bench.locator(cls).count();
  const reason = field('散射判断理由');
  const progress = field('静置进度');
  const log = () => bench.locator('.log').textContent();
  const name = () => bench.locator('.state strong').textContent();
  const submit = async (label, why, hidden = false) => {
    await click(label);
    await reason.fill(why);
    await click(hidden ? '记录判断' : '核对并记录');
  };
  const at = (y) =>
    rig.evaluate((el, b) => {
      const pt = new DOMPoint(100, b).matrixTransform(el.getScreenCTM());
      return [pt.x, pt.y];
    }, y);
  await p.goto(base + '#tyndall');
  await click('散射实操');
  await lamp.waitFor();
  assert.equal(await count('.clear-path'), 1);
  await p.mouse.move(...(await at(192)));
  await p.mouse.down();
  await p.mouse.move(...(await at(80)), { steps: 8 });
  await p.mouse.up();
  assert.equal(await height(), 90);
  assert.equal(await count('.clear-path'), 0);
  await click('记录混匀现象');
  assert.match(await log(), /光束高于液面/);
  await submit('溶液', '看不见光路就是溶液');
  assert.match(await bench.locator('.note.retry').textContent(), /没照到液体/);
  await click('对准液层复测');
  assert.equal(await height(), 50);
  assert.equal(await count('.clear-path'), 1);
  assert.match(await log(), /光束高于液面/);
  await click('记录混匀现象');
  await lamp.press('ArrowUp');
  assert.equal(await height(), 55);
  await click('静置后');
  await click('记录静置现象');
  await submit('胶体', '没核对高度');
  await click('统一高度复测');
  assert.equal(await height(), 50);
  await click('记录静置现象');
  await click('回看刚混匀记录');
  assert.equal(await progress.inputValue(), '0');
  await click('回看静置后记录');
  assert.equal(await progress.inputValue(), '100');
  await submit('胶体', '两次光路都清晰');
  assert.match(await bench.locator('aside .note').textContent(), /符合证据/);
  await click('食盐水对照');
  assert.equal(await count('.clear-path'), 0);
  assert.equal(await count('.scatter-spot'), 1);
  await click('光源开关');
  assert.equal(await count('.scatter-spot'), 0);
  await click('光源开关');
  await click('切换观察位置');
  assert.equal(await lamp.count(), 0);
  await click('记录混匀现象');
  await submit('胶体', '只看见光屏上的亮点');
  await click('切回侧视复测');
  assert.equal(await height(), 50);
  await click('悬浊液对照');
  assert.equal(await count('.haze-path'), 1);
  await click('加速静置');
  await p.waitForFunction(
    () => Number(document.querySelector('[aria-label="静置进度"]').value) >= 5,
  );
  await click('暂停');
  const held = await progress.inputValue();
  await p.waitForTimeout(160);
  assert.equal(await progress.inputValue(), held);
  assert.ok(await button('等待静置').isDisabled());
  await progress.press('End');
  assert.equal(await count('.deposit'), 1);
  assert.equal(await count('.haze-path'), 0);
  await click('暂不揭晓');
  await click('胶体对照');
  await click('照高了');
  await click('记录混匀现象');
  await click('对准液层');
  await click('静置后');
  await click('记录静置现象');
  await submit('溶液', '第一组只看了刚混匀时的画面', true);
  await click('下一组接手 →');
  assert.equal(await reason.inputValue(), '');
  assert.equal((await log()).match(/未记录/g)?.length, 2);
  await click('悬浊液对照');
  await click('记录混匀现象');
  await click('静置后');
  await click('记录静置现象');
  await submit('悬浊液', '静置后有沉积', true);
  await click('分组对照 · 6');
  assert.equal(await count('.replies .note'), 0);
  assert.equal(await count('.deposit'), 1);
  await click('回看混匀');
  assert.equal(await count('.clear-path'), 0);
  assert.equal(await count('.haze-path'), 1);
  await click('统一侧视');
  assert.equal(await count('.clear-path'), 1);
  await click('回看静置');
  assert.equal(await progress.inputValue(), '100');
  assert.equal(await count('.deposit'), 1);
  await click('揭晓判断');
  assert.equal(await count('.replies .retry'), 1);
  await click('放大样品');
  await click('框选截图');
  await p.locator('.crop-box').waitFor();
  await p.keyboard.press('Enter');
  await p.waitForFunction(
    () => document.querySelector('.picture-canvas')?.width > 200,
  );
  await click('返回课堂');
  await click('显示作答');
  await button('恢复条件').first().click();
  assert.equal(await progress.inputValue(), '100');
  await click('回看刚混匀记录');
  assert.equal(await height(), 90);
  await click('抽取盲样');
  assert.equal(await name(), '盲样 01');
  await click('照高了');
  await click('记录混匀现象');
  await submit('证据不足', '未照到样品', true);
  await click('下一组接手 →');
  assert.equal(await name(), '盲样 01');
  await p.reload();
  await click('散射实操');
  await click('分组对照 · 7');
  const dl = p.waitForEvent('download');
  await click('导出实验');
  const html = await readFile(await (await dl).path(), 'utf8');
  for (const text of [
    '看不见光路就是溶液',
    '两次取样的高度不同',
    '两次光路都清晰',
    '光屏上的亮点',
    '盲样 01',
    '高度 90',
    '静置后有沉积',
    '未照到样品',
  ]) {
    assert.ok(html.includes(text), text);
  }
  await click('清空散射记录');
  await click('确认清空');
  assert.ok(await button('分组对照 · 0').isDisabled());
  await p.close();
  console.log(
    offline ? '断网' : '联网',
    '散射实操通过，含拖光源、光屏错判、沉降、回看证据、统一侧视、换组盲样、截图与报告。',
  );
}
try {
  await check(false);
  await check(true);
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
