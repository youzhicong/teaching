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

  const bench = p.locator('.tx-bench');
  const field = (name) => bench.getByLabel(name, { exact: true });
  const chart = field('波形取样时刻');
  const time = async () => Number(await chart.getAttribute('aria-valuenow'));
  const wave = () => chart.getAttribute('aria-valuetext');
  const rig = bench.locator('.tx-rig');
  const values = (selector) =>
    bench
      .locator(selector)
      .evaluateAll((nodes) =>
        nodes.map((el) => Number.parseFloat(el.textContent)),
      );
  const verify = async (meter, amps) => {
    assert.deepEqual(await values('.tx-meter'), meter);
    assert.deepEqual(await values('.tx-amps'), amps);
  };
  const drag = async (target, x1, y1, x2, y2) => {
    const at = (x, y) =>
      target.evaluate(
        (el, [a, b]) => {
          const pt = new DOMPoint(a, b).matrixTransform(el.getScreenCTM());
          return [pt.x, pt.y];
        },
        [x, y],
      );
    await p.mouse.move(...(await at(x1, y1)));
    await p.mouse.down();
    await p.mouse.move(...(await at(x2, y2)), { steps: 7 });
    await p.mouse.up();
  };
  const submit = async (u, i, why, hidden = false) => {
    await field('预测电压表示数').fill(u);
    await field('预测负载电流').fill(i);
    await field('变压器预测理由').fill(why);
    await click(hidden ? '记录预测' : '核对并记录');
  };
  const secret = async () => {
    assert.equal(
      await bench
        .locator('.tx-meter,.tx-amps,.tx-input,.tx-arrow,.replies .feedback')
        .count(),
      0,
    );
    assert.doesNotMatch(await wave(), /副边|负载/);
    assert.doesNotMatch(
      await bench.locator('.stage').textContent(),
      /50\.00 mA|0\.150 W/,
    );
  };
  await p.goto(base + '#transformer');
  await click('变压器实操');
  await chart.waitFor();
  await verify([3], [50]);
  assert.match(await wave(), /副边 4\.24 V/);
  await field('调节原边匝数').press('End');
  await verify([1.5], [25]);
  await drag(rig, 399, 144, 399, 99);
  assert.equal(await field('副边匝数').inputValue(), '100');
  await verify([3], [50]);
  await field('原边匝数').press('Home');
  await verify([12], [200]);
  await click('降压');
  await field('负载开关').click();
  await verify([3], [0]);
  await click('负载电流');
  assert.match(await wave(), /负载 0\.00 mA/);
  await submit('0', '0', '误把开关当成电源开关');
  assert.match(await bench.locator('aside .retry').textContent(), /负载支路/);
  await click('接通负载复测');
  await verify([3], [50]);
  await click('电压波形');
  await field('对调副边引线').click();
  assert.match(await wave(), /副边 -4\.24 V/);
  await verify([3], [50]);
  await submit('-3', '-50', '反接以后有效值带负号');
  assert.match(await bench.locator('aside .retry').textContent(), /负号/);
  await click('恢复正接复测');
  await drag(chart, 170.5, 93, 355.5, 93);
  assert.equal(await time(), 15);
  assert.match(await wave(), /副边 -4\.24 V/);
  await chart.press('Shift+ArrowLeft');
  assert.equal(await time(), 10);
  assert.match(await wave(), /副边 0\.00 V/);
  await verify([3], [50]);
  await chart.press('End');
  assert.equal(await time(), 40);
  await click('慢放');
  await p.waitForFunction(() => {
    const t = Number(
      document.querySelector('.tx-scope').getAttribute('aria-valuenow'),
    );
    return t > 0 && t < 40;
  });
  await click('暂停');
  const held = await time();
  await p.waitForTimeout(180);
  assert.equal(await time(), held);
  await click('5 ms');
  await field('切换电表挡位').click();
  await verify([0], [50]);
  await click('暂不揭晓');
  await secret();
  assert.equal(await bench.locator('.tx-trace').count(), 1);
  await submit('0', '0', '表显为零则没有电流', true);
  await click('下一组接手 →');
  for (const name of ['预测电压表示数', '预测负载电流', '变压器预测理由']) {
    assert.equal(await field(name).inputValue(), '');
  }
  await click('切到交流挡');
  await submit('3', '50', '交流表读有效值', true);
  await click('分组对照 · 4');
  await secret();
  assert.equal(await bench.locator('.tx-trace').count(), 0);
  await click('揭晓结果');
  await verify([0, 3], [50, 50]);
  assert.equal(await bench.locator('.replies .retry').count(), 1);
  assert.match(await bench.locator('.summary').textContent(), /波形相同/);
  await click('放大装置');
  await click('负载电流');
  await drag(chart, 170.5, 94, 355.5, 94);
  assert.equal(await time(), 15);
  assert.match(await wave(), /① 负载 -70\.71 mA，② 负载 -70\.71 mA/);
  await click('框选截图');
  await p.locator('.crop-box').waitFor();
  await p.keyboard.press('Enter');
  await p.waitForFunction(
    () => document.querySelector('.picture-canvas')?.width > 200,
  );
  await click('返回课堂');
  await click('显示作答');
  await button('恢复接线').first().click();
  assert.equal(await time(), 5);
  await verify([0], [50]);
  await submit('0', '50', '直流挡看平均值');
  await click('换交流挡复测');
  await verify([3], [50]);
  await p.reload();
  await click('变压器实操');
  await click('分组对照 · 5');
  const dl = p.waitForEvent('download');
  await click('导出实验');
  const html = await readFile(await (await dl).path(), 'utf8');
  for (const text of [
    '表显为零则没有电流',
    '交流表读有效值',
    '反接以后有效值带负号',
    '5（取样）',
    '-4.243',
    '70.711',
    '负载功率 0.150 W',
  ]) {
    assert.ok(html.includes(text), text);
  }
  await click('清空变压器记录');
  await click('确认清空');
  assert.ok(await button('分组对照 · 0').isDisabled());
  await p.close();
  console.log(
    offline ? '断网' : '联网',
    '变压器实操通过，含拖线圈、错挡、断路、反接、波形、双组复测、截图与离线报告。',
  );
}
try {
  await check(false);
  await check(true);
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
