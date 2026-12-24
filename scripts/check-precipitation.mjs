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
  const board = p.locator('.precipitation');
  const open = () =>
    p.getByRole('button', { name: '沉淀实操', exact: true }).click();
  const btn = (name) => board.getByRole('button', { name, exact: true });
  const click = (name) => btn(name).click();
  const field = (name) => board.getByLabel(name, { exact: true });
  const answer = field('沉淀总量');
  const excess = field('剩余反应离子');
  const reason = field('沉淀实验理由');
  const timeline = field('回看加液步骤');
  const jump = (n) =>
    timeline.evaluate((el, v) => {
      el.value = String(v);
      el.dispatchEvent(new Event('input', { bubbles: true }));
    }, n);
  const fill = async (n, ion, text = '') => {
    await answer.fill(String(n));
    await excess.selectOption(ion);
    await reason.fill(text);
  };
  const solid = board.locator('[data-state=sediment] ellipse').first();
  const haze = board.locator('[data-state=suspension]');
  const graph = board.locator('.balance');
  const first = board.locator('.pair article').first();
  const second = board.locator('.pair article').last();
  await p.goto(offline ? local : base);
  await p.getByRole('button', { name: '化学', exact: true }).click();
  await p
    .locator('.picks article')
    .filter({ hasText: '白色沉淀' })
    .getByText('进入课堂 →')
    .click();
  assert.ok(p.url().endsWith('#precipitate'));
  await open();
  await board.waitFor();
  assert.equal(await timeline.inputValue(), '2');
  assert.ok(await btn('核对并记录').isDisabled());
  assert.ok(await board.evaluate((el) => el.scrollWidth <= el.clientWidth + 1));
  const before = Number(await solid.getAttribute('cy'));
  await click('暂不揭晓');
  assert.ok(await btn('微观配对').isDisabled());
  await board.locator('[data-dose=chloride]').click();
  await jump(2.5);
  assert.equal(await haze.count(), 0);
  await click('回到末步');
  assert.equal(Number(await solid.getAttribute('cy')), before);
  assert.match(await board.locator('.observation').innerText(), /没有新沉淀/);
  await fill(6, '均无剩余', '再加就会增多 <第一次>');
  await click('记录回答');
  assert.equal(await board.locator('.verdict').count(), 0);
  await click('下一组接手 →');
  assert.equal(await timeline.inputValue(), '2');
  assert.equal(await reason.inputValue(), '');
  assert.equal(await excess.inputValue(), '');
  assert.equal(await answer.inputValue(), '');
  await board.locator('[data-dose=silver]').press('Enter');
  await jump(2.6);
  assert.equal(await haze.count(), 1);
  assert.ok(await btn('加 Cl⁻').isDisabled());
  await click('回到末步');
  assert.ok(Number(await solid.getAttribute('cy')) < before);
  assert.equal(await haze.count(), 0);
  await fill(6, '均无剩余', '再补缺少的离子');
  await click('记录回答');
  await click('分组对照 · 2');
  assert.equal(await graph.count(), 0);
  await click('揭晓结果');
  assert.equal(await first.locator('.verdict.retry').count(), 1);
  assert.equal(await second.locator('.verdict.retry').count(), 0);
  assert.match(await first.locator('.amounts').innerText(), /AgCl 4 mmol/);
  assert.match(await second.locator('.amounts').innerText(), /AgCl 6 mmol/);
  await click('上一步');
  assert.match(await second.locator('.amounts').innerText(), /AgCl 4 mmol/);
  await jump(2.55);
  assert.equal(await first.locator('[data-state=suspension]').count(), 0);
  assert.equal(await second.locator('[data-state=suspension]').count(), 1);
  await click('回到末步');
  await click('逐步回放');
  await click('暂停回放');
  const at = await timeline.inputValue();
  await p.waitForTimeout(90);
  assert.equal(await timeline.inputValue(), at);
  await click('回到末步');
  await first.getByText('恢复条件').click();
  assert.equal(await answer.inputValue(), '');
  await fill(4, 'Cl⁻');
  await click('核对并记录');
  await click('补加 4 mmol Ag⁺ 验证');
  await click('回到末步');
  assert.match(await graph.locator('.amounts').innerText(), /AgCl 8 mmol/);
  await fill(4, '均无剩余');
  await click('核对并记录');
  assert.match(await board.locator('.verdict').innerText(), /新增量/);
  await click('撤销一步');
  assert.equal(await timeline.inputValue(), '3');
  await click('设为共同起点');
  await click('下一组接手 →');
  assert.equal(await timeline.inputValue(), '3');
  await field('每次加入量').selectOption('3');
  await click('加 Cl⁻');
  assert.match(await board.locator('.tip').innerText(), /最多还能加 2/);
  assert.equal(await timeline.inputValue(), '3');
  await click('空白杯');
  assert.equal(await solid.count(), 0);
  await click('加 Ag⁺');
  await click('回到末步');
  assert.equal(await solid.count(), 0);
  await field('每次加入量').selectOption('0.5');
  await click('加 Cl⁻');
  await click('回到末步');
  await fill(0.5, 'Ag⁺');
  await click('核对并记录');
  assert.equal(await board.locator('.verdict.retry').count(), 0);
  const download = p.waitForEvent('download');
  await click('导出实验');
  const html = await readFile(await (await download).path(), 'utf8');
  assert.match(html, /再加就会增多 &lt;第一次&gt;/);
  assert.match(html, /新增沉淀/);
  assert.equal((html.match(/<table>/g) ?? []).length, 5);
  await p.reload();
  await open();
  await click('分组对照 · 5');
  await click('清空沉淀记录');
  await click('取消');
  await click('清空沉淀记录');
  await click('确认清空');
  assert.ok(await board.locator('.compare').isDisabled());
  await p.getByRole('button', { name: '返回实验', exact: true }).click();
  await p.getByRole('button', { name: '小组探究', exact: true }).click();
  await p.locator('.investigation').waitFor();
  await p.close();
  console.log(
    offline ? '断网' : '联网',
    '沉淀实操通过，涵盖滴管、加错与补齐、共同起点、微观配对、逐步回放、延迟揭晓、存档和导出。',
  );
}
try {
  await run(false);
  await run(true);
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
