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

  const bench = p.locator('.beam-bench');
  const field = (name) => bench.getByLabel(name, { exact: true });
  const rig = bench.locator('.beam-rig');
  const gun = field('拖动电子枪');
  const target = field('拖动预测靶标');
  const mark = field('预测落点高度');
  const count = (cls) => rig.locator(cls).count();
  const state = () => bench.locator('.scene .state').innerText();
  const fits = async () => {
    const overflow = await bench
      .locator('article,aside,header,.state,.timeline,.choices button')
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
  const drag = async (x, y, endY) => {
    const coords = await rig.evaluate(
      (el, [a, b, c]) => {
        const m = el.getScreenCTM();
        const start = new DOMPoint(a, b).matrixTransform(m);
        const end = new DOMPoint(a, c).matrixTransform(m);
        return [start.x, start.y, end.y];
      },
      [x, y, endY],
    );
    await p.mouse.move(coords[0], coords[1]);
    await p.mouse.down();
    await p.mouse.move(coords[0], coords[2], { steps: 8 });
    await p.mouse.up();
  };
  const response = async (r) => {
    await field('电子束预测理由').fill(r);
    await click('记录预测');
  };
  await p.goto(base + '#electron');
  await click('电子束实操');
  await rig.waitFor();
  await p.evaluate(() => document.fonts.ready);
  await fits();
  assert.match(await state(), /出板 \+0.88 mm.*击中荧光屏 \+3.52 mm/);
  await click('到板端');
  assert.match(await state(), /x 40.00 mm.*y \+0.88 mm/);
  await click('入口');
  assert.equal(await count('.exit-dot'), 0);
  await click('慢放发射');
  await button('暂停').waitFor();
  await click('暂停');
  assert.ok(Number(await field('飞行时间').inputValue()) < 5);
  await click('看终点');
  await field('交换极板接线').locator('rect').first().click();
  assert.match(await state(), /上负下正[\s\S]*-3.52 mm/);
  await click('对调极板');
  await field('板间电压').press('Home');
  assert.equal(await count('.electric'), 0);
  await drag(60, 230, 205);
  assert.equal(await gun.getAttribute('aria-valuenow'), '5');
  assert.match(await state(), /击中荧光屏 \+5.00 mm/);
  await click('居中入射');
  await click('暂不揭晓');
  assert.equal(await count('.line-core,.stamp,.landed'), 0);
  assert.equal(await field('飞行时间').count(), 0);
  const group = await field('电子束实验小组').inputValue();
  await drag(648, 230, 160);
  const v = Number(await mark.inputValue());
  assert.ok(Math.abs(v - 14) < 0.5);
  await target.press('ArrowDown');
  assert.ok(Math.abs(Number(await mark.inputValue()) - v + 0.1) < 0.001);
  await mark.fill('21');
  assert.ok(await bench.locator('form button.focus').isDisabled());
  await mark.fill('0.88');
  await response('忽略出板后的运动');
  await click('下一组接手 →');
  assert.notEqual(await field('电子束实验小组').inputValue(), group);
  assert.equal(await mark.inputValue(), '');
  await click('入射减速');
  await mark.fill('14.08');
  await response('减速后位移变四倍');
  await click('分组对照 · 2');
  assert.equal(await count('.line-core,.stamp,.landed'), 0);
  assert.equal(await bench.locator('.replies .note').count(), 0);
  assert.ok(!(await bench.innerText()).includes('3.52'));
  await click('揭晓轨迹');
  assert.equal(await count('.landed'), 2);
  assert.equal(await bench.locator('.replies .retry').count(), 1);
  assert.match(await bench.innerText(), /竖直速度仍在/);
  await click('1 ns 打点');
  await click('对照错线');
  assert.equal(await count('.ghost'), 2);
  assert.equal(await count('.stamp'), 17);
  await field('飞行时间').evaluate((el) => {
    el.value = '6';
    el.dispatchEvent(new Event('input', { bubbles: true }));
  });
  assert.equal(await count('.landed'), 1);
  assert.match(await bench.locator('.frame').last().innerText(), /x 60.00 mm/);
  await click('看终点');
  await fits();
  await click('放大轨迹');
  await click('框选截图');
  await p.locator('.crop-box').waitFor();
  await p.keyboard.press('Enter');
  await p.waitForFunction(
    () => document.querySelector('.picture-canvas')?.width > 200,
  );
  await click('返回课堂');
  await click('显示作答');
  await button('恢复条件').first().click();
  assert.equal(await field('电子束实验小组').inputValue(), group);
  assert.equal(await field('入射速度').inputValue(), '20');
  await click('靠近上板');
  assert.equal(await count('.impact'), 1);
  assert.equal(await count('.landed,.exit-dot,.ghost'), 0);
  assert.match(await state(), /距入口 30.15 mm/);
  await click('撞上极板');
  await click('核对并记录');
  assert.match(await bench.innerText(), /预测相符/);
  await click('枪口回中线复测');
  assert.match(await state(), /越过屏上沿 \+28.16 mm/);
  assert.equal(await count('.miss'), 1);
  await click('越过屏上沿');
  await click('核对并记录');
  await click('降到 140 V 复测');
  assert.equal(await count('.landed'), 1);
  await click('提高电压');
  await click('对调极板');
  assert.match(await state(), /越过屏下沿/);
  await gun.press('Home');
  assert.match(await state(), /撞下极板/);
  await click('居中入射');
  await drag(60, 230, 205);
  await mark.fill('3.52');
  await click('核对并记录');
  assert.match(await bench.innerText(), /加上枪口高度/);
  await fits();
  await p.reload();
  await click('电子束实操');
  await click('分组对照 · 5');
  const dl = p.waitForEvent('download');
  await click('导出实验');
  const html = await readFile(await (await dl).path(), 'utf8');
  for (const t of [
    '双组轨迹对照',
    '忽略出板后的运动',
    '减速后位移变四倍',
    '14.08 mm',
    '撞上极板',
    '28.16 mm',
    '枪口高度',
    '落点误差 2.64 mm',
  ]) {
    assert.ok(html.includes(t), t);
  }
  await click('清空电子束记录');
  await click('确认清空');
  assert.ok(await button('分组对照 · 0').isDisabled());
  await p.close();
  console.log(
    offline ? '断网' : '联网',
    '电子束实操通过，含枪口与靶标拖动、反接、撞板、脱靶、隐答、同步慢放、打点、错线、复测、截图和导出。',
  );
}
try {
  await check(false);
  await check(true);
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
