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

  const bench = p.locator('.pt-bench');
  const field = (name) => bench.getByLabel(name, { exact: true });
  const rig = bench.locator('.pt-rig');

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

  await p.goto(base + '#equipotential');
  await click('电势实操');
  await rig.waitFor();
  await p.evaluate(() => document.fonts.ready);
  await fits();
  const voltage = field('B 点电势');
  const work = field('电场力总功');
  const reason = field('电势预测理由');
  const group = field('电势实验小组');
  const tip = () => bench.locator('.tip').innerText();
  const text = () => rig.textContent();
  const read = async (name) => Number(await field(name).inputValue());
  const note = () => bench.locator('aside .note').innerText();
  const original = await group.inputValue();
  assert.match(await text(), /\+180.00 V/);
  assert.match(await text(), /900 V\/m/);
  assert.equal(await count('[role="slider"]'), 2);
  await drag(308.57, 193.22, 224, 89);
  assert.equal(await read('A 半径'), 30);
  assert.match(await state(), /A 90°/);
  await field('A 点位置').press('ArrowLeft');
  assert.match(await state(), /A 95°/);
  await drag(150.28, 172.38, 359, 224);
  assert.equal(await read('B 半径'), 30);
  assert.match(await state(), /B 0°/);
  await field('B 点位置').press('ArrowRight');
  assert.match(await state(), /B 355°/);
  await field('B 点位置').press('ArrowUp');
  assert.equal(await read('B 半径'), 31);
  await field('绕行半径').press('Home');
  await field('源电荷量大小').press('End');
  assert.equal(await read('绕行半径'), 5);
  assert.equal(await read('源电荷量大小'), 10);

  await click('绕近再回');
  await click('首段末');
  assert.match(await tip(), /反向做负功/);
  const before = await read('移动进度');
  assert.match(await text(), /累计电场力做功\s*-180.00 pJ/);
  assert.match(await text(), /\+360.00 V/);
  await click('圆弧末');
  assert.match(await tip(), /垂直/);
  assert.ok((await read('移动进度')) > before);
  assert.match(await text(), /累计电场力做功\s*-180.00 pJ/);
  await drag(895, 140, 725, 131);
  assert.ok(Math.abs((await read('移动进度')) - 0.5) < 0.01);
  assert.match(await tip(), /垂直/);
  await click('终点 B');
  assert.match(await text(), /累计电场力做功\s*0.00 pJ/);

  await click('沿等势线');
  await click('暂不揭晓');
  assert.equal(await count('polyline'), 0);
  assert.doesNotMatch(await text(), /180.00|900 V/);
  await voltage.fill('180');
  await work.fill('1e4');
  assert.ok(await button('请填写 −9999 到 9999 之间的数值').isDisabled());
  await work.fill('0');
  await reason.fill('半径不变，力与位移垂直');
  await click('记录预测');
  assert.match(await note(), /已保存/);
  assert.ok(await button('导出实验').isDisabled());
  await click('下一组接手 →');
  assert.notEqual(await group.inputValue(), original);
  assert.equal(await voltage.inputValue(), '');
  assert.equal(await reason.inputValue(), '');
  await click('绕近再回');
  await voltage.fill('180');
  await work.fill('360');
  await reason.fill('误把两段的绝对值相加');
  await click('记录预测');
  await click('分组对照 · 2');
  assert.equal(await rig.count(), 2);
  assert.equal(await count('polyline'), 0);
  assert.doesNotMatch(await bench.innerText(), /正确|正负|相抵|总功相同/);
  await click('揭晓结果');
  assert.match(await tip(), /总功相同/);
  assert.match(await bench.innerText(), /径向两段功相抵/);
  await click('慢放路径');
  await p.waitForFunction(
    () => Number(document.querySelector('.pt-bench .timeline input').value) < 1,
  );
  await click('暂停');
  assert.ok((await read('移动进度')) < 1);
  await click('终点 B');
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
  await button('恢复条件').last().click();
  assert.equal(await work.inputValue(), '360');
  assert.equal(await reason.inputValue(), '误把两段的绝对值相加');
  await click('核对并记录');
  for (const direction of [/反向做负功/, /垂直/, /同向做正功/]) {
    await click('逐段看方向');
    assert.match(await tip(), direction);
  }
  await click('隐藏读数再预测');
  assert.equal(await work.inputValue(), '');
  await click('揭晓结果');
  await click('终点靠近');
  await voltage.fill('360');
  await work.fill('180');
  await click('核对并记录');
  assert.match(await note(), /电势能/);
  await click('试探电荷反号');
  assert.match(await text(), /累计电场力做功\s*\+180.00 pJ/);
  assert.match(await text(), /\+360.00 V/);
  await voltage.fill('360');
  await work.fill('180');
  await click('核对并记录');
  assert.match(await note(), /两项预测正确/);
  await fits();
  await click('源电荷反号');
  assert.match(await text(), /累计电场力做功\s*-180.00 pJ/);
  assert.match(await text(), /-360.00 V/);
  await p.reload();
  await click('电势实操');
  await click('分组对照 · 5');
  assert.match(await tip(), /总功反号/);
  await button('恢复条件').first().click();
  assert.notEqual(await group.inputValue(), original);
  await click('分组对照 · 5');
  await bench.locator('.tabs button').first().click();
  await bench.locator('.tabs button').nth(1).click();
  await button('恢复条件').first().click();
  assert.equal(await group.inputValue(), original);
  await click('分组对照 · 5');
  const dl = p.waitForEvent('download');
  await click('导出实验');
  const html = await readFile(await (await dl).path(), 'utf8');
  for (const t of [
    '双组对照',
    '误把两段的绝对值相加',
    '电势能',
    '总功相同',
    '-180.00 / 0 / +180.00',
    '半径不变，力与位移垂直',
  ]) {
    assert.ok(html.includes(t), t);
  }
  await click('清空电势记录');
  await click('确认清空');
  assert.ok(await button('分组对照 · 0').isDisabled());
  await p.close();
  console.log(
    offline ? '断网' : '联网',
    '电势实操通过，含双端拖动、曲线回看、反号、分段纠错、隐藏预测、分组对照、截图、恢复与导出。',
  );
}
try {
  await check(false);
  await check(true);
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
