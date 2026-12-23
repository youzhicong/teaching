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
    const result = () => p.locator('.impact-result').innerText();
    const reading = field('乙力/N');
    const save = button('记录本次实验');
    const canvas = p.locator('.impact-bench');
    const task = field('碰撞任务');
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
      await click('碰撞实操');
      await canvas.waitFor();
      assert.equal(
        await task.inputValue(),
        { actionpair: '0', thirdlaw: '1', momentum: '2', collision: '3' }[
          scene
        ],
      );
      const clipped = await p.locator('.impact-controls').evaluate((el) => {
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
      assert.deepEqual(clipped, [], '碰撞操作区裁切');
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

    async function submit(a, b, c, feedback) {
      const box = p.locator('.impact-result');
      const inputs = box.locator('input');
      await inputs.nth(0).fill(String(a));
      await inputs.nth(1).fill(String(b));
      if ((await task.inputValue()) === '0') {
        await box.locator('select').selectOption(String(c));
      } else {
        await inputs.nth(2).fill(String(c));
      }
      assert.ok(await save.isDisabled());
      await click('核对');
      assert.match(await result(), feedback);
      assert.ok(await save.isEnabled());
    }
    async function inspect() {
      await click('3D 近看');
      if (webgl) {
        await button('全景操作').waitFor();
        await p.locator('.apparatus .model canvas').waitFor();
        await click('力峰');
        await click('全景操作');
      } else {
        await canvas.waitFor();
        await click('力峰');
      }
    }
    const rows = p.locator('.impact-sheet tbody tr');
    const time = field('碰撞时刻');
    let old = await enter('actionpair');
    assert.ok(await save.isDisabled());
    await drag(282, 193, 282, 193);
    assert.equal(await field('甲车质量').inputValue(), '1.5');
    await click('复位');
    await click('设为全班起点');
    await guess.fill('乙车更重，它受力会更大吗？');
    await click('发车');
    await p.waitForFunction(
      () => Number(document.querySelector('.impact-controls input').value) >= 3,
    );
    await click('暂停');
    await inspect();
    assert.equal(await time.inputValue(), '28');
    await click('乙表调零');
    await submit(-75, 0, 1, /乙空载/);
    await click('碰撞分析');
    assert.match(await result(), /甲 -75.00 N、乙 \+75.00 N/);
    await click('末帧');
    await click('逐帧表');
    assert.equal(await rows.count(), 61);
    assert.match(await rows.first().innerText(), /-75.00/);
    assert.match(await rows.nth(28).innerText(), /-75.00 \/ 0.00.*\+75.00/s);
    await click('查看 0.28 秒');
    assert.equal(await time.inputValue(), '28');
    assert.equal(await reading.inputValue(), '0');
    await thought.fill('在挤压时调零，乙表竟然读零。');
    await save.click();
    await click('下一组');
    assert.equal(await reading.inputValue(), '');
    assert.equal(await guess.inputValue(), '');
    assert.equal(await time.inputValue(), '0');
    await guess.fill('先检查乙表空载读数。');
    await click('模拟零漂');
    await click('力峰');
    await submit(-75, 80, 2, /回到起点调零/);
    await click('起点');
    await click('乙表调零');
    await click('翻转乙表');
    await click('力峰');
    await submit(-75, -75, 3, /翻转探头/);
    await click('翻转乙表');
    await click('末帧');
    await drag(690, 450, 360, 450);
    assert.equal(await time.inputValue(), '28');
    await submit(-75, 75, 0, /核对正确/);
    await reading.fill('74');
    await move('碰撞时刻', 30);
    assert.equal(await reading.inputValue(), '74');
    assert.ok(await save.isDisabled());
    await move('碰撞时刻', 28);
    await submit(-75, 75, 0, /核对正确/);
    await click('速度曲线');
    await click('测力曲线');
    await thought.fill('空载调零后，两力始终等大反向。');
    await save.click();
    await click('去点评');
    await click('双组同屏');
    assert.equal(await p.locator('.paired .photo img').count(), 2);
    await click('隐藏读数');
    assert.equal(await p.locator('.paired .photo img').count(), 0);
    assert.equal(await p.locator('.paired .impact-bench').count(), 2);
    assert.doesNotMatch(
      await p.locator('.paired').innerText(),
      /核对正确|75.00|挤压|空载调零后/,
    );
    await click('揭晓读数');
    await click('同步回放');
    await click('一起发车');
    await p.waitForFunction(
      () => Number(document.querySelector('.timeline input').value) > 2,
    );
    await click('暂停回放');
    await p
      .locator('.paired')
      .getByRole('button', { name: '力峰', exact: true })
      .click();
    assert.equal(await field('两组共同回放时刻').inputValue(), '28');
    assert.match(await p.locator('.paired h3').innerText(), /0.28 s.*真实受力/);
    const left = p.locator('.paired .side').first();
    assert.deepEqual(await left.locator('.delta strong').allTextContents(), [
      '0.00',
    ]);
    assert.deepEqual(
      await p
        .locator('.paired .side')
        .last()
        .locator('.delta strong')
        .allTextContents(),
      ['+75.00'],
    );
    await move('两组共同回放时刻', 60);
    assert.match(await p.locator('.paired h3').innerText(), /空载读数/);
    await click('回到作答');
    await left.getByRole('button').click();
    await click('全班对照');
    assert.match(
      await p.locator('.class-data').innerText(),
      /核对正确 1 \/ 2 份/,
    );
    await click('回到实验台');
    await downloads([
      '在挤压时调零',
      '空载调零后',
      '乙空载示数 -75.00',
      '0.28',
      '-75.00 / 0.00',
      '+75.00',
    ]);
    await p
      .locator('.log button')
      .filter({ hasText: '带载调零' })
      .first()
      .click();
    await click('师生互动');
    assert.equal(await reading.inputValue(), '0');
    assert.equal(await time.inputValue(), '28');
    if (!offline) {
      await p.reload();
      assert.equal(await reading.inputValue(), '0');
      assert.match(await result(), /乙空载/);
    }
    await click('换一道题');
    assert.equal(await task.inputValue(), '1');
    await leave(old);

    old = await enter('thirdlaw');
    await click('力峰');
    await submit(66.67, 33.33, 0.5, /质量比/);
    await submit(66.67, 33.33, 2, /核对正确/);
    await click('碰撞分析');
    assert.match(await result(), /133.33 N/);
    await field('甲车质量').selectOption('4');
    assert.ok(await save.isDisabled());
    await click('力峰');
    await submit(50, 50, 1, /核对正确/);
    await leave(old);

    old = await enter('momentum');
    await p.setViewportSize({ width: 1280, height: 720 });
    await field('轨道水平').selectOption('0.5');
    await click('碰后');
    assert.ok(await save.isDisabled());
    await click('末帧');
    await submit(4, 4, 0, /轨道未调平/);
    await submit(4, 4.6, 0.6, /核对正确/);
    await click('碰撞分析');
    assert.match(await result(), /动能 8.00 → 5.29 J/);
    await click('动量与动能');
    await drag(690, 440, 360, 440);
    assert.equal(await time.inputValue(), '28');
    await click('返回曲线');
    await click('校正装置');
    assert.equal(await field('轨道水平').inputValue(), '0');
    await click('末帧');
    await submit(4, 4, 0, /核对正确/);
    assert.match(await result(), /动能 8.00 → 4.00 J/);
    await field('乙车质量').selectOption('2');
    await click('末帧');
    await submit(4, 3.99, -0.01, /按表显计算/);
    assert.ok(
      await save.evaluate(
        (el) => el.getBoundingClientRect().bottom <= innerHeight,
      ),
    );
    await leave(old);

    old = await enter('collision');
    await inspect();
    await click('碰后');
    await submit(0.4, 3.6, 1, /相对速率/);
    await submit(0.4, 3.6, 0.8, /核对正确/);
    await field('甲车质量').selectOption('0.5');
    await field('乙车质量').selectOption('4');
    await field('乙车初速度').selectOption('-1');
    await click('末帧');
    await submit(4, 0, 0.8, /记负号/);
    await submit(-4, 0, 0.8, /核对正确/);
    await field('甲车初速度').selectOption('1');
    await field('乙车初速度').selectOption('1');
    await click('末帧');
    await submit(1, 1, 0, /没有追上/);
    await click('没有相撞');
    assert.match(await result(), /核对正确/);
    await click('逐帧表');
    await click('复位');
    assert.ok(await rows.first().isHidden());
    await field('缓冲装置').selectOption('4');
    await click('碰后');
    await submit(0, 4, 1, /核对正确/);
    await leave(old);
    assert.deepEqual(errors, []);
    console.log(
      offline ? '离线' : '在线',
      webgl ? '3D' : '无 WebGL',
      '两车碰撞、调零、反接、倾斜、反弹、逐帧读数、双组回放与导出通过',
    );
  } finally {
    await browser.close();
  }
}
await check(false, true);
await check(true, false);
await check(true, true);
