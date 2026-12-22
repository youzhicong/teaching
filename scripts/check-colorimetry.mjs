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
    const result = () => p.locator('.color-result').innerText();
    const reading = field('纸面 pH 色阶');
    const save = button('记录本次实验');
    const canvas = p.locator('.color-bench');
    const task = field('比色任务');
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
      await click('比色实操');
      await canvas.waitFor();
      assert.equal(
        await task.inputValue(),
        { indicator: '0', acidscale: '1', saltph: '2' }[scene],
      );
      const clipped = await p.locator('.color-controls').evaluate((el) => {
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
      assert.deepEqual(clipped, [], '比色操作区裁切');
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
      const scale = Math.min((box.width - 8) / 1000, (box.height - 68) / 480);
      const px = (n) => box.x + box.width / 2 + (n - 500) * scale;
      const py = (n) => box.y + 57 + (box.height - 62) / 2 + (n - 240) * scale;
      await p.mouse.move(px(x), py(y));
      await p.mouse.down();
      await p.mouse.move(px(u), py(v), { steps: 6 });
      await p.mouse.up();
    }

    async function ready() {
      await p.waitForFunction(() =>
        document.querySelector('.color-controls .test:enabled'),
      );
    }
    async function test(name = '滴试纸') {
      await click(name);
      await ready();
    }
    const chooseBand = async (n) => {
      const x = 45 + 65 * n;
      await drag(x, 420, x, 420);
      assert.equal(await reading.inputValue(), String(n));
    };
    async function submit(property, usable, ion) {
      await field('纸面酸碱性').selectOption(String(property));
      await field('试纸是否可用').selectOption(String(usable));
      if (ion !== undefined) {
        await field('明显水解的离子').selectOption(String(ion));
      }
      await click('核对');
      assert.ok(await save.isEnabled());
    }
    let old = await enter('indicator');
    assert.ok(await save.isDisabled());
    await click('设为全班起点');
    await guess.fill('酚酞无色就能判为中性吗？');
    await drag(107, 110, 107, 207);
    await reading.waitFor();
    await chooseBand(2);
    assert.ok(await save.isDisabled());
    await test('酚酞');
    assert.equal(await reading.inputValue(), '2');
    await submit(0, true);
    assert.match(await result(), /作答正确/);
    await drag(321, 110, 274, 279);
    await ready();
    assert.match(await result(), /石蕊 · 红色/);
    await drag(368, 279, 368, 279);
    await ready();
    assert.match(await result(), /酚酞 · 无色/);
    await test();
    await chooseBand(3);
    await click('核对');
    assert.ok(
      await field('试纸是否可用').evaluate((el) => el.validity.valueMissing),
    );
    assert.ok(await save.isDisabled());
    await submit(0, true);
    assert.match(await result(), /检查纸是否干燥/);
    await click('比色分析');
    assert.match(await result(), /中性样品 pH 7\.00 · 纸面 3\.00 · 滴管带液/);
    await thought.fill('乙杯有残液，石蕊变红。');
    await save.click();
    await click('下一组');
    assert.ok(await reading.isHidden());
    assert.equal(await guess.inputValue(), '');
    await guess.fill('分杯取样，乙杯可能变绿。');
    await click('共用滴管');
    await click('取乙');
    await test();
    await reading.fill('7');
    await click('取甲');
    assert.match(await result(), /核对乙杯/);
    await click('取乙');
    assert.equal(await reading.inputValue(), '7');
    await submit(1, true);
    assert.match(await result(), /作答正确/);
    await click('比色分析');
    assert.match(await result(), /中性样品 pH 7\.00 · 纸面 7\.00 · 试纸可用/);
    await thought.fill('专用滴管复测，乙杯变绿。');
    await save.click();
    await click('去点评');
    await click('双组同屏');
    assert.equal(await p.locator('.paired .photo img').count(), 2);
    await p.locator('.paired .side').first().getByRole('button').click();
    await click('全班对照');
    assert.match(
      await p.locator('.class-data').innerText(),
      /试纸可用 2 \/ 3 张 · 滴管带液 1 杯 · 作答正确 2 \/ 3 份/,
    );
    await click('回到实验台');
    await downloads([
      '甲杯 酸性样品 2.00',
      '乙杯 中性样品 7.00',
      '操作判断有误',
      '滴管带液',
      '红色（带液）',
      '专用滴管复测，乙杯变绿。',
    ]);
    await p.locator('.log button').filter({ hasText: '滴管带液' }).click();
    await click('师生互动');
    assert.equal(await reading.inputValue(), '3');
    if (!offline) {
      await p.reload();
      assert.equal(await reading.inputValue(), '3');
    }
    await click('洁净重取');
    assert.equal(await reading.inputValue(), '3');
    await click('重做本杯');
    assert.ok(await reading.isHidden());
    await test();
    await chooseBand(7);
    await submit(1, true);
    assert.match(await result(), /作答正确/);
    await click('取消起点');
    await click('打乱样品');
    assert.ok(await save.isDisabled());
    await click('换一道题');
    assert.equal(await task.inputValue(), '1');
    await leave(old);
    old = await enter('acidscale');
    await field('原液 pH').selectOption('3');
    await click('取乙');
    await click('润湿试纸');
    await test();
    await chooseBand(5);
    await submit(0, false);
    assert.match(await result(), /已识别本次试纸需要复测/);
    await click('比色分析');
    assert.match(await result(), /10 倍 pH 4\.00 · 纸面 5\.00 · 试纸预湿/);
    await test();
    assert.ok(await reading.isHidden());
    assert.match(await result(), /重复滴样/);
    assert.ok(await save.isEnabled());
    await click('换新试纸');
    assert.ok(await save.isDisabled());
    await click('3D 近看');
    if (webgl) {
      await button('全景操作').waitFor();
      await p.locator('.apparatus .model canvas').waitFor();
      await test();
      await click('全景操作');
    } else {
      await canvas.waitFor();
      await test();
    }
    await canvas.waitFor();
    assert.match(await result(), /纸面 4\.00 · 试纸可用/);
    await chooseBand(5);
    await submit(0, true);
    assert.match(await result(), /找最接近的色阶/);
    await chooseBand(4);
    await submit(0, true);
    assert.match(await result(), /作答正确/);
    await leave(old);
    old = await enter('saltph');
    assert.ok(await button('润湿试纸').isHidden());
    await click('取丙');
    await test('酚酞');
    assert.match(await result(), /浅粉/);
    await test();
    await chooseBand(9);
    await submit(2, true, 0);
    assert.match(await result(), /比较盐中两种离子/);
    await submit(2, true, 2);
    assert.match(await result(), /作答正确/);
    await click('比色分析');
    assert.match(await result(), /乙酸钠 pH 9\.00 · 乙酸根离子水解/);
    await p.setViewportSize({ width: 1280, height: 720 });
    assert.ok(
      await save.evaluate(
        (el) => el.getBoundingClientRect().bottom <= innerHeight,
      ),
      '720p 投影下记录按钮被裁切',
    );
    await leave(old);
    assert.deepEqual(errors, []);
    console.log(
      offline ? '离线' : '在线',
      webgl ? '3D' : '无 WebGL',
      '盲测、残液、湿纸与重滴、稀释、水解、学生核对、分组回放和两种导出通过',
    );
  } finally {
    await browser.close();
  }
}
await check(false, true);
await check(true, false);
await check(true, true);
