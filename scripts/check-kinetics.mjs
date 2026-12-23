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
    const result = () => p.locator('.kinetics-result').innerText();
    const save = button('记录本次实验');
    const canvas = p.locator('.kinetics-bench');
    const task = field('速率任务');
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
      await click('速率实操');
      await canvas.waitFor();
      assert.equal(
        await task.inputValue(),
        { catalyst: '0', ratetemp: '1', rate: '2', halflife: '3' }[scene],
      );
      const clipped = await p.locator('.kinetics-controls').evaluate((el) => {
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
      assert.deepEqual(clipped, [], '速率操作区裁切');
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

    const inputs = p.locator('.kinetics-result input');
    const seek = field('观察时刻');
    async function submit(first, second, answer, feedback) {
      await inputs.nth(0).fill(String(first));
      await inputs.nth(1).fill(String(second));
      await p.locator('.kinetics-result select').selectOption(String(answer));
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
        await click('10 s');
        await click('全景操作');
      } else {
        await canvas.waitFor();
        await click('10 s');
      }
    }
    let old = await enter('catalyst');
    assert.ok(await save.isDisabled());
    await click('开始');
    await p.waitForFunction(
      () =>
        Number(document.querySelector('.kinetics-controls input').value) > 2,
    );
    await click('暂停');
    assert.ok(Number(await seek.inputValue()) >= 3);
    await click('复位');
    await click('设为全班起点');
    await guess.fill('接好后能收回全部气体吗？');
    await drag(677, 83, 677, 83);
    await button('接好乙接头').waitFor();
    await inspect();
    assert.equal(await seek.inputValue(), '5');
    await submit(17, 29.2, 0, /实际收集/);
    await submit(17, 14.6, 2, /核对正确/);
    await click('接好乙接头');
    assert.equal(await inputs.first().inputValue(), '');
    await click('至终点');
    await submit(58.9, 45.4, 1, /先前逸出/);
    await click('逐点表');
    const rows = p.locator('.kinetics-sheet tbody tr');
    assert.equal(await rows.count(), 61);
    assert.doesNotMatch(await rows.nth(5).innerText(), /逸出/);
    await click('查看 10 s');
    assert.equal(await seek.inputValue(), '5');
    await drag(157.5, 384, 1010, 385);
    assert.equal(await seek.inputValue(), '60');
    await click('速率分析');
    assert.match(await result(), /已逸出 14.6 mL/);
    await click('逐点表');
    assert.match(await rows.nth(5).innerText(), /密合.*逸出 14.6 mL/s);
    await click('收起表');
    await submit(58.9, 45.4, 2, /核对正确/);
    await thought.fill('密合后仍然少了先前逸出的气体。');
    await save.click();
    await click('下一组');
    assert.equal(await seek.inputValue(), '0');
    assert.equal(await inputs.first().inputValue(), '');
    assert.equal(await guess.inputValue(), '');
    await guess.fill('催化后两管最终的体积应相等。');
    await field('乙样品用量').selectOption('1.5');
    await click('至终点');
    await submit(58.9, 90, 3, /核对正确/);
    await click('校正重做');
    assert.equal(await field('乙样品用量').inputValue(), '1');
    await click('10 s');
    await submit(17, 29.2, 0, /核对正确/);
    await click('至终点');
    await submit(58.9, 60, 1, /核对正确/);
    await thought.fill('催化加快到达平台的速度。');
    await save.click();
    await click('去点评');
    await click('双组同屏');
    assert.equal(await p.locator('.paired .photo img').count(), 2);
    await click('隐藏读数');
    assert.equal(await p.locator('.paired .photo img').count(), 0);
    assert.equal(await p.locator('.paired .kinetics-bench').count(), 2);
    assert.doesNotMatch(
      await p.locator('.paired').innerText(),
      /14.6|核对正确|接头松动|催化加快/,
    );
    await click('揭晓读数');
    await click('同步回放');
    assert.equal(await p.locator('.paired .kinetics-bench').count(), 2);
    await click('一起观察');
    await p.waitForFunction(
      () => Number(document.querySelector('.timeline input').value) >= 2,
    );
    await click('暂停回放');
    await move('两组共同回放时刻', 5);
    assert.match(await p.locator('.paired h3').innerText(), /10 s.*逸出/);
    assert.match(await p.locator('.paired').innerText(), /14.6 mL/);
    assert.match(await p.locator('.paired').innerText(), /29.2 mL/);
    await move('两组共同回放时刻', 45);
    assert.match(await p.locator('.paired h3').innerText(), /90 s/);
    await click('隐藏读数');
    assert.ok(await field('两组共同回放时刻').isHidden());
    await click('揭晓读数');
    await p.locator('.paired .side').first().getByRole('button').click();
    await click('全班对照');
    assert.match(
      await p.locator('.class-data').innerText(),
      /核对正确 2 \/ 2 份/,
    );
    await click('回到实验台');
    await downloads([
      '逸出 14.6 mL',
      '58.9 / 45.4 mL',
      '同量不同速',
      '先前逸出的气体',
      '催化加快',
      '接头松动',
      '120 s',
    ]);
    await p
      .locator('.log button')
      .filter({ hasText: '曾经漏气' })
      .first()
      .click();
    await click('师生互动');
    assert.equal(await inputs.nth(1).inputValue(), '45.4');
    if (!offline) {
      await p.reload();
      assert.equal(await inputs.nth(1).inputValue(), '45.4');
    }
    await click('换一道题');
    assert.equal(await task.inputValue(), '1');
    await leave(old);
    old = await enter('ratetemp');
    await click('未等恒温');
    await click('10 s');
    await submit(30, 2, 0, /起点温度计/);
    await submit(20, 1, 1, /核对正确/);
    await click('逐点表');
    assert.match(await rows.nth(5).innerText(), /25.0 ℃/);
    await click('收起表');
    await click('校正重做');
    await click('至终点');
    await submit(30, 2, 0, /核对正确/);
    await leave(old);
    old = await enter('rate');
    await field('取样时机').selectOption('2');
    await click('5 s');
    assert.ok(await save.isDisabled());
    await move('观察时刻', 12);
    await submit(0.6065, 0.0787, 2, /实际取样时刻/);
    await submit(0.5488, 0.0902, 2, /计划时长/);
    await submit(0.5488, 0.0752, 2, /核对正确/);
    await click('速率分析');
    assert.match(await result(), /实际用时 6 s.*0.0902/s);
    await click('逐点表');
    assert.match(await rows.nth(12).innerText(), /实际取样/);
    await click('收起表');
    await field('取样时机').selectOption('-2');
    await submit(0.6703, 0.0824, 1, /核对正确/);
    await leave(old);
    old = await enter('halflife');
    await click('至终点');
    await submit(10, 25, 0, /拖动 P/);
    await drag(157.5, 242, 235, 242);
    await drag(312.5, 242, 390, 242);
    assert.equal(await field('P 点时刻').inputValue(), '10');
    assert.equal(await field('Q 点时刻').inputValue(), '20');
    await submit(10, 25, 1, /绝对减少量/);
    await submit(10, 25, 0, /核对正确/);
    await click('只看乙线');
    await click('速率分析');
    assert.match(await result(), /10 min 剩余 50%/);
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
      '速率四课、漏气重接、水浴、取样、拖动、输入、双组同步与两种导出通过',
    );
  } finally {
    await browser.close();
  }
}
await check(false, true);
await check(true, false);
await check(true, true);
