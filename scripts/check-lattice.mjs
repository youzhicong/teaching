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

  const bench = p.locator('.lattice-bench');
  const field = (name) => bench.getByLabel(name, { exact: true });
  const cells = bench.locator('canvas.cell');
  const first = cells.first();
  const amount = field('粒子合计');
  const choose = (where, n) => field(where + '共享数').selectOption(String(n));
  const counts = async () =>
    (await bench.locator('.counts b').allTextContents())
      .filter((_, i) => i % 3 === 2)
      .map(Number);
  const fits = async () => {
    const overflow = await bench
      .locator('article,aside,header,.state,.controls,.tools')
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
  const move = async (x, y) => {
    const box = await first.boundingBox();
    assert.ok(box);
    const scale = Math.min(box.width / 920, box.height / 484);
    await p.mouse.move(
      box.x + box.width / 2 + (x - 460) * scale,
      box.y + box.height / 2 + (y - 242) * scale,
    );
  };
  const rotate = async () => {
    await move(231, 248);
    await p.mouse.down();
    await move(340, 276);
    await p.mouse.up();
  };
  const pixels = async () => {
    return cells.evaluateAll((list) =>
      list.map((el) => {
        const ctx = el.getContext('2d');
        const data = ctx.getImageData(0, 0, el.width, el.height).data;
        let sum = 0;
        for (let i = 0; i < data.length; i += 532) {
          sum += data[i] + data[i + 1] + data[i + 2];
        }
        return sum;
      }),
    );
  };
  await p.goto(base + '#crystal');
  await click('晶胞实操');
  await first.waitFor();
  await p.evaluate(() => document.fonts.ready);
  await fits();
  assert.deepEqual(await counts(), [0, 0]);
  await move(197, 324);
  await p.mouse.down();
  await p.mouse.up();
  assert.deepEqual(await counts(), [1, 0]);
  const before = await pixels();
  await rotate();
  assert.notDeepEqual(await pixels(), before);
  assert.deepEqual(await counts(), [1, 0]);
  await click('视角复位');
  // 检查同一屏幕位置能否取消刚圈选的顶点，避开不同画布渲染方式的抗锯齿差异。
  await move(197, 324);
  await p.mouse.down();
  await p.mouse.up();
  assert.deepEqual(await counts(), [0, 0]);
  await first.press('Space');
  assert.deepEqual(await counts(), [1, 0]);
  await first.press('Space');
  assert.deepEqual(await counts(), [0, 0]);
  await click('面心');
  await first.press(']');
  await first.press('Enter');
  assert.deepEqual(await counts(), [0, 1]);
  await click('全部位置');
  await click('全圈');
  assert.deepEqual(await counts(), [8, 6]);
  await click('暂不揭晓');
  assert.ok(await button('拆开共享').isDisabled());
  assert.ok(await field('拆分间距').isDisabled());
  const group = await field('晶胞实验小组').inputValue();
  await amount.fill('14');
  await field('晶胞计算理由').fill('所有球都计整颗');
  await click('记录计算');
  assert.ok(!(await bench.innerText()).includes('参考算式'));
  await click('下一组接手 →');
  assert.notEqual(await field('晶胞实验小组').inputValue(), group);
  assert.equal(await amount.inputValue(), '');
  assert.deepEqual(await counts(), [0, 0]);
  await click('全圈');
  await choose('顶点', 8);
  await choose('面心', 2);
  await amount.fill('4');
  await field('晶胞计算理由').fill('按边界数量分摊');
  await click('记录计算');
  await click('分组对照 · 2');
  assert.equal(await cells.count(), 2);
  assert.equal(await bench.locator('.replies .note').count(), 0);
  await click('揭晓均摊');
  assert.equal(await bench.locator('.replies .retry').count(), 1);
  assert.match(await bench.innerText(), /顶点的共享数不同/);
  const closed = await pixels();
  await click('拆开共享');
  const open = await pixels();
  assert.ok(open.every((n, i) => n !== closed[i]));
  await rotate();
  const rotated = await pixels();
  assert.ok(rotated.every((n, i) => n !== open[i]));
  await click('只留本胞');
  assert.notDeepEqual(await pixels(), rotated);
  await click('还原整球');
  await click('面心');
  await fits();
  await click('放大晶胞');
  await click('框选截图');
  await p.locator('.crop-box').waitFor();
  await p.keyboard.press('Enter');
  await p.waitForFunction(
    () => document.querySelector('.picture-canvas')?.width > 200,
  );
  await click('返回课堂');
  await click('显示作答');
  await button('恢复圈点').first().click();
  assert.equal(await field('晶胞实验小组').inputValue(), group);
  assert.deepEqual(await counts(), [8, 6]);
  assert.equal(await field('顶点共享数').inputValue(), '1');
  await amount.fill('14');
  await click('核对并记录');
  await click('订正共享数');
  assert.equal(await field('顶点共享数').inputValue(), '8');
  assert.equal(await field('面心共享数').inputValue(), '2');
  await click('面心');
  await first.press('Space');
  assert.deepEqual(await counts(), [8, 5]);
  await amount.fill('4');
  await click('核对并记录');
  assert.match(await bench.innerText(), /漏圈 1 颗/);
  await click('补齐漏圈');
  assert.deepEqual(await counts(), [8, 6]);
  await amount.fill('4');
  await click('核对并记录');
  assert.match(await bench.innerText(), /核对通过/);
  await click('NaCl');
  await click('全圈');
  assert.deepEqual(await counts(), [8, 12, 6, 1]);
  await choose('顶点', 8);
  await choose('棱中点', 4);
  await choose('面心', 2);
  await field('Na⁺合计').fill('4');
  await field('Cl⁻合计').fill('4');
  await click('核对并记录');
  assert.match(await bench.innerText(), /4 个 NaCl 化学式单位/);
  await click('拆开共享');
  await field('拆分间距').press('Home');
  assert.equal(await field('拆分间距').inputValue(), '0');
  await fits();
  await click('CsCl');
  await click('全圈');
  assert.deepEqual(await counts(), [8, 1]);
  await click('体心立方');
  await click('全圈');
  assert.deepEqual(await counts(), [8, 1]);
  await click('简单立方');
  await click('全圈');
  assert.deepEqual(await counts(), [8]);
  await p.reload();
  await click('晶胞实操');
  await click('分组对照 · 6');
  const dl = p.waitForEvent('download');
  await click('导出实验');
  const html = await readFile(await (await dl).path(), 'utf8');
  for (const word of [
    '两组对照',
    '所有球都计整颗',
    '按边界数量分摊',
    '漏圈坐标',
    '8 ÷ 8 = 1',
    '4 个 NaCl 化学式单位',
    '粒子 14 个',
  ]) {
    assert.ok(html.includes(word), word);
  }
  await click('清空晶胞记录');
  await click('确认清空');
  assert.ok(await button('分组对照 · 0').isDisabled());
  await p.close();
  console.log(
    offline ? '断网' : '联网',
    '晶胞实操通过，含五种结构、鼠标和键盘圈点、共享切分、错误订正、两组同步旋转、截图和导出。',
  );
}
try {
  await check(false);
  await check(true);
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
