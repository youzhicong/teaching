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
    const result = () => p.locator('.drop-result').innerText();
    const save = button('记录本次实验');
    const canvas = p.locator('.drop-bench');
    const task = field('落体任务');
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
      await click('落体实操');
      await canvas.waitFor();
      assert.equal(
        await task.inputValue(),
        {
          fall: '0',
          gravity: '1',
          projectile: '2',
          energy: '3',
          conserve: '4',
        }[scene],
      );
      const clipped = await p.locator('.drop-controls').evaluate((el) => {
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
      assert.deepEqual(clipped, [], '落体操作区裁切');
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

    const inputs = p.locator('.drop-result input');
    const seek = field('落体时刻');
    async function submit(first, second, answer, feedback) {
      await inputs.nth(0).fill(String(first));
      await inputs.nth(1).fill(String(second));
      await p.locator('.drop-result select').selectOption(String(answer));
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
        await click('下一帧');
        await click('全景操作');
      } else {
        await canvas.waitFor();
        await click('下一帧');
      }
    }
    const rows = p.locator('.drop-sheet tbody tr');
    const mode = field('计时方式');
    let old = await enter('gravity');
    assert.ok(await save.isDisabled());
    await drag(590, 155.5, 590, 270.16);
    assert.equal(await field('光电门距离').inputValue(), '16');
    await drag(590, 270, 590, 155.5);
    assert.equal(await field('光电门距离').inputValue(), '10');
    await mode.selectOption('3');
    await click('释放');
    await p.waitForFunction(
      () => Number(document.querySelector('.drop-controls input').value) > 1,
    );
    await click('按下停表');
    assert.ok(await button('按下停表').isDisabled());
    assert.ok(await button('继续').isVisible());
    await click('重新释放');
    await click('到门');
    assert.equal(await seek.inputValue(), '10');
    assert.ok(await save.isDisabled());
    await click('按下停表');
    await submit(0.5, 9.8, 0, /核对正确/);
    await click('复位');
    await click('设为全班起点');
    await guess.fill('晚停表，测得的数值会偏大吗？');
    await mode.selectOption('1');
    await click('到门');
    assert.ok(await save.isDisabled());
    await inspect();
    assert.equal(await seek.inputValue(), '11');
    await click('下一帧');
    await submit(0.5, 9.8, 0, /表显用时/);
    await submit(0.6, 9.8, 0, /光电门距离/);
    await submit(0.6, 6.81, 1, /核对正确/);
    await click('逐帧表');
    assert.equal(await rows.count(), 13);
    assert.match(await rows.nth(10).innerText(), /到门/);
    assert.doesNotMatch(await rows.nth(12).innerText(), /6.81/);
    await click('查看 0.50 s');
    assert.equal(await seek.inputValue(), '10');
    await drag(476.67, 460, 552, 460);
    assert.equal(await seek.inputValue(), '12');
    await click('落体分析');
    assert.match(await result(), /实际到门 0.50 s.*6.81/);
    await click('逐帧表');
    assert.match(await rows.nth(12).innerText(), /6.81/);
    await click('收起表');
    await submit(0.6, 6.81, 1, /核对正确/);
    await thought.fill('表显过长，所以按平方反算的 g 偏小。');
    await save.click();
    await click('下一组');
    assert.equal(await seek.inputValue(), '0');
    assert.equal(await inputs.first().inputValue(), '');
    assert.equal(await guess.inputValue(), '');
    assert.equal(await mode.inputValue(), '0');
    await guess.fill('由光电门控制停表，试着消除偏差。');
    await click('至终点');
    await submit(0.5, 9.8, 0, /核对正确/);
    await thought.fill('用相同的距离反算。');
    await save.click();
    await click('去点评');
    await click('双组同屏');
    assert.equal(await p.locator('.paired .photo img').count(), 2);
    await click('隐藏读数');
    assert.equal(await p.locator('.paired .photo img').count(), 0);
    assert.equal(await p.locator('.paired .drop-bench').count(), 2);
    assert.doesNotMatch(
      await p.locator('.paired').innerText(),
      /核对正确|晚停|6\.81|表显过长/,
    );
    await click('揭晓读数');
    await click('同步回放');
    assert.equal(await p.locator('.paired .drop-bench').count(), 2);
    await click('一起观察');
    await p.waitForFunction(
      () => Number(document.querySelector('.timeline input').value) >= 2,
    );
    await click('暂停回放');
    await move('两组共同回放时刻', 12);
    assert.match(await p.locator('.paired h3').innerText(), /0.60 s.*计时器/);
    assert.match(await p.locator('.paired').innerText(), /0.60 s · 已停表/);
    assert.match(await p.locator('.paired').innerText(), /0.50 s · 已停表/);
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
      '表显过长',
      '0.6 s / 6.81 m/s²',
      '到门',
      '光电停表',
      '0.50 s',
      '晚停 0.10 s',
      '核对正确',
    ]);
    await p.locator('.log button').filter({ hasText: '6.81' }).first().click();
    await click('师生互动');
    assert.equal(await inputs.nth(1).inputValue(), '6.81');
    if (!offline) {
      await p.reload();
      assert.equal(await inputs.nth(1).inputValue(), '6.81');
    }
    await mode.selectOption('2');
    await click('到门');
    await submit(0.4, 15.31, 2, /核对正确/);
    await click('校正重做');
    assert.equal(await mode.inputValue(), '0');
    await click('换一道题');
    assert.equal(await task.inputValue(), '2');
    await leave(old);
    old = await enter('projectile');
    await field('乙发射延迟').selectOption('4');
    await drag(331, 380, 511, 380);
    assert.equal(await field('预测落点').inputValue(), '60');
    await click('0.50 s');
    assert.ok(await field('预测落点').isDisabled());
    await inspect();
    await click('至终点');
    await submit(6, 1.2, 1, /扣掉等待/);
    await submit(6, 1, 1, /核对正确/);
    await click('落体分析');
    assert.match(await result(), /预测命中/);
    await click('校正重做');
    await field('乙水平初速').selectOption('8');
    await click('至终点');
    await submit(8, 1, 0, /核对正确/);
    assert.match(await result(), /远 2.0 m/);
    await leave(old);
    old = await enter('fall');
    await field('乙向下初速').selectOption('2');
    await click('0.50 s');
    await submit(1.225, 2.225, 2, /初速度较大/);
    await submit(1.225, 2.225, 0, /核对正确/);
    await click('隐藏轨迹');
    await click('显示轨迹');
    await field('重力加速度').selectOption('1.6');
    await click('0.50 s');
    await submit(0.2, 1.2, 0, /核对正确/);
    await leave(old);
    old = await enter('energy');
    await field('制动力占比').selectOption('20');
    await click('0.50 s');
    await submit(5, 45, 0, /实际速度/);
    await submit(4, 45, 1, /核对正确/);
    await click('落体分析');
    assert.match(await result(), /49.00 J.*1.00 J/);
    await leave(old);
    old = await enter('conserve');
    await field('乙球质量').selectOption('1');
    await field('制动力占比').selectOption('40');
    await click('至终点');
    await submit(29.4, 0, 1, /核对正确/);
    await click('校正重做');
    await click('至终点');
    await submit(49, 0, 0, /核对正确/);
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
      '五课落体实操、拖动光电门、手动计时、延迟平抛、制动能量、双组同步与两种导出通过',
    );
  } finally {
    await browser.close();
  }
}
await check(false, true);
await check(true, false);
await check(true, true);
