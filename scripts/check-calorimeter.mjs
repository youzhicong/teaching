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
    const result = () => p.locator('.calorimeter-result').innerText();
    const save = button('记录本次实验');
    const canvas = p.locator('.calorimeter-bench');
    const task = field('量热任务');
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
      await click('量热实操');
      await canvas.waitFor();
      assert.equal(
        await task.inputValue(),
        { heatmix: '0', enthalpy: '1', thermal: '2' }[scene],
      );
      const clipped = await p
        .locator('.calorimeter-controls')
        .evaluate((el) => {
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
      assert.deepEqual(clipped, [], '量热操作区裁切');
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

    const inputs = p.locator('.calorimeter-result input');
    const seek = field('量热时刻');
    async function submit(first, second, answer, feedback) {
      await inputs.nth(0).fill(String(first));
      await inputs.nth(1).fill(String(second));
      await p
        .locator('.calorimeter-result select')
        .selectOption(String(answer));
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
        await click('20 s');
        await click('全景操作');
      } else {
        await canvas.waitFor();
        await click('20 s');
      }
    }
    const rows = p.locator('.calorimeter-sheet tbody tr');

    let old = await enter('enthalpy');
    assert.ok(await save.isDisabled());
    await click('开始');
    await p.waitForFunction(
      () =>
        Number(document.querySelector('.calorimeter-controls input').value) >=
        2,
    );
    await click('移开杯盖');
    const n = Number(await seek.inputValue());
    await p.waitForFunction(
      (t) =>
        Number(document.querySelector('.calorimeter-controls input').value) > t,
      n,
    );
    await click('暂停');
    await click('校正重做');
    await click('设为全班起点');
    await guess.fill('放热结束后，晚一点读数有影响吗？');
    await inspect();
    assert.equal(await seek.inputValue(), '10');
    await drag(283, 178, 283, 178);
    await button('盖回杯盖').waitFor();
    await click('120 s');
    assert.ok(await save.isDisabled());
    await click('标记读数');
    await submit(5, 2.1, 0, /标记时刻/);
    await submit(1.84, 2.1, 0, /溶液质量/);
    await submit(1.84, 0.77, 0, /先前散失/);
    await submit(1.84, 0.77, 3, /核对正确/);
    await click('逐点表');
    assert.equal(await rows.count(), 61);
    assert.equal(await rows.nth(60).locator('td').count(), 5);
    assert.match(await rows.nth(60).innerText(), /21.84.*开盖.*标记/s);
    await click('查看 20 s');
    assert.equal(await seek.inputValue(), '10');
    await drag(593, 440, 1018, 440);
    assert.equal(await seek.inputValue(), '60');
    await click('量热分析');
    await click('逐点表');
    assert.equal(await rows.nth(60).locator('td').count(), 8);
    await click('收起表');
    await drag(1018, 240, 593, 203);
    await submit(5, 2.1, 0, /核对正确/);
    await click('标记读数');
    await submit(1.84, 0.77, 3, /核对正确/);
    assert.match(await result(), /散失 1.33 kJ/);
    await thought.fill('开盖后读数降低，漏掉了温度峰值。');
    await save.click();
    await click('下一组');
    assert.equal(await seek.inputValue(), '0');
    assert.equal(await inputs.first().inputValue(), '');
    assert.equal(await guess.inputValue(), '');
    await button('移开杯盖').waitFor();
    await guess.fill('加盖时温升能保留吗？');
    await click('120 s');
    await click('标记读数');
    await submit(5, 2.1, 0, /核对正确/);
    await thought.fill('相同质量，观察到的温度更高。');
    await save.click();
    await click('去点评');
    await click('双组同屏');
    assert.equal(await p.locator('.paired .photo img').count(), 2);
    await click('隐藏读数');
    assert.equal(await p.locator('.paired .photo img').count(), 0);
    assert.equal(await p.locator('.paired .calorimeter-bench').count(), 2);
    assert.doesNotMatch(
      await p.locator('.paired').innerText(),
      /核对正确|21.84|估值相符|散热偏低/,
    );
    await click('揭晓读数');
    await click('同步回放');
    assert.equal(await p.locator('.paired .calorimeter-bench').count(), 2);
    await click('一起观察');
    await p.waitForFunction(
      () => Number(document.querySelector('.timeline input').value) >= 2,
    );
    await click('暂停回放');
    await move('两组共同回放时刻', 10);
    assert.doesNotMatch(await p.locator('.paired').innerText(), /21.84|0.77/);
    await move('两组共同回放时刻', 60);
    assert.match(await p.locator('.paired h3').innerText(), /120 s.*盖回/);
    assert.match(await p.locator('.paired').innerText(), /21.84 ℃/);
    assert.match(await p.locator('.paired').innerText(), /25.00 ℃/);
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
      '21.84',
      '0.77 kJ',
      '散热偏低',
      '估值相符',
      '漏掉了温度峰值',
      '120 s',
      '开盖',
      '乙液温',
    ]);
    await p
      .locator('.log button')
      .filter({ hasText: '散热偏低' })
      .first()
      .click();
    await click('师生互动');
    assert.equal(await inputs.nth(1).inputValue(), '0.77');
    if (!offline) {
      await p.reload();
      assert.equal(await inputs.nth(1).inputValue(), '0.77');
    }
    await click('校正重做');
    await field('杯体热容').selectOption('105');
    await click('20 s');
    await click('标记读数');
    await submit(4, 1.68, 4, /核对正确/);
    await click('换一道题');
    assert.equal(await task.inputValue(), '2');
    await leave(old);
    old = await enter('heatmix');
    await field('溶解样品').selectOption('1');
    await click('20 s');
    await drag(345, 271, 345, 96);
    await button('放回探头').waitFor();
    await move('量热时刻', 20);
    await click('标记读数');
    await submit(19.06, -0.94, 1, /空气/);
    await submit(19.06, -0.94, 3, /核对正确/);
    await click('量热分析');
    assert.match(await result(), /乙液温 15.00 ℃/);
    await drag(345, 119, 345, 274);
    await click('标记读数');
    await submit(15, -5, 1, /核对正确/);
    await field('溶解样品').selectOption('2');
    await click('20 s');
    await click('标记读数');
    await submit(20, 0, 2, /核对正确/);
    await leave(old);
    old = await enter('thermal');
    await field('乙质量').selectOption('200');
    await click('20 s');
    await click('标记读数');
    await submit(5, 5, 0, /核对质量/);
    await submit(5, 5, 3, /核对正确/);
    await click('校正重做');
    assert.equal(await field('乙质量').inputValue(), '100');
    await click('20 s');
    await click('标记读数');
    await submit(5, 10, 1, /核对正确/);
    await click('只看乙线');
    await click('显示甲线');
    await click('量热分析');
    assert.match(await result(), /实际吸热 2100.0 J/);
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
      '量热三课、开盖散热、拖动探头、曲线取点、比热比较、双组同步和两种导出通过',
    );
  } finally {
    await browser.close();
  }
}
await check(false, true);
await check(true, false);
await check(true, true);
