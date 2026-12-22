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
    const result = () => p.locator('.probe-result').innerText();
    const reading = field('温度计示数');
    const save = button('记录本次实验');
    const canvas = p.locator('.thermometer-bench');
    const task = field('测温任务');
    const depth = field('玻璃泡深度');
    async function enter(scene, i) {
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
      await click('温度计实操');
      await canvas.waitFor();
      assert.equal(await task.inputValue(), String(i));
      const clipped = await p.locator('.probe-controls').evaluate((el) => {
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
      assert.deepEqual(clipped, [], '测温操作区裁切');
      return original;
    }
    async function leave(original) {
      await click('返回原实验');
      assert.equal(await question.inputValue(), original);
      if (offline) {
        await p.locator('.pc-back').click();
      }
    }
    async function answer(division, value, usable) {
      await field('每格温度').fill(String(division));
      assert.ok(await save.isDisabled());
      await reading.fill(String(value));
      await field('示数能否代表液温').selectOption(String(usable));
      await click('核对');
      assert.ok(await save.isEnabled());
    }
    async function drag(x, y, u, v) {
      const box = await canvas.boundingBox();
      const scale = Math.min((box.width - 8) / 1000, (box.height - 68) / 480);
      const px = (n) => box.x + box.width / 2 + (n - 500) * scale;
      const py = (n) => box.y + 57 + (box.height - 62) / 2 + (n - 240) * scale;
      await p.mouse.move(px(x), py(y));
      await p.mouse.down();
      await p.mouse.move(px(u), py(v), { steps: 12 });
      await p.mouse.up();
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
                  list.length > 0 && list.every((img) => img.naturalWidth > 0),
              ),
          );
          assert.ok((await report.locator('article tbody tr').count()) >= 2);
          await report.close();
        }
      }
    }
    if (offline) {
      await p.goto(pathToFileURL('课件/七科互动课堂.html').href);
    }
    let old = await enter('temperature', 0);
    await click('遮住设置');
    assert.ok(await field('样品温度').isHidden());
    await click('设为全班起点');
    await guess.fill('只要示数不变，碰底也可以。');
    await drag(199, 176, 199, 405);
    assert.equal(await depth.inputValue(), '100');
    await click('+30 秒');
    await answer(1, 75, true);
    assert.match(await result(), /读数正确，再判断/);
    await click('测温分析');
    assert.match(await result(), /示数 75 ℃ · 液温 60 ℃ · 需复测/);
    await thought.fill('玻璃泡在杯底，测到的是局部温度。');
    await save.click();
    await click('下一组');
    assert.equal(await reading.inputValue(), '');
    assert.equal(await depth.inputValue(), '0');
    assert.equal(await guess.inputValue(), '');
    assert.ok(await button('测温表 · 1').isHidden());
    assert.ok(await field('样品温度').isHidden());
    await guess.fill('需要在液体中等到示数稳定。');
    await click('浸入液体');
    await click('+5 秒');
    await answer(1, 45, false);
    assert.match(await result(), /还没跟上/);
    await click('+30 秒');
    await answer(1, 60, true);
    assert.match(await result(), /均判断正确/);
    await click('测温表 · 2');
    assert.equal(await p.locator('.probe-sheet tbody tr').count(), 2);
    assert.match(await p.locator('.probe-sheet').innerText(), /0 分 05 秒/);
    await click('收起测温表');
    await click('测温分析');
    await thought.fill('放在中央，示数先上升再接近水温。');
    await save.click();
    await click('去点评');
    await click('双组同屏');
    assert.equal(await p.locator('.paired .photo img').count(), 2);
    await p.locator('.paired .side').first().getByRole('button').click();
    await click('全班对照');
    assert.match(
      await p.locator('.class-data').innerText(),
      /测量可用 1 \/ 2 次 · 碰到杯底 1 次 · 作答正确 1 \/ 2 份/,
    );
    await click('回到实验台');
    await downloads([
      '测量条件误判',
      '学生填写每格 1 ℃，示数 75 ℃',
      '0 分 05 秒',
      '填报 / ℃',
      '放在中央，示数先上升再接近水温',
    ]);
    await p.locator('.log button').filter({ hasText: '碰到杯底' }).click();
    await click('师生互动');
    assert.equal(await reading.inputValue(), '75');
    if (!offline) {
      await p.reload();
      assert.equal(await reading.inputValue(), '75');
      await click('测温分析');
    }
    await click('取消起点');
    await click('3D 近看');
    if (webgl) {
      await button('全景操作').waitFor();
      await p.locator('.apparatus .model canvas').waitFor();
      await click('浸入液体');
      await click('+30 秒');
      assert.match(await result(), /示数 60 ℃/);
      await click('全景操作');
    }
    await canvas.waitFor();
    await click('贴壁');
    await click('+30 秒');
    await answer(1, 55, false);
    assert.match(await result(), /移开杯壁/);
    await depth.fill('31');
    await click('+30 秒');
    await click('测温表 · 2');
    await click('收起测温表');
    await click('设为全班起点');
    await reading.fill('41');
    await click('显示设置');
    assert.equal(await reading.inputValue(), '41');
    await click('下一组');
    assert.equal(await reading.inputValue(), '');
    assert.ok(await field('样品温度').isHidden());
    await click('取消起点');
    await task.selectOption('1');
    await click('浸入液体');
    await click('+30 秒');
    await answer(1, -6, true);
    assert.match(await result(), /小格数/);
    await answer(2, 6, true);
    assert.match(await result(), /负号/);
    await answer(2, -6, true);
    assert.match(await result(), /均判断正确/);
    await click('提起');
    await click('自动观察');
    assert.ok(await save.isDisabled());
    await button('自动观察').waitFor();
    await click('测温分析');
    assert.match(await result(), /示数 13 ℃ · 液温 -6 ℃ · 需复测/);
    await leave(old);
    old = await enter('boil', 2);
    await click('测温分析');
    for (let i = 0; i < 4; i++) {
      await click('+1 分钟');
    }
    await answer(1, 70, true);
    assert.match(await result(), /示数 70 ℃ · 液温 70 ℃/);
    await click('至沸点');
    await answer(1, 100, true);
    assert.match(await result(), /温度曲线出现平台/);
    await click('+1 分钟');
    await answer(1, 100, true);
    assert.match(await result(), /11 分 00 秒/);
    await save.click();
    await click('去点评');
    await downloads([
      '持续沸腾',
      '4 分 00 秒',
      '10 分 00 秒',
      '11 分 00 秒',
      '判断正确',
    ]);
    await click('师生互动');
    await click('自动观察');
    await click('暂停观察');
    await field('样品温度').fill('35');
    assert.ok(await button('测温表 · 3').isHidden());
    assert.match(await result(), /0 分 00 秒/);
    await leave(old);
    old = await enter('labtools', 0);
    await click('换一道题');
    assert.equal(await task.inputValue(), '1');
    await leave(old);
    if (!offline) {
      await button('天平称量').waitFor();
    }
    assert.deepEqual(errors, []);
    console.log(
      offline ? '离线' : '在线',
      webgl ? '3D' : '无 WebGL',
      '测温拖动、误操作、曲线、连续读数、起点、复现与报告通过',
    );
  } finally {
    await browser.close();
  }
}
await check(false, true);
await check(true, false);
await check(true, true);
