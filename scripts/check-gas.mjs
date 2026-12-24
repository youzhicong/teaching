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

  const bench = p.locator('.gas');
  const field = (name) => bench.getByLabel(name, { exact: true });
  const chart = field('气体观测时间');
  const time = async () => Number(await chart.getAttribute('aria-valuenow'));
  const vessel = bench.locator('.gas-vessel');
  const pressure = () =>
    bench
      .locator('.gas-pressure')
      .evaluateAll((els) => els.map((el) => Number.parseFloat(el.textContent)));
  const volume = () => bench.locator('.gas-volume').textContent();
  const feedback = () => bench.locator('aside .feedback').textContent();
  const open = async (scene) => {
    await p.goto(base + '#' + scene);
    await click('气体实操');
    await chart.waitFor();
    assert.ok(await button('分组对照 · 0').isDisabled());
  };
  const drag = async (target, from, to, y) => {
    const at = (x) =>
      target.evaluate(
        (el, [a, b]) => {
          const pt = new DOMPoint(a, b).matrixTransform(el.getScreenCTM());
          return [pt.x, pt.y];
        },
        [x, y],
      );
    await p.mouse.move(...(await at(from)));
    await p.mouse.down();
    await p.mouse.move(...(await at(to)), { steps: 7 });
    await p.mouse.up();
  };
  const hideCheck = async () => {
    assert.doesNotMatch(
      await bench.textContent(),
      /超过两倍|方向正确|方向应选/,
    );
    assert.equal(
      await bench
        .locator('.gas-pressure,.gas-needle,.gas-trace,.replies .feedback')
        .count(),
      0,
    );
    assert.doesNotMatch(
      await chart.getAttribute('aria-valuetext'),
      /263\.90|200\.00/,
    );
  };
  const submit = async (direction, v, reason, masked = false) => {
    await click(direction);
    await bench.getByLabel(/^预测(压强|摩尔体积)$/).fill(v);
    await field('气体实验理由').fill(reason);
    await click(masked ? '记录预测' : '核对并记录');
  };
  await open('boyle');
  assert.deepEqual(await pressure(), [263.9]);
  await field('拖动活塞').press('ArrowRight');
  assert.equal(await field('活塞体积').inputValue(), '26');
  await drag(vessel, 42 + 4 * 26, 42 + 4 * 50, 120);
  assert.equal(await field('活塞体积').inputValue(), '50');
  assert.deepEqual(await pressure(), [100]);
  await click('快速膨胀');
  assert.deepEqual(await pressure(), [37.89]);
  await click('暂不揭晓');
  await click('快速压缩');
  await hideCheck();
  await submit('升高', '200', '减半后压强总是加倍', true);
  await click('下一组接手 →');
  assert.equal(await field('气体实验理由').inputValue(), '');
  assert.equal(await field('预测压强').inputValue(), '');
  await click('缓慢压缩');
  await submit('升高', '200', '慢压时温度不变', true);
  await click('分组对照 · 2');
  await hideCheck();
  await click('揭晓结果');
  assert.deepEqual(await pressure(), [263.9, 200]);
  assert.match(
    await bench.locator('.replies .retry').textContent(),
    /方向正确/,
  );
  assert.equal(await bench.locator('.replies .retry').count(), 1);
  await click('放大气缸');
  await click('充分稳定');
  assert.deepEqual(await pressure(), [200, 200]);
  await chart.press('Home');
  assert.equal(await time(), 0);
  await drag(chart, 72, 72 + 61 * 2, 94);
  assert.equal(await time(), 2);
  assert.deepEqual(await pressure(), [223.51, 200]);
  await chart.press('End');
  assert.equal(await time(), 11);
  await click('播放');
  await p.waitForFunction(() => {
    const n = Number(
      document.querySelector('.gas-chart').getAttribute('aria-valuenow'),
    );
    return n > 0 && n < 10;
  });
  await click('暂停');
  const held = await time();
  await p.waitForTimeout(140);
  assert.equal(await time(), held);
  await click('调节刚结束');
  await click('框选截图');
  await p.locator('.crop-box').waitFor();
  await p.keyboard.press('Enter');
  await p.waitForFunction(
    () => document.querySelector('.picture-canvas')?.width > 200,
  );
  await click('返回课堂');
  await click('显示作答');
  await button('恢复条件').first().click();
  assert.deepEqual(await pressure(), [263.9]);
  await submit('升高', '200', '立即读数');
  assert.match(await feedback(), /再试一次/);
  await click('等到稳定再测');
  assert.deepEqual(await pressure(), [200]);
  await p.reload();
  await click('气体实操');
  await click('分组对照 · 3');
  const dl = p.waitForEvent('download');
  await click('导出实验');
  const html = await readFile(await (await dl).path(), 'utf8');
  assert.match(html, /减半后压强总是加倍/);
  assert.match(html, /慢压时温度不变/);
  assert.match(html, /263\.902/);
  assert.match(html, /200\.000/);
  await click('清空气体记录');
  await click('确认清空');
  assert.ok(await button('分组对照 · 0').isDisabled());

  await open('charles');
  assert.deepEqual(await pressure(), [150]);
  assert.match(await volume(), /50\.00 mL/);
  await field('锁定活塞').click();
  assert.deepEqual(await pressure(), [100]);
  assert.match(await volume(), /75\.00 mL/);
  await click('体积曲线');
  await submit('升高', '150', '没有检查活塞锁扣');
  assert.match(await feedback(), /再试一次/);
  await click('锁定活塞复测');
  assert.deepEqual(await pressure(), [150]);

  await open('idealvolume');
  const molar = () => bench.locator('.gas-molar').textContent();
  assert.match(await molar(), /24\.942/);
  await click('标准状况');
  assert.equal(
    await field('目标温度').getAttribute('aria-valuetext'),
    '273.15 K',
  );
  assert.equal(
    await field('外界压强').getAttribute('aria-valuetext'),
    '101.325 kPa',
  );
  assert.match(await molar(), /22\.413/);
  await submit('降低', '22.4', '课本近似值');
  assert.match(await feedback(), /22\.41/);
  await field('目标温度').press('ArrowRight');
  assert.equal(await field('目标温度').getAttribute('aria-valuetext'), '275 K');
  assert.deepEqual(await pressure(), [101.325]);
  await click('室温 2 mol');
  await click('暂不揭晓');
  assert.equal(await bench.locator('.gas-molar,.gas-trace').count(), 0);
  assert.match(await volume(), /49\.884 L/);
  await click('揭晓结果');
  await submit('不变', '49.884', '把总体积当成摩尔体积');
  assert.match(await feedback(), /你填的是总体积/);
  await click('同温同压改为 1 mol');
  assert.match(await volume(), /24\.942 L/);
  assert.match(await molar(), /24\.942/);
  await p.close();
  console.log(
    offline ? '断网' : '联网',
    '三课气体实操通过，含活塞拖动、锁扣、标准状况、双组预测、同步回放、纠错复测、截图与报告。',
  );
}
try {
  await check(false);
  await check(true);
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
