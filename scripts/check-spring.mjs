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
    const result = () => p.locator('.spring-result').innerText();
    const reading = field('测力计示数');
    const save = button('记录本次实验');
    const canvas = p.locator('.spring-bench');
    const task = field('弹簧任务');
    const instrument = field('选择弹簧或量程');
    const length = field('弹簧总长');
    const contact = field('示数能直接代表重力吗');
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
      await click('弹簧实操');
      await canvas.waitFor();
      assert.equal(await task.inputValue(), scene === 'elastic' ? '0' : '2');
      const clipped = await p.locator('.spring-controls').evaluate((el) => {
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
      assert.deepEqual(clipped, [], '弹簧操作区裁切');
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
    const hang = (n) => click('挂 ' + n + ' g');
    async function check() {
      assert.ok(await save.isDisabled());
      await click('核对描点');
      assert.ok(await save.isEnabled());
    }
    async function measure(value, usable, division = 0.1) {
      await reading.fill(String(value));
      await field('测力计分度值').fill(String(division));
      await contact.selectOption(String(usable));
      await check();
    }
    async function plot(l, x, k) {
      await length.fill(String(l));
      await field('弹簧伸长量').fill(String(x));
      if (k !== undefined) {
        await field('弹簧劲度系数').fill(String(k));
      }
      await check();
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
    let old = await enter('elastic');
    await click('设为全班起点');
    await guess.fill('空载有偏移，挂上钩码以后可能就准了。');
    await drag(356, 438, 166, 183);
    await p
      .locator('.spring-result')
      .filter({ hasText: '已挂 200 g' })
      .waitFor();
    assert.ok(await instrument.isDisabled());
    await click('空载调零');
    await reading.fill('2.5');
    await field('测力计分度值').fill('0.1');
    assert.ok(await contact.evaluate((el) => el.validity.valueMissing));
    assert.ok(await save.isDisabled());
    await measure(2.5, true);
    assert.match(await result(), /再检查空载/);
    await click('弹簧分析');
    assert.match(await result(), /重力 2.0 N · 示数 2.5 N · 零点偏移/);
    await thought.fill('未调零时多读了 0.5 N。');
    await save.click();
    await click('下一组');
    assert.equal(await reading.inputValue(), '');
    assert.equal(await guess.inputValue(), '');
    assert.ok(await button('测点表 · 1').isHidden());
    await guess.fill('调零后示数应与重力相等。');
    await click('空载调零');
    await hang(200);
    await measure(2, true);
    await click('弹簧分析');
    assert.match(await result(), /重力 2.0 N · 示数 2.0 N · 可用/);
    await thought.fill('钩码相同，调零后示数减少了 0.5 N。');
    await save.click();
    await click('去点评');
    await click('双组同屏');
    assert.equal(await p.locator('.paired .photo img').count(), 2);
    await p.locator('.paired .side').first().getByRole('button').click();
    await click('全班对照');
    assert.match(
      await p.locator('.class-data').innerText(),
      /条件可用 1 \/ 2 次 · 零点偏移 1 次 · 当前作答正确 1 \/ 2 份/,
    );
    await click('回到实验台');
    await downloads([
      '漏查零点',
      '零偏 0.5 N',
      '学生填写每格 0.1 N，示数 2.5 N',
      '调零后示数减少了 0.5 N',
    ]);
    await p.locator('.log button').filter({ hasText: '示数 2.5 N' }).click();
    await click('师生互动');
    assert.equal(await reading.inputValue(), '2.5');
    if (!offline) {
      await p.reload();
      assert.equal(await reading.inputValue(), '2.5');
    }
    await click('取消起点');
    await click('换一道题');
    assert.equal(await task.inputValue(), '1');
    await hang(500);
    assert.ok(await save.isDisabled());
    await hang(100);
    await p.locator('.spring-result').filter({ hasText: '超量程' }).waitFor();
    assert.ok(await reading.isHidden());
    assert.ok(await save.isEnabled());
    assert.ok(await button('挂 50 g').isDisabled());
    await click('全部卸下');
    await instrument.selectOption('100');
    await hang(500);
    await hang(100);
    await measure(6, true, 0.1);
    assert.match(await result(), /示数差除以格数/);
    await measure(6, true, 0.2);
    await click('弹簧分析');
    assert.match(await result(), /重力 6.0 N · 示数 6.0 N · 可用/);
    await click('3D 近看');
    if (webgl) {
      await button('全景操作').waitFor();
      await p.locator('.apparatus .model canvas').waitFor();
      await click('取下一个');
      await reading.waitFor();
      assert.match(await result(), /已挂 500 g/);
      await click('全景操作');
      await drag(166, 246, 166, 246);
      await reading.waitFor();
      assert.match(await result(), /已挂 0 g/);
    }
    await canvas.waitFor();
    await leave(old);
    old = await enter('hooke');
    await plot(10, 0);
    await hang(100);
    await plot(12, 12, 50);
    assert.match(await result(), /先减去空载原长/);
    await plot(12, 2, 0.5);
    assert.match(await result(), /厘米换成米/);
    await plot(12, 2, 50);
    await hang(100);
    await plot(14, 4, 50);
    assert.match(await result(), /首末两点斜率 50.0 N\/m/);
    await click('测点表 · 3');
    assert.equal(await p.locator('.spring-sheet tbody tr').count(), 3);
    await click('收起测点表');
    await click('弹簧分析');
    await thought.fill('乙弹簧挂 200 g，伸长 4 cm。');
    await save.click();
    await click('下一组');
    await instrument.selectOption('100');
    await hang(100);
    await plot(11, 1, 100);
    await hang(100);
    await plot(12, 2, 100);
    assert.match(await result(), /首末两点斜率 100.0 N\/m/);
    await click('弹簧分析');
    await thought.fill('同样的力，丙弹簧只伸长 2 cm。');
    await save.click();
    await click('去点评');
    await downloads([
      '总长 / cm',
      '首末两点斜率 50.0 N/m',
      '首末两点斜率 100.0 N/m',
      '丙弹簧只伸长 2 cm',
    ]);
    await click('师生互动');
    await leave(old);
    assert.deepEqual(errors, []);
    console.log(
      offline ? '离线' : '在线',
      webgl ? '3D' : '无 WebGL',
      '弹簧挂码、振动、调零、超量程、测点订正、分组与报告通过',
    );
  } finally {
    await browser.close();
  }
}
await check(false, true);
await check(true, false);
await check(true, true);
