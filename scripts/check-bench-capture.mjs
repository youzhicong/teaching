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

  const button = (name) => p.getByRole('button', { name, exact: true });
  const click = (name) => button(name).click();
  const field = (name) => p.getByLabel(name, { exact: true });
  const review = p.locator('.picture-review');
  const canvases = review.locator('.picture-canvas');

  const modal = p.locator('dialog.capture-region[open]');
  const box = modal.locator('.crop-box');
  const image = modal.locator('.crop-image');
  const open = async () => {
    await click('框选截图');
    await box.waitFor();
    assert.ok(
      await image.evaluate(
        (el) => el.naturalWidth > 100 && el.naturalHeight > 100,
      ),
    );
  };
  const enter = async (n) => {
    const pixels = await modal.locator('.instructions b').textContent();
    await p.keyboard.press('Enter');
    await modal.waitFor({ state: 'detached' });
    await canvases.nth(n - 1).waitFor();
    await p.waitForFunction((n) => {
      const imgs = [
        ...document.querySelectorAll('.picture-review .picture-canvas'),
      ];
      return (
        imgs.length === n && imgs.every((el) => el.width > 48 && el.height > 48)
      );
    }, n);
    assert.equal(
      await canvases
        .nth(n - 1)
        .evaluate((el) => el.width + ' × ' + el.height + ' px'),
      pixels,
    );
  };
  const regions = async () => {
    const body = await image.boundingBox();
    const rect = await box.boundingBox();
    return { body, rect };
  };
  const report = async () => {
    const download = p.waitForEvent('download');
    await click('导出讲评');
    const html = await readFile(await (await download).path(), 'utf8');
    assert.doesNotMatch(html, /blob:|不应带入/);
    return html;
  };
  const go = async (scene) => {
    await p.goto((offline ? local : base) + '#' + scene);
    await button('框选截图').waitFor();
  };
  await go('dissociation');
  await click('稀释实操');
  await field('每次操作量').fill('50');
  await click('加水');
  await click('取液到刻线');
  await field('稀释实验理由').fill('不应带入讲评区');
  await p.waitForTimeout(520);
  await open();
  const initial = await regions();
  assert.ok(initial.rect.height < initial.body.height * 0.85);
  await click('整张');
  const whole = await regions();
  assert.ok(Math.abs(whole.rect.height - whole.body.height) < 1);
  await click('重新框选');
  const { x, y, width, height } = whole.body;
  await p.mouse.move(x + width * 0.18, y + height * 0.22);
  await p.mouse.down();
  await p.mouse.move(x + width * 0.62, y + height * 0.75, { steps: 6 });
  await p.mouse.up();
  const drawn = (await regions()).rect;
  assert.ok(Math.abs(drawn.width / width - 0.44) < 0.02);
  const corner = modal.locator('[data-corner=se]');
  const handle = await corner.boundingBox();
  const hx = handle.x + handle.width / 2;
  const hy = handle.y + handle.height / 2;
  await p.mouse.move(hx, hy);
  await p.mouse.down();
  await p.mouse.move(hx + 37, hy + 15, { steps: 4 });
  await p.mouse.up();
  assert.ok((await regions()).rect.width > drawn.width + 30);
  await p.keyboard.press('Escape');
  await modal.waitFor({ state: 'detached' });
  assert.equal(await field('稀释实验理由').inputValue(), '不应带入讲评区');
  assert.equal(await field('回看稀释步骤').inputValue(), '2');
  assert.equal(await review.count(), 0);

  // 同一条操作分别截取改变前后两组的结果，不代填学生预测和解释。
  await open();
  await click('推荐区域');
  await enter(1);
  const shape = await canvases.first().evaluate((el) => el.width / el.height);
  assert.ok(Math.abs(shape - initial.rect.width / initial.rect.height) < 0.035);
  assert.equal(await field('图1的学生解释').inputValue(), '');
  await field('图1的学生解释').fill('取出混匀液也带走了弱酸');
  await click('返回课堂');
  await click('下一组接手 →');
  await click('加水至刻线');
  await p.waitForTimeout(520);
  await open();
  await enter(2);
  assert.notEqual(
    await field('图1的组名').inputValue(),
    await field('图2的组名').inputValue(),
  );
  const html = await report();
  assert.match(html, /取出混匀液也带走了弱酸/);
  const pics = await canvases.evaluateAll((els) =>
    els.map((el) => el.toDataURL()),
  );
  assert.ok(pics[0] !== pics[1] && pics.every((pic) => html.includes(pic)));
  await click('返回课堂');
  assert.equal(await button('框选截图').count(), 0);
  await click('截图讲评');
  await canvases.last().waitFor();
  await button('移除').first().click();
  await click('确认移除');
  await click('返回课堂');
  await button('框选截图').waitFor();

  // 暂不揭晓时画面不包含光斑。改变遮罩后同一个光路应得到不同的截图。
  await go('polarization');
  await click('偏振实操');
  await click('插在中间');
  await click('暂不揭晓');
  await open();
  await enter(1);
  await click('返回课堂');
  await click('揭晓结果');
  await open();
  await enter(2);
  const rails = await canvases.evaluateAll((els) =>
    els.map((el) => el.toDataURL()),
  );
  assert.ok(rails[0] !== rails[1]);

  // 投影缩放后的选区可能落在两个像素之间，预告尺寸应与成图一致。
  await go('interference');
  await click('光屏测量');
  await open();
  await p.keyboard.press('ArrowLeft');
  await enter(1);

  await go('sine');
  await field('老师提问').fill('圆上点的纵坐标如何变化？');
  const record = async (name, guess) => {
    await field('上台小组').fill(name);
    await field('先猜一猜').fill(guess);
    await field('实验观察与解释').fill('不应带入讲评区');
    await click('记录本次实验');
    await p.waitForFunction(
      () => !document.querySelector('button.save')?.disabled,
    );
  };
  await record('第一小队', '先增后减');
  await click('去点评');
  await click('下一组上台');
  await record('第二小队', '先减后增');
  await click('截图讲评');
  await click('记录选图');
  const opts = p.locator('dialog .option');
  await opts.nth(1).waitFor();
  await opts.last().click();
  await opts.first().click();
  await click('加入讲评');
  await canvases.nth(1).waitFor();
  assert.equal(await field('图1的组名').inputValue(), '第一小队');
  assert.equal(await field('图2的组名').inputValue(), '第二小队');
  assert.ok(await button('记录选图').isDisabled());
  assert.match(await report(), /第一小队/);
  await p.close();
  console.log(
    offline ? '断网' : '联网',
    '框选、缩放、撤销取图、遮挡答案、双组导出与历史选图通过。',
  );
}
try {
  await run(false);
  await run(true);
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
