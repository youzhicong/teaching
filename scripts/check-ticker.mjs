import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

import { chromium } from 'playwright';

import { lessonList } from './lesson-list.mjs';

const lessons = await lessonList();
async function check(offline, webgl) {
  const browser = await chromium.launch({
    channel: 'chrome',
    args: webgl
      ? ['--enable-unsafe-swiftshader', '--use-angle=swiftshader']
      : ['--disable-webgl'],
  });
  try {
    const p = await browser.newPage({
      offline,
      viewport: { width: offline ? 1024 : 1366, height: 768 },
    });
    p.setDefaultTimeout(16000);
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message.slice(0, 180)));
    p.on('request', (r) => {
      if (offline && r.url().startsWith('http')) {
        errors.push('离线课件访问网络');
      }
    });
    const button = (name) => p.getByRole('button', { name, exact: true });
    const click = (name) => button(name).click();
    const field = (name) => p.getByLabel(name, { exact: true });
    const question = p.locator('#pc-question');
    const guess = p.locator('#pc-prediction');
    const thought = p.locator('#pc-reason');
    const result = () => p.locator('.tape-result').innerText();
    const reading = field('AB/拍');
    const save = button('记录本次实验');
    const canvas = p.locator('.tape-bench');
    const task = field('纸带任务');
    async function enter(scene) {
      const idx = lessons.findIndex((r) => r.scene === scene);
      if (offline) {
        await p
          .locator('.library .lesson')
          .nth(idx)
          .evaluate((el) => el.click());
      } else {
        await p.goto('http://127.0.0.1:5666/#' + scene);
      }
      await p
        .locator('.pc-head h1')
        .filter({ hasText: lessons[idx].title })
        .waitFor();
      const original = await question.inputValue();
      await click('纸带实操');
      await canvas.waitFor();
      assert.equal(
        await task.inputValue(),
        { speed: '0', velocity: '1', acceleration: '2', newton: '3' }[scene],
      );
      const clipped = await p.locator('.tape-controls').evaluate((el) => {
        const box = el.parentElement.getBoundingClientRect();
        return [...el.querySelectorAll('button,input,select')]
          .filter((node) => {
            const r = node.getBoundingClientRect();
            return (
              r.left < box.left ||
              r.right > box.right ||
              r.bottom > box.bottom ||
              r.bottom > innerHeight
            );
          })
          .map((node) => node.textContent);
      });
      assert.deepEqual(clipped, [], '纸带操作区裁切');
      return original;
    }
    async function leave(original) {
      await click('返回原实验');
      assert.equal(await question.inputValue(), original);
      if (offline) {
        await p.locator('.pc-back').click();
      }
    }
    async function downloads(words) {
      for (const label of ['本课报告 ↓', '导出表格 ↓']) {
        const download = p.waitForEvent('download');
        await click(label);
        const file = await download;
        const doc = await readFile(await file.path(), 'utf8');
        for (const word of words) {
          assert.ok(doc.includes(word), word);
        }
        if (label === '本课报告 ↓') {
          const report = await browser.newPage({ offline: true });
          report.on('request', (r) => {
            if (r.url().startsWith('http')) {
              errors.push('离线报告访问网络');
            }
          });
          await report.setContent(doc);
          assert.ok(
            await report
              .locator('article img')
              .evaluateAll(
                (list) =>
                  list.length === 2 &&
                  list.every((img) => img.naturalWidth > 0),
              ),
          );
          assert.equal(await report.locator('article dl').count(), 2);
          assert.ok((await report.locator('article tbody tr').count()) >= 2);
          await report.close();
        }
      }
    }
    if (offline) {
      await p.goto(pathToFileURL('课件/七科互动课堂.html').href);
    }
    async function drag(x, y, u, v) {
      const box = await canvas.boundingBox();
      const scale = Math.min((box.width - 8) / 1060, (box.height - 66) / 490);
      const px = (n) => box.x + box.width / 2 + (n - 530) * scale;
      const py = (n) => box.y + 58 + (box.height - 58) / 2 + (n - 245) * scale;
      await p.mouse.move(px(x), py(y));
      await p.mouse.down();
      await p.mouse.move(px(u), py(v), { steps: 6 });
      await p.mouse.up();
    }

    function move(name, value) {
      return field(name).evaluate((el, v) => {
        el.value = String(v);
        el.dispatchEvent(new Event('input', { bubbles: true }));
      }, value);
    }

    async function submit(first, second, answer, feedback) {
      const inputs = p.locator('.tape-result input');
      await inputs.nth(0).fill(String(first));
      await inputs.nth(1).fill(String(second));
      if ((await task.inputValue()) === '0') {
        await field('偏差判断').selectOption(String(answer));
      } else {
        await inputs.nth(2).fill(String(answer));
      }
      assert.ok(await save.isDisabled());
      await click('核对');
      assert.match(await result(), feedback);
      assert.ok(await save.isEnabled());
    }
    const seek = field('回放时刻');
    const finish = () => click('打完纸带');
    async function inspect() {
      await click('3D 近看');
      if (webgl) {
        await button('全景操作').waitFor();
        await p.locator('.apparatus .model canvas').waitFor();
        await click('下一拍');
        await click('全景操作');
      } else {
        await canvas.waitFor();
        await click('下一拍');
      }
    }
    let old = await enter('acceleration');
    assert.ok(await save.isDisabled());
    await click('发车');
    await p.waitForFunction(
      () => Number(document.querySelector('.tape-controls input').value) > 2,
    );
    await click('暂停');
    assert.ok(Number(await seek.inputValue()) >= 3);
    await click('复位');
    await click('设为全班起点');
    await guess.fill('点少了，所用时间会更短吗？');
    await click('模拟漏印');
    await inspect();
    assert.equal(await seek.inputValue(), '1');
    await finish();
    await click('放大选段');
    await submit(6, 6, 1.67, /把点数/);
    await submit(4, 5, 2, /未印出/);
    await click('纸带分析');
    assert.match(await result(), /虚圈为漏点/);
    await click('逐点表');
    const rows = p.locator('.tape-sheet tbody tr');
    assert.equal(await rows.count(), 31);
    assert.match(await rows.nth(3).innerText(), /0.06.*漏印/s);
    assert.match(await rows.nth(5).innerText(), /11.000/);
    await click('收起表');
    await thought.fill('第 3 拍漏印，AB 仍经历五拍。');
    await save.click();
    await click('下一组');
    assert.equal(await seek.inputValue(), '0');
    assert.equal(await reading.inputValue(), '');
    assert.equal(await guess.inputValue(), '');
    assert.ok(await button('模拟漏印').isVisible());
    await guess.fill('质量不变，加大拉力会使点距增加更快。');
    await move('小车拉力', 3);
    await finish();
    await submit(5, 5, 3, /核对正确/);
    await click('速度图线');
    await button('返回纸带').waitFor();
    await click('返回纸带');
    await thought.fill('取两个中间时刻求速度差。');
    await save.click();
    await click('去点评');
    await click('双组同屏');
    assert.equal(await p.locator('.paired .photo img').count(), 2);
    await click('隐藏读数');
    assert.equal(await p.locator('.paired .photo img').count(), 0);
    assert.equal(await p.locator('.paired .tape-bench').count(), 2);
    assert.doesNotMatch(
      await p.locator('.paired').innerText(),
      /核对正确|漏印|五拍/,
    );
    await click('揭晓读数');
    await click('同步回放');
    assert.equal(await p.locator('.paired .tape-bench').count(), 2);
    assert.equal(
      await p.locator('.paired .side').first().locator('.delta').count(),
      1,
    );
    await click('一起发车');
    await p.waitForFunction(
      () => Number(document.querySelector('.timeline input').value) >= 2,
    );
    await click('暂停回放');
    await move('两组共同回放时刻', 5);
    assert.match(
      await p.locator('.paired h3').innerText(),
      /车头相距 0.50 cm · 总质量相同/,
    );
    const changed = p.locator('.paired .side').first().locator('.delta strong');
    assert.deepEqual(await changed.allTextContents(), [
      '2 N',
      '11.00 cm',
      '1.200 m/s',
    ]);
    assert.match(await p.locator('.paired').innerText(), /11.50 cm/);
    await click('隐藏读数');
    assert.ok(await field('两组共同回放时刻').isHidden());
    await click('揭晓读数');
    assert.equal(await p.locator('.paired .photo img').count(), 2);
    await click('同步回放');
    await click('回到作答');
    await p.locator('.paired .side').first().getByRole('button').click();
    await click('全班对照');
    assert.match(
      await p.locator('.class-data').innerText(),
      /核对正确 1 \/ 2 份/,
    );
    await click('回到实验台');
    await downloads([
      '漏印',
      '4 / 5 拍',
      '5 / 5 拍',
      'AB 仍经历五拍',
      '取两个中间时刻',
      '0.06',
      '11.000',
    ]);
    await p.locator('.log button').filter({ hasText: '漏印' }).first().click();
    await click('师生互动');
    assert.equal(await reading.inputValue(), '4');
    if (!offline) {
      await p.reload();
      assert.equal(await reading.inputValue(), '4');
    }
    await click('换一道题');
    assert.equal(await task.inputValue(), '3');
    await leave(old);

    old = await enter('speed');
    const timing = field('停表时机');
    await timing.selectOption('manual');
    assert.ok(await button('停表').isDisabled());
    await move('回放时刻', 20);
    await click('停表');
    await submit(20, 1, 0, /按秒表/);
    await submit(20, 0.67, 0, /核对正确/);
    await click('纸带分析');
    assert.match(await result(), /按表 0.30 s.*0.67 m\/s，偏小/);
    await click('重新计时');
    await click('发车');
    await p.waitForFunction(
      () => Number(document.querySelector('.tape-controls input').value) >= 7,
    );
    await click('停表');
    await button('重放').waitFor();
    assert.ok(await save.isEnabled());
    await click('重新计时');
    assert.equal(await seek.inputValue(), '0');
    await move('回放时刻', 13);
    await click('停表');
    assert.ok(await save.isDisabled());
    await finish();
    await submit(20, 1.25, 2, /核对正确/);
    await timing.selectOption('0');
    await submit(20, 1, 1, /核对正确/);
    await drag(502, 120, 254, 120);
    assert.equal(await seek.inputValue(), '10');
    assert.ok(await save.isDisabled());
    await leave(old);

    old = await enter('velocity');
    await finish();
    await drag(134, 242, 167, 242);
    await submit(7, 3, 1.2, /中间时刻/);
    await click('等时取点');
    await submit(5, 5, 1.28, /核对正确/);
    await click('纸带分析');
    assert.match(await result(), /B 点 1.28/);
    await click('放大选段');
    await click('整条纸带');
    await leave(old);

    old = await enter('newton');
    await p.setViewportSize({ width: 1280, height: 720 });
    await field('附加质量').selectOption('2');
    await field('轨道阻力').selectOption('1');
    await finish();
    await submit(4, 3, 1.33, /拉力还要减去阻力/);
    await submit(3, 1, 3, /漏掉空车/);
    await submit(3, 3, 1, /核对正确/);
    await move('小车拉力', 0);
    assert.equal(await seek.inputValue(), '0');
    assert.ok(await save.isDisabled());
    await finish();
    await submit(-1, 3, -0.33, /核对正确/);
    await click('纸带分析');
    assert.match(await result(), /-0.33 m\/s²/);
    assert.ok(
      await save.evaluate(
        (el) => el.getBoundingClientRect().bottom <= innerHeight,
      ),
    );
    await leave(old);
    assert.deepEqual(errors, []);
    console.log(
      offline ? '离线' : '在线',
      webgl ? '3D' : '无 WebGL',
      '小车慢放、手动停表、拖动取点、漏印、配重、学生核对、同步回放和两种导出通过',
    );
  } finally {
    await browser.close();
  }
}
await check(false, true);
await check(true, false);
await check(true, true);
