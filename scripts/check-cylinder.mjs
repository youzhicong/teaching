import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

import { chromium } from 'playwright';

import { lessonList } from './lesson-list.mjs';
const all = await lessonList();

async function check(offline) {
  const browser = await chromium.launch({
    channel: 'chrome',
    args: offline
      ? ['--disable-webgl']
      : ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'],
  });
  try {
    const p = await browser.newPage({
      offline,
      viewport: { width: offline ? 1024 : 1366, height: 768 },
    });
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message.slice(0, 180)));
    p.on('request', (r) => {
      if (offline && r.url().startsWith('http')) {
        errors.push('课件试图访问网络');
      }
    });
    p.setDefaultTimeout(11000);
    const button = (name) => p.getByRole('button', { name, exact: true });
    const click = (name) => button(name).click();
    const field = (name) => p.getByLabel(name, { exact: true });
    const question = p.locator('#pc-question');
    const thought = p.locator('#pc-reason');
    const prediction = p.locator('#pc-prediction');
    const save = button('记录本次实验');
    const canvas = p.locator('.cylinder-bench');
    const reading = field('量筒读数');
    const result = () => p.locator('.cylinder-result').innerText();
    const still = () => p.locator('.cylinder-result p').first().waitFor();
    async function enter(scene, mode) {
      const index = all.findIndex((r) => r.scene === scene);
      if (offline) {
        await p
          .locator('.library .lesson')
          .nth(index)
          .evaluate((el) => el.click());
      } else {
        await p.goto('http://127.0.0.1:5666/#' + scene);
      }
      await p
        .locator('.pc-head h1')
        .filter({ hasText: all[index].title })
        .waitFor();
      const original = await question.inputValue();
      await click(mode);
      if (mode !== '天平称量') {
        await canvas.waitFor();
        await visible();
      }
      return original;
    }
    async function leave(original) {
      await click('返回原实验');
      assert.equal(await question.inputValue(), original);
      if (offline) {
        await p.locator('.pc-back').click();
      }
    }
    async function visible() {
      const clipped = await p.locator('.cylinder-controls').evaluate((el) => {
        const bounds = el.parentElement.getBoundingClientRect();
        return [...el.querySelectorAll('input,button')]
          .filter((b) => {
            const r = b.getBoundingClientRect();
            return (
              r.left < bounds.left ||
              r.right > bounds.right ||
              r.bottom > bounds.bottom ||
              r.bottom > innerHeight
            );
          })
          .map((b) => b.textContent);
      });
      assert.deepEqual(clipped, [], '操作区不应裁切');
    }
    async function drag(x, y, to) {
      const box = await canvas.boundingBox();
      const scale = Math.min((box.width - 8) / 1000, (box.height - 68) / 480);
      const px = box.x + box.width / 2 + (x - 500) * scale;
      const py = (v) => box.y + 57 + (box.height - 62) / 2 + (v - 240) * scale;
      await p.mouse.move(px, py(y));
      await p.mouse.down();
      await p.mouse.move(px, py(to), { steps: 14 });
      await p.mouse.up();
    }
    async function answer(r, v, d) {
      await reading.fill(String(r));
      await field(d === undefined ? '实际水量' : '排水体积').fill(String(v));
      if (d !== undefined) {
        await field('测得密度').fill(String(d));
      }
      assert.ok(await save.isDisabled());
      await click('核对');
      assert.ok(await save.isEnabled());
    }
    async function near() {
      await click('3D 近看');
      if (!offline) {
        await button('全景操作').waitFor();
        await p.locator('.apparatus .model canvas').waitFor();
        await click('全景操作');
      }
      await canvas.waitFor();
    }
    async function checkFiles(words) {
      const editing = await button('去点评').isVisible();
      if (editing) {
        await click('去点评');
      }
      for (const label of ['本课报告 ↓', '导出表格 ↓']) {
        const download = p.waitForEvent('download');
        await click(label);
        const file = await download;
        const doc = await readFile(await file.path(), 'utf8');
        for (const word of words) {
          assert.ok(doc.includes(word), word);
        }
        if (label === '本课报告 ↓') {
          assert.match(doc, /data:image\//);
          const report = await browser.newPage({ offline: true });
          report.on('pageerror', (e) => errors.push(e.message.slice(0, 180)));
          report.on('request', (r) => {
            if (r.url().startsWith('http')) {
              errors.push('离线报告访问网络');
            }
          });
          await report.setContent(doc);
          assert.ok(
            await report
              .locator('img')
              .evaluateAll(
                (list) =>
                  list.length >= 2 && list.every((img) => img.naturalWidth > 0),
              ),
          );
          await report.close();
        }
      }
      if (editing) {
        await click('师生互动');
      }
    }
    if (offline) {
      await p.goto(pathToFileURL('课件/七科互动课堂.html').href);
    }
    let original = await enter('density', '量筒排水');
    await drag(215, 73, 248);
    assert.equal(await field('下放矿石').inputValue(), '35');
    assert.match(await result(), /缺初读/);
    assert.ok(await button('记下初读').isDisabled());
    await click('提起');
    await click('记下初读');
    await click('设为全班起点');
    await prediction.fill('气泡会让测出的密度偏大');
    await click('浸入一半');
    await answer(35, 5, 15.6);
    assert.match(await result(), /仍需复核/);
    await click('完全浸没');
    await still();
    await click('附着气泡');
    await answer(42, 42, 1.86);
    assert.match(await result(), /当成了体积/);
    await answer(42, 12, 6.5);
    await click('读数分析');
    assert.match(await result(), /密度偏小/);
    await near();
    await thought.fill('气泡也占了体积，密度偏小');
    await save.click();
    await click('下一组');
    assert.equal(await prediction.inputValue(), '');
    assert.equal(await thought.inputValue(), '');
    assert.equal(await field('下放矿石').inputValue(), '0');
    await still();
    assert.match(await result(), /初读 30 mL/);
    await click('完全浸没');
    await reading.waitFor();
    assert.equal(await reading.inputValue(), '');
    await answer(40, 10, 7.8);
    assert.match(await result(), /操作规范/);
    await save.click();
    await click('去点评');
    await click('双组同屏');
    assert.equal(await p.locator('.paired .photo img').count(), 2);
    await p.locator('.paired .side').first().getByRole('button').click();
    await click('全班对照');
    assert.match(
      await p.locator('.class-data').innerText(),
      /操作达标 1 \/ 2 次 · 带气泡 1 次/,
    );
    await click('回到实验台');
    await checkFiles([
      '学生密度 6.5 g/cm³',
      '学生体积 10 mL',
      '操作规范',
      '气泡也占了体积',
    ]);
    await p.locator('.log button').filter({ hasText: '有气泡' }).click();
    await click('师生互动');
    assert.equal(await reading.inputValue(), '42');
    if (!offline) {
      await p.reload();
      assert.equal(await reading.inputValue(), '42');
    }
    await click('取消起点');
    await click('排除气泡');
    assert.ok(await save.isDisabled());
    await still();
    assert.equal(await reading.inputValue(), '');
    await answer(40, 10, 7.8);
    await click('提起');
    await still();
    await field('起始水量').fill('48');
    await click('记下初读');
    await click('完全浸没');
    await still();
    assert.match(await result(), /已溢出/);
    await click('提起');
    await still();
    assert.ok(await button('重记初读').isDisabled());
    await click('重新装水');
    assert.ok(await button('记下初读').isEnabled());
    await click('返回原实验');
    await click('天平称量');
    await field('样品位置').selectOption('1');
    for (const label of ['50 g 砝码', '20 g甲 砝码', '5 g 砝码']) {
      await click(label);
    }
    await field('游码位置').fill('3');
    await field('称得质量').fill('78');
    await click('核对');
    assert.match(await p.locator('.balance-result').innerText(), /质量正确/);
    await save.click();
    await click('转入量筒');
    await visible();
    assert.match(await result(), /天平称得 78 g/);
    await field('起始水量').fill('23');
    await click('记下初读');
    await click('完全浸没');
    await answer(33, 10, 7.8);
    await click('回看天平');
    assert.equal(await field('称得质量').inputValue(), '78');
    await click('转入量筒');
    assert.equal(await reading.inputValue(), '33');
    await save.click();
    await checkFiles([
      '天平实操 75 g + 3 g = 78 g',
      '学生读数 33 mL',
      '学生填写 78 g',
    ]);
    await leave(original);
    original = await enter('meniscus', '量筒实操');
    await drag(896, 211, 133);
    assert.equal(await button('俯视').getAttribute('aria-pressed'), 'true');
    await answer(31, 30);
    assert.match(await result(), /判断正确/);
    await click('按视线量取');
    await answer(30, 30);
    assert.match(await result(), /按平视/);
    await answer(30, 29);
    await click('读数分析');
    assert.match(await result(), /少取 1 mL/);
    await save.click();
    await click('平视');
    assert.match(await result(), /平视读 29 mL/);
    await click('按视线量取');
    await answer(30, 30);
    await near();
    await save.click();
    await checkFiles([
      '俯视量取',
      '实际少取 1 mL',
      '学生体积 29 mL',
      '实际水量等于目标',
    ]);
    await click('换一道题');
    assert.match(await question.inputValue(), /还要加水/);
    await field('目标体积').fill('34');
    await click('仰视');
    await click('按视线量取');
    await answer(34, 35);
    await click('读数分析');
    assert.match(await result(), /多取 1 mL/);
    await click('平视');
    await click('减 1 mL');
    await answer(34, 34);
    assert.match(await result(), /实际水量等于目标/);
    await leave(original);
    original = await enter('labtools', '天平称量');
    await field('天平任务').selectOption('6');
    await canvas.waitFor();
    await visible();
    await leave(original);
    assert.deepEqual(errors, []);
    console.log(
      offline ? '离线无 WebGL' : '在线 3D',
      '量筒排水、视差量取、分组对照、天平联动与导出通过',
    );
  } finally {
    await browser.close();
  }
}
await check(false);
await check(true);
