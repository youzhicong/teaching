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

  const bench = p.locator('.dp-bench');
  const field = (name) => bench.getByLabel(name, { exact: true });
  const rig = bench.locator('.dp-rig');

  const state = async () =>
    (await bench.locator('.scene .state').innerText()).replaceAll(/\s+/g, ' ');
  const fits = async () => {
    const overflow = await bench
      .locator('article,aside,header,.state,.timeline,.controls,.aim,.choices')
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

  const input = field('合量估计');
  const reason = field('分子极性判断理由');
  const angle = field('分子键角');
  const group = field('极性实验小组');
  const frame = async (index = 0) =>
    rig.nth(index).evaluate((el) => el.toDataURL());
  const flip = async (i, d) => click('键 ' + i + ' ' + d);
  const draw = async () => {
    await flip(1, 'H → O');
    await flip(2, 'H → O');
  };
  const drag = async (index) => {
    const box = await rig.nth(index).boundingBox();
    assert.ok(box);
    const x = box.x + box.width * 0.26;
    const y = box.y + box.height * 0.42;
    await p.mouse.move(x, y);
    await p.mouse.down();
    await p.mouse.move(x + 90, y + 35, { steps: 6 });
    await p.mouse.up();
  };
  const dual = async () => {
    const before = await frame(0);
    const other = await frame(1);
    await drag(0);
    assert.notEqual(await frame(0), before);
    assert.notEqual(await frame(1), other);
  };
  await p.goto(base + '#polarity');
  await click('极性实操');
  await rig.waitFor();
  await p.evaluate(() => document.fonts.ready);
  await fits();
  assert.match(await state(), /折线形.*104.5°.*1.22/);
  assert.ok((await frame()).length > 14000);
  const start = await frame();
  await rig.press('ArrowLeft');
  assert.notEqual(await frame(), start);
  await click('正视');
  const box = await rig.boundingBox();
  const scale = Math.min(box.width / 928, box.height / 452);
  await p.mouse.click(
    box.x + box.width / 2 + (198 - 464) * scale,
    box.y + box.height / 2 + (218 - 226) * scale,
  );
  assert.equal(await button('键 1 未画').getAttribute('aria-pressed'), 'true');
  await rig.press('1');
  assert.equal(await button('键 1 O → H').getAttribute('aria-pressed'), 'true');
  await click('氨');
  assert.match(await state(), /107°.*1.12/);
  const tilted = await frame();
  await click('俯视');
  assert.notEqual(await frame(), tilted);
  assert.match(await state(), /1.12/);
  assert.match(await bench.innerText(), /竖直分量会被投影隐藏/);
  await click('压成平面');
  assert.match(await state(), /120°.*完全抵消/);
  await click('对照常见模型');
  assert.equal(await rig.count(), 2);
  assert.match(await bench.innerText(), /三角锥形/);
  await dual();
  await click('返回调节');
  assert.equal(await angle.inputValue(), '120');
  await click('二氧化碳');
  assert.match(await state(), /180°.*完全抵消/);
  await click('折至 120°');
  assert.match(await state(), /假设构型.*1.00/);
  await angle.press('End');
  await click('全部反向');
  await click('非极性');
  await input.fill('0');
  await click('核对并记录');
  assert.match(await bench.innerText(), /合量大小相同也要核对方向/);
  await click('只修正偏向再试');
  assert.equal(await button('键 1 C → O').getAttribute('aria-pressed'), 'true');
  await click('水');
  await click('暂不揭晓');
  const initial = await group.inputValue();
  assert.equal(await field('箭头合成进度').count(), 0);
  assert.equal(await button('对照常见模型').count(), 0);
  await click('拉成直线');
  await draw();
  await click('非极性');
  await input.fill('2.5');
  assert.ok(await bench.locator('form button.focus').isDisabled());
  await input.fill('0');
  await reason.fill('两根箭头方向相反');
  await click('记录判断');
  assert.equal(await bench.locator('.retry').count(), 0);
  await click('下一组接手 →');
  assert.notEqual(await group.inputValue(), initial);
  assert.equal(await angle.inputValue(), '104.5');
  assert.equal(await input.inputValue(), '');
  assert.equal(await reason.inputValue(), '');
  assert.equal(await button('键 1 未画').getAttribute('aria-pressed'), 'true');
  await draw();
  await click('极性');
  await input.fill('1.22');
  await reason.fill('沿角平分线分量相加');
  await click('记录判断');
  await click('分组对照 · 3');
  assert.equal(await rig.count(), 2);
  assert.equal(await bench.locator('.replies .note').count(), 0);
  assert.ok(!(await bench.innerText()).includes('完全抵消'));
  await click('揭晓合量');
  assert.equal(await bench.locator('.replies .retry').count(), 1);
  assert.match(await bench.innerText(), /符合你画的图/);
  assert.match(await bench.innerText(), /横向分量抵消/);
  await click('逐根合成');
  await click('暂停');
  const progress = field('箭头合成进度');
  assert.ok(Number(await progress.inputValue()) < 1);
  await progress.press('Home');
  const paused = await frame(1);
  await click('看合量');
  assert.notEqual(await frame(1), paused);
  await dual();
  await fits();
  await click('放大模型');
  await click('框选截图');
  await p.locator('.crop-box').waitFor();
  await p.keyboard.press('Enter');
  await p.waitForFunction(
    () => document.querySelector('.picture-canvas')?.width > 200,
  );
  await click('返回课堂');

  await click('显示作答');
  await button('恢复条件').first().click();
  assert.equal(await group.inputValue(), initial);
  assert.equal(await angle.inputValue(), '180');
  assert.equal(await reason.inputValue(), '两根箭头方向相反');
  await click('核对并记录');
  await click('只修正键角再试');
  assert.equal(await angle.inputValue(), '104.5');
  assert.equal(await button('键 1 H → O').getAttribute('aria-pressed'), 'true');
  await click('氨');
  await click('压成平面');
  await click('清空箭头');
  await click('非极性');
  await input.fill('0');
  await click('核对并记录');
  assert.match(await bench.innerText(), /复核第 1、2、3 根箭头/);
  await fits();
  await p.reload();
  await click('极性实操');
  await click('分组对照 · 5');
  const dl = p.waitForEvent('download');
  await click('导出实验');
  const html = await readFile(await (await dl).path(), 'utf8');
  for (const t of [
    '双组对照',
    '两根箭头方向相反',
    '沿角平分线分量相加',
    '未画全',
    'H → O',
    '合量 1.22',
    '学生模型',
    '常见构型',
  ]) {
    assert.ok(html.includes(t), t);
  }
  await click('清空极性记录');
  await click('确认清空');
  assert.ok(await button('分组对照 · 0').isDisabled());
  await p.close();
  console.log(
    offline ? '断网' : '联网',
    '极性实操通过，含三维拖动、点键翻转、错构型、投影、遮答、两组同步合成、复测、截图和导出。',
  );
}
try {
  await check(false);
  await check(true);
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
