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
    const result = () => p.locator('.rust-result').innerText();
    const reading = field('有锈斑的管数');
    const save = button('记录本次实验');
    const canvas = p.locator('.rust-bench');
    const task = field('锈蚀任务');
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
      await click('锈蚀实操');
      await canvas.waitFor();
      assert.equal(
        await task.inputValue(),
        { rust: '0', oxygen: '1', conservation: '2' }[scene],
      );
      const clipped = await p.locator('.rust-controls').evaluate((el) => {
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
      assert.deepEqual(clipped, [], '锈蚀操作区裁切');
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
      const scale = Math.min((box.width - 8) / 1000, (box.height - 66) / 460);
      const px = (n) => box.x + box.width / 2 + (n - 500) * scale;
      const py = (n) => box.y + 58 + (box.height - 58) / 2 + (n - 230) * scale;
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

    const decision = field('实验判断');
    async function test(choice, feedback) {
      await decision.selectOption(String(choice));
      assert.ok(await save.isDisabled());
      await click('核对');
      assert.match(await result(), feedback);
      assert.ok(await save.isEnabled());
    }
    async function step(n = 1) {
      for (let i = 0; i < n; i++) {
        await click('下一天');
      }
    }
    async function inspect() {
      await click('3D 近看');
      if (webgl) {
        await button('全景操作').waitFor();
        await p.locator('.apparatus .model canvas').waitFor();
        await step();
        await click('全景操作');
      } else {
        await canvas.waitFor();
        await step();
      }
    }
    let old = await enter('rust');
    assert.ok(await save.isDisabled());
    await drag(550, 180, 550, 180);
    assert.equal(await field('选择试管').inputValue(), '2');
    await field('选择试管').selectOption('1');
    await step();
    await click('设为全班起点');
    await guess.fill('中途加水再干燥会恢复原状吗？');
    await click('加入水');
    await inspect();
    await click('转入干燥');
    await step();
    await reading.fill('1');
    await test(0, /再数锈斑/);
    await reading.fill('2');
    await test(0, /全程是否只差/);
    await click('第 3 天 · 逐日表');
    const rows = p.locator('.rust-sheet tbody tr');
    assert.equal(await rows.count(), 4);
    assert.match(await rows.nth(2).innerText(), /有水有氧\s+有水有氧/);
    assert.match(await rows.nth(3).innerText(), /干燥有氧.*甲、乙/s);
    await click('第 3 天 · 收起表');
    await thought.fill('乙管曾进水，后来转干仍有锈。');
    await save.click();
    await click('下一组');
    assert.equal(await reading.inputValue(), '');
    assert.equal(await guess.inputValue(), '');
    assert.ok(await button('第 1 天 · 逐日表').isVisible());
    await guess.fill('只有甲管会出现锈斑。');
    await reading.fill('2');
    await click('复位');
    assert.equal(await reading.inputValue(), '');
    await step(2);
    await reading.fill('1');
    await field('对照组').selectOption('1');
    await test(1, /核对正确/);
    await click('锈蚀分析');
    assert.match(await result(), /甲乙验水，甲丙验氧/);
    await thought.fill('甲丙都有水，只有甲有氧气。');
    await save.click();
    await click('去点评');
    await click('双组同屏');
    assert.equal(await p.locator('.paired .photo img').count(), 2);
    await click('隐藏读数');
    assert.equal(await p.locator('.paired .photo img').count(), 0);
    assert.equal(await p.locator('.paired .rust-bench').count(), 2);
    assert.doesNotMatch(
      await p.locator('.paired').innerText(),
      /锈斑|甲、乙|核对正确/,
    );
    await click('揭晓读数');
    assert.match(await p.locator('.paired').innerText(), /甲、乙/);
    await click('逐日对照');
    const differences = p
      .locator('.paired .side')
      .first()
      .locator('.delta strong');
    assert.equal(await differences.count(), 0);
    assert.doesNotMatch(
      await p.locator('.paired').innerText(),
      /甲、乙|核对正确/,
    );
    await move('两组共同观察日', 2);
    assert.deepEqual(await differences.allTextContents(), [
      '有水有氧',
      '甲、乙',
    ]);
    await move('两组共同观察日', 3);
    assert.deepEqual(await differences.allTextContents(), ['甲、乙']);
    await click('隐藏读数');
    assert.ok(await field('两组共同观察日').isHidden());
    await click('揭晓读数');
    assert.equal(await p.locator('.paired .photo img').count(), 2);
    await click('逐日对照');
    await click('回到作答');
    await p.locator('.paired .side').first().getByRole('button').click();
    await click('全班对照');
    assert.match(
      await p.locator('.class-data').innerText(),
      /核对正确 1 \/ 2 份/,
    );
    await click('回到实验台');
    await downloads([
      '第 2 天',
      '有水有氧',
      '2 管 · 甲乙',
      '甲、乙',
      '验证氧气的作用',
      '乙管曾进水',
      '甲丙都有水',
    ]);
    await p
      .locator('.log button')
      .filter({ hasText: '甲、乙' })
      .first()
      .click();
    await click('师生互动');
    assert.equal(await reading.inputValue(), '2');
    if (!offline) {
      await p.reload();
      assert.equal(await reading.inputValue(), '2');
    }
    await click('退回一天');
    assert.ok(await button('加入水').isVisible());
    await click('退回一天');
    assert.ok(await button('转入干燥').isVisible());
    await click('重新取样');
    assert.ok(await save.isDisabled());
    assert.ok(await reading.isDisabled());
    await click('连续观察');
    await button('第 1 天 · 逐日表').waitFor();
    assert.ok(await save.isDisabled());
    await click('暂停观察');
    assert.ok(await save.isEnabled());
    await click('换一道题');
    assert.equal(await task.inputValue(), '1');
    await leave(old);
    old = await enter('oxygen');
    const ml = field('末体积');
    const pct = field('氧气占比');
    await step(3);
    await drag(619, 231, 484, 230);
    await click('填入游标 85 mL');
    assert.equal(await ml.inputValue(), '85');
    await pct.fill('85');
    await test(1, /初体积减末体积/);
    await pct.fill('15');
    await test(1, /核对正确/);
    await click('锈蚀分析');
    assert.match(await result(), /耗氧未结束/);
    await step(3);
    assert.match(await result(), /再观察一天/);
    await inspect();
    assert.match(await result(), /79.00 mL，表观占比 21.00%/);
    await move('读数温度', 40);
    assert.match(await result(), /升温，体积偏大/);
    await click('回到 20 ℃');
    await ml.fill('79');
    await pct.fill('21');
    await test(0, /核对正确/);
    await field('反应样品').selectOption('1');
    assert.ok(await save.isDisabled());
    await step(3);
    assert.match(await result(), /91.00 mL.*铁丝绒不足/s);
    await field('初体积').selectOption('120');
    await field('反应样品').selectOption('2');
    await step();
    assert.match(await result(), /120.00 mL.*干样/s);
    await leave(old);
    old = await enter('conservation');
    await p.setViewportSize({ width: 1280, height: 720 });
    await step(6);
    await inspect();
    const mg = field('示数差');
    await mg.fill('0');
    await test(0, /核对正确/);
    await field('反应后称量范围').selectOption('1');
    await mg.fill('-98092');
    await test(0, /两次是否/);
    await test(2, /核对正确/);
    await field('反应前称量范围').selectOption('1');
    await mg.fill('28');
    await test(1, /核对正确/);
    await field('反应后称量范围').selectOption('2');
    await field('反应前称量范围').selectOption('2');
    await mg.fill('-28');
    await test(1, /核对正确/);
    await click('锈蚀分析');
    assert.match(await result(), /示数差 -28 mg/);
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
      '铁钉中途换条件、读活塞、分项称量、核对、分组回放、逐日表与两种导出通过',
    );
  } finally {
    await browser.close();
  }
}
await check(false, true);
await check(true, false);
await check(true, true);
