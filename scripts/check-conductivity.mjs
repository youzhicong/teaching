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

  const bench = p.locator('.conduct-bench');
  const field = (name) => bench.getByLabel(name, { exact: true });
  const display = () => bench.locator('.digits').allTextContents();
  const depth = () => field('探头深度').inputValue();
  const count = (cls) => bench.locator(cls).count();
  const probe = field('拖动导电探头');
  const fits = async () => {
    const overflow = await bench
      .locator('article,aside,header,.state,.tools,.choices button')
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
  const drag = async (d) => {
    const handle = probe.locator('.handle');
    const box = await handle.boundingBox();
    assert.ok(box);
    const x = box.x + box.width / 2;
    const y = box.y + box.height / 2;
    const scale = await handle.evaluate((el) => el.getScreenCTM().d);
    const diff = (d - Number(await depth())) * 40 * scale;
    await p.mouse.move(x, y);
    await p.mouse.down();
    await p.mouse.move(x, y + diff, { steps: 9 });
    await p.mouse.up();
    assert.equal(await depth(), String(d));
  };
  const submit = async (a, l, r, masked = false) => {
    await click(a);
    await click(l);
    await field('导电判断理由').fill(r);
    await click(masked ? '记录判断' : '核对并记录');
  };
  await p.goto(base + '#electrolyte');
  await click('导电实操');
  await probe.waitFor();
  await p.evaluate(() => document.fonts.ready);
  assert.deepEqual(await display(), ['2.400']);
  await fits();
  await click('微观观察');
  assert.equal(await count('.drift'), 6);
  await click('切换电路开关');
  assert.deepEqual(await display(), ['0.000']);
  assert.equal(await count('.drift'), 0);
  await click('闭合开关');
  await drag(-1);
  assert.equal(await count('.residue'), 2);
  await drag(2);
  await click('1 cm');
  assert.deepEqual(await display(), ['4.800']);
  await click('2 cm');
  await click('暂不揭晓');
  assert.equal(await count('.ion'), 0);
  await click('蔗糖水');
  assert.equal(await count('.residue'), 2);
  await drag(2);
  assert.deepEqual(await display(), ['0.048']);
  assert.equal(await count('.lit'), 1);
  const group = await field('导电实验小组').inputValue();
  await submit('有可移动的盐离子', '微亮', '认为原样中有盐离子', true);
  await click('下一组接手 →');
  assert.notEqual(await field('导电实验小组').inputValue(), group);
  assert.equal(await field('导电判断理由').inputValue(), '');
  assert.deepEqual(await display(), ['0.000']);
  await submit('蔗糖不电离', '不亮', '测量新样', true);
  await click('分组对照 · 2');
  assert.deepEqual(await display(), ['0.048', '0.000']);
  assert.equal(await count('.replies .note'), 0);
  assert.equal(await button('洁净标准复测').count(), 0);
  await click('揭晓判断');
  assert.equal(await count('.replies .retry'), 1);
  await click('统一接线与位置');
  assert.deepEqual(await display(), ['0.048', '0.000']);
  await click('洁净标准复测');
  assert.deepEqual(await display(), ['0.000', '0.000']);
  await click('原始记录');
  assert.deepEqual(await display(), ['0.048', '0.000']);
  await click('微观观察');
  assert.equal(await count('.drift'), 6);
  await fits();
  await click('放大仪表');
  await click('框选截图');
  await p.locator('.crop-box').waitFor();
  await p.keyboard.press('Enter');
  await p.waitForFunction(
    () => document.querySelector('.picture-canvas')?.width > 200,
  );
  await click('返回课堂');
  await click('显示作答');
  await button('恢复条件').first().click();
  assert.equal(await field('导电实验小组').inputValue(), group);
  assert.deepEqual(await display(), ['0.048']);
  await click('洗净探头');
  await click('插入 2 cm');
  assert.deepEqual(await display(), ['0.048']);
  await submit('证据不足，需复测', '不亮', '只洗探头，残液仍在杯中');
  assert.match(await bench.innerText(), /核对通过/);
  await fits();
  await click('洗净探头');
  await click('换同种新样');
  await click('插入 2 cm');
  assert.deepEqual(await display(), ['0.000']);
  await click('干燥食盐');
  await probe.press('End');
  await click('微观观察');
  assert.equal(await count('.ion'), 18);
  assert.equal(await count('.drift'), 0);
  await submit('盐离子受晶格束缚', '不亮', '干盐中有离子');
  assert.match(await bench.innerText(), /核对通过/);
  await click('极稀盐水');
  await click('插入 2 cm');
  assert.equal(await count('.lit'), 0);
  assert.deepEqual(await display(), ['0.024']);
  await probe.press('ArrowDown');
  assert.deepEqual(await display(), ['0.030']);
  assert.equal(await count('.lit'), 1);
  await probe.press('ArrowDown');
  assert.deepEqual(await display(), ['0.036']);
  await submit('有可移动的盐离子', '不亮', '灯有启动阈值');
  await click('洁净标准复测 · 0.024 mA · 不亮');
  assert.equal(await depth(), '2');
  await click('断开开关');
  await submit('有可移动的盐离子', '不亮', '未检查开关');
  assert.match(await bench.innerText(), /原样判断需修正/);
  await p.reload();
  await click('导电实操');
  await click('分组对照 · 6');
  assert.deepEqual(await display(), ['0.036', '0.000']);
  await click('统一接线与位置');
  assert.deepEqual(await display(), ['0.024', '0.024']);
  const dl = p.waitForEvent('download');
  await click('导出实验');
  const html = await readFile(await (await dl).path(), 'utf8');
  for (const t of [
    '两组对照',
    '0.048 mA',
    '测量新样',
    '干盐中有离子',
    '残液仍在杯中',
    '0.036 mA',
    '0.024 mA',
    '未检查开关',
    '原样判断需修正',
  ]) {
    assert.ok(html.includes(t), t);
  }
  await click('清空导电记录');
  await click('确认清空');
  assert.ok(await button('分组对照 · 0').isDisabled());
  await p.close();
  console.log(
    offline ? '断网' : '联网',
    '导电实操通过，含鼠标拖探头、键盘、断路、残液、阈值、复测、分组推演、截图和报告。',
  );
}
try {
  await check(false);
  await check(true);
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
