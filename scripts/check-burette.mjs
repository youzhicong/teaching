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
    p.setDefaultTimeout(12000);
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
    const result = () => p.locator('.burette-result').innerText();
    const reading = field('滴定管终读');
    const save = button('记录本次实验');
    const canvas = p.locator('.burette-bench');
    const task = field('滴定任务');
    const volume = field('滴定读数差');
    const acid = field('酸样体积');
    const initial = field('滴定管初读');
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
      await click('滴定实操');
      await canvas.waitFor();
      assert.equal(await task.inputValue(), '0');
      const clipped = await p.locator('.burette-controls').evaluate((el) => {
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
      assert.deepEqual(clipped, [], '滴定操作区裁切');
      return original;
    }
    async function leave(original) {
      await click('返回原实验');
      assert.equal(await question.inputValue(), original);
      if (offline) {
        await p.locator('.pc-back').click();
      }
    }
    async function answer(end, used, value, basic = false) {
      await reading.fill(String(end));
      assert.ok(await save.isDisabled());
      await volume.fill(String(used));
      if (basic) {
        await field('溶液性质').selectOption(String(value));
      } else {
        await field('反算酸浓度').fill(String(value));
      }
      await click('核对');
      assert.ok(await save.isEnabled());
    }
    async function touch(y, hold = 0) {
      const box = await canvas.boundingBox();
      const scale = Math.min((box.width - 8) / 1000, (box.height - 68) / 480);
      const px = box.x + box.width / 2 - 320 * scale;
      const py = box.y + 57 + (box.height - 62) / 2 + (y - 240) * scale;
      await p.mouse.move(px, py);
      await p.mouse.down();
      if (hold) {
        await button('关旋塞').waitFor();
        assert.ok(await save.isDisabled());
        await p.waitForTimeout(hold);
        await p.mouse.move(5, 5);
      }
      await p.mouse.up();
    }
    const add = (amount) => click('加 ' + amount.toFixed(2) + ' mL');
    async function reach() {
      await click('近等量点');
      await add(0.25);
      await add(0.25);
      await reading.waitFor();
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
          await report.close();
        }
      }
    }
    if (offline) {
      await p.goto(pathToFileURL('课件/七科互动课堂.html').href);
    }
    let old = await enter('titration');
    assert.equal(await task.locator('option').count(), 3);
    await touch(235, 300);
    await button('连续滴加').waitFor();
    await reading.waitFor();
    assert.ok(await initial.isDisabled());
    await click('换新样');
    await acid.fill('15.5');
    await initial.fill('0.37');
    await reach();
    await answer(15.87, 15.87, 0.1);
    assert.match(await result(), /记得减去初读/);
    await answer(15.87, 15.5, 0.1);
    assert.match(await result(), /达到本例等量点/);
    await add(0.01);
    assert.equal(await reading.inputValue(), '');
    await click('滴定分析');
    assert.match(await result(), /入瓶 15.51 mL · pH 9.51/);
    await task.selectOption('2');
    await click('设为全班起点');
    await add(0.05);
    assert.match(await result(), /还有 0.25 mL/);
    await click('滴定分析');
    assert.match(await result(), /读数差 0.05 mL · 入瓶 0.00 mL · pH 1.00/);
    await click('复位');
    assert.ok(await reading.isHidden());
    await guess.fill('尖端有气泡，等量时读数差可能偏大。');
    await reach();
    await click('滴定分析');
    assert.match(await result(), /读数差 20.00 mL · 入瓶 19.70 mL · pH 3.12/);
    await add(0.25);
    await add(0.05);
    await answer(21.5, 20, 0.1);
    assert.match(await result(), /实际入瓶量/);
    assert.ok(
      await save.evaluate((el) => {
        const r = el.getBoundingClientRect();
        return r.bottom <= el.closest('aside').getBoundingClientRect().bottom;
      }),
      '核对后应能直接看到记录按钮',
    );
    assert.match(await result(), /0.1015 mol\/L · 偏高/);
    await thought.fill('读数差里有 0.30 mL 补满了管尖。');
    await save.click();
    await click('下一组');
    assert.ok(await button('排气复测').isVisible());
    assert.equal(await guess.inputValue(), '');
    assert.ok(await reading.isHidden());
    await guess.fill('排净气泡后，等量时读数差应为 20.00 mL。');
    await click('排气复测');
    assert.ok(await button('排气复测').isHidden());
    await reach();
    await answer(21.2, 20, 0.1);
    assert.match(await result(), /达到本例等量点/);
    await click('滴定分析');
    assert.match(await result(), /入瓶 20.00 mL · pH 7.00/);
    await thought.fill('排气后读数差与实际入瓶量相同。');
    await save.click();
    await click('去点评');
    await click('双组同屏');
    assert.equal(await p.locator('.paired .photo img').count(), 2);
    await p.locator('.paired .side').first().getByRole('button').click();
    await click('全班对照');
    assert.match(
      await p.locator('.class-data').innerText(),
      /排气且等量 1 \/ 2 次 · 管尖补液 1 次 · 作答正确 1 \/ 2 份/,
    );
    await click('回到实验台');
    await downloads([
      '混淆入瓶量',
      '20.30 mL / 20.00 mL',
      '学生终读 21.50 mL · 学生读数差 20.00 mL',
      '填写浓度 0.1000 mol/L',
      '0.1015 mol/L · 偏高',
      '0.1000 mol/L · 与参考一致',
      '排气后读数差与实际入瓶量相同',
    ]);
    await p.locator('.log button').filter({ hasText: '初始有气泡' }).click();
    await click('师生互动');
    assert.equal(await reading.inputValue(), '21.5');
    if (!offline) {
      await p.reload();
      assert.equal(await reading.inputValue(), '21.5');
      await click('滴定分析');
    }
    await click('取消起点');
    await click('3D 近看');
    if (webgl) {
      await button('全景操作').waitFor();
      await p.locator('.apparatus .model canvas').waitFor();
      await add(0.05);
      await reading.waitFor();
      assert.match(await result(), /入瓶 20.05 mL · pH 10.10/);
      await click('全景操作');
    }
    await canvas.waitFor();
    await task.selectOption('1');
    await add(0.05);
    await p
      .locator('.burette-result')
      .filter({ hasText: '局部显色' })
      .waitFor();
    assert.ok(await reading.isHidden());
    await touch(405);
    await reading.waitFor();
    await click('滴定分析');
    assert.match(await result(), /入瓶 19.55 mL · pH 2.94/);
    await click('连续滴加');
    await click('关旋塞');
    await click('边滴边摇');
    await reading.waitFor();
    await leave(old);
    old = await enter('neutral');
    assert.equal(await task.locator('option').count(), 2);
    await click('换一道题');
    assert.equal(await task.inputValue(), '1');
    await answer(20.7, 19.5, 1, true);
    assert.match(await result(), /仍有酸剩余/);
    await answer(20.7, 19.5, 0, true);
    assert.match(await result(), /作答正确/);
    await add(1);
    await p
      .locator('.burette-result')
      .filter({ hasText: '局部显色' })
      .waitFor();
    await save.click();
    await click('下一组');
    await add(1);
    await click('振荡混匀');
    await answer(21.7, 20.5, 2, true);
    await thought.fill('混匀后仍有粉红色，碱已过量。');
    await save.click();
    await click('去点评');
    await downloads([
      '局部粉红',
      '待混匀',
      '学生判断 碱性',
      '混匀后仍有粉红色',
    ]);
    await click('师生互动');
    await leave(old);
    assert.deepEqual(errors, []);
    console.log(
      offline ? '离线' : '在线',
      webgl ? '3D' : '无 WebGL',
      '滴定操作、读数、气泡偏差、局部显色、分组重放和报告通过',
    );
  } finally {
    await browser.close();
  }
}
await check(false, true);
await check(true, false);
await check(true, true);
