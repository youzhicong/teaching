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

  const bench = p.locator('.iso-bench');
  const field = (name) => bench.getByLabel(name, { exact: true });
  const rig = bench.locator('.iso-rig');

  const count = (cls) => rig.locator(cls).count();
  const state = () => bench.locator('.scene .state').innerText();
  const fits = async () => {
    const overflow = await bench
      .locator(
        'article,aside,header,.state,.timeline,.choices button,.iso-list,.trace',
      )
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

  const atom = async (...ids) => {
    for (const id of ids) {
      await click('碳原子 ' + id);
    }
  };
  const reason = field('拼搭判断理由');
  const drag = async (el, dx, dy) => {
    const box = await el.boundingBox();
    assert.ok(box);
    const x = box.x + box.width / 2;
    const y = box.y + box.height / 2;
    await p.mouse.move(x, y);
    await p.mouse.down();
    await p.mouse.move(x + dx, y + dy, { steps: 9 });
    await p.mouse.up();
  };
  await p.goto(base + '#isomers');
  await click('碳链拼搭');
  await rig.waitFor();
  await p.evaluate(() => document.fonts.ready);
  await fits();
  assert.match(await state(), /C₄H₁₀ \+ CH₄/);
  assert.ok(await button('立体球棍').isDisabled());
  const five = button('碳原子 5');
  const start = await five.getAttribute('transform');
  await drag(five, -50, 20);
  assert.notEqual(await five.getAttribute('transform'), start);
  assert.equal(await count('.bond'), 3);
  await click('撤销');
  assert.equal(await five.getAttribute('transform'), start);
  await click('暂不揭晓');
  assert.equal(await button('立体球棍').count(), 0);
  const group = await field('拼搭实验小组').inputValue();
  await atom(5, 2);
  assert.match(await state(), /C₅H₁₂/);
  await click('标主链');
  await atom(1, 2, 3, 4);
  await click('异戊烷');
  await reason.fill('甲基连在图中二号碳');
  await click('记录判断');
  assert.equal(await bench.locator('.iso-list').count(), 0);
  await click('下一组接手 →');
  assert.notEqual(await field('拼搭实验小组').inputValue(), group);
  assert.equal(await reason.inputValue(), '');
  assert.equal(await count('.bond'), 3);
  await five.press('Enter');
  await p.keyboard.press('3');
  assert.equal(await count('.bond'), 4);
  await click('新戊烷');
  await reason.fill('左右换位，我认为多了一种');
  await click('记录判断');
  await click('分组对照 · 2');
  assert.equal(await button('叠合验证').count(), 0);
  assert.equal(await bench.locator('.replies .note').count(), 0);
  await click('揭晓结构');
  assert.equal(await bench.locator('.retry').count(), 1);
  assert.match(await bench.innerText(), /同一种分子/);
  await fits();
  await click('叠合验证');
  await p.waitForFunction(
    () =>
      Number(document.querySelector('[aria-label="叠合进度"]')?.value) > 0.15,
  );
  await field('叠合进度').press('Home');
  assert.equal(await field('叠合进度').inputValue(), '0');
  await click('完全重合');
  assert.equal(await count('.match line'), 4);
  assert.equal(await count('.match g'), 5);
  const transforms = (loc) =>
    rig
      .locator(loc)
      .evaluateAll((nodes) => nodes.map((n) => n.getAttribute('transform')));
  assert.deepEqual(await transforms('.match g'), await transforms('.atom'));
  await fits();
  await click('框选截图');
  await p.locator('.crop-box').waitFor();
  await p.keyboard.press('Enter');
  await p.waitForFunction(
    () => document.querySelector('.picture-canvas')?.width > 200,
  );
  await click('返回课堂');

  await click('并排查看');
  await button('恢复拼搭').first().click();
  assert.equal(await field('拼搭实验小组').inputValue(), group);
  assert.equal(await reason.inputValue(), '甲基连在图中二号碳');
  assert.match(await bench.innerText(), /已拼出 1 \/ 3/);
  await click('立体球棍');
  const space = bench.locator('canvas.space');
  const frame = () => space.evaluate((el) => el.toDataURL());
  const before = await frame();
  assert.ok(before.length > 10000);
  await drag(space, 86, 40);
  assert.notEqual(await frame(), before);
  const after = await frame();
  await click('隐藏氢');
  assert.notEqual(await frame(), after);
  await click('显示氢');
  await click('返回平面');
  await click('围成一圈');
  assert.equal(await reason.inputValue(), '');
  assert.match(await state(), /C₅H₁₀/);
  await click('正戊烷');
  await click('核对并记录');
  assert.match(await bench.innerText(), /出现闭环/);
  await fits();
  await click('断开 1–2 再试');
  assert.match(await state(), /C₅H₁₂/);
  await click('标主链');
  await atom(1, 2, 5);
  await click('正戊烷');
  await click('核对并记录');
  assert.match(await bench.innerText(), /跳步/);
  await click('看最长链');
  assert.match(await bench.innerText(), /最长链示例/);
  await click('全部断开');
  await atom(1, 3, 2, 3, 3, 4, 3, 5);
  await click('新戊烷');
  await click('核对并记录');
  assert.match(await bench.innerText(), /2,2-二甲基丙烷/);
  assert.match(await bench.innerText(), /已拼出 3 \/ 3/);
  await click('五碳长链');
  await click('切换键 1-2');
  assert.equal(await count('.bond'), 3);
  await click('撤销');
  assert.equal(await count('.bond'), 4);
  await p.reload();
  await click('碳链拼搭');
  await click('分组对照 · 5');
  assert.match(await bench.innerText(), /构造异构体/);
  assert.equal(await button('叠合验证').count(), 0);
  const dl = p.waitForEvent('download');
  await click('导出实验');
  const html = await readFile(await (await dl).path(), 'utf8');
  for (const t of [
    '两组对照',
    '甲基连在图中二号碳',
    '左右换位',
    '已拼出 3 / 3',
    '出现闭环',
    '跳步',
    '<svg',
    '最长链示例',
  ]) {
    assert.ok(html.includes(t), t);
  }
  await click('清空拼搭记录');
  await click('确认清空');
  assert.ok(await button('分组对照 · 0').isDisabled());
  await p.close();
  console.log(
    offline ? '断网' : '联网',
    '碳链拼搭通过，含连键、拖动、三维旋转、标主链、闭环订正、双组叠合、截图、刷新与图文导出。',
  );
}
try {
  await check(false);
  await check(true);
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
