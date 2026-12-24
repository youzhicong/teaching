import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

import { chromium } from 'playwright';

const browser = await chromium.launch({
  channel: 'chrome',
  args: ['--disable-webgl'],
});
const errors = [];
const base = 'http://127.0.0.1:5666/high-school.html';
const local = pathToFileURL('课件/高中互动课堂.html').href;
async function run(offline) {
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
  const board = p.locator('.dilution');
  const open = () =>
    p.getByRole('button', { name: '稀释实操', exact: true }).click();
  const btn = (name) => board.getByRole('button', { name, exact: true });
  const click = (name) => btn(name).click();
  const field = (name) => board.getByLabel(name, { exact: true });

  const glass = board.locator('.dilution-glass');
  const volume = () => glass.getAttribute('aria-valuenow');
  const answer = field('预测电离度');
  const trend = field('氢离子浓度变化');
  const reason = field('稀释实验理由');
  const dose = field('每次操作量');
  const frame = field('回看稀释步骤');
  const group = field('稀释实验小组');
  const point = (ml) =>
    glass.evaluate((el, value) => {
      const pt = new DOMPoint(220, 298 - 1.25 * value).matrixTransform(
        el.getScreenCTM(),
      );
      return [pt.x, pt.y];
    }, ml);
  const readings = async (expected, scope = board) => {
    assert.deepEqual(
      await scope.locator('[data-reading]').allTextContents(),
      expected,
    );
  };
  const correct = ['5 倍', '100 μmol', '2 mmol/L', '9.047', '0.181'];
  const wrong = ['6 倍', '83.333 μmol', '1.667 mmol/L', '9.866', '0.164'];
  await p.goto(offline ? local : base);
  await p.getByRole('button', { name: '化学', exact: true }).click();
  await p
    .locator('.picks article')
    .filter({ hasText: '加水过量' })
    .getByText('进入课堂 →')
    .click();
  await p.waitForURL('**#dissociation');
  await open();
  await readings(['1 倍', '100 μmol', '10 mmol/L', '4.154', '0.415']);
  assert.ok(await btn('取出混合液').isDisabled());
  await dose.fill('1.5');
  assert.ok(await btn('加水').isDisabled());
  await dose.fill('10');
  await glass.scrollIntoViewIfNeeded();
  const drag = async (ml) => {
    await p.mouse.move(...(await point(10)));
    await p.mouse.down();
    await p.mouse.move(...(await point(ml)), { steps: 8 });
    assert.ok(Math.abs(Number(await volume()) - ml) <= 1);
    assert.equal(await frame.getAttribute('max'), '0');
  };
  await drag(70);
  await p.keyboard.press('Escape');
  await p.mouse.up();
  assert.equal(await volume(), '10');
  await drag(60);
  await p.mouse.up();
  assert.equal(await frame.getAttribute('max'), '1');
  const end = Number(await volume());
  await glass.press('ArrowUp');
  assert.equal(Number(await volume()), end + 1);
  await click('撤销一步');
  assert.equal(Number(await volume()), end);
  await click('重新取样');
  await field('原液浓度').press('End');
  await field('目标倍数').press('End');
  await glass.press('End');
  assert.equal(await volume(), '200');
  assert.ok(await btn('加水').isDisabled());
  assert.ok(await field('目标倍数').isDisabled());
  await click('重新取样');
  assert.equal(await field('原液浓度').inputValue(), '50');
  await p.reload();
  await open();
  await dose.fill('50');
  await click('加水');
  assert.equal(await volume(), '60');
  assert.match(await board.locator('aside .feedback').innerText(), /超过刻线/);
  await readings(['6 倍', '100 μmol', '1.667 mmol/L', '9.866', '0.164']);
  await click('暂不揭晓');
  await click('取液到刻线');
  assert.equal(await volume(), '50');
  assert.equal(await glass.getAttribute('aria-valuemax'), '166');
  await readings([]);
  await trend.selectOption('增大');
  await answer.fill('-1');
  assert.ok(await btn('记录预测').isDisabled());
  await answer.fill('9.05');
  await reason.fill('取回到刻线就好 <错例>');
  await click('记录预测');
  const firstGroup = await group.inputValue();
  await click('下一组接手 →');
  assert.notEqual(await group.inputValue(), firstGroup);
  assert.equal(await volume(), '10');
  assert.equal(await answer.inputValue(), '');
  assert.equal(await trend.inputValue(), '');
  assert.equal(await reason.inputValue(), '');
  await click('加水至刻线');
  await trend.selectOption('减小');
  await answer.fill('9.05');
  await click('记录预测');
  await click('分组对照 · 2');
  const pair = board.locator('.pair section');
  const first = pair.first();
  const second = pair.last();
  assert.equal(await pair.count(), 2);
  assert.equal(
    await board.locator('.feedback,.trace,[data-reading]').count(),
    0,
  );
  await click('揭晓结果');
  await readings(wrong, first);
  await readings(correct, second);
  assert.match(await first.locator('.feedback.retry').innerText(), /带走/);
  assert.match(await second.locator('.feedback').innerText(), /配制达标/);
  await click('逐步回放');
  assert.equal(await frame.inputValue(), '0');
  await click('暂停回放');
  await frame.press('ArrowRight');
  assert.equal(await frame.inputValue(), '1');
  assert.match(await first.locator('.operation').innerText(), /60 mL/);
  assert.match(await second.locator('.operation').innerText(), /50 mL/);
  assert.equal(await board.locator('.feedback').count(), 0);
  await click('回到末步');
  const download = p.waitForEvent('download');
  await click('导出实验');
  const html = await readFile(await (await download).path(), 'utf8');
  assert.match(html, /&lt;错例&gt;/);
  assert.match(html, /取出混合液 10 mL/);
  assert.match(html, /三项正确/);
  assert.equal((html.match(/<table>/g) ?? []).length, 2);
  await first.getByText('恢复操作').click();
  await readings(wrong);
  await click('重新取样并加水至刻线');
  await readings(correct);
  assert.equal(await frame.inputValue(), '1');
  await dose.fill('10');
  await click('取出混合液');
  await readings(['5 倍', '80 μmol', '2 mmol/L', '9.047', '0.181']);
  await click('撤销一步');
  await readings(correct);
  await trend.selectOption('减小');
  await answer.fill('9.05');
  await click('核对并记录');
  assert.match(await board.locator('aside .feedback').innerText(), /三项正确/);
  await p.reload();
  await open();
  await click('分组对照 · 3');
  await click('清空稀释记录');
  await click('取消');
  await click('清空稀释记录');
  await click('确认清空');
  assert.ok(await btn('分组对照 · 0').isDisabled());
  await p.getByRole('button', { name: '返回实验', exact: true }).click();
  await p.getByRole('button', { name: '小组探究', exact: true }).click();
  await p.locator('.investigation').waitFor();
  await p.close();
  console.log(
    offline ? '断网' : '联网',
    '稀释实操通过，涵盖拖动、取液、浓度计算、错例纠正、延迟揭晓、换组回放、恢复和报告。',
  );
}
try {
  await run(false);
  await run(true);
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
