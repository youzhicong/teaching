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

  const bench = p.locator('.lift-bench');
  const field = (name) => bench.getByLabel(name, { exact: true });
  const rig = bench.locator('.lift-rig');

  const count = (cls) => rig.locator(cls).count();
  const state = () => bench.locator('.scene .state').innerText();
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

  await p.goto(base + '#weight/explore');
  await click('升降机实操');
  await rig.waitFor();
  await p.evaluate(() => document.fonts.ready);
  await fits();
  const force = field('预测支持力');
  const reason = field('升降机预测理由');
  const group = field('升降机实验小组');
  const original = await group.inputValue();
  const note = () => bench.locator('aside .note').innerText();
  const readings = async (i = 0) =>
    (await rig.nth(i).textContent()).replaceAll(/\s+/g, ' ');
  const tick = async () => Number(await field('行程时刻').inputValue());
  const chart = field('图线取样时刻');
  assert.match(
    await readings(),
    /支持力 390 N.*失重.*重力 490 N.*v \+2.00.*a -2.0/,
  );
  assert.match(await state(), /15.00/);
  await drag(820, 169, 630, 200);
  assert.equal(await tick(), 40);
  assert.match(await readings(), /支持力 590 N.*超重.*v \+2.00.*a \+2.0/);
  await chart.press('ArrowRight');
  assert.equal(await tick(), 41);
  await chart.press('Shift+ArrowRight');
  assert.equal(await tick(), 51);
  await chart.press('Home');
  assert.match(await readings(), /490 N.*正常/);
  await click('匀速');
  assert.ok(await button('同速对照').isDisabled());
  await click('下行');
  await click('加速');
  assert.match(await readings(), /390 N.*失重.*v -2.00.*a -2.0/);
  await click('制动');
  assert.match(await readings(), /590 N.*超重.*v -2.00.*a \+2.0/);
  await field('乘客质量').press('End');
  await field('加速度大小').press('End');
  assert.match(await readings(), /1184 N.*784 N/);
  await fits();
  await click('自由落体');
  assert.equal(await field('加速度大小').count(), 0);
  assert.match(
    await readings(),
    /支持力 0 N.*完全失重.*重力 784 N.*v -4.90.*a -9.8/,
  );
  await chart.press('End');
  assert.equal(await tick(), 40);
  await click('静止');
  assert.match(await readings(), /784 N.*正常/);
  await click('下落中');
  await click('← 小组探究');
  await click('暂不揭晓');
  await click('升降机实操');
  assert.equal(await count('polyline'), 1);
  assert.doesNotMatch(await readings(), /390 N|完全失重|超重|590 N/);
  await click('同速对照');
  assert.equal(await rig.count(), 2);
  assert.equal(await count('polyline'), 2);
  await click('揭晓结果');
  assert.match(await readings(0), /590 N.*v \+2.00/);
  assert.match(await readings(1), /390 N.*v \+2.00/);
  await field('同速取样').press('ArrowRight');
  assert.match(await readings(0), /v \+2.10.*2.05 s/);
  assert.match(await readings(1), /v \+2.10.*5.95 s/);
  await fits();
  await click('选制动时刻作答');
  assert.equal(await tick(), 119);
  await click('制动');
  await click('暂不揭晓');
  await click('超重');
  await force.fill('-1');
  assert.ok(await button('请填写 0 到 2000 之间的数值').isDisabled());
  await force.fill('590');
  await reason.fill('我以为只要上行就会超重');
  await click('记录预测');
  assert.ok(await button('导出实验').isDisabled());
  await click('下一组接手 →');
  assert.notEqual(await group.inputValue(), original);
  assert.equal(await force.inputValue(), '');
  assert.equal(await reason.inputValue(), '');
  await click('加速');
  await click('超重');
  await force.fill('590');
  await reason.fill('加速度向上，支持力大于重力');
  await click('记录预测');
  await click('分组对照 · 2');
  assert.doesNotMatch(
    await bench.innerText(),
    /预测正确|方向相反|390 N|正负号/,
  );
  await click('揭晓结果');
  assert.equal(await count('polyline'), 4);
  assert.match(await bench.innerText(), /加速度方向相反/);
  assert.match(await bench.innerText(), /正负号/);
  assert.match(await bench.innerText(), /两项预测正确/);
  await click('播放行程');
  await p.waitForFunction(
    () =>
      Number(document.querySelector('.lift-bench .timeline input').value) > 0 &&
      Number(document.querySelector('.lift-bench .timeline input').value) < 120,
  );
  await click('暂停');
  assert.ok((await tick()) < 120);
  await click('查看原帧');
  assert.match(await readings(0), /6.00 s/);
  assert.match(await readings(1), /2.00 s/);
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
  assert.equal(await group.inputValue(), original);
  assert.equal(await force.inputValue(), '590');
  assert.equal(await reason.inputValue(), '我以为只要上行就会超重');
  assert.equal(await tick(), 120);
  await click('失重');
  await force.fill('390');
  await click('核对并记录');
  assert.match(await note(), /两项预测正确/);
  await click('自由落体');
  await click('完全失重');
  await force.fill('0');
  await click('核对并记录');
  assert.match(await note(), /重力仍为 490 N/);
  await p.reload();
  await click('升降机实操');
  await click('分组对照 · 4');
  const dl = p.waitForEvent('download');
  await click('导出实验');
  const html = await readFile(await (await dl).path(), 'utf8');
  for (const t of [
    '双组对照',
    '我以为只要上行就会超重',
    '加速度向上，支持力大于重力',
    'a -2.0 m/s²',
    '支持力 390 N',
    '完全失重',
    '正负号',
  ]) {
    assert.ok(html.includes(t), t);
  }
  await click('清空升降机记录');
  await click('确认清空');
  assert.ok(await button('分组对照 · 0').isDisabled());
  await click('← 小组探究');
  await click('任务 2');
  assert.ok(await button('升降机实操').isVisible());
  await p.close();
  console.log(
    offline ? '断网' : '联网',
    '升降机实操通过，含图线拖动、同速对照、最大载荷、自由落体、遮答、分组回放、截图、恢复与导出。',
  );
}
try {
  await check(false);
  await check(true);
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
