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
  const board = p.locator('.polarization');
  const open = () =>
    p.getByRole('button', { name: '偏振实操', exact: true }).click();
  const btn = (name) => board.getByRole('button', { name, exact: true });
  const click = (name) => btn(name).click();
  const field = (name) => board.getByLabel(name, { exact: true });

  const answer = field('预测屏上强度');
  const reason = field('偏振实验理由');
  const prediction = field('预测亮度');
  const group = field('偏振实验小组');
  const spot = board.locator('[data-spot=screen]');
  const knob = board.locator('[data-knob=angle]');
  const analyser = field('检偏片角度');
  const middle = field('附加片角度');
  const fill = async (note) => {
    await prediction.selectOption('减弱');
    await answer.fill('2');
    await reason.fill(note);
  };
  const readings = async (expected, scope = board) => {
    assert.deepEqual(
      await scope.locator('.readings b').allTextContents(),
      expected.map(String),
    );
  };
  const point = (selector, x, y) =>
    board.locator(selector).evaluate(
      (el, [x, y]) => {
        const pt = new DOMPoint(x, y).matrixTransform(el.getScreenCTM());
        return [pt.x, pt.y];
      },
      [x, y],
    );
  await p.goto(offline ? local : base);
  await p.getByRole('button', { name: '物理', exact: true }).click();
  await p
    .locator('.picks article')
    .filter({ hasText: '两片正交时' })
    .getByText('进入课堂 →')
    .click();
  await p.waitForURL('**#polarization');
  await open();
  await readings([8, 8, 8, 0]);
  assert.equal(await spot.count(), 0);
  await board.locator('.polar-rail').scrollIntoViewIfNeeded();
  await p.mouse.move(...(await point('.polar-rail', 608, 82)));
  await p.mouse.down();
  await p.mouse.move(...(await point('.polar-rail', 564, 100)), { steps: 6 });
  await p.mouse.up();
  const turn = Number(await analyser.inputValue());
  assert.ok(Math.abs(turn - 135) <= 1, '拖动检偏片后角度为 ' + turn);
  await knob.press('ArrowRight');
  assert.equal(Number(await analyser.inputValue()), turn + 1);
  await click('复位光路');
  await click('插在中间');
  await readings([8, 8, 4, 2]);
  assert.equal(await spot.count(), 1);
  await click('自然光');
  await readings([8, 4, 2, 1]);
  await click('水平线偏振光');
  await click('移到最后');
  await readings([8, 8, 0, 0]);
  await click('暂不揭晓');
  const hidden = [8, '？', '？', '？'];
  await readings(hidden);
  assert.ok(await btn('记录预测').isDisabled());
  await fill('多加一片就能透光 <错例>');
  await click('记录预测');
  const firstGroup = await group.inputValue();
  await click('下一组接手 →');
  assert.notEqual(await group.inputValue(), firstGroup);
  assert.equal(await answer.inputValue(), '');
  assert.equal(await reason.inputValue(), '');
  assert.equal(await prediction.inputValue(), '');
  await click('插在中间');
  await readings(hidden);
  assert.equal(await spot.count(), 0);
  await fill('每次都转了 45°');
  await click('记录预测');
  await click('分组对照 · 2');
  const pair = board.locator('.pair section');
  const first = pair.first();
  const second = pair.last();
  assert.equal(await pair.count(), 2);
  await readings(hidden, first);
  await readings(hidden, second);
  assert.equal(
    await board.locator('.feedback,.polar-curve,[data-spot=screen]').count(),
    0,
  );
  await click('揭晓结果');
  await readings([8, 8, 0, 0], first);
  await readings([8, 8, 4, 2], second);
  assert.equal(await first.locator('.feedback.retry').count(), 1);
  assert.match(await second.locator('.feedback').innerText(), /强度正确/);
  assert.equal(await board.locator('.polar-curve').count(), 2);
  const download = p.waitForEvent('download');
  await click('导出实验');
  const html = await readFile(await (await download).path(), 'utf8');
  assert.match(html, /&lt;错例&gt;/);
  assert.ok(html.includes('I = 8 × cos²(45°) × cos²(45°) ≈ 2'));
  assert.equal((html.match(/<table>/g) ?? []).length, 2);
  await first.getByText('恢复摆法').click();
  await readings([8, 8, 0, 0]);
  assert.equal(await answer.inputValue(), '');
  await fill('复测');
  await click('核对并记录');
  assert.match(
    await board.locator('aside .feedback.retry').innerText(),
    /挡住/,
  );
  await click('中间插 45° 片复测');
  await readings([8, 8, 4, 2]);
  await click('自动扫描');
  await p.waitForFunction(
    () =>
      Number(document.querySelector('[aria-label="附加片角度"]').value) > 45,
  );
  await click('暂停扫描');
  const frozen = await middle.inputValue();
  await p.waitForTimeout(120);
  assert.equal(await middle.inputValue(), frozen);
  await board.locator('.polar-curve').scrollIntoViewIfNeeded();
  await p.mouse.click(...(await point('.polar-curve', 442.5, 72)));
  assert.equal(await middle.inputValue(), '90');
  await readings([8, 8, 0, 0]);
  await p.reload();
  await open();
  await click('分组对照 · 3');
  await click('清空偏振记录');
  await click('取消');
  await click('清空偏振记录');
  await click('确认清空');
  assert.ok(await btn('分组对照 · 0').isDisabled());
  await p.getByRole('button', { name: '返回实验', exact: true }).click();
  await p.getByRole('button', { name: '小组探究', exact: true }).click();
  await p.locator('.investigation').waitFor();
  await p.close();
  console.log(
    offline ? '断网' : '联网',
    '偏振实操通过，涵盖旋转、光源、延迟揭晓、分组对照、错位复测、曲线扫描、存档和导出。',
  );
}
try {
  await run(false);
  await run(true);
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
