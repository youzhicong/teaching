import assert from 'node:assert/strict';
import { Buffer } from 'node:buffer';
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
  const result = p.locator('.dilution .sample');
  const sample = async () => {
    await p.waitForTimeout(550);
    return (await result.screenshot()).toString('base64');
  };
  // 直接构造浏览器粘贴事件，测试时不读取或改动教师的系统剪贴板。
  const paste = (b64, type = 'image/png') =>
    p.evaluate(
      ({ b64, type }) => {
        const data = new DataTransfer();
        if (type === 'text/plain') {
          data.setData(type, '讲评文字');
        } else {
          const bytes = Uint8Array.from(atob(b64), (ch) => ch.charCodeAt(0));
          data.items.add(new File([bytes], 'capture.png', { type }));
        }
        const event = new ClipboardEvent('paste', {
          bubbles: true,
          cancelable: true,
          clipboardData: data,
        });
        return !document.activeElement.dispatchEvent(event);
      },
      { b64, type },
    );
  const rendered = async (n) => {
    await p.waitForFunction(
      (n) => document.querySelectorAll('.picture-canvas').length === n,
      n,
    );
    await button('导出讲评').waitFor();
    await p.waitForFunction(() =>
      [...document.querySelectorAll('.picture-review button')].some(
        (b) => b.innerText === '导出讲评' && !b.disabled,
      ),
    );
  };
  const pixels = (i) => canvases.nth(i).evaluate((el) => el.toDataURL());
  const mark = async (i) => {
    const box = await canvases.nth(i).boundingBox();
    const x = box.x + box.width / 2;
    const y = box.y + box.height / 2;
    await p.mouse.move(x - 34, y);
    await p.mouse.down();
    await p.mouse.move(x + 34, y + 12, { steps: 12 });
    await p.mouse.up();
  };
  await p.goto((offline ? local : base) + '#dissociation');
  await click('稀释实操');
  await field('每次操作量').fill('50');
  await click('加水');
  await click('取液到刻线');
  const first = await sample();
  assert.equal(await paste('', 'text/plain'), false);
  await field('稀释实验理由').fill('请保留答案草稿');
  assert.equal(await paste(first), false);
  assert.equal(await review.count(), 0);
  await field('稀释实验理由').blur();
  assert.equal(await paste(first), true);
  await rendered(1);
  const original = await pixels(0);
  await mark(0);
  const annotated = await pixels(0);
  assert.ok(original !== annotated);
  await click('撤销');
  assert.ok((await pixels(0)) === original);
  await mark(0);
  await field('讲评提问').fill('相同体积，为什么电离度不同？');
  await field('图1的学生解释').fill('取出混合液带走了弱酸 <错例>');
  assert.equal(await paste(first), false);
  await click('返回课堂');
  assert.equal(await field('稀释实验理由').inputValue(), '请保留答案草稿');
  assert.equal(await field('回看稀释步骤').inputValue(), '2');
  await click('重新取样');
  await click('加水至刻线');
  const second = await sample();
  assert.ok(await paste(second));
  await rendered(2);
  assert.ok((await pixels(0)) === annotated);
  assert.notEqual(
    await field('图1的组名').inputValue(),
    await field('图2的组名').inputValue(),
  );
  await field('图2的学生解释').fill('弱酸总量不变');
  await click('蓝笔');
  await mark(1);
  const blue = await pixels(1);
  await click('放大选中图');
  assert.equal(await canvases.first().isVisible(), false);
  await click('切换图片');
  assert.ok((await pixels(0)) === annotated);
  await click('并排看');
  await click('隐藏解释');
  assert.equal(await review.locator('textarea').count(), 0);
  await click('揭晓解释');
  assert.equal(await field('图2的学生解释').inputValue(), '弱酸总量不变');
  assert.ok(await paste(first));
  assert.match(await review.locator('footer').innerText(), /最多/);
  assert.ok((await pixels(1)) === blue);
  const download = p.waitForEvent('download');
  await click('导出讲评');
  const html = await readFile(await (await download).path(), 'utf8');
  assert.match(html, /相同体积，为什么电离度不同/);
  assert.match(html, /带走了弱酸 &lt;错例&gt;/);
  assert.ok(html.includes(annotated) && html.includes(blue));
  assert.doesNotMatch(html, /blob:/);
  await click('清除笔迹');
  assert.ok((await pixels(0)) === original);
  await button('移除').first().click();
  await click('取消');
  assert.equal(await canvases.count(), 2);
  await button('移除').first().click();
  await click('确认移除');
  await rendered(1);
  assert.ok((await pixels(0)) === blue);
  await click('移除');
  await click('确认移除');
  assert.equal(await canvases.count(), 0);
  assert.ok(await paste(first, 'image/gif'));
  assert.match(await review.locator('footer').innerText(), /PNG/);
  assert.ok(await paste('YWJj'));
  await review.getByText(/无法读取/).waitFor();
  await field('选择讲评图片').setInputFiles({
    name: 'lesson.png',
    mimeType: 'image/png',
    buffer: Buffer.from(first, 'base64'),
  });
  await rendered(1);
  await click('返回课堂');
  await click('返回实验');
  await click('小组探究');
  await p.locator('.investigation').waitFor();
  await click('截图讲评');
  await rendered(1);
  await click('返回课堂');
  await p.locator('.investigation').waitFor();
  await click('实验大厅');
  await p.goto((offline ? local : base) + '#polarization');
  await click('偏振实操');
  await click('插在中间');
  await click('截图讲评');
  await review.locator('.blank').waitFor();
  assert.equal(await canvases.count(), 0);
  await click('返回课堂');
  assert.deepEqual(
    await p.locator('.polarization .readings b').allTextContents(),
    ['8', '8', '4', '2'],
  );
  await p.close();
  console.log(
    offline ? '断网' : '联网',
    '截图讲评粘贴、输入保护、双组批注、单图切换、导出、换课释放及原实验恢复通过。',
  );
}
try {
  await run(false);
  await run(true);
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
