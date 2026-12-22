import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

import { chromium } from 'playwright';

import { lessonList } from './lesson-list.mjs';

const all = await lessonList();
const scenes = ['filter', 'purify', 'solution', 'solubility', 'recovery'];
const base = 'http://127.0.0.1:5666/';
const file = pathToFileURL('课件/七科互动课堂.html').href;
async function verify(offline) {
  const browser = await chromium.launch({
    channel: 'chrome',
    args: offline
      ? ['--disable-webgl']
      : ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'],
  });
  try {
    const page = await browser.newPage({
      offline,
      viewport: { width: offline ? 1024 : 1366, height: 768 },
    });
    const errors = [];
    page.setDefaultTimeout(8000);
    page.on('pageerror', (e) => errors.push(e.message.slice(0, 160)));
    page.on('request', (r) => {
      if (offline && r.url().startsWith('http')) {
        errors.push('离线请求网络');
      }
    });
    const button = (name) => page.getByRole('button', { name, exact: true });
    const click = (name) => button(name).click();
    const input = (name) => page.getByLabel(name, { exact: true });
    const result = () => page.locator('.salt-result').innerText();
    const controls = page.locator('.salt-controls');
    const canvas = page.locator('.salt-bench');
    const question = page.locator('#pc-question');
    const visible = async () => {
      assert.equal(
        await controls.evaluate((el) => {
          const parent = el.parentElement.getBoundingClientRect();
          return [...el.querySelectorAll('button,input')].every((b) => {
            const r = b.getBoundingClientRect();
            return (
              r.left >= parent.left &&
              r.right <= parent.right &&
              r.bottom <= parent.bottom
            );
          });
        }),
        true,
        '检查实验操作区是否被裁切',
      );
    };
    async function enter(scene) {
      const index = all.findIndex((row) => row.scene === scene);
      if (offline) {
        await page
          .locator('.library .lesson')
          .nth(index)
          .evaluate((el) => el.click());
      } else {
        await page.goto(base + '#' + scene);
      }
      await page
        .locator('.pc-head h1')
        .filter({ hasText: all[index].title })
        .waitFor();
      const q = await question.inputValue();
      await click('粗盐提纯');
      await canvas.waitFor();
      await visible();
      return q;
    }
    async function leave(q) {
      await click('返回原实验');
      assert.equal(await question.inputValue(), q);
      if (offline) {
        await page.locator('.pc-back').click();
      }
    }
    if (offline) {
      await page.goto(file);
    }
    const original = await enter('filter');
    await page.locator('#pc-prediction').fill('用水少，滤渣中有盐');
    for (const v of ['0', '-1', '1.5', '61', '']) {
      await input('加水质量').fill(v);
      assert.ok(await button('加水').isDisabled());
    }
    await input('加水质量').fill('15');
    await click('加水');
    const box = await canvas.boundingBox();
    const scale = Math.min((box.width - 6) / 960, (box.height - 68) / 412);
    const point = (x, y) => [
      box.x + box.width / 2 + (x - 480) * scale,
      box.y + 61 + (box.height - 63) / 2 + (y - 206) * scale,
    ];
    await page.mouse.move(...point(208, 76));
    await page.mouse.down();
    for (const x of [100, 220, 100]) {
      await page.mouse.move(...point(x, 119), { steps: 6 });
    }
    await page.mouse.up();
    assert.match(await result(), /饱和/);
    await click('质量去向');
    await click('设为全班起点');
    await page.mouse.click(...point(476, 95));
    assert.match(await result(), /滤液澄清/);
    await click('查看分析');
    assert.match(await result(), /滤渣里还有食盐/);
    await click('移入蒸发皿');
    await input('蒸发水量').fill('10');
    await click('模拟蒸发');
    assert.match(await result(), /固液共存/);
    await click('除尽余水');
    await input('干样中食盐质量').fill('9');
    await click('核对答案');
    assert.match(await result(), /偏高 3.60 g/);
    await visible();
    await click('记录本次实验');
    await click('下一组');
    await button('质量去向').waitFor();
    assert.match(await result(), /饱和/);
    assert.equal(await page.locator('#pc-prediction').inputValue(), '');
    await click('破纸过滤');
    assert.match(await result(), /滤液浑浊/);
    await click('3D 近看');
    if (offline) {
      await canvas.waitFor();
      await page.locator('.toast').filter({ hasText: 'WebGL' }).waitFor();
    } else {
      await page.locator('.apparatus .model canvas').waitFor();
      await page.mouse.move(...point(480, 180));
      await page.mouse.down();
      await page.mouse.move(...point(550, 210), { steps: 6 });
      await page.mouse.up();
    }
    await click('换纸重滤');
    for (let i = 0; i < 2; i++) {
      await click('用 5 g 水洗涤滤渣');
    }
    await visible();
    await click('移入蒸发皿');
    await click('除尽余水');
    await input('干样中食盐质量').fill('9');
    await click('核对答案');
    assert.match(await result(), /正确/);
    await click('记录本次实验');
    await click('去点评');
    await click('双组同屏');
    assert.equal(await page.locator('.photo img').count(), 2);
    assert.match(await page.locator('.values').first().innerText(), /60.0%/);
    assert.match(await page.locator('.values').last().innerText(), /100.0%/);
    await page.locator('.paired .side').first().getByRole('button').click();
    for (const name of ['导出表格 ↓', '本课报告 ↓']) {
      const pending = page.waitForEvent('download');
      await click(name);
      const doc = await readFile(await (await pending).path(), 'utf8');
      for (const text of [
        '用水少',
        '洗涤滤渣',
        '偏高 3.60 g',
        '破损滤纸过滤',
        '60.0%',
        '100.0%',
      ]) {
        assert.ok(doc.includes(text), name + text);
      }
    }
    await click('师生互动');
    assert.match(await result(), /偏高 3.60 g/);
    await click('上一步');
    await button('除尽余水').waitFor();
    await click('下一步');
    assert.equal(await input('干样中食盐质量').inputValue(), '');
    await click('重新取样');
    await click('加水');
    await click('静置至平衡');
    await click('跳过过滤');
    await click('除尽余水');
    await input('干样中食盐质量').fill('9');
    await input('食盐回收率').fill('90');
    await input('干样纯度').fill('100');
    await click('核对答案');
    assert.match(await result(), /两个分母用反了/);
    await input('食盐回收率').fill('100');
    await input('干样纯度').fill('90');
    await click('核对答案');
    assert.match(await result(), /纯度90.0% 正确/);
    await input('干样中食盐质量').fill('10');
    await click('核对答案');
    assert.match(await result(), /偏高 1.00 g/);
    if (!offline) {
      await page.reload();
      assert.match(await result(), /偏高 1.00 g/);
    }
    await leave(original);
    for (const scene of scenes.slice(1)) {
      const q = await enter(scene);
      await click('换一道题');
      await click('加水');
      await click('搅拌');
      await click('正常过滤');
      await click('移入蒸发皿');
      await click('除尽余水');
      await visible();
      await leave(q);
    }
    assert.deepEqual(errors, []);
    console.log(
      offline ? '断网无 WebGL' : '在线 3D',
      '五课入口、拖动、错误、纠正、换组、同屏、回放、报告和表格通过',
    );
  } finally {
    await browser.close();
  }
}
await verify(false);
await verify(true);
